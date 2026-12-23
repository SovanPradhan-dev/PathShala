import { createClient } from 'supabase'
import { createCanvas, DOMMatrix, ImageData, Path2D } from 'canvas'
import * as pdfjs from 'pdfjs'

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
type DrawingContext = Pick<CanvasRenderingContext2D, 'save' | 'restore' | 'fillStyle' | 'font' | 'textAlign' | 'textBaseline' | 'translate' | 'rotate' | 'fillText' | 'globalAlpha'>

class CanvasFactory {
  create(width: number, height: number) {
    const canvas = createCanvas(width, height)
    return { canvas, context: canvas.getContext('2d') }
  }

  reset(canvasAndContext: { canvas: ReturnType<typeof createCanvas> }, width: number, height: number) {
    canvasAndContext.canvas.width = width
    canvasAndContext.canvas.height = height
  }

  destroy(canvasAndContext: { canvas: ReturnType<typeof createCanvas> }) {
    canvasAndContext.canvas.width = 0
    canvasAndContext.canvas.height = 0
  }
}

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

function applyWatermark(context: DrawingContext, width: number, height: number, text: string) {
  context.save()
  context.globalAlpha = 0.16
  context.fillStyle = '#334155'
  context.font = '16px sans-serif'
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  context.translate(width / 2, height / 2)
  context.rotate(-Math.PI / 5)
  for (let y = -height; y <= height; y += 145) {
    for (let x = -width; x <= width; x += 310) context.fillText(text, x, y, 300)
  }
  context.restore()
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
    Object.assign(globalThis, { DOMMatrix, ImageData, Path2D })
    const pdfBytes = new Uint8Array(await pdfFile.arrayBuffer())
    const document = await pdfjs.getDocument({ data: pdfBytes, disableWorker: true, useSystemFonts: true }).promise
    if (input.pageNumber > document.numPages) {
      await document.destroy()
      return jsonResponse({ error: 'Requested page is outside the uploaded PDF.' }, 400)
    }
    const page = await document.getPage(input.pageNumber)
    const baseViewport = page.getViewport({ scale: 1 })
    const scale = Math.min(1.75, 2200 / baseViewport.width, 3200 / baseViewport.height)
    const viewport = page.getViewport({ scale })
    const width = Math.ceil(viewport.width)
    const height = Math.ceil(viewport.height)
    const canvas = createCanvas(width, height)
    const context = canvas.getContext('2d')
    await page.render({ canvasContext: context, viewport, canvasFactory: new CanvasFactory() }).promise

    const date = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' }).format(new Date())
    applyWatermark(context, width, height, `${currentProfile.full_name} • ${currentProfile.phone} • ${date}`)

    const stripHeight = Math.ceil(height / 3)
    const strips: string[] = []
    for (let index = 0; index < 3; index += 1) {
      const strip = createCanvas(width, stripHeight)
      const stripContext = strip.getContext('2d')
      const sourceY = index * stripHeight
      const sourceHeight = Math.max(0, Math.min(stripHeight, height - sourceY))
      if (sourceHeight > 0) stripContext.drawImage(canvas, 0, sourceY, width, sourceHeight, 0, 0, width, sourceHeight)
      strips.push(toBase64(strip.toBuffer('image/png')))
      strip.width = 0
      strip.height = 0
    }
    await document.destroy()
    canvas.width = 0
    canvas.height = 0
    return jsonResponse({ strips, width, height }, 200)
  } catch (error) {
    console.error('Note rendering failed:', error)
    return jsonResponse({ error: 'This page could not be rendered. Please contact the institute.' }, 500)
  }
})
