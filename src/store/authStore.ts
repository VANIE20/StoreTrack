// ============================================
// STORETRACK - AUTH STORE (SECURED)
// src/store/authStore.ts
// ============================================
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { AuthUser } from '../types'

interface AuthState {
  user: AuthUser | null
  isLoading: boolean
  isAuthenticated: boolean
  setUser: (user: AuthUser | null) => void
  setLoading: (loading: boolean) => void
  logout: () => void
  hasRole: (roles: string[]) => boolean
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      isLoading: true,
      isAuthenticated: false,

      setUser: (user) => set({ user, isAuthenticated: !!user, isLoading: false }),

      setLoading: (isLoading) => set({ isLoading }),

      logout: () => set({ user: null, isAuthenticated: false, isLoading: false }),

      hasRole: (roles) => {
        const user = get().user
        if (!user) return false
        return roles.includes(user.profile.role)
      },
    }),
    {
      name: 'storetrack-auth',
      // Only persist the minimum — never persist raw tokens or sensitive data
      partialize: (state) => ({
        user: state.user
          ? {
              id: state.user.id,
              email: state.user.email,
              // Persist profile but strip any future sensitive fields
              profile: {
                id: state.user.profile.id,
                business_id: state.user.profile.business_id,
                full_name: state.user.profile.full_name,
                role: state.user.profile.role,
                is_active: state.user.profile.is_active,
                created_at: state.user.profile.created_at,
                updated_at: state.user.profile.updated_at,
                business: state.user.profile.business,
              },
            }
          : null,
        isAuthenticated: state.isAuthenticated,
      }),
    }
  )
)