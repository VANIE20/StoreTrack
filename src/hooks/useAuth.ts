// ============================================
// STORETRACK - useAuth HOOK (SECURED)
// src/hooks/useAuth.ts
// ============================================
import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../supabase/client'
import { getCurrentUser } from '../supabase/auth'
import { useAuthStore } from '../store/authStore'

export function useAuth() {
  const { user, isLoading, isAuthenticated, setUser, setLoading, logout, hasRole } = useAuthStore()
  const navigate = useNavigate()

  useEffect(() => {
    setLoading(true)
    getCurrentUser().then((authUser) => {
      setUser(authUser)
      if (!authUser) logout()
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        if (event === 'SIGNED_OUT' || !session) {
          logout()
          // Pass 'logged_out' so login page shows "You've been signed out"
          navigate('/login', { replace: true, state: { reason: 'logged_out' } })
          return
        }
        if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') {
          const authUser = await getCurrentUser()
          if (!authUser) {
            logout()
            // Pass 'session_expired' so login page shows the right banner
            navigate('/login', { replace: true, state: { reason: 'session_expired' } })
            return
          }
          setUser(authUser)
        }
        if (event === 'USER_UPDATED') {
          const authUser = await getCurrentUser()
          setUser(authUser)
        }
      }
    )

    return () => subscription.unsubscribe()
  }, [])

  return { user, isLoading, isAuthenticated, hasRole, logout }
}