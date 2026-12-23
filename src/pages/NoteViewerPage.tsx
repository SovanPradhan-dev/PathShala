import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowLeft, ChevronLeft, ChevronRight, Maximize2, Moon, Sun, ZoomIn, ZoomOut } from 'lucide-react'
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { Link, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { useAuth } from '../contexts/AuthContext'
import { installReaderDeterrents } from '../lib/security'
import { getSessionToken, isSupabaseConfigured, supabase } from '../lib/supabase'
import type { Note } from '../lib/types'

type RenderResult = { strips: string[]; width: number; height: number }

function getCanvasScale(width: number, height: number, zoom: number): number {
  const requestedScale = Math.min(window.devicePixelRatio || 1, 2) * zoom / 100
  const maxPixels = 16_777_216
  return Math.max(0.1, Math.min(requestedScale, Math.sqrt(maxPixels / (width * height))))
}

function applyWatermark(context: CanvasRenderingContext2D, width: number, height: number, text: string) {
  context.save()
  context.globalAlpha = 0.18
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

export function NoteViewerPage() {
  const { noteId } = useParams()
  const { profile, sessionInvalid } = useAuth()
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const offscreenCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const stripsRef = useRef<string[] | null>(null)
  const bitmapsRef = useRef(new Set<ImageBitmap>())
  const imageBytesRef = useRef(new Set<Uint8Array>())
  const renderRequestRef = useRef(0)
  const renderAbortRef = useRef<AbortController | null>(null)
  const pdfLoadingTaskRef = useRef<{ destroy: () => Promise<void> } | null>(null)
  const pdfDocumentRef = useRef<{ destroy: () => Promise<void> } | null>(null)
  const pausedRef = useRef(false)
  const pageRef = useRef(1)
  const zoomRef = useRef(100)
  const [note, setNote] = useState<Note | null>(null)
  const [loadingNote, setLoadingNote] = useState(true)
  const [loadingPage, setLoadingPage] = useState(false)
  const [page, setPage] = useState(1)
  const [jumpPage, setJumpPage] = useState('1')
  const [zoom, setZoom] = useState(100)
  const [dark, setDark] = useState(false)
  const [paused, setPaused] = useState(false)
  const [errorText, setErrorText] = useState('')

  useEffect(() => {
    const cleanup = installReaderDeterrents()
    return cleanup
  }, [])

  useEffect(() => {
    let active = true
    async function load() {
      if (!noteId) return
      setLoadingNote(true)
      const { data, error } = await supabase.from('notes').select('*').eq('id', noteId).maybeSingle()
      if (!active) return
      if (error || !data) setErrorText(error?.message || 'This note is not available to your account.')
      else {
        setNote(data as Note)
        setErrorText('')
      }
      setLoadingNote(false)
    }
    void load()
    return () => { active = false }
  }, [noteId])

  const renderWithSignedUrl = useCallback(async (pageNumber: number, requestId: number) => {
    if (!import.meta.env.DEV || profile?.role !== 'admin' || !note) {
      throw new Error('The protected page service is unreachable. Please try again later.')
    }
    const { data, error } = await supabase.storage.from('raw-notes').createSignedUrl(note.storage_path, 60)
    if (error) throw new Error(`Local preview could not sign the stored PDF. Verify the raw-notes object and admin download policy: ${error.message}`)
    const pdfjs = await import('pdfjs-dist')
    pdfjs.GlobalWorkerOptions.workerSrc = pdfWorkerUrl
    const loadingTask = pdfjs.getDocument({ url: data.signedUrl })
    pdfLoadingTaskRef.current = loadingTask
    let pdfDocument: Awaited<typeof loadingTask.promise> | null = null
    const offscreen = document.createElement('canvas')
    offscreenCanvasRef.current = offscreen
    try {
      pdfDocument = await loadingTask.promise
      if (pdfLoadingTaskRef.current === loadingTask) pdfLoadingTaskRef.current = null
      pdfDocumentRef.current = pdfDocument
      if (requestId !== renderRequestRef.current || pausedRef.current) return
      if (pageNumber > pdfDocument.numPages) throw new Error('Requested page is outside this PDF.')
      const pdfPage = await pdfDocument.getPage(pageNumber)
      const baseViewport = pdfPage.getViewport({ scale: 1 })
      const renderScale = Math.min(1.75, 2200 / baseViewport.width, 3200 / baseViewport.height)
      const viewport = pdfPage.getViewport({ scale: renderScale })
      offscreen.width = Math.max(1, Math.ceil(viewport.width))
      offscreen.height = Math.max(1, Math.ceil(viewport.height))
      const offscreenContext = offscreen.getContext('2d')
      if (!offscreenContext) throw new Error('Could not create the local PDF preview canvas.')
      offscreenContext.fillStyle = '#fff'
      offscreenContext.fillRect(0, 0, offscreen.width, offscreen.height)
      await pdfPage.render({ canvasContext: offscreenContext, viewport, background: 'rgb(255, 255, 255)' }).promise
      if (requestId !== renderRequestRef.current || pausedRef.current) return
      const date = new Intl.DateTimeFormat('en-IN', {
        dateStyle: 'medium',
        timeStyle: 'short',
        timeZone: 'Asia/Kolkata',
      }).format(new Date())
      applyWatermark(offscreenContext, offscreen.width, offscreen.height, `${profile.full_name} • ${profile.phone} • ${date}`)
      const canvas = canvasRef.current
      if (!canvas) throw new Error('The protected note canvas is unavailable.')
      const outputScale = getCanvasScale(offscreen.width, offscreen.height, zoomRef.current)
      canvas.width = Math.max(1, Math.round(offscreen.width * outputScale))
      canvas.height = Math.max(1, Math.round(offscreen.height * outputScale))
      const context = canvas.getContext('2d')
      if (!context) throw new Error('Your browser does not support the protected note reader.')
      context.drawImage(offscreen, 0, 0, canvas.width, canvas.height)
      pageRef.current = pageNumber
      setPage(pageNumber)
      setJumpPage(String(pageNumber))
    } finally {
      if (offscreenCanvasRef.current === offscreen) offscreenCanvasRef.current = null
      offscreen.width = 0
      offscreen.height = 0
      if (pdfDocument && pdfDocumentRef.current === pdfDocument) {
        pdfDocumentRef.current = null
        await pdfDocument.destroy()
      } else if (pdfLoadingTaskRef.current === loadingTask) {
        pdfLoadingTaskRef.current = null
        await loadingTask.destroy()
      }
    }
  }, [note, profile])

  const renderPage = useCallback(async (pageNumber: number) => {
    if (pausedRef.current) return
    if (!noteId || !note) return
    if (sessionInvalid) {
      setErrorText('Your session is active on another device. Sign in again to continue.')
      return
    }
    if (!profile) {
      setErrorText('Your account profile could not be loaded.')
      return
    }
    if (!profile.is_paid && profile.role !== 'admin') {
      setErrorText('Paid access is required to read this note.')
      return
    }
    renderAbortRef.current?.abort()
    const requestId = ++renderRequestRef.current
    const controller = new AbortController()
    renderAbortRef.current = controller
    stripsRef.current?.fill('')
    stripsRef.current = null
    for (const bitmap of bitmapsRef.current) bitmap.close()
    bitmapsRef.current.clear()
    setLoadingPage(true)
    setErrorText('')
    try {
      const { data: { session }, error: sessionError } = await supabase.auth.getSession()
      if (sessionError) throw sessionError
      if (!session) throw new Error('Your sign-in has expired. Please sign in again.')
      const baseUrl = import.meta.env.VITE_SUPABASE_URL
      if (!isSupabaseConfigured || !baseUrl) throw new Error('Supabase is not configured. Add the project URL and anon key to .env.')
      let response: Response
      try {
        response = await fetch(`${baseUrl.replace(/\/$/, '')}/functions/v1/get-note-page`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${session.access_token}`,
            apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY,
            'Content-Type': 'application/json',
            'x-session-token': getSessionToken(),
          },
          body: JSON.stringify({ noteId, pageNumber }),
          cache: 'no-store',
          signal: controller.signal,
        })
      } catch (error) {
        if (requestId !== renderRequestRef.current || controller.signal.aborted) return
        console.error('get-note-page request failed before a response', { error })
        if (error instanceof TypeError && import.meta.env.DEV && profile.role === 'admin') {
          console.warn('Page function is unreachable; using the local teacher-only PDF preview.')
          await renderWithSignedUrl(pageNumber, requestId)
          return
        }
        throw error
      }
      if (!response.ok) {
        const body = await response.text()
        console.error('get-note-page request failed', { status: response.status, body })
        let message = `Page rendering failed (${response.status}).`
        try {
          const parsed = JSON.parse(body) as { error?: unknown }
          if (typeof parsed.error === 'string') message = parsed.error
        } catch {
          if (body) message = body
        }
        if (import.meta.env.DEV && profile.role === 'admin' && [404, 502, 503].includes(response.status)) {
          console.warn('Page function is unavailable; using the local teacher-only PDF preview.', { status: response.status })
          await renderWithSignedUrl(pageNumber, requestId)
          return
        }
        throw new Error(message)
      }
      let body = await response.text()
      let rendered: RenderResult
      try {
        rendered = JSON.parse(body) as RenderResult
      } catch (error) {
        console.error('get-note-page returned invalid JSON', { status: response.status, body })
        throw error
      }
      if (requestId !== renderRequestRef.current || pausedRef.current) {
        rendered.strips?.fill('')
        return
      }
      if (!Array.isArray(rendered.strips) || rendered.strips.length !== 3 ||
          !Number.isInteger(rendered.width) || rendered.width < 1 ||
          !Number.isInteger(rendered.height) || rendered.height < 1 ||
          rendered.strips.some((strip) => typeof strip !== 'string' || strip.length === 0)) {
        console.error('get-note-page returned invalid image strips', { status: response.status, body })
        throw new Error('The page renderer returned invalid image data.')
      }
      body = ''
      stripsRef.current = rendered.strips
      const canvas = canvasRef.current
      if (!canvas) throw new Error('The protected note canvas is unavailable.')
      const outputScale = getCanvasScale(rendered.width, rendered.height, zoomRef.current)
      canvas.width = Math.max(1, Math.round(rendered.width * outputScale))
      canvas.height = Math.max(1, Math.round(rendered.height * outputScale))
      const context = canvas.getContext('2d')
      if (!context) throw new Error('Your browser does not support the protected note reader.')
      context.clearRect(0, 0, canvas.width, canvas.height)
      context.fillStyle = '#fff'
      context.fillRect(0, 0, canvas.width, canvas.height)
      const stripHeight = Math.ceil(rendered.height / rendered.strips.length)
      for (let index = 0; index < stripsRef.current.length; index += 1) {
        if (requestId !== renderRequestRef.current || pausedRef.current) return
        const encodedStrip = stripsRef.current[index]
        const bytes = Uint8Array.from(atob(encodedStrip), (character) => character.charCodeAt(0))
        imageBytesRef.current.add(bytes)
        const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/png' }))
        bytes.fill(0)
        imageBytesRef.current.delete(bytes)
        bitmapsRef.current.add(bitmap)
        if (requestId !== renderRequestRef.current || pausedRef.current) {
          bitmap.close()
          bitmapsRef.current.delete(bitmap)
          return
        }
        context.drawImage(bitmap, 0, index * stripHeight * outputScale, canvas.width, bitmap.height * outputScale)
        bitmap.close()
        bitmapsRef.current.delete(bitmap)
      }
      stripsRef.current.fill('')
      stripsRef.current = null
      pageRef.current = pageNumber
      setPage(pageNumber)
      setJumpPage(String(pageNumber))
    } catch (error) {
      if (requestId !== renderRequestRef.current || controller.signal.aborted) return
      stripsRef.current?.fill('')
      stripsRef.current = null
      for (const bytes of imageBytesRef.current) bytes.fill(0)
      imageBytesRef.current.clear()
      for (const bitmap of bitmapsRef.current) bitmap.close()
      bitmapsRef.current.clear()
      const offscreen = offscreenCanvasRef.current
      if (offscreen) {
        offscreen.getContext('2d')?.clearRect(0, 0, offscreen.width, offscreen.height)
        offscreen.width = 0
        offscreen.height = 0
        offscreenCanvasRef.current = null
      }
      const message = error instanceof Error ? error.message : 'Unable to load this page.'
      setErrorText(message)
      toast.error(message)
    } finally {
      if (requestId === renderRequestRef.current) {
        renderAbortRef.current = null
        setLoadingPage(false)
      }
    }
  }, [noteId, note, sessionInvalid, profile, renderWithSignedUrl])

  useEffect(() => {
    if (note && profile) void renderPage(1)
  }, [note, profile, renderPage])

  const resumeReader = useCallback(() => {
    if (!pausedRef.current) return
    pausedRef.current = false
    setPaused(false)
    void renderPage(pageRef.current)
  }, [renderPage])

  useEffect(() => {
    const pauseReader = () => {
      if (pausedRef.current) return
      pausedRef.current = true
      renderRequestRef.current += 1
      renderAbortRef.current?.abort()
      renderAbortRef.current = null
      const loadingTask = pdfLoadingTaskRef.current
      pdfLoadingTaskRef.current = null
      if (loadingTask) void loadingTask.destroy().catch((error) => console.error('Could not stop local PDF loading:', error))
      const pdfDocument = pdfDocumentRef.current
      pdfDocumentRef.current = null
      if (pdfDocument) void pdfDocument.destroy().catch((error) => console.error('Could not release the local PDF:', error))
      const canvas = canvasRef.current
      const context = canvas?.getContext('2d')
      if (canvas) {
        context?.clearRect(0, 0, canvas.width, canvas.height)
        canvas.width = 0
        canvas.height = 0
      }
      stripsRef.current?.fill('')
      stripsRef.current = null
      for (const bytes of imageBytesRef.current) bytes.fill(0)
      imageBytesRef.current.clear()
      for (const bitmap of bitmapsRef.current) bitmap.close()
      bitmapsRef.current.clear()
      const offscreen = offscreenCanvasRef.current
      if (offscreen) {
        offscreen.getContext('2d')?.clearRect(0, 0, offscreen.width, offscreen.height)
        offscreen.width = 0
        offscreen.height = 0
        offscreenCanvasRef.current = null
      }
      setLoadingPage(false)
      setPaused(true)
    }
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') pauseReader()
      else resumeReader()
    }
    window.addEventListener('blur', pauseReader)
    window.addEventListener('focus', resumeReader)
    document.addEventListener('visibilitychange', onVisibilityChange)
    return () => {
      window.removeEventListener('blur', pauseReader)
      window.removeEventListener('focus', resumeReader)
      document.removeEventListener('visibilitychange', onVisibilityChange)
      renderRequestRef.current += 1
      renderAbortRef.current?.abort()
      const loadingTask = pdfLoadingTaskRef.current
      pdfLoadingTaskRef.current = null
      if (loadingTask) void loadingTask.destroy().catch((error) => console.error('Could not stop local PDF loading:', error))
      const pdfDocument = pdfDocumentRef.current
      pdfDocumentRef.current = null
      if (pdfDocument) void pdfDocument.destroy().catch((error) => console.error('Could not release the local PDF:', error))
      stripsRef.current?.fill('')
      stripsRef.current = null
      for (const bytes of imageBytesRef.current) bytes.fill(0)
      imageBytesRef.current.clear()
      for (const bitmap of bitmapsRef.current) bitmap.close()
      bitmapsRef.current.clear()
      const offscreen = offscreenCanvasRef.current
      if (offscreen) {
        offscreen.getContext('2d')?.clearRect(0, 0, offscreen.width, offscreen.height)
        offscreen.width = 0
        offscreen.height = 0
        offscreenCanvasRef.current = null
      }
      const canvas = canvasRef.current
      const context = canvas?.getContext('2d')
      if (canvas) {
        context?.clearRect(0, 0, canvas.width, canvas.height)
        canvas.width = 0
        canvas.height = 0
      }
    }
  }, [renderPage])

  if (loadingNote) return <div className="min-h-screen bg-slate-100 p-6"><div className="mx-auto max-w-4xl animate-pulse rounded-3xl bg-white p-8"><div className="h-7 w-1/3 rounded bg-slate-200" /><div className="mt-8 h-[70vh] rounded-2xl bg-slate-100" /></div></div>

  if (!note || errorText && !loadingPage && !note) return <div className="grid min-h-screen place-items-center bg-slate-50 p-6"><div className="max-w-md rounded-3xl border border-slate-200 bg-white p-8 text-center"><h1 className="font-display text-xl font-bold text-slate-900">Note unavailable</h1><p className="mt-2 text-sm text-slate-500">{errorText || 'This note is not available to your account.'}</p><Link to="/dashboard" className="btn-primary mt-6">Back to dashboard</Link></div></div>

  return (
    <main className={`reader-shell min-h-screen ${dark ? 'reader-dark' : 'reader-light'}`} onContextMenu={(event) => event.preventDefault()} onDragStart={(event) => event.preventDefault()}>
      <header className={`sticky top-0 z-30 border-b backdrop-blur-xl ${dark ? 'border-slate-700 bg-slate-900/90 text-white' : 'border-slate-200 bg-white/90 text-slate-900'}`}>
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3"><Link to={profile?.role === 'admin' ? '/admin' : '/dashboard'} title="Back to dashboard" className="rounded-lg p-2 text-current hover:bg-slate-500/10"><ArrowLeft size={18} /></Link><div className="min-w-0"><h1 className="truncate text-sm font-bold">{note.title}</h1><p className={`mt-0.5 truncate text-[11px] ${dark ? 'text-slate-400' : 'text-slate-500'}`}>{note.subject} · Chapter {note.chapter || '—'}</p></div></div>
          <button onClick={() => setDark(!dark)} className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${dark ? 'bg-slate-800 text-amber-300' : 'bg-slate-100 text-slate-600'}`} title="Toggle reader theme">{dark ? <Sun size={17} /> : <Moon size={17} />}</button>
        </div>
      </header>
      <section className={`reader-stage relative min-h-[calc(100vh-64px)] overflow-auto px-3 pb-32 pt-7 sm:px-6 sm:pt-10 ${dark ? 'bg-slate-950' : 'bg-slate-100'}`}>
        <div className="mx-auto flex max-w-4xl justify-center">
          <div className={`relative min-h-[45vh] w-full overflow-hidden rounded-lg shadow-[0_12px_42px_-14px_rgba(15,23,42,.35)] transition-opacity ${loadingPage ? 'opacity-50' : 'opacity-100'}`} style={{ width: `${zoom}%`, maxWidth: 'none' }}>
            <canvas ref={canvasRef} className="block h-auto w-full select-none" aria-label={`Protected note page ${page}`} />
            {loadingPage && <div className="absolute inset-0 grid place-items-center bg-white/55"><span className="h-9 w-9 animate-spin rounded-full border-4 border-indigo-200 border-t-indigo-600" /></div>}
          </div>
        </div>
        {errorText && <div className="mx-auto mt-4 max-w-xl rounded-xl bg-rose-50 p-3 text-center text-sm text-rose-700">{errorText}</div>}
        <div className="pointer-events-none fixed inset-0 z-40 select-none">
          {paused && <div className="pointer-events-auto absolute inset-0 grid place-items-center bg-slate-950/95 p-6 text-center text-white"><div><LockKeyholeShield /><h2 className="mt-4 font-display text-2xl font-bold">Protected content paused</h2><p className="mt-2 text-sm text-slate-300">Click to resume reading.</p><button className="btn-primary mt-6" onClick={resumeReader}>Resume reading</button></div></div>}
        </div>
        <div className={`fixed bottom-5 left-1/2 z-20 flex max-w-[calc(100vw-24px)] -translate-x-1/2 items-center gap-1 overflow-x-auto rounded-2xl border px-2 py-2 shadow-xl backdrop-blur-xl sm:gap-2 sm:px-3 ${dark ? 'border-slate-700 bg-slate-900/90 text-white' : 'border-white bg-white/90 text-slate-700'}`}>
          <button onClick={() => void renderPage(Math.max(1, page - 1))} disabled={page <= 1 || loadingPage} title="Previous page" className="reader-control"><ChevronLeft size={18} /></button>
          <form onSubmit={(event) => { event.preventDefault(); const target = Number(jumpPage); if (Number.isInteger(target) && target >= 1 && target <= note.total_pages) void renderPage(target); else toast.error(`Enter a page from 1 to ${note.total_pages}.`) }} className="flex items-center gap-1 whitespace-nowrap px-1 text-xs">
            <span className="hidden text-slate-400 sm:inline">Page</span><input aria-label="Jump to page" className={`w-10 rounded-md border px-1 py-1 text-center font-mono text-xs ${dark ? 'border-slate-600 bg-slate-800 text-white' : 'border-slate-200 bg-white text-slate-900'}`} inputMode="numeric" value={jumpPage} onChange={(event) => setJumpPage(event.target.value)} /><span className="text-slate-400">/ {note.total_pages}</span>
          </form>
          <button onClick={() => void renderPage(Math.min(note.total_pages, page + 1))} disabled={page >= note.total_pages || loadingPage} title="Next page" className="reader-control"><ChevronRight size={18} /></button><span className={`mx-1 h-5 w-px ${dark ? 'bg-slate-700' : 'bg-slate-200'}`} />
          <button onClick={() => { const next = Math.max(60, zoom - 10); zoomRef.current = next; setZoom(next); void renderPage(pageRef.current) }} title="Zoom out" className="reader-control"><ZoomOut size={17} /></button><span className="w-10 text-center font-mono text-[11px]">{zoom}%</span><button onClick={() => { const next = Math.min(180, zoom + 10); zoomRef.current = next; setZoom(next); void renderPage(pageRef.current) }} title="Zoom in" className="reader-control"><ZoomIn size={17} /></button><button onClick={() => { zoomRef.current = 100; setZoom(100); void renderPage(pageRef.current) }} title="Fit to width" className="reader-control"><Maximize2 size={16} /></button>
        </div>
      </section>
    </main>
  )
}

function LockKeyholeShield() {
  return <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-indigo-500/20 text-indigo-300"><LockKeyholeIcon /></div>
}

function LockKeyholeIcon() {
  return <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect width="18" height="11" x="3" y="11" rx="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" /></svg>
}
