// ============================================
// STORETRACK - PDF RECEIPT GENERATOR
// src/components/receipt/pdfReceipt.ts
// ============================================
// Uses jsPDF directly (no html2canvas) for a clean,
// fast, vector receipt PDF that works offline.
// ============================================
import { jsPDF } from 'jspdf'
import { formatCurrency, formatDate } from '../../utils'
import type { Transaction, CartItem } from '../../types'

const PAGE_W = 80        // mm  — standard 80 mm thermal paper
const MARGIN  = 6        // mm  left/right margin
const CONTENT = PAGE_W - MARGIN * 2

const PAYMENT_LABELS: Record<string, string> = {
  cash:          'Cash',
  gcash:         'GCash',
  maya:          'Maya',
  bank_transfer: 'Bank Transfer',
  credit:        'Credit',
}

// ── helpers ──────────────────────────────────────────────────────────────────

function dashes(doc: jsPDF, y: number): number {
  doc.setLineDashPattern([1, 1], 0)
  doc.setDrawColor(200)
  doc.line(MARGIN, y, PAGE_W - MARGIN, y)
  doc.setLineDashPattern([], 0)
  return y + 4
}

function row(
  doc: jsPDF,
  y: number,
  left: string,
  right: string,
  bold = false,
  fontSize = 7.5
): number {
  doc.setFontSize(fontSize)
  doc.setFont('Courier', bold ? 'bold' : 'normal')
  doc.text(left, MARGIN, y)
  doc.text(right, PAGE_W - MARGIN, y, { align: 'right' })
  return y + fontSize * 0.45
}

function center(doc: jsPDF, y: number, text: string, fontSize = 7.5, bold = false): number {
  doc.setFontSize(fontSize)
  doc.setFont('Courier', bold ? 'bold' : 'normal')
  const lines = doc.splitTextToSize(text, CONTENT) as string[]
  lines.forEach(line => {
    doc.text(line, PAGE_W / 2, y, { align: 'center' })
    y += fontSize * 0.45
  })
  return y
}

// ── main export ───────────────────────────────────────────────────────────────

export function generateReceiptPDF(
  transaction: Transaction,
  items: CartItem[],
  storeName: string,
  storeAddress?: string
): void {
  // Estimate height: header + items + footer
  const estimatedHeight = 30 + items.length * 10 + 60
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: [PAGE_W, Math.max(estimatedHeight, 120)],
  })

  doc.setTextColor(30, 30, 30)
  let y = 8

  // ── Store header ──────────────────────────────────────────────────────────
  y = center(doc, y, storeName, 10, true)
  y += 1
  if (storeAddress) {
    y = center(doc, y, storeAddress, 7)
  }
  y += 1
  y = center(doc, y, formatDate(transaction.created_at), 7)
  y += 3

  y = dashes(doc, y)

  // ── Receipt meta ──────────────────────────────────────────────────────────
  y = row(doc, y, 'Receipt', transaction.receipt_id)
  y += 1
  if (transaction.customer_name) {
    y = row(doc, y, 'Customer', transaction.customer_name)
    y += 1
  }

  y = dashes(doc, y)

  // ── Line items ────────────────────────────────────────────────────────────
  for (const item of items) {
    // Product name (may wrap)
    doc.setFontSize(7.5)
    doc.setFont('Courier', 'normal')
    const nameLines = doc.splitTextToSize(item.product_name, CONTENT * 0.65) as string[]
    nameLines.forEach((line, i) => {
      doc.text(line, MARGIN, y + i * 3.4)
    })
    // Price on the same first line
    doc.text(formatCurrency(item.subtotal), PAGE_W - MARGIN, y, { align: 'right' })
    y += nameLines.length * 3.4

    // Qty × unit price
    doc.setFont('Courier', 'normal')
    doc.setFontSize(6.5)
    doc.setTextColor(120)
    doc.text(`  ${item.qty} × ${formatCurrency(item.unit_price)}`, MARGIN, y)
    doc.setTextColor(30, 30, 30)
    y += 3.5
  }

  y += 1
  y = dashes(doc, y)

  // ── Totals ────────────────────────────────────────────────────────────────
  y = row(doc, y, 'Subtotal', formatCurrency(transaction.subtotal))
  y += 1

  if (transaction.discount_amount > 0) {
    doc.setTextColor(22, 163, 74) // green-600
    y = row(doc, y, 'Discount', `-${formatCurrency(transaction.discount_amount)}`)
    doc.setTextColor(30, 30, 30)
    y += 1
  }

  y = row(doc, y, 'TOTAL', formatCurrency(transaction.total_amount), true, 9)
  y += 2

  y = dashes(doc, y)

  // ── Payment ───────────────────────────────────────────────────────────────
  y = row(doc, y, 'Payment', PAYMENT_LABELS[transaction.payment_method] ?? transaction.payment_method)
  y += 1

  if (transaction.payment_method === 'cash') {
    y = row(doc, y, 'Tendered', formatCurrency(transaction.amount_tendered ?? 0))
    y += 1
    y = row(doc, y, 'Change', formatCurrency(transaction.change_due))
    y += 1
  }

  if (transaction.ref_number) {
    y = row(doc, y, 'Ref #', transaction.ref_number)
    y += 1
  }

  y = dashes(doc, y)

  // ── Footer ────────────────────────────────────────────────────────────────
  y += 1
  y = center(doc, y, 'Thank you for your purchase!', 7)
  y += 1
  y = center(doc, y, 'Powered by StoreTrack', 6.5)

  // ── Save ──────────────────────────────────────────────────────────────────
  const filename = `receipt-${transaction.receipt_id}.pdf`
  doc.save(filename)
}
