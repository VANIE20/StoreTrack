// ============================================
// STORETRACK - PROTECTED ROUTE
// src/components/shared/ProtectedRoute.tsx
// ============================================
import { Navigate } from 'react-router-dom'
import { useAuthStore } from '../../store/authStore'
import type { Role } from '../../types'

interface Props {
  children: React.ReactNode
  allowedRoles?: Role[]
}

export default function ProtectedRoute({ children, allowedRoles }: Props) {
  const { user, isLoading, isAuthenticated } = useAuthStore()

  // Show spinner while checking session
  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <svg className="animate-spin w-8 h-8 text-green-600 mx-auto mb-3" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
          </svg>
          <p className="text-gray-500 text-sm">Loading...</p>
        </div>
      </div>
    )
  }

  // Not logged in — go to login
  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace />
  }

  // Wrong role — go to their allowed page
  if (allowedRoles && !allowedRoles.includes(user.profile.role)) {
    if (user.profile.role === 'cashier') {
      return <Navigate to="/pos" replace />
    }
    return <Navigate to="/dashboard" replace />
  }

  return <>{children}</>
}