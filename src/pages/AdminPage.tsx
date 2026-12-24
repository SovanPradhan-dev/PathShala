import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Check, CheckCircle2, FileText, ImagePlus, LoaderCircle, LockKeyhole, Plus, Search, Settings2, ShieldCheck, Trash2, UploadCloud, Users, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { Navbar } from '../components/Navbar'
import { useAuth } from '../contexts/AuthContext'
import { getInstituteName, getTeacherName } from '../lib/portalBrand'
import { supabase } from '../lib/supabase'
import type { BatchOption, Note, PortalSettings, Profile } from '../lib/types'
import { getBatchOptions, SANSKRIT_BATCHES, SANSKRIT_SUBJECTS } from '../lib/courseCatalog'

type Tab = 'students' | 'notes' | 'settings'
const tabs: { id: Tab; label: string; icon: typeof Users }[] = [
  { id: 'students', label: 'Students & approvals', icon: Users },
  { id: 'notes', label: 'Notes library', icon: FileText },
  { id: 'settings', label: 'Portal settings', icon: Settings2 },
]

export function AdminPage() {
  const { profile } = useAuth()
  const [tab, setTab] = useState<Tab>('students')
  const [students, setStudents] = useState<Profile[]>([])
  const [notes, setNotes] = useState<Note[]>([])
  const [settings, setSettings] = useState<PortalSettings | null>(null)
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('All')
  const refreshTimer = useRef<number | null>(null)
  const loadData = useCallback(async () => {
    setLoading(true)
    const [studentResult, noteResult, settingsResult] = await Promise.all([
      supabase.from('profiles').select('*').eq('role', 'student').order('created_at', { ascending: false }),
      supabase.from('notes').select('*').order('created_at', { ascending: false }),
      supabase.from('portal_settings').select('*').eq('id', 1).maybeSingle(),
    ])
    const error = studentResult.error || noteResult.error || settingsResult.error
    if (error) toast.error(`Admin data could not be loaded: ${error.message}`)
    setStudents(((studentResult.data || []) as Profile[]).filter((item) => item.role === 'student' && item.id !== profile?.id))
    setNotes(((noteResult.data || []) as Note[]).filter((note) => note.subject.toLowerCase().includes('sanskrit')))
    setSettings(settingsResult.data as PortalSettings | null)
    setLoading(false)
  }, [profile?.id])
  useEffect(() => { void loadData() }, [loadData])
  useEffect(() => () => { if (refreshTimer.current) window.clearTimeout(refreshTimer.current) }, [])

  const pendingCount = students.filter((student) => !student.is_paid && student.payment_ref).length
  const paidCount = students.filter((student) => student.is_paid).length
  const visibleStudents = useMemo(() => students.filter((student) => {
    if (student.role !== 'student' || student.id === profile?.id) return false
    const needle = search.toLowerCase()
    const matchesText = `${student.full_name} ${student.phone} ${student.payment_ref || ''} ${student.batch} ${student.payment_batch || ''}`.toLowerCase().includes(needle)
    const matchesFilter = filter === 'All' || (filter === 'Pending Approval' ? !student.is_paid && Boolean(student.payment_ref) : filter === 'Paid' ? student.is_paid : !student.is_paid && !student.payment_ref)
    return matchesText && matchesFilter
  }), [students, search, filter])

  async function setPaid(student: Profile, paid: boolean) {
    setStudents((current) => current.map((item) => item.id === student.id ? { ...item, is_paid: paid } : item))
    const changes = paid
      ? { is_paid: true, batch: student.payment_batch || student.batch, payment_batch: null }
      : { is_paid: false }
    const { error } = await supabase.from('profiles').update(changes).eq('id', student.id)
    if (error) {
      setStudents((current) => current.map((item) => item.id === student.id ? { ...item, is_paid: student.is_paid } : item))
      toast.error(`Could not update access: ${error.message}`)
      return
    }
    setStudents((current) => current.map((item) => item.id === student.id ? { ...item, ...changes } : item))
    toast.success(paid ? `Access enabled for ${student.full_name}` : `Access removed for ${student.full_name}`)
  }

  async function resetDevice(student: Profile) {
    const { error } = await supabase.from('profiles').update({ current_session_id: null }).eq('id', student.id)
    if (error) toast.error(`Device session could not be reset: ${error.message}`)
    else {
      setStudents((current) => current.map((item) => item.id === student.id ? { ...item, current_session_id: null } : item))
      toast.success(`Device access reset for ${student.full_name}`)
    }
  }

  async function deleteStudent(student: Profile) {
    if (!window.confirm(`Delete ${student.full_name}'s account and all of their access? This cannot be undone.`)) return
    const { error } = await supabase.rpc('delete_student_account', { target_user_id: student.id })
    if (error) {
      toast.error(`Student could not be deleted: ${error.message}`)
      return
    }
    setStudents((current) => current.filter((item) => item.id !== student.id))
    toast.success(`Student account deleted: ${student.full_name}`)
  }

  return (
    <>
      <Navbar />
      <main className="min-h-[calc(100vh-72px)] bg-slate-50">
        <div className="mx-auto max-w-7xl px-5 py-9 lg:px-8 lg:py-12">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div><p className="eyebrow">Institute workspace</p><h1 className="font-display text-3xl font-extrabold tracking-tight text-slate-900">Command center</h1><p className="mt-2 text-sm text-slate-500">Welcome, {profile?.full_name || 'Admin'} — manage learning access and content.</p></div><span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700"><ShieldCheck size={14} /> Administrator</span></div>
          <div className="mt-7 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              ['Registered students', students.length, Users, 'text-indigo-600 bg-indigo-50'],
              ['Paid students', paidCount, CheckCircle2, 'text-emerald-600 bg-emerald-50'],
              ['Awaiting review', pendingCount, LockKeyhole, 'text-amber-600 bg-amber-50'],
              ['Published notes', notes.length, FileText, 'text-violet-600 bg-violet-50'],
            ].map(([label, count, Icon, color]) => {
              const CardIcon = Icon as typeof Users
              return <button key={String(label)} onClick={() => { if (label === 'Awaiting review') { setTab('students'); setFilter('Pending Approval') } }} className={`card p-4 text-left sm:p-5 ${label === 'Awaiting review' ? 'cursor-pointer hover:border-amber-300' : ''}`}><span className={`grid h-10 w-10 place-items-center rounded-xl ${String(color)}`}><CardIcon size={19} /></span><p className="mt-4 font-display text-2xl font-extrabold text-slate-900">{String(count)}</p><p className="mt-1 text-xs font-medium text-slate-500">{String(label)}</p></button>
            })}
          </div>
          <div className="mt-8 flex gap-1 overflow-x-auto border-b border-slate-200">{tabs.map(({ id, label, icon: Icon }) => <button key={id} onClick={() => setTab(id)} className={`inline-flex shrink-0 items-center gap-2 border-b-2 px-4 py-3 text-sm font-semibold transition ${tab === id ? 'border-indigo-600 text-indigo-700' : 'border-transparent text-slate-500 hover:text-slate-800'}`}><Icon size={16} />{label}</button>)}</div>
          {loading && <div className="flex justify-center py-16"><LoaderCircle className="animate-spin text-indigo-600" /></div>}
          {!loading && tab === 'students' && <section className="pt-6">
            <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between"><label className="relative block w-full lg:max-w-sm"><Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={16} /><input className="form-input !pl-10" placeholder="Search name, phone, UTR…" value={search} onChange={(event) => setSearch(event.target.value)} /></label><div className="flex gap-2 overflow-x-auto">{['All', 'Pending Approval', 'Paid', 'Unpaid'].map((item) => <button key={item} onClick={() => setFilter(item)} className={`shrink-0 rounded-full px-3.5 py-2 text-xs font-bold ${filter === item ? 'bg-indigo-600 text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200'}`}>{item}</button>)}</div></div>
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
              <div className="hidden grid-cols-[1.3fr_1fr_1.2fr_1fr_auto] gap-3 bg-slate-50 px-5 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-400 md:grid"><span>Student</span><span>Batch</span><span>Payment reference</span><span>Access</span><span>Device</span></div>
              {visibleStudents.map((student) => <div key={student.id} className="grid gap-3 border-t border-slate-100 p-4 first:border-t-0 md:grid-cols-[1.3fr_1fr_1.2fr_1fr_auto] md:items-center md:px-5">
                <div><p className="font-semibold text-slate-900">{student.full_name}</p><p className="mt-0.5 text-xs text-slate-500">{student.phone} · {student.email}</p></div><div className="text-sm text-slate-600">{student.batch}{student.payment_batch && student.payment_batch !== student.batch && <p className="mt-1 text-[10px] text-amber-700">Requested: {student.payment_batch}</p>}</div><div className="font-mono text-xs text-slate-600">{student.payment_ref ? `UTR: ${student.payment_ref}` : <span className="font-sans text-slate-400">Not submitted</span>}</div><div><button onClick={() => void setPaid(student, !student.is_paid)} role="switch" aria-checked={student.is_paid} aria-label={`Set ${student.full_name} access`} className={`relative inline-flex h-7 w-[68px] items-center rounded-full px-1 transition ${student.is_paid ? 'bg-emerald-500' : 'bg-slate-300'}`}><span className={`h-5 w-5 rounded-full bg-white shadow transition-transform ${student.is_paid ? 'translate-x-10' : ''}`} /><span className={`absolute text-[9px] font-bold text-white ${student.is_paid ? 'left-2' : 'right-2'}`}>{student.is_paid ? 'PAID' : 'OFF'}</span></button></div><div className="flex items-center gap-1"><button onClick={() => void resetDevice(student)} title="Reset device session" className="rounded-lg p-2 text-slate-500 hover:bg-amber-50 hover:text-amber-700"><LockKeyhole size={16} /></button><button onClick={() => void deleteStudent(student)} title="Delete student account" className="rounded-lg p-2 text-slate-500 hover:bg-rose-50 hover:text-rose-600"><Trash2 size={16} /></button></div>
              </div>)}
              {visibleStudents.length === 0 && <div className="p-10 text-center text-sm text-slate-500">No students match these filters.</div>}
            </div>
          </section>}
          {!loading && tab === 'notes' && <NotesManager notes={notes} batchNames={getBatchOptions(settings?.batches).map((item) => item.name)} onRefresh={() => void loadData()} />}
          {!loading && tab === 'settings' && settings && <SettingsForm settings={settings} onSaved={(next) => setSettings(next)} />}
        </div>
      </main>
    </>
  )
}

function NotesManager({ notes, batchNames, onRefresh }: { notes: Note[]; batchNames: string[]; onRefresh: () => void }) {
  const fileRef = useRef<HTMLInputElement>(null)
  const parseRequest = useRef(0)
  const [file, setFile] = useState<File | null>(null)
  const [pageCount, setPageCount] = useState<number | null>(null)
  const [readingPdf, setReadingPdf] = useState(false)
  const [fileError, setFileError] = useState('')
  const [title, setTitle] = useState('')
  const [chapter, setChapter] = useState('')
  const [subject, setSubject] = useState('Sanskrit')
  const [batch, setBatch] = useState<string>(batchNames[0] || SANSKRIT_BATCHES[0])
  const [busy, setBusy] = useState(false)
  const [deleting, setDeleting] = useState<string | null>(null)
  async function chooseFile(selected: File | null) {
    const requestId = ++parseRequest.current
    setFile(selected)
    setPageCount(null)
    setFileError('')
    if (!selected) {
      setReadingPdf(false)
      return
    }
    if ((selected.type !== 'application/pdf' && !selected.name.toLowerCase().endsWith('.pdf')) || selected.size > 50 * 1024 * 1024) {
      setFile(null)
      setReadingPdf(false)
      setFileError(selected.size > 50 * 1024 * 1024 ? 'PDF files must be 50 MB or smaller.' : 'Choose a PDF file.')
      if (fileRef.current) fileRef.current.value = ''
      return
    }
    setReadingPdf(true)
    try {
      const { PDFDocument } = await import('pdf-lib')
      const pdf = await PDFDocument.load(await selected.arrayBuffer(), { updateMetadata: false })
      if (requestId !== parseRequest.current) return
      const count = pdf.getPageCount()
      if (!count) throw new Error('The PDF contains no pages.')
      if (count > 500) throw new Error('PDFs must contain 500 pages or fewer.')
      setPageCount(count)
    } catch (error) {
      if (requestId !== parseRequest.current) return
      setFile(null)
      setFileError(error instanceof Error ? `Could not read this PDF: ${error.message}` : 'Could not read this PDF.')
      if (fileRef.current) fileRef.current.value = ''
    } finally {
      if (requestId === parseRequest.current) setReadingPdf(false)
    }
  }
  async function upload(event: React.FormEvent) {
    event.preventDefault()
    if (!file || !pageCount) {
      toast.error('Choose a PDF file to upload.')
      return
    }
    setBusy(true)
    const batchFolder = batch.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'batch'
    const path = `${batchFolder}/${crypto.randomUUID()}.pdf`
    let uploadedPath: string | null = null
    try {
      const { error: storageError } = await supabase.storage.from('raw-notes').upload(path, file, { contentType: 'application/pdf', upsert: false })
      if (storageError) {
        toast.error(`PDF upload failed: ${storageError.message}`)
        return
      }
      uploadedPath = path
      const { error: rowError } = await supabase.from('notes').insert({
        title: title.trim(), chapter: chapter.trim() || null, subject, batch,
        storage_path: path, total_pages: pageCount,
      })
      if (rowError) {
        const { error: cleanupError } = await supabase.storage.from('raw-notes').remove([path])
        if (!cleanupError) uploadedPath = null
        toast.error(`Note record could not be created: ${rowError.message}${cleanupError ? ` (orphan cleanup failed: ${cleanupError.message})` : ''}`)
        return
      }
      uploadedPath = null
      setFile(null)
      setPageCount(null)
      setFileError('')
      setTitle('')
      if (fileRef.current) fileRef.current.value = ''
      toast.success('Protected note uploaded')
      onRefresh()
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unexpected upload error.'
      let cleanupMessage = ''
      if (uploadedPath) {
        try {
          const { error: cleanupError } = await supabase.storage.from('raw-notes').remove([uploadedPath])
          if (cleanupError) cleanupMessage = ` (orphan cleanup failed: ${cleanupError.message})`
          else uploadedPath = null
        } catch (cleanupError) {
          cleanupMessage = ` (orphan cleanup failed: ${cleanupError instanceof Error ? cleanupError.message : 'unexpected error'})`
        }
      }
      toast.error(`PDF upload failed: ${message}${cleanupMessage}`)
    } finally {
      setBusy(false)
    }
  }
  async function remove(note: Note) {
    if (!window.confirm(`Delete "${note.title}" and its protected PDF? This cannot be undone.`)) return
    setDeleting(note.id)
    const { error: storageError } = await supabase.storage.from('raw-notes').remove([note.storage_path])
    if (storageError) {
      setDeleting(null)
      toast.error(`PDF could not be deleted: ${storageError.message}`)
      return
    }
    const { error } = await supabase.from('notes').delete().eq('id', note.id)
    setDeleting(null)
    if (error) toast.error(`Note record could not be deleted: ${error.message}`)
    else { toast.success('Note deleted'); onRefresh() }
  }
  return <section className="grid gap-6 pt-6 lg:grid-cols-[.9fr_1.1fr]">
    <form onSubmit={(event) => void upload(event)} className="card p-5 sm:p-6">
      <div className="mb-5"><h2 className="font-display text-lg font-bold text-slate-900">Publish protected notes</h2><p className="mt-1 text-xs text-slate-500">PDFs are stored in the private raw-notes bucket.</p></div>
      <button type="button" onClick={() => fileRef.current?.click()} onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); const dropped = event.dataTransfer.files[0]; if (dropped) void chooseFile(dropped) }} className="flex w-full flex-col items-center rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50 px-5 py-8 text-center transition hover:border-indigo-300 hover:bg-indigo-50/40"><span className="grid h-12 w-12 place-items-center rounded-2xl bg-white text-indigo-600 shadow-sm"><UploadCloud size={22} /></span><span className="mt-3 text-sm font-bold text-slate-800">{readingPdf ? 'Reading PDF page count…' : file?.name || 'Drop your PDF here, or browse'}</span><span className="mt-1 text-xs text-slate-400">PDF only · Up to 50 MB</span></button>
      <input ref={fileRef} type="file" accept="application/pdf,.pdf" className="hidden" onChange={(event) => { void chooseFile(event.target.files?.[0] || null) }} />
      {fileError && <p className="mt-2 text-xs text-rose-600">{fileError}</p>}
      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <label className="form-label sm:col-span-2">Note title<input className="form-input mt-1.5" required value={title} onChange={(event) => setTitle(event.target.value)} placeholder="e.g. Sanskrit Grammar: Sandhi" /></label>
        <label className="form-label">Subject<select className="form-input mt-1.5" value={subject} onChange={(event) => setSubject(event.target.value)}>{SANSKRIT_SUBJECTS.map((item) => <option key={item}>{item}</option>)}</select></label>
        <label className="form-label">Chapter<input className="form-input mt-1.5" value={chapter} onChange={(event) => setChapter(event.target.value)} placeholder="04" /></label>
        <label className="form-label">Target batch<select className="form-input mt-1.5" value={batch} onChange={(event) => setBatch(event.target.value)}>{[...batchNames, 'All'].map((item) => <option key={item}>{item}</option>)}</select></label>
        <label className="form-label">Total pages<input className="form-input mt-1.5" type="number" min="1" value={pageCount ?? ''} readOnly placeholder={readingPdf ? 'Reading PDF…' : 'Detected from PDF'} /></label>
      </div>
      <button disabled={busy || readingPdf || !file || !pageCount} className="btn-primary mt-5 w-full">{busy ? <><LoaderCircle className="animate-spin" size={16} /> Uploading securely…</> : readingPdf ? <><LoaderCircle className="animate-spin" size={16} /> Reading PDF…</> : <><Plus size={16} /> Upload protected PDF</>}</button>
      {busy && <div role="progressbar" aria-label="Uploading protected PDF" className="mt-3 h-1.5 overflow-hidden rounded-full bg-indigo-100"><div className="upload-progress h-full w-1/3 rounded-full bg-indigo-600" /></div>}
    </form>
    <div className="card p-5 sm:p-6"><div className="mb-4 flex items-center justify-between"><div><h2 className="font-display text-lg font-bold text-slate-900">Published notes</h2><p className="mt-1 text-xs text-slate-500">{notes.length} note{notes.length === 1 ? '' : 's'} available</p></div><span className="rounded-xl bg-indigo-50 p-2 text-indigo-600"><FileText size={18} /></span></div>
      <div className="divide-y divide-slate-100">{notes.map((note) => <div key={note.id} className="flex items-center justify-between gap-3 py-4"><div className="min-w-0"><p className="truncate text-sm font-bold text-slate-900">{note.title}</p><p className="mt-1 text-xs text-slate-500">{note.subject} · Chapter {note.chapter || '—'} · {note.batch} · {note.total_pages} pages</p></div><div className="flex shrink-0 items-center gap-1"><Link to={`/notes/${note.id}`} title="Preview as student" className="rounded-lg px-2.5 py-2 text-xs font-bold text-indigo-600 hover:bg-indigo-50">Preview</Link><button onClick={() => void remove(note)} disabled={deleting === note.id} title="Delete note" className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600">{deleting === note.id ? <LoaderCircle className="animate-spin" size={16} /> : <Trash2 size={16} />}</button></div></div>)}
      {!notes.length && <div className="py-12 text-center"><ImagePlus className="mx-auto text-slate-300" /><p className="mt-3 text-sm text-slate-500">No notes published yet.</p></div>}</div>
    </div>
  </section>
}

function SettingsForm({ settings, onSaved }: { settings: PortalSettings; onSaved: (settings: PortalSettings) => void }) {
  const [institute, setInstitute] = useState(getInstituteName(settings.institute_name))
  const [teacher, setTeacher] = useState(getTeacherName(settings.teacher_name))
  const [upi, setUpi] = useState(settings.upi_id)
  const [batches, setBatches] = useState<BatchOption[]>(getBatchOptions(settings.batches))
  const [qr, setQr] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  async function save(event: React.FormEvent) {
    event.preventDefault()
    const cleanBatches = batches
      .map((item) => ({ name: item.name.trim(), fee: Number(item.fee) }))
      .filter((item) => item.name && Number.isFinite(item.fee) && item.fee >= 0)
    if (!cleanBatches.length) {
      toast.error('Add at least one batch.')
      return
    }
    if (new Set(cleanBatches.map((item) => item.name.toLowerCase())).size !== cleanBatches.length) {
      toast.error('Batch names must be unique.')
      return
    }
    setBusy(true)
    let qrUrl = settings.qr_image_url
    if (qr) {
      if (!['image/png', 'image/jpeg', 'image/webp'].includes(qr.type) || qr.size > 5 * 1024 * 1024) {
        setBusy(false)
        toast.error('Choose a PNG, JPEG or WebP QR image up to 5 MB.')
        return
      }
      const path = `payment-qr-${crypto.randomUUID()}`
      const { error: uploadError } = await supabase.storage.from('portal-assets').upload(path, qr, { contentType: qr.type })
      if (uploadError) { setBusy(false); toast.error(`QR upload failed: ${uploadError.message}`); return }
      qrUrl = supabase.storage.from('portal-assets').getPublicUrl(path).data.publicUrl
    }
    const { data, error } = await supabase.from('portal_settings').update({
      institute_name: institute.trim(), teacher_name: teacher.trim(), upi_id: upi.trim(), qr_image_url: qrUrl, batches: cleanBatches,
    }).eq('id', 1).select('*').single()
    setBusy(false)
    if (error) { toast.error(`Settings could not be saved: ${error.message}`); return }
    onSaved(data as PortalSettings)
    setQr(null)
    toast.success('Portal settings saved')
  }
  return <form onSubmit={(event) => void save(event)} className="card mt-6 max-w-2xl p-5 sm:p-7">
    <div className="mb-6"><h2 className="font-display text-lg font-bold text-slate-900">Institute details</h2><p className="mt-1 text-xs text-slate-500">These details are shown in the student enrollment flow.</p></div>
    <div className="grid gap-4 sm:grid-cols-2"><label className="form-label">Institute name<input className="form-input mt-1.5" required value={institute} onChange={(event) => setInstitute(event.target.value)} /></label><label className="form-label">Teacher name<input className="form-input mt-1.5" required value={teacher} onChange={(event) => setTeacher(event.target.value)} /></label><label className="form-label sm:col-span-2">UPI ID<input className="form-input mt-1.5 font-mono" required value={upi} onChange={(event) => setUpi(event.target.value)} placeholder="teacher@upi" /></label>
      <div className="sm:col-span-2">
        <div className="mb-2 flex items-center justify-between"><div><p className="form-label">Sanskrit batches</p><p className="mt-1 text-xs text-slate-500">Batch names and monthly fees shown to students.</p></div><button type="button" onClick={() => setBatches((current) => [...current, { name: '', fee: 0 }])} className="rounded-lg border border-indigo-200 px-3 py-2 text-xs font-bold text-indigo-700 hover:bg-indigo-50">Add batch</button></div>
        <div className="space-y-2">{batches.map((item, index) => <div key={index} className="grid grid-cols-[1fr_140px_auto] items-center gap-2"><input className="form-input" required value={item.name} onChange={(event) => setBatches((current) => current.map((batch, batchIndex) => batchIndex === index ? { ...batch, name: event.target.value } : batch))} placeholder="Batch name" /><input className="form-input" type="number" min="0" step="1" required value={item.fee} onChange={(event) => setBatches((current) => current.map((batch, batchIndex) => batchIndex === index ? { ...batch, fee: Number(event.target.value) } : batch))} placeholder="Fee" /><button type="button" disabled={batches.length === 1} onClick={() => setBatches((current) => current.filter((_, batchIndex) => batchIndex !== index))} className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-40" aria-label={`Remove batch ${index + 1}`}><X size={17} /></button></div>)}</div>
      </div>
      <label className="form-label sm:col-span-2">Payment QR code <span className="mt-1.5 flex cursor-pointer items-center gap-3 rounded-xl border border-slate-200 p-3 text-sm font-medium text-slate-600 hover:border-indigo-300"><ImagePlus size={18} className="text-indigo-600" />{qr?.name || 'Choose a QR image (PNG/JPG/WebP)'}<input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(event) => setQr(event.target.files?.[0] || null)} /></span>{settings.qr_image_url && <span className="mt-2 block text-xs text-emerald-700"><Check size={12} className="mr-1 inline" /> QR code currently configured</span>}</label>
    </div>
    <button disabled={busy} className="btn-primary mt-6">{busy ? 'Saving…' : 'Save settings'}</button>
  </form>
}
