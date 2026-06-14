// ============================================
// STORETRACK - INVENTORY SUPABASE FUNCTIONS
// src/supabase/inventory.ts
// ============================================
// Dedicated module for stock adjustments and
// inventory log queries — extracted from the
// inline logic scattered across products.ts and
// transactions.ts so everything inventory-related
// has one authoritative home.
// ============================================
import { supabase } from './client'
import type { InventoryLog, InventoryLogType } from '../types'

// ── ADJUST STOCK ──────────────────────────────────────────────────────────────
// Records an inventory_logs entry and updates products.stock_qty atomically
// via a Supabase RPC (adjust_stock). Falls back to a manual read-modify-write
// if the RPC is not yet deployed (so it works in both environments).

export async function adjustStock(params: {
  product_id: string
  business_id: string
  type: InventoryLogType
  qty_change: number          // positive = stock in, negative = stock out
  performed_by: string
  transaction_id?: string
  note?: string
}): Promise<{ log: InventoryLog | null; error: string | null }> {
  // 1. Try the RPC (defined once in Supabase SQL editor)
  const { data: rpcData, error: rpcError } = await supabase.rpc('adjust_stock', {
    p_product_id:     params.product_id,
    p_business_id:    params.business_id,
    p_type:           params.type,
    p_qty_change:     params.qty_change,
    p_performed_by:   params.performed_by,
    p_transaction_id: params.transaction_id ?? null,
    p_note:           params.note ?? null,
  })

  if (!rpcError && rpcData) {
    return { log: rpcData as InventoryLog, error: null }
  }

  // 2. Fallback: manual read-modify-write (less safe under concurrent writes)
  const { data: product, error: fetchError } = await supabase
    .from('products')
    .select('stock_qty')
    .eq('id', params.product_id)
    .single()

  if (fetchError || !product) {
    return { log: null, error: fetchError?.message ?? 'Product not found' }
  }

  const qty_before = product.stock_qty
  const qty_after  = qty_before + params.qty_change

  const { error: updateError } = await supabase
    .from('products')
    .update({ stock_qty: qty_after, updated_at: new Date().toISOString() })
    .eq('id', params.product_id)

  if (updateError) {
    return { log: null, error: updateError.message }
  }

  const { data: log, error: logError } = await supabase
    .from('inventory_logs')
    .insert({
      business_id:    params.business_id,
      product_id:     params.product_id,
      type:           params.type,
      qty_before,
      qty_change:     params.qty_change,
      qty_after,
      performed_by:   params.performed_by,
      transaction_id: params.transaction_id ?? null,
      note:           params.note ?? null,
    })
    .select()
    .single()

  if (logError) return { log: null, error: logError.message }
  return { log: log as InventoryLog, error: null }
}

// ── GET INVENTORY LOGS ────────────────────────────────────────────────────────

export async function getInventoryLogs(
  business_id: string,
  options?: {
    product_id?: string
    type?: InventoryLogType
    fromDate?: string
    toDate?: string
    limit?: number
  }
): Promise<{ logs: InventoryLog[]; error: string | null }> {
  let query = supabase
    .from('inventory_logs')
    .select(`
      *,
      product:products(id, name, sku),
      performer:profiles(id, full_name)
    `)
    .eq('business_id', business_id)
    .order('created_at', { ascending: false })

  if (options?.product_id) query = query.eq('product_id', options.product_id)
  if (options?.type)       query = query.eq('type', options.type)
  if (options?.fromDate)   query = query.gte('created_at', options.fromDate)
  if (options?.toDate)     query = query.lte('created_at', options.toDate + 'T23:59:59')
  if (options?.limit)      query = query.limit(options.limit)

  const { data, error } = await query

  if (error) return { logs: [], error: error.message }
  return { logs: (data ?? []) as InventoryLog[], error: null }
}

// ── GET CURRENT STOCK FOR A PRODUCT ──────────────────────────────────────────

export async function getStockQty(product_id: string): Promise<number | null> {
  const { data, error } = await supabase
    .from('products')
    .select('stock_qty')
    .eq('id', product_id)
    .single()

  if (error || !data) return null
  return data.stock_qty
}

// ── BULK RESTOCK ──────────────────────────────────────────────────────────────
// Convenience wrapper for restocking multiple products at once (e.g. after a
// supplier delivery). Runs adjustments in parallel.

export async function bulkRestock(
  items: Array<{ product_id: string; qty_change: number; note?: string }>,
  business_id: string,
  performed_by: string
): Promise<{ successCount: number; errors: string[] }> {
  const results = await Promise.allSettled(
    items.map(item =>
      adjustStock({
        product_id:   item.product_id,
        business_id,
        type:         'restock',
        qty_change:   Math.abs(item.qty_change), // always positive for restock
        performed_by,
        note:         item.note,
      })
    )
  )

  let successCount = 0
  const errors: string[] = []

  for (const result of results) {
    if (result.status === 'fulfilled' && !result.value.error) {
      successCount++
    } else {
      const err = result.status === 'rejected'
        ? String(result.reason)
        : result.value.error ?? 'Unknown error'
      errors.push(err)
    }
  }

  return { successCount, errors }
}
