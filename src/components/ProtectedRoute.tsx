import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { LoaderCircle } from 'lucide-react'

export function ProtectedRoute({ admin = false }: { admin?: boolean }) {
  const { user, profile, loading, sessionInvalid } = useAuth()
  if (loading) return <div className="grid min-h-screen place-items-center"><LoaderCircle className="animate-spin text-indigo-600" /></div>
  if (!user) return <Navigate to="/login" replace />
  if (sessionInvalid) return <Navigate to="/login?session=expired" replace />
  if (admin && profile?.role !== 'admin') return <Navigate to="/login?portal=admin" replace />
  return <Outlet />
}
