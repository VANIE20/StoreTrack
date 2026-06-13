// ============================================
// STORETRACK - useAuth HOOK
// src/hooks/useAuth.ts
// ============================================
import { useEffect } from 'react'
import { supabase } from '../supabase/client'
import { getCurrentUser } from '../supabase/auth'
import { useAuthStore } from '../store/authStore'

export function useAuth() {
  const { user, isLoading, isAuthenticated, setUser, setLoading, logout, hasRole } =
    useAuthStore()

  useEffect(() => {
    // Get initial session
    getCurrentUser().then((authUser) => {
      setUser(authUser)
    })

    // Listen for auth changes (login, logout, token refresh)
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        if (event === 'SIGNED_OUT' || !session) {
          logout()
          return
        }
        if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') {
          const authUser = await getCurrentUser()
          setUser(authUser)
        }
      }
    )

    return () => subscription.unsubscribe()
  }, [])

  return { user, isLoading, isAuthenticated, hasRole, logout }
}