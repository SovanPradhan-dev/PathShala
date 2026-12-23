import { useEffect, useMemo, useState } from 'react'
import { BookOpen, BookOpenText, CalendarDays, ChevronRight, Clock3, LockKeyhole, Search, ShieldCheck } from 'lucide-react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { Navbar } from '../components/Navbar'
import { PaymentModal } from '../components/PaymentModal'
import { SkeletonCard } from '../components/SkeletonCard'
import { useAuth } from '../contexts/AuthContext'
import { supabase } from '../lib/supabase'
import type { Note } from '../lib/types'

const subjectStyles: Record<string, string> = {
  Sanskrit: 'bg-indigo-100 text-indigo-700',
  'Sanskrit Grammar': 'bg-amber-100 text-amber-700',
  'Sanskrit Literature': 'bg-emerald-100 text-emerald-700',
}

export function DashboardPage() {
  const { profile } = useAuth()
  const [notes, setNotes] = useState<Note[]>([])
  const [loading, setLoading] = useState(true)
  const [query, setQuery] = useState('')
  const [subject, setSubject] = useState('All Sanskrit')
  const [paymentOpen, setPaymentOpen] = useState(false)
  const [errorText, setErrorText] = useState('')

  useEffect(() => {
    let active = true
    async function load() {
      setLoading(true)
      const { data, error } = await supabase.from('notes').select('*').order('created_at', { ascending: false })
      if (!active) return
      if (error) {
        setErrorText(error.message)
        toast.error('Notes could not be loaded.')
      } else {
        setNotes(((data || []) as Note[]).filter((note) => note.subject.toLowerCase().includes('sanskrit')))
        setErrorText('')
      }
      setLoading(false)
    }
    void load()
    return () => { active = false }
  }, [])

  const subjects = useMemo(() => ['All Sanskrit', ...Array.from(new Set(notes.map((note) => note.subject)))], [notes])
  const filtered = useMemo(() => notes.filter((note) =>
    (subject === 'All Sanskrit' || note.subject === subject) &&
    `${note.title} ${note.subject} ${note.chapter || ''}`.toLowerCase().includes(query.toLowerCase()),
  ), [notes, query, subject])
  const displayName = profile?.full_name?.split(' ')[0] || 'Student'

  return (
    <>
      <Navbar />
      <main className="min-h-[calc(100vh-72px)] bg-slate-50">
        <div className="mx-auto max-w-7xl px-5 py-9 lg:px-8 lg:py-12">
          <div className="flex flex-col justify-between gap-5 md:flex-row md:items-end">
            <div><p className="eyebrow">Your learning space</p><h1 className="font-display text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">Welcome back, {displayName}<span className="text-indigo-600">.</span></h1>
              <div className="mt-3 flex flex-wrap items-center gap-2"><span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-700">{profile?.batch || 'General Batch'}</span>{profile?.is_paid && <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700"><ShieldCheck size={13} /> Verified active student</span>}</div>
            </div>
            <div className="inline-flex items-center gap-2 text-sm text-slate-500"><CalendarDays size={16} /> {new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}</div>
          </div>

          {!profile?.is_paid && <div className="mt-8 flex flex-col gap-4 rounded-2xl border border-amber-200 bg-amber-50 p-5 sm:flex-row sm:items-center sm:justify-between sm:px-6"><div className="flex items-start gap-3"><span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-amber-100 text-amber-700"><Clock3 size={18} /></span><div><h2 className="font-bold text-amber-950">Your account is awaiting payment verification</h2><p className="mt-1 text-sm text-amber-800">Submit your UPI transaction reference to activate access to your study notes.</p>{profile?.payment_ref && <p className="mt-2 font-mono text-xs text-amber-700">Submitted UTR: {profile.payment_ref}</p>}</div></div><button onClick={() => setPaymentOpen(true)} className="shrink-0 rounded-xl bg-amber-600 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-amber-700">Complete fee verification <ChevronRight className="ml-1 inline" size={16} /></button></div>}

          <div className="mt-10 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div><h2 className="font-display text-xl font-bold text-slate-900">Your study notes</h2><p className="mt-1 text-sm text-slate-500">{profile?.is_paid ? 'Pick a chapter and keep your momentum going.' : 'Your notes will appear here once your account is verified.'}</p></div>
            {profile?.is_paid && <label className="relative block w-full sm:max-w-xs"><Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={17} /><input className="form-input !pl-10" placeholder="Search chapters or topics…" value={query} onChange={(event) => setQuery(event.target.value)} /></label>}
          </div>
          {profile?.is_paid && subjects.length > 1 && <div className="mt-5 flex gap-2 overflow-x-auto pb-2">{subjects.map((item) => <button key={item} onClick={() => setSubject(item)} className={`shrink-0 rounded-full px-4 py-2 text-xs font-bold transition ${subject === item ? 'bg-indigo-600 text-white shadow-sm' : 'border border-slate-200 bg-white text-slate-600 hover:border-indigo-200 hover:text-indigo-600'}`}>{item}</button>)}</div>}

          {loading && profile?.is_paid ? <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 6 }, (_, index) => <SkeletonCard key={index} />)}</div> : null}
          {!loading && errorText && <div className="mt-8 rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-700">Could not load notes: {errorText}</div>}
          {!loading && !errorText && profile?.is_paid && filtered.length > 0 && <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{filtered.map((note) => <article key={note.id} className="card group p-5 transition hover:-translate-y-0.5">
            <div className="flex items-start justify-between"><span className={`grid h-11 w-11 place-items-center rounded-xl ${subjectStyles[note.subject] || 'bg-slate-100 text-slate-700'}`}><BookOpenText size={20} /></span><span className="rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-600">{note.chapter ? `Chapter ${note.chapter}` : note.subject}</span></div>
            <p className="mt-5 text-xs font-bold uppercase tracking-wider text-indigo-600">{note.subject}</p><h3 className="mt-1 font-display text-lg font-bold text-slate-900">{note.title}</h3>
            <div className="mt-4 flex items-center justify-between text-xs text-slate-500"><span className="inline-flex items-center gap-1.5"><BookOpen size={14} /> {note.total_pages} pages</span><span>{new Date(note.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</span></div>
            <Link to={`/notes/${note.id}`} className="btn-primary mt-5 w-full !py-2.5">Read notes <ChevronRight size={16} /></Link>
          </article>)}</div>}
          {!loading && !errorText && profile?.is_paid && filtered.length === 0 && <div className="mt-8 rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center"><span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-indigo-50 text-indigo-600"><BookOpenText size={25} /></span><h3 className="mt-4 font-display text-lg font-bold text-slate-900">{query || subject !== 'All Sanskrit' ? 'No matching notes found' : `No notes uploaded for ${profile.batch} yet`}</h3><p className="mt-2 text-sm text-slate-500">Try another search or check back soon for new study material.</p></div>}
          {!profile?.is_paid && <div className="mt-6 rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center"><span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-slate-100 text-slate-500"><LockKeyhole size={23} /></span><h3 className="mt-4 font-display text-lg font-bold text-slate-900">Protected study notes</h3><p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">Once your account is verified, your batch notes will appear here. Your submitted transaction reference is reviewed by the institute.</p></div>}
        </div>
      </main>
      <PaymentModal open={paymentOpen} initialBatch={profile?.payment_batch || profile?.batch} onClose={() => setPaymentOpen(false)} />
    </>
  )
}
