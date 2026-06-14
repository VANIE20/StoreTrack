// ============================================
// STORETRACK - PROTECTED ROUTE (SECURED)
// src/components/shared/ProtectedRoute.tsx
// ============================================
import { Navigate, useLocation } from 'react-router-dom'
import { useAuthStore } from '../../store/authStore'
import type { Role } from '../../types'

interface Props {
  children: React.ReactNode
  allowedRoles?: Role[]
}

export default function ProtectedRoute({ children, allowedRoles }: Props) {
  const { user, isLoading, isAuthenticated } = useAuthStore()
  const location = useLocation()

  // Wait for session verification before rendering anything
  if (isLoading) {
    return (
      <div className="min-h-screen bg-stone-50 dark:bg-surface-alt/60 flex items-center justify-center">
        <div className="text-center">
          <svg className="animate-spin w-8 h-8 text-accent dark:text-accent mx-auto mb-3" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
          </svg>
          <p className="text-primary0 dark:text-tertiary text-sm">Loading…</p>
        </div>
      </div>
    )
  }

  // Not authenticated — redirect to login with session_expired reason
  // so the login page can show the right banner
  if (!isAuthenticated || !user) {
    return (
      <Navigate
        to="/login"
        state={{ from: location, reason: 'session_expired' }}
        replace
      />
    )
  }

  // Account was disabled mid-session
  if (!user.profile.is_active) {
    return (
      <div className="min-h-screen bg-stone-50 dark:bg-surface-alt/60 flex items-center justify-center p-4">
        <div className="bg-white dark:bg-surface-dark rounded-xl border border-default dark:border-default shadow-sm p-8 max-w-sm w-full text-center">
          <div className="w-12 h-12 bg-red-100 dark:bg-red-900/30 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg className="w-6 h-6 text-red-500 dark:text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" />
            </svg>
          </div>
          <h2 className="text-lg font-bold text-primary dark:text-primary mb-2">Account Disabled</h2>
          <p className="text-sm text-primary0 dark:text-tertiary mb-6">Your account has been disabled. Please contact your admin.</p>
          <button
            onClick={() => useAuthStore.getState().logout()}
            className="w-full bg-surface-dark dark:bg-canvas text-white py-2.5 rounded-xl text-sm font-semibold hover:bg-stone-700 dark:hover:bg-stone-300 transition-colors"
          >
            Sign out
          </button>
        </div>
      </div>
    )
  }

  // Wrong role — redirect to the right page for their role
  if (allowedRoles && !allowedRoles.includes(user.profile.role)) {
    if (user.profile.role === 'cashier') return <Navigate to="/pos" replace />
    return <Navigate to="/dashboard" replace />
  }

  return <>{children}</>
}