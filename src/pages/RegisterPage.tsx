import { useEffect, useState } from 'react'
import { ArrowLeft, ArrowRight, BookOpenCheck } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { getSessionToken, supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'
import { getBatchOptions } from '../lib/courseCatalog'

export function RegisterPage() {
  const navigate = useNavigate()
  const { refreshProfile } = useAuth()
  const [batches, setBatches] = useState(getBatchOptions(undefined).map((item) => item.name))
  const [batch, setBatch] = useState(getBatchOptions(undefined)[0]?.name || '')
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  useEffect(() => {
    void supabase.from('portal_settings').select('batches').eq('id', 1).maybeSingle()
      .then(({ data }) => {
        const names = getBatchOptions(data?.batches).map((item) => item.name)
        setBatches(names)
        setBatch((current) => names.includes(current) ? current : names[0] || '')
      })
  }, [])
  async function submit(event: React.FormEvent) {
    event.preventDefault()
    if (!/^[6-9]\d{9}$/.test(phone)) {
      toast.error('Enter a valid 10-digit Indian mobile number.')
      return
    }
    if (password.length < 8) {
      toast.error('Use a password with at least 8 characters.')
      return
    }
    setSubmitting(true)
    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { full_name: name.trim(), phone, batch },
          emailRedirectTo: `${window.location.origin}/login`,
        },
      })
      if (error) {
        toast.error(error.message)
        return
      }
      if (data.session) {
        const { error: claimError } = await supabase.rpc('claim_session', { session_token: getSessionToken() })
        if (claimError) {
          toast.error(`Account created, but the device session could not be activated: ${claimError.message}`)
          return
        }
        await refreshProfile()
        navigate('/dashboard', { replace: true })
        toast.success('Your student account is ready')
      } else {
        toast.success('Account created. Verify your email, then sign in.')
        navigate('/login', { replace: true })
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Account creation failed unexpectedly.')
    } finally {
      setSubmitting(false)
    }
  }
  return (
    <main className="grid min-h-screen bg-white lg:grid-cols-2">
      <section className="flex items-center justify-center px-5 py-10 sm:px-10">
        <div className="w-full max-w-lg"><Link to="/" className="mb-7 inline-flex items-center gap-2 text-sm font-semibold text-slate-500 hover:text-indigo-600"><ArrowLeft size={16} /> Back to home</Link>
          <p className="eyebrow">Join the next batch</p><h1 className="font-display text-3xl font-extrabold tracking-tight text-slate-900">Create your account</h1><p className="mt-2 text-sm text-slate-500">Tell us a little about yourself to get started.</p>
          <form onSubmit={(event) => void submit(event)} className="mt-7 grid gap-4 sm:grid-cols-2">
            <label className="form-label sm:col-span-2">Full name<input className="form-input mt-1.5" autoComplete="name" required maxLength={100} value={name} onChange={(event) => setName(event.target.value)} placeholder="Your name" /></label>
            <label className="form-label">Mobile number<input className="form-input mt-1.5" type="tel" inputMode="numeric" autoComplete="tel-national" required maxLength={10} value={phone} onChange={(event) => setPhone(event.target.value.replace(/\D/g, '').slice(0, 10))} placeholder="10-digit number" /></label>
            <label className="form-label">Learning batch<select className="form-input mt-1.5" value={batch} onChange={(event) => setBatch(event.target.value)}>{batches.map((item) => <option key={item}>{item}</option>)}</select></label>
            <label className="form-label sm:col-span-2">Email address<input className="form-input mt-1.5" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" /></label>
            <label className="form-label sm:col-span-2">Password<input className="form-input mt-1.5" type="password" autoComplete="new-password" minLength={8} required value={password} onChange={(event) => setPassword(event.target.value)} placeholder="At least 8 characters" /></label>
            <button type="submit" disabled={submitting} className="btn-primary mt-2 w-full sm:col-span-2">{submitting ? 'Creating account…' : <>Create student account <ArrowRight size={17} /></>}</button>
          </form>
          <p className="mt-5 text-center text-sm text-slate-500">Already registered? <Link to="/login" className="font-bold text-indigo-600">Sign in</Link></p>
          <p className="mt-6 text-center text-xs text-slate-400">Accounts allow one active device at a time.</p>
        </div>
      </section>
      <aside className="hidden items-center justify-center bg-gradient-to-br from-indigo-700 to-indigo-950 p-14 text-white lg:flex"><div className="max-w-md"><span className="mb-6 grid h-14 w-14 place-items-center rounded-2xl bg-white/15"><BookOpenCheck /></span><h2 className="font-display text-4xl font-extrabold leading-tight">A better study routine starts with clarity.</h2><p className="mt-5 leading-7 text-indigo-100">Join your batch to access clear, chapter-wise notes and make progress at your own pace.</p></div></aside>
    </main>
  )
}
