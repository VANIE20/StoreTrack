// ============================================
// STORETRACK - TRANSACTIONS SUPABASE FUNCTIONS
// src/supabase/transactions.ts
// ============================================
import { supabase } from './client'
import { getCustomerTransactions } from './customers'
import type { Transaction, CheckoutData, DashboardStats, DailySales, TopProduct } from '../types'

// ── GENERATE RECEIPT ID ──
function generateReceiptId(): string {
  const now = new Date()
  const date = now.toISOString().slice(0, 10).replace(/-/g, '')
  const rand = Math.floor(Math.random() * 9000 + 1000)
  return `TXN-${date}-${rand}`
}

// ── CHECKOUT / CREATE TRANSACTION ──
export async function checkout(
  data: CheckoutData,
  business_id: string,
  cashier_id: string
): Promise<{ transaction: Transaction | null; error: string | null }> {
  const receipt_id = generateReceiptId()
  const subtotal = data.tab.items.reduce((s, i) => s + i.subtotal, 0)
  const discount = data.discount_amount ?? 0
  const total = subtotal - discount
  const change = (data.amount_tendered ?? total) - total

  // Create transaction
  const { data: txn, error: txnError } = await supabase
    .from('transactions')
    .insert({
      receipt_id,
      business_id,
      cashier_id,
      customer_id: data.customer_id || null,
      customer_name: data.customer_name || null,
      customer_phone: data.customer_phone || null,
      payment_method: data.payment_method,
      ref_number: data.ref_number || null,
      subtotal,
      discount_amount: discount,
      total_amount: total,
      amount_tendered: data.amount_tendered ?? total,
      change_due: Math.max(0, change),
      status: 'paid',
      synced: true,
      notes: data.notes || null,
    })
    .select()
    .single()

  if (txnError || !txn) return { transaction: null, error: txnError?.message ?? 'Checkout failed' }

  // Insert items
  const items = data.tab.items.map(item => ({
    transaction_id: txn.id,
    product_id: item.product_id,
    product_name: item.product_name,
    product_sku: item.product_sku,
    unit_type: item.unit_type,
    qty: item.qty,
    unit_price: item.unit_price,
    subtotal: item.subtotal,
  }))

  const { error: itemsError } = await supabase.from('transaction_items').insert(items)
  if (itemsError) return { transaction: null, error: itemsError.message }

  // Deduct stock for each item
  for (const item of data.tab.items) {
    const { data: product } = await supabase
      .from('products')
      .select('stock_qty')
      .eq('id', item.product_id)
      .single()

    if (product) {
      const qty_before = product.stock_qty
      const qty_after = Math.max(0, qty_before - item.qty)

      await supabase.from('products').update({ stock_qty: qty_after }).eq('id', item.product_id)
      await supabase.from('inventory_logs').insert({
        business_id,
        product_id: item.product_id,
        type: 'sale',
        qty_before,
        qty_change: -item.qty,
        qty_after,
        performed_by: cashier_id,
        transaction_id: txn.id,
      })
    }
  }

  // ── Update / link customer ──
  if (data.customer_id) {
    // Existing customer selected — bump visit count + total spent
    const { data: cust } = await supabase
      .from('customers')
      .select('visit_count, total_spent')
      .eq('id', data.customer_id)
      .single()

    if (cust) {
      await supabase
        .from('customers')
        .update({
          visit_count: (cust.visit_count ?? 0) + 1,
          total_spent: (cust.total_spent ?? 0) + total,
          updated_at: new Date().toISOString(),
        })
        .eq('id', data.customer_id)
    }
  } else if (data.customer_name) {
    // Free-text name (not linked to an existing customer) — auto-add after 3 purchases
    const pastTxns = await getCustomerTransactions(data.customer_name, business_id)
    if (pastTxns.length + 1 >= 3) {
      const { data: existing } = await supabase
        .from('customers')
        .select('id')
        .eq('business_id', business_id)
        .ilike('name', data.customer_name)
        .maybeSingle()

      if (!existing) {
        await supabase.from('customers').insert({
          business_id,
          name: data.customer_name,
          phone: data.customer_phone || null,
          visit_count: pastTxns.length + 1,
          total_spent: total,
        })
      }
    }
  }

  return { transaction: txn as Transaction, error: null }
}

// ── GET TRANSACTION ──
export async function getTransaction(id: string): Promise<Transaction | null> {
  const { data, error } = await supabase
    .from('transactions')
    .select(`*, items:transaction_items(*)`)
    .eq('id', id)
    .single()

  if (error || !data) return null

  let cashier
  if (data.cashier_id) {
    const { data: profile } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', data.cashier_id)
      .single()
    cashier = profile ?? undefined
  }

  return { ...data, cashier } as Transaction
}

// ── GET TRANSACTIONS LIST ──
export async function getTransactions(
  business_id: string,
  limit = 50,
  offset = 0
): Promise<Transaction[]> {
  const { data, error } = await supabase
    .from('transactions')
    .select('*')
    .eq('business_id', business_id)
    .neq('status', 'voided')
    .order('created_at', { ascending: false })
    .range(offset, offset + limit - 1)

  if (error) {
    console.error('getTransactions error:', error.message, error.details, error.hint)
    return []
  }
  if (!data || data.length === 0) return []

  // Fetch cashier profiles separately (FK points to auth.users, not embeddable via profiles)
  const cashierIds = [...new Set(data.map(t => t.cashier_id).filter(Boolean))]
  const { data: profiles } = await supabase
    .from('profiles')
    .select('id, full_name, role')
    .in('id', cashierIds)

  const profileMap = new Map((profiles ?? []).map(p => [p.id, p]))

  return data.map(t => ({
    ...t,
    cashier: profileMap.get(t.cashier_id) as any,
  })) as Transaction[]
}

// ── VOID TRANSACTION ──
export async function voidTransaction(
  id: string,
  voided_by: string,
  void_reason: string
): Promise<{ error: string | null }> {
  const { error } = await supabase
    .from('transactions')
    .update({
      status: 'voided',
      void_reason,
      voided_by,
      voided_at: new Date().toISOString(),
    })
    .eq('id', id)

  if (error) return { error: error.message }
  return { error: null }
}

// ── DASHBOARD STATS ──
export async function getDashboardStats(business_id: string): Promise<DashboardStats> {
  const now = new Date()
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString()
  const weekStart = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString()
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString()

  const [todayRes, weekRes, monthRes, lowStockRes] = await Promise.all([
    supabase
      .from('transactions')
      .select('total_amount')
      .eq('business_id', business_id)
      .eq('status', 'paid')
      .gte('created_at', todayStart),
    supabase
      .from('transactions')
      .select('total_amount')
      .eq('business_id', business_id)
      .eq('status', 'paid')
      .gte('created_at', weekStart),
    supabase
      .from('transactions')
      .select('total_amount')
      .eq('business_id', business_id)
      .eq('status', 'paid')
      .gte('created_at', monthStart),
    supabase
      .from('products')
      .select('id, stock_qty, low_stock_threshold')
      .eq('business_id', business_id)
      .eq('is_active', true),
  ])

  const today = todayRes.data ?? []
  const week = weekRes.data ?? []
  const month = monthRes.data ?? []
  const products = lowStockRes.data ?? []

  const lowStockCount = products.filter(p => p.stock_qty <= p.low_stock_threshold).length

  return {
    today_revenue: today.reduce((s, t) => s + t.total_amount, 0),
    today_transactions: today.length,
    week_revenue: week.reduce((s, t) => s + t.total_amount, 0),
    month_revenue: month.reduce((s, t) => s + t.total_amount, 0),
    low_stock_count: lowStockCount,
    pending_sync_count: 0,
  }
}

// ── DAILY SALES (last 7 days) ──
export async function getDailySales(business_id: string): Promise<DailySales[]> {
  const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString()

  const { data, error } = await supabase
    .from('transactions')
    .select('total_amount, created_at')
    .eq('business_id', business_id)
    .eq('status', 'paid')
    .gte('created_at', weekAgo)
    .order('created_at')

  if (error || !data) return []

  const byDate: Record<string, { revenue: number; count: number }> = {}
  for (const txn of data) {
    const date = txn.created_at.slice(0, 10)
    if (!byDate[date]) byDate[date] = { revenue: 0, count: 0 }
    byDate[date].revenue += txn.total_amount
    byDate[date].count += 1
  }

  return Object.entries(byDate).map(([date, v]) => ({
    date,
    total_revenue: v.revenue,
    transaction_count: v.count,
    avg_transaction: v.count > 0 ? v.revenue / v.count : 0,
  }))
}

// ── TOP PRODUCTS ──
export async function getTopProducts(business_id: string, limit = 5): Promise<TopProduct[]> {
  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString()

  const { data, error } = await supabase
    .from('transaction_items')
    .select(`
      product_id, product_name, product_sku, qty, subtotal,
      transaction:transactions!inner(business_id, status, created_at)
    `)
    .eq('transaction.business_id', business_id)
    .eq('transaction.status', 'paid')
    .gte('transaction.created_at', monthStart)

  if (error || !data) return []

  const byProduct: Record<string, TopProduct> = {}
  for (const item of data as any[]) {
    if (!byProduct[item.product_id]) {
      byProduct[item.product_id] = {
        product_id: item.product_id,
        product_name: item.product_name,
        product_sku: item.product_sku,
        total_qty_sold: 0,
        total_revenue: 0,
      }
    }
    byProduct[item.product_id].total_qty_sold += item.qty
    byProduct[item.product_id].total_revenue += item.subtotal
  }

  return Object.values(byProduct)
    .sort((a, b) => b.total_revenue - a.total_revenue)
    .slice(0, limit)
}