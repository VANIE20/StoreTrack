// ============================================
// STORETRACK - UTILITIES
// src/utils/index.ts
// ============================================

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
    minimumFractionDigits: 2,
  }).format(amount)
}

export function formatDate(iso: string): string {
  return new Intl.DateTimeFormat('en-PH', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(iso))
}

export function formatShortDate(iso: string): string {
  return new Intl.DateTimeFormat('en-PH', {
    month: 'short',
    day: 'numeric',
  }).format(new Date(iso))
}

export function generateSKU(name: string): string {
  const prefix = name.slice(0, 3).toUpperCase().replace(/[^A-Z]/g, 'X')
  const suffix = Math.floor(Math.random() * 9000 + 1000)
  return `${prefix}-${suffix}`
}

export function generateReceiptId(): string {
  const now = new Date()
  const date = now.toISOString().slice(0, 10).replace(/-/g, '')
  const rand = Math.floor(Math.random() * 9000 + 1000)
  return `TXN-${date}-${rand}`
}

export function unitLabel(unit: string): string {
  const map: Record<string, string> = {
    piece: 'pc',
    kg: 'kg',
    liter: 'L',
    pack: 'pk',
    gram: 'g',
    ml: 'ml',
  }
  return map[unit] ?? unit
}
