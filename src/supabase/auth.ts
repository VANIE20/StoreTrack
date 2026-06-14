// ============================================
// STORETRACK - AUTH FUNCTIONS (SECURED)
// src/supabase/auth.ts
// ============================================
import { supabase } from './client'
import { checkRateLimit, getRateLimitReset } from '../lib/validation'
import type { AuthUser, Profile } from '../types'

// ── SIGN IN (with rate limiting) ──────────────────────────────────────────
export async function signIn(
  email: string,
  password: string
): Promise<{ user: AuthUser; error: null } | { user: null; error: string }> {
  try {
    // Client-side rate limit: 5 attempts per minute per email
    const key = `login:${email.toLowerCase()}`
    if (!checkRateLimit(key, 5, 60_000)) {
      const resetAt = new Date(getRateLimitReset(key))
      const secs = Math.ceil((resetAt.getTime() - Date.now()) / 1000)
      return { user: null, error: `Too many login attempts. Try again in ${secs}s.` }
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    })

    if (error) {
      // Generic message — don't reveal whether email exists
      return { user: null, error: 'Invalid email or password.' }
    }

    if (!data.user) return { user: null, error: 'Login failed. Please try again.' }

    const profile = await fetchProfile(data.user.id)
    if (!profile) {
      await supabase.auth.signOut()
      return { user: null, error: 'Account not set up. Contact your admin.' }
    }

    if (!profile.is_active) {
      await supabase.auth.signOut()
      return { user: null, error: 'Your account is disabled. Contact your admin.' }
    }

    return { user: { id: data.user.id, email: data.user.email!, profile }, error: null }
  } catch {
    return { user: null, error: 'Something went wrong. Please try again.' }
  }
}

// ── SIGN OUT ──────────────────────────────────────────────────────────────
export async function signOut(): Promise<void> {
  await supabase.auth.signOut()
}

// ── REGISTER STAFF (called by admin only) ─────────────────────────────────
// Creates the staff account via a secure backend endpoint (/api/create-staff)
// using the Supabase service role key. This works even with public sign-ups
// disabled, and verifies server-side that the caller is an active admin of
// the target business before creating the account.
export async function registerStaff(
  email: string,
  password: string,
  full_name: string,
  role: 'manager' | 'cashier',
  business_id: string
): Promise<{ success: boolean; error: string | null }> {
  try {
    // Validate role on client side — server re-validates too
    if (!['manager', 'cashier'].includes(role)) {
      return { success: false, error: 'Invalid role.' }
    }

    const { data: sessionData } = await supabase.auth.getSession()
    const token = sessionData.session?.access_token
    if (!token) return { success: false, error: 'You must be logged in.' }

    const res = await fetch('/api/create-staff', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        email: email.trim().toLowerCase(),
        password,
        full_name,
        role,
        business_id,
      }),
    })

    const result = await res.json()
    if (!res.ok || !result.success) {
      return { success: false, error: result.error || 'Registration failed.' }
    }

    return { success: true, error: null }
  } catch {
    return { success: false, error: 'Something went wrong.' }
  }
}

// ── REGISTER ADMIN + BUSINESS ─────────────────────────────────────────────
export async function registerAdmin(
  email: string,
  password: string,
  full_name: string,
  business_name: string,
  business_phone?: string,
  business_address?: string
): Promise<{ success: boolean; error: string | null }> {
  try {
    const { data, error } = await supabase.auth.signUp({
      email: email.trim().toLowerCase(),
      password,
    })

    if (error) return { success: false, error: error.message }
    if (!data.user) return { success: false, error: 'Registration failed.' }

    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    })
    if (signInError) return { success: false, error: signInError.message }

    const { data: business, error: bizError } = await supabase
      .from('businesses')
      .insert({ name: business_name, phone: business_phone || null, address: business_address || null })
      .select()
      .single()

    if (bizError) return { success: false, error: bizError.message }

    const { error: profileError } = await supabase.from('profiles').insert({
      id: data.user.id,
      business_id: business.id,
      full_name,
      role: 'admin',
      is_active: true,
    })

    if (profileError) return { success: false, error: profileError.message }

    await supabase.auth.signOut()
    return { success: true, error: null }
  } catch {
    return { success: false, error: 'Something went wrong.' }
  }
}

// ── FETCH PROFILE ─────────────────────────────────────────────────────────
export async function fetchProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select(`*, business:businesses(*)`)
    .eq('id', userId)
    .single()

  if (error || !data) return null
  return data as Profile
}

// ── GET CURRENT SESSION ───────────────────────────────────────────────────
export async function getCurrentUser(): Promise<AuthUser | null> {
  const { data: { session } } = await supabase.auth.getSession()
  if (!session?.user) return null

  // Always re-fetch profile from DB (catches disabled accounts mid-session)
  const profile = await fetchProfile(session.user.id)
  if (!profile) return null
  if (!profile.is_active) {
    await supabase.auth.signOut()
    return null
  }

  return { id: session.user.id, email: session.user.email!, profile }
}

// ── CHANGE PASSWORD ───────────────────────────────────────────────────────
export async function changePassword(
  newPassword: string
): Promise<{ success: boolean; error: string | null }> {
  if (newPassword.length < 8) return { success: false, error: 'Password must be at least 8 characters.' }
  const { error } = await supabase.auth.updateUser({ password: newPassword })
  if (error) return { success: false, error: error.message }
  return { success: true, error: null }
}

// ── RESET PASSWORD EMAIL ──────────────────────────────────────────────────
export async function sendPasswordReset(
  email: string
): Promise<{ success: boolean; error: string | null }> {
  // Rate limit resets
  if (!checkRateLimit(`reset:${email}`, 3, 300_000)) {
    return { success: false, error: 'Too many reset attempts. Wait 5 minutes.' }
  }
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${window.location.origin}/reset-password`,
  })
  // Always return success to not reveal whether email exists
  if (error) console.error('Password reset error:', error.message)
  return { success: true, error: null }
}