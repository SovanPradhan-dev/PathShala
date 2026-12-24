import { createClient } from 'supabase'
import * as mupdf from 'mupdf'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-session-token',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Cache-Control': 'no-store, no-cache, must-revalidate, private',
  Pragma: 'no-cache',
  Expires: '0',
  Vary: 'Authorization, x-session-token',
}

type ProfileRow = {
  id: string
  full_name: string
  phone: string
  batch: string
  role: 'student' | 'admin'
  is_paid: boolean
  current_session_id: string | null
}

type NoteRow = { id: string; storage_path: string; batch: string; subject: string; total_pages: number }

function jsonResponse(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

function toBase64(bytes: Uint8Array): string {
  let binary = ''
  const chunkSize = 0x8000
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, Math.min(offset + chunkSize, bytes.length)))
  }
  return btoa(binary)
}

Deno.serve(async (request: Request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { status: 200, headers: corsHeaders })
  if (request.method !== 'POST') return jsonResponse({ error: 'Method not allowed.' }, 405)

  const authorization = request.headers.get('authorization')
  const sessionToken = request.headers.get('x-session-token')
  if (!authorization?.startsWith('Bearer ') || !sessionToken) {
    return jsonResponse({ error: 'Authentication and an active session token are required.' }, 401)
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!supabaseUrl || !anonKey || !serviceKey) return jsonResponse({ error: 'Server configuration is incomplete.' }, 500)

  const jwt = authorization.slice('Bearer '.length)
  const authClient = createClient(supabaseUrl, anonKey, { auth: { persistSession: false, autoRefreshToken: false } })
  const { data: { user }, error: authError } = await authClient.auth.getUser(jwt)
  if (authError || !user) return jsonResponse({ error: 'Invalid or expired sign-in. Please log in again.' }, 401)

  const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } })
  const { data: profile, error: profileError } = await admin.from('profiles')
    .select('id, full_name, phone, batch, role, is_paid, current_session_id')
    .eq('id', user.id).maybeSingle()
  if (profileError) return jsonResponse({ error: 'Unable to verify your student account.' }, 500)
  if (!profile) return jsonResponse({ error: 'Student profile not found.' }, 403)
  const currentProfile = profile as ProfileRow
  if (currentProfile.current_session_id !== sessionToken) {
    return jsonResponse({ error: 'Session expired: this account is active on another device. Sign in again to continue.' }, 401)
  }
  if (!currentProfile.is_paid && currentProfile.role !== 'admin') {
    return jsonResponse({ error: 'Paid access is required to read these notes.' }, 403)
  }

  const contentLength = Number(request.headers.get('content-length') || 0)
  if (contentLength > 4096) return jsonResponse({ error: 'Request body is too large.' }, 413)

  let input: { noteId?: unknown; pageNumber?: unknown }
  try {
    input = await request.json()
  } catch {
    return jsonResponse({ error: 'Request body must be valid JSON.' }, 400)
  }
  if (typeof input.noteId !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(input.noteId) ||
      typeof input.pageNumber !== 'number' || !Number.isInteger(input.pageNumber) || input.pageNumber < 1) {
    return jsonResponse({ error: 'A valid note ID and page number are required.' }, 400)
  }

  const { data: note, error: noteError } = await admin.from('notes')
    .select('id, storage_path, batch, subject, total_pages').eq('id', input.noteId).maybeSingle()
  if (noteError) return jsonResponse({ error: 'Unable to load note information.' }, 500)
  if (!note) return jsonResponse({ error: 'Note not found.' }, 404)
  const currentNote = note as NoteRow
  if (!currentNote.subject.toLowerCase().includes('sanskrit')) {
    return jsonResponse({ error: 'This note is not available for the Sanskrit portal.' }, 403)
  }
  if (currentProfile.role !== 'admin' && currentNote.batch !== 'All' && currentNote.batch !== currentProfile.batch) {
    return jsonResponse({ error: 'This note is not available for your batch.' }, 403)
  }
  if (input.pageNumber > currentNote.total_pages) return jsonResponse({ error: 'Requested page is outside this note.' }, 400)

  const { data: pdfFile, error: downloadError } = await admin.storage.from('raw-notes').download(currentNote.storage_path)
  if (downloadError || !pdfFile) return jsonResponse({ error: 'The protected note file could not be loaded.' }, 500)

  try {
    const pdfBytes = new Uint8Array(await pdfFile.arrayBuffer())
    const doc = mupdf.Document.openDocument(pdfBytes, 'application/pdf')
    try {
      if (input.pageNumber > doc.countPages()) {
        return jsonResponse({ error: 'Requested page is outside the uploaded PDF.' }, 400)
      }
      const page = doc.loadPage(input.pageNumber - 1)
      try {
        const bounds = page.getBounds()
        const widthPt = bounds[2] - bounds[0]
        const heightPt = bounds[3] - bounds[1]
        const scale = Math.min(1.75, 2200 / widthPt, 3200 / heightPt)
        const width = Math.ceil(widthPt * scale)
        const height = Math.ceil(heightPt * scale)

        const date = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' }).format(new Date())
        const watermark = `${currentProfile.full_name} • ${currentProfile.phone} • ${date}`

        const list = page.toDisplayList()
        const font = new mupdf.Font('Helvetica')
        const fontSizePt = 16 / scale
        const approxTextWidthPt = watermark.length * fontSizePt * 0.55
        const stripHeight = Math.ceil(height / 3)
        const strips: string[] = []
        try {
          for (let index = 0; index < 3; index += 1) {
            const bandY = index * stripHeight
            const bandHeight = Math.max(0, Math.min(stripHeight, height - bandY))
            const pixmap = new mupdf.Pixmap(mupdf.ColorSpace.DeviceRGB, [0, 0, width, bandHeight], false)
            const device = new mupdf.DrawDevice(
              [scale, 0, 0, scale, -bounds[0] * scale, -bounds[1] * scale - bandY],
              pixmap,
            )
            try {
              pixmap.clear(255)
              list.run(device, mupdf.Matrix.identity)
              for (let cyPx = bandY + 72; cyPx < bandY + bandHeight + 145; cyPx += 145) {
                const trm = mupdf.Matrix.concat(
                  mupdf.Matrix.concat(mupdf.Matrix.rotate(-36), mupdf.Matrix.translate(-approxTextWidthPt / 2, 0)),
                  mupdf.Matrix.translate(bounds[0] + widthPt / 2, bounds[1] + cyPx / scale),
                )
                const text = new mupdf.Text()
                try {
                  text.showString(font, [fontSizePt, 0, 0, -fontSizePt, 0, 0], watermark)
                  device.fillText(text, trm, mupdf.ColorSpace.DeviceRGB, [0.2, 0.25, 0.33], 128)
                } finally {
                  text.destroy()
                }
              }
            } finally {
              device.close()
              device.destroy()
            }
            try {
              strips.push(toBase64(new Uint8Array(pixmap.asPNG())))
            } finally {
              pixmap.destroy()
            }
          }
        } finally {
          font.destroy()
          list.destroy()
        }
        return jsonResponse({ strips, width, height }, 200)
      } finally {
        page.destroy()
      }
    } finally {
      doc.destroy()
    }
  } catch (error) {
    console.error('Note rendering failed:', error)
    return jsonResponse({ error: 'This page could not be rendered. Please contact the institute.' }, 500)
  }
})
