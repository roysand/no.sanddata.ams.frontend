import { Navigate, Outlet } from 'react-router-dom'
import { ChangePasswordPage } from '../features/auth/ChangePasswordPage'
import { useAuth } from '../features/auth/useAuth'

export function ProtectedRoute() {
  const { isAuthenticated, isLoading, mustChangePassword } = useAuth()

  if (isLoading) return null
  if (!isAuthenticated) return <Navigate to="/login" replace />
  // Spec 025: the API refuses everything else until the user has chosen their own password.
  return mustChangePassword ? <ChangePasswordPage /> : <Outlet />
}
