// ============================================
// STORETRACK - CSV EXPORT (BACKUP)
// src/backup/csvExport.ts
// ============================================
import { supabase } from '../supabase/client'
import { formatDate } from '../utils'
import type { Product, Transaction } from '../types'

// ── ESCAPE A CSV FIELD ──
function csvField(value: unknown): string {
  if (value === null || value === undefined) return ''
  const str = String(value)
  if (/[",\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

// ── BUILD CSV STRING FROM ROWS ──
function toCSV(headers: string[], rows: (string | number)[][]): string {
  const lines = [headers.map(csvField).join(',')]
  for (const row of rows) {
    lines.push(row.map(csvField).join(','))
  }
  return lines.join('\n')
}

// ── TRIGGER FILE DOWNLOAD ──
function downloadCSV(filename: string, content: string) {
  const blob = new Blob(['\uFEFF' + content], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

// ── EXPORT PRODUCTS / INVENTORY ──
export async function exportProductsCSV(business_id: string): Promise<{ count: number }> {
  const { data } = await supabase
    .from('products')
    .select(`*, category:categories(name)`)
    .eq('business_id', business_id)
    .order('name')

  const products = (data ?? []) as (Product & { category?: { name: string } })[]

  const csv = toCSV(
    ['SKU', 'Barcode', 'Name', 'Category', 'Unit', 'Price', 'Stock', 'Low Stock Threshold', 'Active'],
    products.map(p => [
      p.sku,
      p.barcode ?? '',
      p.name,
      p.category?.name ?? '',
      p.unit_type,
      p.price,
      p.stock_qty,
      p.low_stock_threshold,
      p.is_active ? 'Yes' : 'No',
    ])
  )

  const today = new Date().toISOString().slice(0, 10)
  downloadCSV(`storetrack-products-${today}.csv`, csv)
  return { count: products.length }
}

// ── EXPORT TRANSACTIONS / SALES ──
export async function exportTransactionsCSV(
  business_id: string,
  fromDate?: string,
  toDate?: string
): Promise<{ count: number }> {
  let query = supabase
    .from('transactions')
    .select(`*, items:transaction_items(*)`)
    .eq('business_id', business_id)
    .order('created_at', { ascending: false })

  if (fromDate) query = query.gte('created_at', fromDate)
  if (toDate) query = query.lte('created_at', toDate)

  const { data } = await query
  const transactions = (data ?? []) as Transaction[]

  // Cashier names
  const cashierIds = [...new Set(transactions.map(t => t.cashier_id).filter(Boolean))]
  const { data: profiles } = await supabase
    .from('profiles')
    .select('id, full_name')
    .in('id', cashierIds.length ? cashierIds : [''])
  const profileMap = new Map((profiles ?? []).map(p => [p.id, p.full_name]))

  // Transaction-level summary
  const txnRows = transactions.map(t => [
    t.receipt_id,
    formatDate(t.created_at),
    profileMap.get(t.cashier_id) ?? '',
    t.customer_name ?? '',
    t.payment_method,
    t.ref_number ?? '',
    t.subtotal,
    t.discount_amount,
    t.total_amount,
    t.status,
  ])

  const csv = toCSV(
    ['Receipt ID', 'Date', 'Cashier', 'Customer', 'Payment Method', 'Ref Number', 'Subtotal', 'Discount', 'Total', 'Status'],
    txnRows
  )

  const today = new Date().toISOString().slice(0, 10)
  downloadCSV(`storetrack-transactions-${today}.csv`, csv)
  return { count: transactions.length }
}

// ── EXPORT TRANSACTION ITEMS (LINE-ITEM DETAIL) ──
export async function exportTransactionItemsCSV(
  business_id: string,
  fromDate?: string,
  toDate?: string
): Promise<{ count: number }> {
  let query = supabase
    .from('transactions')
    .select(`receipt_id, created_at, items:transaction_items(*)`)
    .eq('business_id', business_id)
    .order('created_at', { ascending: false })

  if (fromDate) query = query.gte('created_at', fromDate)
  if (toDate) query = query.lte('created_at', toDate)

  const { data } = await query
  const transactions = (data ?? []) as any[]

  const rows: (string | number)[][] = []
  for (const txn of transactions) {
    for (const item of txn.items ?? []) {
      rows.push([
        txn.receipt_id,
        formatDate(txn.created_at),
        item.product_name,
        item.product_sku,
        item.unit_type,
        item.qty,
        item.unit_price,
        item.subtotal,
      ])
    }
  }

  const csv = toCSV(
    ['Receipt ID', 'Date', 'Product', 'SKU', 'Unit', 'Qty', 'Unit Price', 'Subtotal'],
    rows
  )

  const today = new Date().toISOString().slice(0, 10)
  downloadCSV(`storetrack-sale-items-${today}.csv`, csv)
  return { count: rows.length }
}
