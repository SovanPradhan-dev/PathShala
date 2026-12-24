import { useEffect, useState } from 'react'
import { ArrowRight, Check, ChevronDown, Eye, EyeOff, GraduationCap, Loader2, Lock, Mail, Phone, User } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { getSessionToken, supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'
import { getBatchOptions } from '../lib/courseCatalog'
import { AuthLayout, authInputClass, authSelectClass } from '../components/AuthLayout'

function passwordStrength(password: string): { score: number; label: string } {
  if (!password) return { score: 0, label: '' }
  let score = 0
  if (password.length >= 8) score += 1
  if (password.length >= 12) score += 1
  if (/\d/.test(password) && /[a-zA-Z]/.test(password)) score += 1
  if (/[^A-Za-z0-9]/.test(password) || (/[a-z]/.test(password) && /[A-Z]/.test(password))) score += 1
  const labels = ['', 'Weak', 'Fair', 'Good', 'Strong']
  return { score, label: labels[score] }
}

const STRENGTH_BAR = ['bg-slate-200', 'bg-rose-500', 'bg-amber-500', 'bg-sky-500', 'bg-emerald-500']

export function RegisterPage() {
  const navigate = useNavigate()
  const { refreshProfile } = useAuth()
  const [batches, setBatches] = useState(getBatchOptions(undefined).map((item) => item.name))
  const [batch, setBatch] = useState(getBatchOptions(undefined)[0]?.name || '')
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  const phoneValid = /^[6-9]\d{9}$/.test(phone)
  const strength = passwordStrength(password)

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
    <AuthLayout
      variant="register"
      eyebrow="Join the next batch"
      title="Create your account"
      subtitle="Tell us a little about yourself — it takes less than a minute."
      footer={
        <p className="mt-6 text-center text-sm text-slate-500">
          Already registered?{' '}
          <Link to="/login" className="font-bold text-indigo-600 underline-offset-4 transition hover:text-indigo-800 hover:underline">
            Sign in
          </Link>
        </p>
      }
    >
      <form onSubmit={(event) => void submit(event)} className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label htmlFor="register-name" className="mb-2 block text-sm font-semibold text-slate-700">
            Full name
          </label>
          <div className="relative">
            <User size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              id="register-name"
              className={authInputClass}
              autoComplete="name"
              required
              maxLength={100}
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Your name"
            />
          </div>
        </div>

        <div>
          <label htmlFor="register-phone" className="mb-2 block text-sm font-semibold text-slate-700">
            Mobile number
          </label>
          <div className="relative">
            <Phone size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              id="register-phone"
              className={authInputClass}
              type="tel"
              inputMode="numeric"
              autoComplete="tel-national"
              required
              maxLength={10}
              value={phone}
              onChange={(event) => setPhone(event.target.value.replace(/\D/g, '').slice(0, 10))}
              placeholder="10-digit number"
            />
          </div>
          {phone.length > 0 &&
            (phoneValid ? (
              <p className="mt-2 flex items-center gap-1 text-xs font-medium text-emerald-600">
                <Check size={13} strokeWidth={3} /> Valid mobile number
              </p>
            ) : (
              <p className="mt-2 text-xs text-slate-400">Enter a 10-digit Indian mobile number</p>
            ))}
        </div>

        <div>
          <label htmlFor="register-batch" className="mb-2 block text-sm font-semibold text-slate-700">
            Learning batch
          </label>
          <div className="relative">
            <GraduationCap size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <select id="register-batch" className={authSelectClass} value={batch} onChange={(event) => setBatch(event.target.value)}>
              {batches.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
            <ChevronDown size={17} className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          </div>
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="register-email" className="mb-2 block text-sm font-semibold text-slate-700">
            Email address
          </label>
          <div className="relative">
            <Mail size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              id="register-email"
              className={authInputClass}
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@example.com"
            />
          </div>
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="register-password" className="mb-2 block text-sm font-semibold text-slate-700">
            Password
          </label>
          <div className="relative">
            <Lock size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              id="register-password"
              className={`${authInputClass} pr-12`}
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              minLength={8}
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="At least 8 characters"
            />
            <button
              type="button"
              onClick={() => setShowPassword((current) => !current)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-2 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
            >
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
          {password.length > 0 && (
            <div className="mt-2.5">
              <div className="flex gap-1.5" aria-hidden="true">
                {[1, 2, 3, 4].map((step) => (
                  <span
                    key={step}
                    className={`h-1.5 flex-1 rounded-full transition-colors ${step <= strength.score ? STRENGTH_BAR[strength.score] : 'bg-slate-200'}`}
                  />
                ))}
              </div>
              <p className="mt-1.5 text-xs font-medium text-slate-500">
                {strength.label} password{password.length < 8 ? ' · use at least 8 characters' : ''}
              </p>
            </div>
          )}
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="mt-1 inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 text-[15px] font-bold text-white shadow-lg shadow-indigo-600/25 transition hover:from-indigo-700 hover:to-violet-700 focus:outline-none focus:ring-4 focus:ring-indigo-500/25 disabled:pointer-events-none disabled:opacity-60 sm:col-span-2"
        >
          {submitting ? (
            <>
              <Loader2 size={18} className="animate-spin" /> Creating account…
            </>
          ) : (
            <>
              Create student account <ArrowRight size={17} />
            </>
          )}
        </button>
      </form>
    </AuthLayout>
  )
}
