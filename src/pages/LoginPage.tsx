import { useState } from 'react'
import { ArrowRight, Eye, EyeOff, Loader2, Lock, Mail, MonitorSmartphone } from 'lucide-react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { useAuth } from '../contexts/AuthContext'
import { AuthLayout, authInputClass } from '../components/AuthLayout'

export function LoginPage() {
  const { signIn } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const isAdminPortal = params.get('portal') === 'admin'
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [capsLockOn, setCapsLockOn] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    setSubmitting(true)
    try {
      const signedInProfile = await signIn(email, password)
      if (isAdminPortal && signedInProfile?.role !== 'admin') {
        toast.error('This account does not have teacher access. Ask the site owner to grant access.')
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
    <AuthLayout
      variant="login"
      eyebrow={isAdminPortal ? 'Teacher portal' : 'Student portal'}
      title="Welcome back"
      subtitle={isAdminPortal ? 'Sign in with the teacher account to manage your institute.' : 'Sign in to continue to your notes and pick up where you left off.'}
      footer={
        <p className="mt-6 text-center text-sm text-slate-500">
          New to Raju Sir's Pathshala?{' '}
          <Link to="/register" className="font-bold text-indigo-600 underline-offset-4 transition hover:text-indigo-800 hover:underline">
            Create an account
          </Link>
        </p>
      }
    >
      {params.get('session') === 'expired' && (
        <div className="mb-6 flex gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-800">
          <MonitorSmartphone size={18} className="mt-0.5 shrink-0" />
          <span>Your account was signed in on another device. Sign in here to make this your active device.</span>
        </div>
      )}

      <form onSubmit={(event) => void submit(event)} className="space-y-5" noValidate={false}>
        <div>
          <label htmlFor="login-email" className="mb-2 block text-sm font-semibold text-slate-700">
            Email address
          </label>
          <div className="relative">
            <Mail size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              id="login-email"
              type="email"
              className={authInputClass}
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@example.com"
            />
          </div>
        </div>

        <div>
          <label htmlFor="login-password" className="mb-2 block text-sm font-semibold text-slate-700">
            Password
          </label>
          <div className="relative">
            <Lock size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              className={`${authInputClass} pr-12`}
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              onKeyUp={(event) => setCapsLockOn(event.getModifierState?.('CapsLock') ?? false)}
              onKeyDown={(event) => setCapsLockOn(event.getModifierState?.('CapsLock') ?? false)}
              placeholder="Enter your password"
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
          {capsLockOn && <p className="mt-2 text-xs font-medium text-amber-600">Caps Lock is on</p>}
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 text-[15px] font-bold text-white shadow-lg shadow-indigo-600/25 transition hover:from-indigo-700 hover:to-violet-700 focus:outline-none focus:ring-4 focus:ring-indigo-500/25 disabled:pointer-events-none disabled:opacity-60"
        >
          {submitting ? (
            <>
              <Loader2 size={18} className="animate-spin" /> Signing in…
            </>
          ) : (
            <>
              Sign in to your portal <ArrowRight size={17} />
            </>
          )}
        </button>
      </form>
    </AuthLayout>
  )
}
