import { useEffect, useState, type ReactNode } from 'react'
import { ArrowLeft, BookOpenCheck, Check, Lock, ShieldCheck } from 'lucide-react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { getInstituteName, getTeacherName } from '../lib/portalBrand'

export const authInputClass =
  'w-full rounded-xl border border-slate-200 bg-white py-3 pl-11 pr-4 text-[15px] text-slate-900 shadow-[inset_0_1px_2px_rgba(15,23,42,0.04)] outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/15'

export const authSelectClass =
  'w-full appearance-none rounded-xl border border-slate-200 bg-white py-3 pl-11 pr-10 text-[15px] text-slate-900 shadow-[inset_0_1px_2px_rgba(15,23,42,0.04)] outline-none transition hover:border-slate-300 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/15'

type AuthLayoutProps = {
  variant: 'login' | 'register'
  eyebrow: string
  title: string
  subtitle: string
  children: ReactNode
  footer: ReactNode
}

const PANEL_COPY = {
  login: {
    headline: 'Your preparation deserves a calm, secure space.',
    points: [
      'Watermarked notes, visible only to your account',
      'Batch-wise access for verified paid students',
      'One active device — your notes stay protected',
    ],
  },
  register: {
    headline: 'Join your batch and study the right way.',
    points: [
      'Chapter-wise notes curated by your teacher',
      'Pick your batch during sign-up — access is instant',
      'Free account · verify your email to activate',
    ],
  },
} as const

export function AuthLayout({ variant, eyebrow, title, subtitle, children, footer }: AuthLayoutProps) {
  const [instituteName, setInstituteName] = useState(getInstituteName())
  const [teacherName, setTeacherName] = useState(getTeacherName())
  const copy = PANEL_COPY[variant]

  useEffect(() => {
    let active = true
    void supabase
      .from('portal_settings')
      .select('institute_name, teacher_name')
      .eq('id', 1)
      .maybeSingle()
      .then(({ data }) => {
        if (!active) return
        setInstituteName(getInstituteName(data?.institute_name))
        setTeacherName(getTeacherName(data?.teacher_name))
      })
    return () => {
      active = false
    }
  }, [])

  return (
    <main className="grid min-h-screen bg-slate-50 lg:grid-cols-[1.05fr_1fr]">
      {/* Form side */}
      <section className="relative flex flex-col overflow-hidden">
        <div className="pointer-events-none absolute -left-40 -top-40 h-96 w-96 rounded-full bg-indigo-100/70 blur-3xl" aria-hidden="true" />
        <div className="pointer-events-none absolute -bottom-48 -right-32 h-[28rem] w-[28rem] rounded-full bg-violet-100/60 blur-3xl" aria-hidden="true" />

        <header className="relative flex items-center justify-between gap-4 px-5 pt-6 sm:px-8">
          <Link to="/" className="flex min-w-0 items-center gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-lg shadow-indigo-600/25">
              <BookOpenCheck size={20} />
            </span>
            <span className="truncate font-display text-[15px] font-bold tracking-tight text-slate-900">{instituteName}</span>
          </Link>
          <Link
            to="/"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-slate-200 bg-white/80 px-3.5 py-2 text-[13px] font-semibold text-slate-600 shadow-sm backdrop-blur transition hover:border-indigo-200 hover:text-indigo-700"
          >
            <ArrowLeft size={15} /> Back to home
          </Link>
        </header>

        <div className="relative flex flex-1 items-center justify-center px-4 py-10 sm:px-8">
          <div className="w-full max-w-md rounded-3xl border border-white bg-white/90 p-6 shadow-[0_24px_60px_-24px_rgba(49,46,129,0.25)] backdrop-blur sm:p-9">
            <span className="inline-flex items-center gap-2 rounded-full bg-indigo-50 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.14em] text-indigo-700">
              <span className="h-1.5 w-1.5 rounded-full bg-indigo-500" />
              {eyebrow}
            </span>
            <h1 className="mt-4 font-display text-[1.75rem] font-extrabold leading-tight tracking-tight text-slate-900">{title}</h1>
            <p className="mt-2 text-sm leading-6 text-slate-500">{subtitle}</p>
            <div className="mt-7">{children}</div>
            {footer}
            <p className="mt-7 flex items-center justify-center gap-1.5 border-t border-slate-100 pt-5 text-center text-xs text-slate-400">
              <ShieldCheck size={14} className="shrink-0 text-emerald-500" />
              Protected notes · One active device per account
            </p>
          </div>
        </div>
      </section>

      {/* Brand side */}
      <aside className="relative hidden overflow-hidden bg-gradient-to-br from-indigo-800 via-indigo-700 to-violet-900 text-white lg:flex lg:flex-col lg:justify-between lg:p-12 xl:p-16">
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.14]"
          style={{ backgroundImage: 'radial-gradient(rgba(255,255,255,0.9) 1px, transparent 1px)', backgroundSize: '26px 26px' }}
          aria-hidden="true"
        />
        <div className="pointer-events-none absolute -right-32 -top-32 h-[26rem] w-[26rem] rounded-full bg-violet-500/30 blur-3xl" aria-hidden="true" />
        <div className="pointer-events-none absolute -bottom-40 -left-24 h-96 w-96 rounded-full bg-indigo-400/25 blur-3xl" aria-hidden="true" />

        <div className="relative flex items-center gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-xl bg-white/15 shadow-inner backdrop-blur">
            <BookOpenCheck size={22} />
          </span>
          <span className="font-display text-lg font-bold tracking-tight">{instituteName}</span>
        </div>

        <div className="relative mx-auto w-full max-w-lg">
          <h2 className="font-display text-4xl font-extrabold leading-[1.15] tracking-tight xl:text-[2.75rem]">{copy.headline}</h2>
          <ul className="mt-7 space-y-3.5">
            {copy.points.map((point) => (
              <li key={point} className="flex items-start gap-3 text-[15px] leading-6 text-indigo-100">
                <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-emerald-400/90 text-indigo-950">
                  <Check size={13} strokeWidth={3.5} />
                </span>
                {point}
              </li>
            ))}
          </ul>

          {/* Mock protected-note preview */}
          <div className="mt-10 rotate-[-1.5deg] rounded-2xl border border-white/20 bg-white/10 p-5 shadow-2xl backdrop-blur-md">
            <div className="flex items-center justify-between">
              <span className="rounded-full bg-white/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-indigo-100">Sanskrit · Chapter preview</span>
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-200"><Lock size={12} /> Protected</span>
            </div>
            <div className="relative mt-4 overflow-hidden rounded-xl bg-white p-4">
              <div className="space-y-2.5" aria-hidden="true">
                <div className="h-2.5 w-3/4 rounded bg-slate-200" />
                <div className="h-2.5 w-full rounded bg-slate-100" />
                <div className="h-2.5 w-5/6 rounded bg-slate-100" />
                <div className="h-2.5 w-2/3 rounded bg-slate-200" />
              </div>
              <span className="pointer-events-none absolute inset-0 grid rotate-[-18deg] place-items-center text-center text-sm font-bold tracking-wide text-slate-400/60">
                {teacherName} · Watermarked preview
              </span>
            </div>
          </div>
        </div>

        <p className="relative text-sm text-indigo-200">
          Taught by <span className="font-semibold text-white">{teacherName}</span> · Academic precision. Protected access.
        </p>
      </aside>
    </main>
  )
}
