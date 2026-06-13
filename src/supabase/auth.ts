// ============================================
// STORETRACK - AUTH FUNCTIONS
// src/supabase/auth.ts
// ============================================
import { supabase } from './client'
import type { AuthUser, Profile, Business } from '../types'

// ============================================
// SIGN IN
// ============================================
export async function signIn(
  email: string,
  password: string
): Promise<{ user: AuthUser; error: null } | { user: null; error: string }> {
  try {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    })

    if (error) {
      if (error.message.includes('Invalid login')) {
        return { user: null, error: 'Invalid email or password.' }
      }
      return { user: null, error: error.message }
    }

    if (!data.user) {
      return { user: null, error: 'Login failed. Please try again.' }
    }

    // Fetch profile + business
    const profile = await fetchProfile(data.user.id)
    if (!profile) {
      return { user: null, error: 'Account not set up. Contact your admin.' }
    }

    if (!profile.is_active) {
      await supabase.auth.signOut()
      return { user: null, error: 'Your account is disabled. Contact your admin.' }
    }

    return {
      user: {
        id: data.user.id,
        email: data.user.email!,
        profile,
      },
      error: null,
    }
  } catch (err) {
    return { user: null, error: 'Something went wrong. Please try again.' }
  }
}

// ============================================
// SIGN OUT
// ============================================
export async function signOut(): Promise<void> {
  await supabase.auth.signOut()
}

// ============================================
// REGISTER (Admin creates staff accounts)
// ============================================
export async function registerStaff(
  email: string,
  password: string,
  full_name: string,
  role: 'manager' | 'cashier',
  business_id: string
): Promise<{ success: boolean; error: string | null }> {
  try {
    const { data, error } = await supabase.auth.signUp({
      email: email.trim().toLowerCase(),
      password,
      options: {
        data: { full_name, role, business_id },
      },
    })

    if (error) return { success: false, error: error.message }
    if (!data.user) return { success: false, error: 'Registration failed.' }

    // Create profile
    const { error: profileError } = await supabase.from('profiles').insert({
      id: data.user.id,
      business_id,
      full_name,
      role,
      is_active: true,
    })

    if (profileError) return { success: false, error: profileError.message }

    return { success: true, error: null }
  } catch (err) {
    return { success: false, error: 'Something went wrong.' }
  }
}

// ============================================
// REGISTER ADMIN + CREATE BUSINESS
// ============================================
export async function registerAdmin(
  email: string,
  password: string,
  full_name: string,
  business_name: string,
  business_phone?: string,
  business_address?: string
): Promise<{ success: boolean; error: string | null }> {
  try {
    // Step 1 — Create auth user
    const { data, error } = await supabase.auth.signUp({
      email: email.trim().toLowerCase(),
      password,
    })

    if (error) return { success: false, error: error.message }
    if (!data.user) return { success: false, error: 'Registration failed.' }

    // Step 2 — Sign in immediately so we have a session
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    })

    if (signInError) return { success: false, error: signInError.message }

    // Step 3 — Now create business (we are authenticated)
    const { data: business, error: bizError } = await supabase
      .from('businesses')
      .insert({
        name: business_name,
        phone: business_phone || null,
        address: business_address || null,
      })
      .select()
      .single()

    if (bizError) {
      console.error('Business error:', bizError)
      return { success: false, error: bizError.message }
    }

    // Step 4 — Create profile linked to business
    const { error: profileError } = await supabase
      .from('profiles')
      .insert({
        id: data.user.id,
        business_id: business.id,
        full_name,
        role: 'admin',
        is_active: true,
      })

    if (profileError) {
      console.error('Profile error:', profileError)
      return { success: false, error: profileError.message }
    }

    // Step 5 — Sign out so user goes through normal login
    await supabase.auth.signOut()

    return { success: true, error: null }
  } catch (err) {
    console.error('Register error:', err)
    return { success: false, error: 'Something went wrong.' }
  }
}

// ============================================
// FETCH PROFILE
// ============================================
export async function fetchProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select(`
      *,
      business:businesses(*)
    `)
    .eq('id', userId)
    .single()

  if (error || !data) return null
  return data as Profile
}

// ============================================
// GET CURRENT SESSION
// ============================================
export async function getCurrentUser(): Promise<AuthUser | null> {
  const { data: { session } } = await supabase.auth.getSession()
  if (!session?.user) return null

  const profile = await fetchProfile(session.user.id)
  if (!profile) return null

  return {
    id: session.user.id,
    email: session.user.email!,
    profile,
  }
}

// ============================================
// CHANGE PASSWORD
// ============================================
export async function changePassword(
  newPassword: string
): Promise<{ success: boolean; error: string | null }> {
  const { error } = await supabase.auth.updateUser({ password: newPassword })
  if (error) return { success: false, error: error.message }
  return { success: true, error: null }
}

// ============================================
// RESET PASSWORD EMAIL
// ============================================
export async function sendPasswordReset(
  email: string
): Promise<{ success: boolean; error: string | null }> {
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${window.location.origin}/reset-password`,
  })
  if (error) return { success: false, error: error.message }
  return { success: true, error: null }
}