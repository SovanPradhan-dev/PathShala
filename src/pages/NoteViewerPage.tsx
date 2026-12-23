import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowLeft, ChevronLeft, ChevronRight, Maximize2, Moon, Sun, ZoomIn, ZoomOut } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { useAuth } from '../contexts/AuthContext'
import { installReaderDeterrents } from '../lib/security'
import { getSessionToken, isSupabaseConfigured, supabase } from '../lib/supabase'
import type { Note } from '../lib/types'

type RenderResult = { strips: string[]; width: number; height: number }

export function NoteViewerPage() {
  const { noteId } = useParams()
  const { profile, sessionInvalid } = useAuth()
  const canvasRef = useRef<HTMLCanvasElement>(null)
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
    const onBlur = () => setPaused(true)
    window.addEventListener('blur', onBlur)
    return () => window.removeEventListener('blur', onBlur)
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

  const renderPage = useCallback(async (pageNumber: number) => {
    if (!noteId || !note || sessionInvalid || !profile || (!profile.is_paid && profile.role !== 'admin')) return
    setLoadingPage(true)
    setErrorText('')
    try {
      const { data: { session }, error: sessionError } = await supabase.auth.getSession()
      if (sessionError) throw sessionError
      if (!session) throw new Error('Your sign-in has expired. Please sign in again.')
      const baseUrl = import.meta.env.VITE_SUPABASE_URL
      if (!isSupabaseConfigured || !baseUrl) throw new Error('Supabase is not configured. Add the project URL and anon key to .env.')
      const response = await fetch(`${baseUrl}/functions/v1/get-note-page`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${session.access_token}`,
          apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY,
          'Content-Type': 'application/json',
          'x-session-token': getSessionToken(),
        },
        body: JSON.stringify({ noteId, pageNumber }),
        cache: 'no-store',
      })
      if (!response.ok) {
        const body = await response.json().catch(() => null) as { error?: string } | null
        throw new Error(body?.error || `Page rendering failed (${response.status}).`)
      }
      const rendered = await response.json() as RenderResult
      const canvas = canvasRef.current
      const context = canvas?.getContext('2d')
      if (!canvas || !context) throw new Error('Your browser does not support the protected note reader.')
      canvas.width = rendered.width
      canvas.height = rendered.height
      context.clearRect(0, 0, canvas.width, canvas.height)
      const stripHeight = Math.ceil(rendered.height / rendered.strips.length)
      for (let index = 0; index < rendered.strips.length; index += 1) {
        const bytes = Uint8Array.from(atob(rendered.strips[index]), (character) => character.charCodeAt(0))
        const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/png' }))
        context.drawImage(bitmap, 0, index * stripHeight)
        bitmap.close()
      }
      setPage(pageNumber)
      setJumpPage(String(pageNumber))
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unable to load this page.'
      setErrorText(message)
      toast.error(message)
    } finally {
      setLoadingPage(false)
    }
  }, [noteId, note, sessionInvalid, profile])

  useEffect(() => {
    if (note && profile && (profile.is_paid || profile.role === 'admin')) void renderPage(1)
  }, [note, profile, renderPage])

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
        <div className="pointer-events-none fixed inset-0 z-40 select-none" style={{ filter: paused ? 'blur(0)' : undefined }}>
          {paused && <div className="pointer-events-auto absolute inset-0 grid place-items-center bg-slate-950/90 p-6 text-center text-white backdrop-blur-2xl"><div><LockKeyholeShield /><h2 className="mt-4 font-display text-2xl font-bold">Protected content paused</h2><p className="mt-2 text-sm text-slate-300">Click below to resume reading.</p><button className="btn-primary mt-6" onClick={() => setPaused(false)}>Resume reading</button></div></div>}
        </div>
        <div className={`fixed bottom-5 left-1/2 z-20 flex max-w-[calc(100vw-24px)] -translate-x-1/2 items-center gap-1 overflow-x-auto rounded-2xl border px-2 py-2 shadow-xl backdrop-blur-xl sm:gap-2 sm:px-3 ${dark ? 'border-slate-700 bg-slate-900/90 text-white' : 'border-white bg-white/90 text-slate-700'}`}>
          <button onClick={() => void renderPage(Math.max(1, page - 1))} disabled={page <= 1 || loadingPage} title="Previous page" className="reader-control"><ChevronLeft size={18} /></button>
          <form onSubmit={(event) => { event.preventDefault(); const target = Number(jumpPage); if (Number.isInteger(target) && target >= 1 && target <= note.total_pages) void renderPage(target); else toast.error(`Enter a page from 1 to ${note.total_pages}.`) }} className="flex items-center gap-1 whitespace-nowrap px-1 text-xs">
            <span className="hidden text-slate-400 sm:inline">Page</span><input aria-label="Jump to page" className={`w-10 rounded-md border px-1 py-1 text-center font-mono text-xs ${dark ? 'border-slate-600 bg-slate-800 text-white' : 'border-slate-200 bg-white text-slate-900'}`} inputMode="numeric" value={jumpPage} onChange={(event) => setJumpPage(event.target.value)} /><span className="text-slate-400">/ {note.total_pages}</span>
          </form>
          <button onClick={() => void renderPage(Math.min(note.total_pages, page + 1))} disabled={page >= note.total_pages || loadingPage} title="Next page" className="reader-control"><ChevronRight size={18} /></button><span className={`mx-1 h-5 w-px ${dark ? 'bg-slate-700' : 'bg-slate-200'}`} />
          <button onClick={() => setZoom(Math.max(60, zoom - 10))} title="Zoom out" className="reader-control"><ZoomOut size={17} /></button><span className="w-10 text-center font-mono text-[11px]">{zoom}%</span><button onClick={() => setZoom(Math.min(180, zoom + 10))} title="Zoom in" className="reader-control"><ZoomIn size={17} /></button><button onClick={() => setZoom(100)} title="Fit to width" className="reader-control"><Maximize2 size={16} /></button>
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
