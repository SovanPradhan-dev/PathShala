import { useState } from 'react'
import { ArrowLeft, ArrowRight, BookOpenCheck, ShieldCheck } from 'lucide-react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { useAuth } from '../contexts/AuthContext'

export function LoginPage() {
  const { signIn } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const isAdminPortal = params.get('portal') === 'admin'
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  async function submit(event: React.FormEvent) {
    event.preventDefault()
    setSubmitting(true)
    try {
      const signedInProfile = await signIn(email, password)
      if (isAdminPortal && signedInProfile?.role !== 'admin') {
        toast.error('This account does not have teacher/admin access. Ask the administrator to grant access.')
        return
      }
      toast.success('Welcome back')
      navigate(signedInProfile?.role === 'admin' ? '/teacher/admin' : '/dashboard', { replace: true })
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to sign in')
    } finally {
      setSubmitting(false)
    }
  }
  return (
    <main className="grid min-h-screen bg-white lg:grid-cols-2">
      <section className="flex items-center justify-center px-5 py-12">
        <div className="w-full max-w-md">
          <Link to="/" className="mb-12 inline-flex items-center gap-2 text-sm font-semibold text-slate-500 hover:text-indigo-600"><ArrowLeft size={16} /> Back to home</Link>
          <p className="eyebrow">{isAdminPortal ? 'Teacher / Admin portal' : 'Student portal'}</p><h1 className="font-display text-3xl font-extrabold tracking-tight text-slate-900">Welcome back</h1><p className="mt-2 text-sm text-slate-500">{isAdminPortal ? 'Sign in with an account that has teacher/admin access.' : 'Sign in to pick up where you left off.'}</p>
          {params.get('session') === 'expired' && <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">Your account was signed in on another device. Sign in here to make this your active device.</div>}
          <form onSubmit={(event) => void submit(event)} className="mt-8 space-y-5">
            <label className="form-label">Email address<input type="email" className="form-input mt-2" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" /></label>
            <label className="form-label">Password<input type="password" className="form-input mt-2" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Enter your password" /></label>
            <button type="submit" disabled={submitting} className="btn-primary w-full">{submitting ? 'Signing in…' : <>Sign in to your portal <ArrowRight size={17} /></>}</button>
          </form>
          <p className="mt-6 text-center text-sm text-slate-500">New to Raju Sir's Pathshala? <Link to="/register" className="font-bold text-indigo-600 hover:text-indigo-700">Create an account</Link></p>
          <p className="mt-9 text-center text-xs text-slate-400">One active device per student account · Your study materials are protected.</p>
        </div>
      </section>
      <aside className="relative hidden overflow-hidden bg-indigo-700 p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="absolute -right-32 -top-32 h-96 w-96 rounded-full bg-indigo-500/60 blur-3xl" /><Link to="/" className="relative flex items-center gap-3"><span className="grid h-11 w-11 place-items-center rounded-xl bg-white/15"><BookOpenCheck /></span><span className="font-display font-bold">Raju Sir's Pathshala</span></Link>
        <div className="relative max-w-lg"><div className="mb-5 grid h-12 w-12 place-items-center rounded-2xl bg-white/10"><ShieldCheck size={24} /></div><h2 className="font-display text-4xl font-extrabold leading-tight">A focused space for your next big result.</h2><p className="mt-5 leading-7 text-indigo-100">Well-organized notes, clear learning paths, and a secure portal that keeps your preparation on track.</p><div className="mt-8 flex items-center gap-3 text-sm text-indigo-100"><span className="h-px w-8 bg-indigo-300" /> Learn with confidence, every day.</div></div>
        <p className="relative text-xs text-indigo-200">Academic precision. Protected access.</p>
      </aside>
    </main>
  )
}
