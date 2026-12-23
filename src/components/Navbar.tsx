import { Menu, X, BookOpen, LogOut, UserRound } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { DEFAULT_INSTITUTE_NAME, getInstituteName } from '../lib/portalBrand'
import { supabase } from '../lib/supabase'

export function Navbar() {
  const [open, setOpen] = useState(false)
  const [instituteName, setInstituteName] = useState(DEFAULT_INSTITUTE_NAME)
  const { user, profile, signOut } = useAuth()
  useEffect(() => {
    void supabase.from('portal_settings').select('institute_name').eq('id', 1).maybeSingle()
      .then(({ data, error }) => {
        if (error) console.error('Unable to load institute name:', error.message)
        else setInstituteName(getInstituteName(data?.institute_name))
      })
  }, [])
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/80 backdrop-blur-xl">
      <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between px-5 lg:px-8">
        <Link to="/" className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-indigo-600 text-white shadow-lg shadow-indigo-200"><BookOpen size={20} /></span>
          <span className="max-w-[200px]"><span className="block truncate font-display text-sm font-extrabold tracking-tight text-slate-900">{instituteName}</span><span className="block text-[10px] font-semibold uppercase tracking-[.18em] text-slate-400">{profile?.role === 'admin' ? 'Admin portal' : 'Student portal'}</span></span>
        </Link>
        <nav className="hidden items-center gap-8 md:flex">
          <a className="text-sm font-medium text-slate-600 hover:text-indigo-600" href="/#courses">Courses</a>
          <a className="text-sm font-medium text-slate-600 hover:text-indigo-600" href="/#how-it-works">How it works</a>
          {user ? <Link className="text-sm font-semibold text-slate-700 hover:text-indigo-600" to={profile?.role === 'admin' ? '/teacher/admin' : '/dashboard'}>My portal</Link> : <Link className="text-sm font-semibold text-slate-700 hover:text-indigo-600" to="/login">Student login</Link>}
          <Link className="text-sm font-semibold text-slate-700 hover:text-indigo-600" to={user ? '/teacher/admin' : '/login?portal=admin'}>Teacher / Admin</Link>
          {user ? <button className="btn-secondary !px-4 !py-2" onClick={() => void signOut()}><LogOut size={15} /> Sign out</button> : <a className="btn-primary !px-4 !py-2" href="/#courses">Enroll now</a>}
        </nav>
        <button className="rounded-lg p-2 text-slate-700 md:hidden" onClick={() => setOpen(!open)} aria-label="Toggle menu">{open ? <X /> : <Menu />}</button>
      </div>
      {open && <div className="border-t border-slate-100 bg-white px-5 py-4 shadow-lg md:hidden">
        <div className="grid gap-3 text-sm font-semibold text-slate-700">
          <a href="/#courses" onClick={() => setOpen(false)}>Courses</a><a href="/#how-it-works" onClick={() => setOpen(false)}>How it works</a>
          {user ? <Link to={profile?.role === 'admin' ? '/teacher/admin' : '/dashboard'} onClick={() => setOpen(false)}><UserRound className="mr-2 inline" size={16} />My portal</Link> : <Link to="/login" onClick={() => setOpen(false)}>Student login</Link>}
          <Link to={user ? '/teacher/admin' : '/login?portal=admin'} onClick={() => setOpen(false)}>Teacher / Admin</Link>
        </div>
      </div>}
    </header>
  )
}
