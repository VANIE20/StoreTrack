// ============================================
// STORETRACK - CUSTOMERS SUPABASE FUNCTIONS
// src/supabase/customers.ts
// ============================================
import { supabase } from './client'
import type { Customer } from '../types'

// ── GET ALL CUSTOMERS ──
export async function getCustomers(business_id: string): Promise<Customer[]> {
  const { data, error } = await supabase
    .from('customers')
    .select('*')
    .eq('business_id', business_id)
    .order('name')

  if (error) { console.error('getCustomers:', error.message); return [] }
  return data as Customer[]
}

// ── GET SINGLE CUSTOMER ──
export async function getCustomer(id: string): Promise<Customer | null> {
  const { data, error } = await supabase
    .from('customers')
    .select('*')
    .eq('id', id)
    .single()

  if (error) return null
  return data as Customer
}

// ── CREATE CUSTOMER ──
export async function createCustomer(
  business_id: string,
  name: string,
  phone?: string,
  email?: string
): Promise<{ customer: Customer | null; error: string | null }> {
  const { data, error } = await supabase
    .from('customers')
    .insert({ business_id, name, phone: phone || null, email: email || null })
    .select()
    .single()

  if (error) return { customer: null, error: error.message }
  return { customer: data as Customer, error: null }
}

// ── UPDATE CUSTOMER ──
export async function updateCustomer(
  id: string,
  updates: { name?: string; phone?: string; email?: string }
): Promise<{ customer: Customer | null; error: string | null }> {
  const { data, error } = await supabase
    .from('customers')
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select()
    .single()

  if (error) return { customer: null, error: error.message }
  return { customer: data as Customer, error: null }
}

// ── SEARCH CUSTOMERS ──
export async function searchCustomers(
  business_id: string,
  query: string
): Promise<Customer[]> {
  const { data, error } = await supabase
    .from('customers')
    .select('*')
    .eq('business_id', business_id)
    .or(`name.ilike.%${query}%,phone.ilike.%${query}%,email.ilike.%${query}%`)
    .order('name')
    .limit(20)

  if (error) return []
  return data as Customer[]
}

// ── GET CUSTOMER TRANSACTIONS ──
export async function getCustomerTransactions(customer_name: string, business_id: string) {
  const { data, error } = await supabase
    .from('transactions')
    .select('*')
    .eq('business_id', business_id)
    .ilike('customer_name', customer_name)
    .eq('status', 'paid')
    .order('created_at', { ascending: false })
    .limit(20)

  if (error) return []
  return data
}
