import { Navigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

// Guards admin-only pages. Redirects guests to /login and normal users to /dashboard.
export default function AdminRoute({ children }) {
  const { user, loading } = useAuth()

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center p-8 text-xs font-mono text-slate-400">
        Checking permissions...
      </div>
    )
  }

  if (!user) return <Navigate to="/login" replace />
  if (user.role !== 'admin') return <Navigate to="/dashboard" replace />
  return children
}
