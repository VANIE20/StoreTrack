// ============================================
// STORETRACK - EXCEL EXPORT (BACKUP)
// src/backup/excelExport.ts
// ============================================
import * as XLSX from 'xlsx'
import { supabase } from '../supabase/client'
import type { Product } from '../types'

// ── EXPORT PRODUCTS TO EXCEL ──
export async function exportProductsExcel(business_id: string): Promise<{ count: number }> {
  const { data } = await supabase
    .from('products')
    .select(`*, category:categories(name)`)
    .eq('business_id', business_id)
    .order('name')

  const products = (data ?? []) as (Product & { category?: { name: string } })[]

  const rows = products.map(p => ({
    SKU: p.sku,
    Barcode: p.barcode ?? '',
    Name: p.name,
    Category: p.category?.name ?? '',
    Unit: p.unit_type,
    Price: p.price,
    Stock: p.stock_qty,
    'Low Stock Threshold': p.low_stock_threshold,
    Active: p.is_active ? 'Yes' : 'No',
  }))

  const ws = XLSX.utils.json_to_sheet(rows)
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, 'Products')

  // Style the header row (bold)
  const range = XLSX.utils.decode_range(ws['!ref'] ?? 'A1')
  for (let col = range.s.c; col <= range.e.c; col++) {
    const cell = ws[XLSX.utils.encode_cell({ r: 0, c: col })]
    if (cell) {
      cell.s = { font: { bold: true } }
    }
  }

  const today = new Date().toISOString().slice(0, 10)
  XLSX.writeFile(wb, `storetrack-products-${today}.xlsx`)
  return { count: products.length }
}

// ── EXPORT TRANSACTIONS TO EXCEL ──
export async function exportTransactionsExcel(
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
  if (toDate) query = query.lte('created_at', toDate + 'T23:59:59')

  const { data } = await query
  const transactions = data ?? []

  // Summary sheet
  const summaryRows = transactions.map((t: any) => ({
    'Receipt ID': t.receipt_id,
    Date: new Date(t.created_at).toLocaleString('en-PH'),
    Customer: t.customer_name ?? '',
    'Payment Method': t.payment_method,
    'Ref Number': t.ref_number ?? '',
    Subtotal: t.subtotal,
    Discount: t.discount_amount,
    Total: t.total_amount,
    Tendered: t.amount_tendered ?? '',
    Change: t.change_due,
    Status: t.status,
    Notes: t.notes ?? '',
  }))

  // Items sheet
  const itemRows: any[] = []
  for (const t of transactions as any[]) {
    for (const item of (t.items ?? [])) {
      itemRows.push({
        'Receipt ID': t.receipt_id,
        Date: new Date(t.created_at).toLocaleString('en-PH'),
        SKU: item.product_sku,
        Product: item.product_name,
        Unit: item.unit_type,
        Qty: item.qty,
        'Unit Price': item.unit_price,
        Subtotal: item.subtotal,
      })
    }
  }

  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(summaryRows), 'Transactions')
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(itemRows), 'Items')

  const today = new Date().toISOString().slice(0, 10)
  XLSX.writeFile(wb, `storetrack-transactions-${today}.xlsx`)
  return { count: transactions.length }
}
