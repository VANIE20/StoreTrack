// ============================================
// STORETRACK - USB / LOCAL FOLDER EXPORT
// src/backup/usbExport.ts
// ============================================
// Uses the File System Access API (Chrome / Edge
// 86+, Android Chrome) to let the user pick a
// local folder — including a USB drive — and write
// backup CSVs directly into it.
//
// Falls back to the standard download-link method
// in browsers that don't support showDirectoryPicker
// (Firefox, Safari) so it always works.
// ============================================
import { exportProductsCSV, exportTransactionsCSV, exportTransactionItemsCSV } from './csvExport'

export interface USBExportResult {
  success: boolean
  method: 'directory-picker' | 'download-fallback'
  filesWritten?: string[]
  error?: string
}

// ── Feature detection ─────────────────────────────────────────────────────────

export function supportsDirectoryPicker(): boolean {
  return typeof window !== 'undefined' && 'showDirectoryPicker' in window
}

// ── Core: write a text blob into a FileSystemDirectoryHandle ─────────────────

async function writeTextFile(
  dir: FileSystemDirectoryHandle,
  fileName: string,
  content: string
): Promise<void> {
  const fileHandle = await dir.getFileHandle(fileName, { create: true })
  const writable = await fileHandle.createWritable()
  await writable.write(new Blob(['\uFEFF' + content], { type: 'text/csv;charset=utf-8;' }))
  await writable.close()
}

// ── Build CSV strings without triggering browser downloads ───────────────────
// We re-use the Supabase fetch logic from csvExport but need the raw CSV
// string, not a download. So we duplicate the data-fetch + CSV-build here
// with a shared helper rather than calling the download-trigger versions.

import { supabase } from '../supabase/client'
import { formatDate } from '../utils'
import type { Product, Transaction } from '../types'

function csvField(value: unknown): string {
  if (value === null || value === undefined) return ''
  const str = String(value)
  return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str
}

function toCSV(headers: string[], rows: (string | number)[][]): string {
  return [headers, ...rows].map(r => r.map(csvField).join(',')).join('\n')
}

async function fetchProductsCSV(business_id: string): Promise<{ csv: string; count: number }> {
  const { data } = await supabase
    .from('products')
    .select('*, category:categories(name)')
    .eq('business_id', business_id)
    .order('name')
  const products = (data ?? []) as (Product & { category?: { name: string } })[]
  const csv = toCSV(
    ['SKU', 'Barcode', 'Name', 'Category', 'Unit', 'Price', 'Stock', 'Low Stock Threshold', 'Active'],
    products.map(p => [
      p.sku, p.barcode ?? '', p.name, p.category?.name ?? '',
      p.unit_type, p.price, p.stock_qty, p.low_stock_threshold,
      p.is_active ? 'Yes' : 'No',
    ])
  )
  return { csv, count: products.length }
}

async function fetchTransactionsCSV(business_id: string): Promise<{ csv: string; count: number }> {
  const { data } = await supabase
    .from('transactions')
    .select('*, items:transaction_items(*)')
    .eq('business_id', business_id)
    .order('created_at', { ascending: false })
  const transactions = (data ?? []) as Transaction[]
  const csv = toCSV(
    ['Receipt ID', 'Date', 'Customer', 'Payment', 'Subtotal', 'Discount', 'Total', 'Status'],
    transactions.map(t => [
      t.receipt_id, formatDate(t.created_at), t.customer_name ?? '',
      t.payment_method, t.subtotal, t.discount_amount, t.total_amount, t.status,
    ])
  )
  return { csv, count: transactions.length }
}

async function fetchItemsCSV(business_id: string): Promise<{ csv: string; count: number }> {
  const { data } = await supabase
    .from('transactions')
    .select('receipt_id, created_at, items:transaction_items(*)')
    .eq('business_id', business_id)
    .order('created_at', { ascending: false })
  const transactions = (data ?? []) as any[]
  const rows: (string | number)[][] = []
  for (const txn of transactions) {
    for (const item of txn.items ?? []) {
      rows.push([
        txn.receipt_id, formatDate(txn.created_at),
        item.product_name, item.product_sku, item.unit_type,
        item.qty, item.unit_price, item.subtotal,
      ])
    }
  }
  const csv = toCSV(
    ['Receipt ID', 'Date', 'Product', 'SKU', 'Unit', 'Qty', 'Unit Price', 'Subtotal'],
    rows
  )
  return { csv, count: rows.length }
}

// ── Directory Picker path ─────────────────────────────────────────────────────

async function exportViaDirectoryPicker(business_id: string): Promise<USBExportResult> {
  // Ask the user to pick a destination folder (can be a USB drive)
  let dir: FileSystemDirectoryHandle
  try {
    dir = await (window as any).showDirectoryPicker({
      mode: 'readwrite',
      startIn: 'downloads',
    })
  } catch (err: any) {
    if (err?.name === 'AbortError') {
      return { success: false, method: 'directory-picker', error: 'Cancelled by user.' }
    }
    throw err
  }

  const today = new Date().toISOString().slice(0, 10)

  // Optionally create a sub-folder named by date
  let dest: FileSystemDirectoryHandle
  try {
    dest = await dir.getDirectoryHandle(`storetrack-backup-${today}`, { create: true })
  } catch {
    dest = dir // fallback: write directly to chosen folder
  }

  const [p, t, i] = await Promise.all([
    fetchProductsCSV(business_id),
    fetchTransactionsCSV(business_id),
    fetchItemsCSV(business_id),
  ])

  const files = [
    { name: `products-${today}.csv`, csv: p.csv },
    { name: `transactions-${today}.csv`, csv: t.csv },
    { name: `sale-items-${today}.csv`, csv: i.csv },
  ]

  for (const f of files) {
    await writeTextFile(dest, f.name, f.csv)
  }

  return {
    success: true,
    method: 'directory-picker',
    filesWritten: files.map(f => f.name),
  }
}

// ── Download-link fallback (Firefox / Safari) ─────────────────────────────────

async function exportViaDownload(business_id: string): Promise<USBExportResult> {
  // Fires three sequential browser downloads — user can save to USB manually
  await exportProductsCSV(business_id)
  await exportTransactionsCSV(business_id)
  await exportTransactionItemsCSV(business_id)

  return {
    success: true,
    method: 'download-fallback',
    filesWritten: ['products.csv', 'transactions.csv', 'sale-items.csv'],
  }
}

// ── Main export ───────────────────────────────────────────────────────────────

export async function exportToUSB(business_id: string): Promise<USBExportResult> {
  try {
    if (supportsDirectoryPicker()) {
      return await exportViaDirectoryPicker(business_id)
    }
    return await exportViaDownload(business_id)
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'USB export failed'
    return { success: false, method: 'directory-picker', error: message }
  }
}
