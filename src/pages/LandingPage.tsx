import { motion } from 'framer-motion'
import { ArrowDownRight, ArrowRight, BookOpenCheck, Check, GraduationCap, LockKeyhole, ShieldCheck, Sparkles } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { Navbar } from '../components/Navbar'
import { PaymentModal } from '../components/PaymentModal'
import { DEFAULT_TEACHER_NAME, getTeacherName } from '../lib/portalBrand'
import { supabase } from '../lib/supabase'

const courses = [
  { title: 'Class 10 Board Foundation', description: 'Build strong fundamentals and score with confidence.', tags: ['Mathematics', 'Science', 'English'], notes: '120+ notes', fee: '₹1,499', icon: '10', color: 'bg-indigo-100 text-indigo-700' },
  { title: 'Class 12 Science / Commerce', description: 'Structured revision for your most important year.', tags: ['Physics', 'Chemistry', 'Maths'], notes: '180+ notes', fee: '₹1,999', icon: '12', color: 'bg-emerald-100 text-emerald-700' },
  { title: 'Competitive Crash Course', description: 'Exam-focused concepts, practice and quick revision.', tags: ['JEE', 'NEET', 'Practice'], notes: '90+ notes', fee: '₹2,499', icon: '★', color: 'bg-amber-100 text-amber-700' },
]

export function LandingPage() {
  const [paymentOpen, setPaymentOpen] = useState(false)
  const [chosenBatch, setChosenBatch] = useState<string>()
  const [teacherName, setTeacherName] = useState(DEFAULT_TEACHER_NAME)
  useEffect(() => {
    void supabase.from('portal_settings').select('teacher_name').eq('id', 1).maybeSingle()
      .then(({ data, error }) => {
        if (error) console.error('Unable to load teacher name:', error.message)
        else setTeacherName(getTeacherName(data?.teacher_name))
      })
  }, [])
  function enroll(batch?: string) {
    setChosenBatch(batch)
    setPaymentOpen(true)
  }
  return (
    <>
      <Navbar />
      <main>
        <section className="hero-bg overflow-hidden">
          <div className="mx-auto grid min-h-[610px] max-w-7xl items-center gap-12 px-5 py-16 lg:grid-cols-[1.05fr_.95fr] lg:px-8 lg:py-20">
            <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .55 }}>
              <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-indigo-100 bg-white/80 px-3.5 py-2 text-xs font-semibold text-indigo-700 shadow-sm"><Sparkles size={14} /> Exclusive Digital Study Portal <span className="text-indigo-300">•</span> Batch 2026–27</div>
              <h1 className="max-w-2xl font-display text-4xl font-extrabold leading-[1.1] tracking-[-.045em] text-slate-950 sm:text-5xl lg:text-[60px]">Master every concept with <span className="text-indigo-600">exam-ready notes.</span></h1>
              <p className="mt-6 max-w-xl text-base leading-7 text-slate-600 sm:text-lg">A calmer, clearer way to learn. Get structured notes, carefully organized by subject and chapter, wherever you study.</p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Link to="/login" className="btn-primary justify-center">Access student portal <ArrowRight size={17} /></Link>
                <a href="#courses" className="btn-secondary justify-center">View fees and enrollment <ArrowDownRight size={17} /></a>
              </div>
              <div className="mt-9 flex flex-wrap gap-x-6 gap-y-3 text-sm text-slate-600"><span className="inline-flex items-center gap-2"><ShieldCheck size={17} className="text-emerald-500" /> Verified student access</span><span className="inline-flex items-center gap-2"><BookOpenCheck size={17} className="text-indigo-500" /> Clear, organized notes</span><span className="w-full text-xs text-slate-400">Guided by {teacherName}</span></div>
            </motion.div>
            <motion.div initial={{ opacity: 0, scale: .97 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: .65, delay: .12 }} className="relative mx-auto w-full max-w-[500px]">
              <div className="absolute -left-8 top-12 h-32 w-32 rounded-full bg-indigo-300/30 blur-3xl" /><div className="absolute -right-4 bottom-8 h-40 w-40 rounded-full bg-emerald-200/50 blur-3xl" />
              <div className="relative rotate-1 rounded-[30px] border border-white/90 bg-white/75 p-4 shadow-[0_30px_90px_-40px_rgba(49,46,129,.45)] backdrop-blur-xl sm:p-6">
                <div className="flex items-center justify-between border-b border-slate-100 pb-4"><div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-indigo-600 text-white"><BookOpenCheck size={19} /></span><div><p className="text-sm font-bold text-slate-900">Physics • Chapter 04</p><p className="text-xs text-slate-500">Electrostatics · 18 pages</p></div></div><span className="rounded-lg bg-emerald-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-emerald-700">Verified</span></div>
                <div className="note-preview my-5 rounded-2xl border border-slate-200 p-6 sm:p-8"><div className="mx-auto max-w-[300px]"><p className="text-center text-[10px] font-bold uppercase tracking-[.25em] text-indigo-600">Raju Sir's Pathshala</p><h3 className="mt-4 text-center font-display text-xl font-extrabold text-slate-800">Electric Potential<br />& Capacitance</h3><div className="mx-auto my-5 h-px w-14 bg-indigo-300" /><p className="text-xs leading-6 text-slate-500">The electric potential at a point is the work done per unit charge in bringing a positive test charge from infinity to that point…</p><div className="mt-5 grid grid-cols-2 gap-3"><div className="h-16 rounded-lg bg-indigo-50 p-2"><div className="h-2 w-14 rounded bg-indigo-200" /><div className="mt-2 h-2 w-20 rounded bg-slate-200" /></div><div className="h-16 rounded-lg bg-slate-100 p-2"><div className="h-2 w-14 rounded bg-slate-300" /><div className="mt-2 h-2 w-20 rounded bg-slate-200" /></div></div></div></div>
                <div className="flex items-center justify-between rounded-2xl bg-slate-900 px-4 py-3 text-white"><div className="flex items-center gap-2 text-xs font-semibold"><LockKeyhole size={15} className="text-emerald-400" /> Protected content</div><div className="text-[10px] font-mono text-slate-400">STUDENT • 82••• 194</div></div>
              </div>
              <div className="absolute -right-4 top-[38%] hidden rounded-xl border border-slate-100 bg-white px-4 py-3 shadow-xl sm:block"><div className="flex items-center gap-2 text-xs font-bold text-slate-800"><ShieldCheck size={16} className="text-emerald-500" /> Verified students only</div></div>
            </motion.div>
          </div>
        </section>
        <section id="courses" className="scroll-mt-24 bg-white py-20">
          <div className="mx-auto max-w-7xl px-5 lg:px-8">
            <div className="mb-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div><p className="eyebrow">Learn with a plan</p><h2 className="section-title">Choose your learning path</h2><p className="mt-3 max-w-xl text-slate-500">Focused batches, thoughtfully structured for the goals ahead.</p></div><span className="text-sm font-semibold text-slate-400">2026–27 Admissions open</span></div>
            <div className="grid gap-5 md:grid-cols-3">{courses.map((course, index) => <motion.article key={course.title} initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: index * .08 }} className="card group flex flex-col p-6"><div className="mb-5 flex items-center justify-between"><span className={`grid h-12 w-12 place-items-center rounded-2xl font-display text-lg font-extrabold ${course.color}`}>{course.icon}</span><span className="text-xs font-semibold text-slate-400">{course.notes}</span></div><h3 className="font-display text-lg font-bold text-slate-900">{course.title}</h3><p className="mt-2 min-h-12 text-sm leading-6 text-slate-500">{course.description}</p><div className="mt-4 flex flex-wrap gap-2">{course.tags.map((tag) => <span key={tag} className="rounded-md bg-slate-100 px-2 py-1 text-[11px] font-semibold text-slate-600">{tag}</span>)}</div><div className="mt-6 flex items-end justify-between border-t border-slate-100 pt-5"><div><span className="text-xs text-slate-400">Course fee</span><p className="font-display text-xl font-extrabold text-slate-900">{course.fee}<span className="text-xs font-medium text-slate-400"> / month</span></p></div><button onClick={() => enroll(course.title)} className="btn-secondary !px-3 !py-2 text-xs">Enroll <ArrowRight size={14} /></button></div></motion.article>)}</div>
          </div>
        </section>
        <section id="how-it-works" className="bg-slate-50 py-20">
          <div className="mx-auto max-w-7xl px-5 lg:px-8"><div className="mx-auto mb-12 max-w-xl text-center"><p className="eyebrow">Simple to get started</p><h2 className="section-title">Three steps to focused learning</h2></div>
            <div className="grid gap-6 md:grid-cols-3">{[
              ['01', 'Create your account', 'Register with your name, mobile number and learning batch.'],
              ['02', 'Complete your payment', 'Pay securely via UPI and submit your transaction reference.'],
              ['03', 'Start learning', 'Once verified, your notes are ready in your protected student portal.'],
            ].map(([number, title, copy]) => <div key={number} className="relative rounded-2xl border border-slate-200 bg-white p-6"><span className="font-mono text-sm font-bold text-indigo-600">{number}</span><h3 className="mt-4 font-display text-lg font-bold text-slate-900">{title}</h3><p className="mt-2 text-sm leading-6 text-slate-500">{copy}</p><Check className="absolute right-6 top-6 text-slate-200" size={20} /></div>)}</div>
          </div>
        </section>
        <section className="bg-indigo-700 px-5 py-16 text-center text-white"><GraduationCap className="mx-auto mb-4 text-indigo-200" size={32} /><h2 className="font-display text-2xl font-extrabold sm:text-3xl">Your next breakthrough starts here.</h2><p className="mt-3 text-sm text-indigo-100">Join a batch and make every study session count.</p><button onClick={() => enroll()} className="mt-6 rounded-xl bg-white px-6 py-3 text-sm font-bold text-indigo-700 transition hover:bg-indigo-50">Explore enrollment</button></section>
      </main>
      <footer className="bg-slate-950 px-5 py-8 text-center text-xs text-slate-400">© 2026 Raju Sir's Pathshala · Learn with confidence.</footer>
      <PaymentModal open={paymentOpen} initialBatch={chosenBatch} onClose={() => setPaymentOpen(false)} />
    </>
  )
}
