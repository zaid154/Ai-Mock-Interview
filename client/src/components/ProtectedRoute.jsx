import { Navigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

// Guards signed-in-only pages. Waits for auth to resolve, then redirects to
// /login if there's no user.
export default function ProtectedRoute({ children, allowGuest = false }) {
  const { user, loading, requireEmailVerification, allowGuestInterviews } = useAuth()

  if (loading) return <div className="page-center muted">Loading...</div>
  if (!user) {
    if (allowGuest && allowGuestInterviews) return children
    return <Navigate to="/login" replace />
  }
  if (requireEmailVerification && !user.isEmailVerified && !user.isVerified) {
    return <Navigate to="/verify" state={{ email: user.email }} replace />
  }
  return children
}
