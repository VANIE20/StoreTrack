// ============================================
// STORETRACK - CREATE STAFF (ADMIN ONLY)
// api/create-staff.ts
//
// Vercel serverless function. Uses the Supabase
// service role key to create staff accounts,
// bypassing the "Allow new users to sign up"
// restriction (which is intentionally OFF).
//
// Required env vars (set in Vercel, NOT prefixed
// with VITE_, server-side only):
//   SUPABASE_URL                (or reuse VITE_SUPABASE_URL value)
//   SUPABASE_SERVICE_ROLE_KEY   (Supabase project settings -> API -> service_role)
// ============================================
import type { VercelRequest, VercelResponse } from '@vercel/node'
import { createClient } from '@supabase/supabase-js'

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY

const VALID_ROLES = ['manager', 'cashier'] as const
type StaffRole = (typeof VALID_ROLES)[number]

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, error: 'Method not allowed.' })
  }

  if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
    return res.status(500).json({ success: false, error: 'Server is not configured.' })
  }

  // ── Parse body ──
  const { email, password, full_name, role, business_id } = req.body || {}

  if (!email || !password || !full_name || !role || !business_id) {
    return res.status(400).json({ success: false, error: 'Missing required fields.' })
  }

  if (!VALID_ROLES.includes(role)) {
    return res.status(400).json({ success: false, error: 'Invalid role.' })
  }

  if (typeof password !== 'string' || password.length < 8) {
    return res.status(400).json({ success: false, error: 'Password must be at least 8 characters.' })
  }

  // ── Verify caller's identity from their access token ──
  const authHeader = req.headers.authorization || ''
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null

  if (!token) {
    return res.status(401).json({ success: false, error: 'Missing authorization token.' })
  }

  // Admin client (service role) - bypasses RLS, used carefully below.
  const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  })

  // Validate the token and get the calling user.
  const { data: callerData, error: callerError } = await admin.auth.getUser(token)
  if (callerError || !callerData.user) {
    console.error('getUser failed:', {
      tokenPrefix: token.slice(0, 20),
      tokenLength: token.length,
      supabaseUrl: SUPABASE_URL,
      serviceKeyPrefix: SERVICE_ROLE_KEY?.slice(0, 15),
      error: callerError,
    })
    return res.status(401).json({ success: false, error: 'Invalid or expired session.' })
  }

  // ── Check caller is an active admin of the target business ──
  const { data: callerProfile, error: profileError } = await admin
    .from('profiles')
    .select('role, business_id, is_active')
    .eq('id', callerData.user.id)
    .single()

  if (profileError || !callerProfile) {
    return res.status(403).json({ success: false, error: 'Profile not found.' })
  }

  if (!callerProfile.is_active) {
    return res.status(403).json({ success: false, error: 'Account is disabled.' })
  }

  if (callerProfile.role !== 'admin') {
    return res.status(403).json({ success: false, error: 'Only admins can add staff.' })
  }

  if (callerProfile.business_id !== business_id) {
    return res.status(403).json({ success: false, error: 'You can only add staff to your own business.' })
  }

  // ── Create the staff auth user ──
  const { data: newUser, error: createError } = await admin.auth.admin.createUser({
    email: String(email).trim().toLowerCase(),
    password,
    email_confirm: true, // skip email verification for admin-created accounts
    user_metadata: { full_name, role, business_id },
  })

  if (createError || !newUser.user) {
    return res.status(400).json({ success: false, error: createError?.message || 'Could not create account.' })
  }

  // ── Create the staff profile ──
  const { error: insertError } = await admin.from('profiles').insert({
    id: newUser.user.id,
    business_id,
    full_name,
    role: role as StaffRole,
    is_active: true,
  })

  if (insertError) {
    // Roll back the auth user if profile creation fails, to avoid orphaned accounts.
    await admin.auth.admin.deleteUser(newUser.user.id)
    return res.status(400).json({ success: false, error: insertError.message })
  }

  return res.status(200).json({ success: true, error: null })
}