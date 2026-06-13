// ============================================
// STORETRACK - STAFF SUPABASE FUNCTIONS
// src/supabase/staff.ts
// ============================================
import { supabase } from './client'
import { registerStaff } from './auth'
import type { Profile, Role } from '../types'

// ── GET ALL STAFF FOR A BUSINESS ──
export async function getStaff(business_id: string): Promise<Profile[]> {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('business_id', business_id)
    .order('created_at', { ascending: true })

  if (error) {
    console.error('getStaff error:', error.message)
    return []
  }
  return data as Profile[]
}

// ── CREATE STAFF ACCOUNT ──
export async function createStaff(
  email: string,
  password: string,
  full_name: string,
  role: 'manager' | 'cashier',
  business_id: string
): Promise<{ success: boolean; error: string | null }> {
  return registerStaff(email, password, full_name, role, business_id)
}

// ── UPDATE STAFF PROFILE (name / role) ──
export async function updateStaff(
  id: string,
  updates: { full_name?: string; role?: Role }
): Promise<{ profile: Profile | null; error: string | null }> {
  const { data, error } = await supabase
    .from('profiles')
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select()
    .single()

  if (error) return { profile: null, error: error.message }
  return { profile: data as Profile, error: null }
}

// ── TOGGLE ACTIVE / DISABLE STAFF ──
export async function setStaffActive(
  id: string,
  is_active: boolean
): Promise<{ error: string | null }> {
  const { error } = await supabase
    .from('profiles')
    .update({ is_active, updated_at: new Date().toISOString() })
    .eq('id', id)

  if (error) return { error: error.message }
  return { error: null }
}
