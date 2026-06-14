// ============================================
// STORETRACK - useAuth HOOK (SECURED)
// src/hooks/useAuth.ts
// ============================================
import { useEffect } from 'react'
import { supabase } from '../supabase/client'
import { getCurrentUser } from '../supabase/auth'
import { useAuthStore } from '../store/authStore'

export function useAuth() {
  const { user, isLoading, isAuthenticated, setUser, logout, hasRole } = useAuthStore()

  useEffect(() => {
    getCurrentUser().then((authUser) => {
      setUser(authUser)
      if (!authUser) logout()
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        if (event === 'SIGNED_OUT' || !session) {
          logout()
          // Navigation is handled by ProtectedRoute — no useNavigate needed here
          return
        }
        if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') {
          const authUser = await getCurrentUser()
          if (!authUser) {
            logout()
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