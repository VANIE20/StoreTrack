// ============================================
// STORETRACK - BUSINESS SUPABASE FUNCTIONS
// src/supabase/business.ts
// ============================================
import { supabase } from './client'
import type { Business } from '../types'

// ── UPDATE STORE SETTINGS ──
export async function updateBusiness(
  id: string,
  updates: { name?: string; address?: string; phone?: string }
): Promise<{ business: Business | null; error: string | null }> {
  const { data, error } = await supabase
    .from('businesses')
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select()
    .single()

  if (error) return { business: null, error: error.message }
  return { business: data as Business, error: null }
}
