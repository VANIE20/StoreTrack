// ============================================
// STORETRACK - INPUT VALIDATION & SANITIZATION
// src/lib/validation.ts
// ============================================
import { z } from 'zod'

// ── Rate limiting (client-side, per tab) ──────────────────────────────────
const attempts: Record<string, { count: number; resetAt: number }> = {}

export function checkRateLimit(key: string, maxAttempts = 5, windowMs = 60_000): boolean {
  const now = Date.now()
  const entry = attempts[key]
  if (!entry || now > entry.resetAt) {
    attempts[key] = { count: 1, resetAt: now + windowMs }
    return true
  }
  if (entry.count >= maxAttempts) return false
  entry.count++
  return true
}

export function getRateLimitReset(key: string): number {
  return attempts[key]?.resetAt ?? 0
}

// ── Sanitize plain text (strip HTML/dangerous chars) ──────────────────────
export function sanitize(value: string): string {
  return value.replace(/<[^>]*>/g, '').replace(/[<>"'`]/g, '').trim()
}

// ── Schemas ───────────────────────────────────────────────────────────────

export const loginSchema = z.object({
  email: z.string().min(1, 'Email is required').email('Enter a valid email address').max(254).transform(v => v.trim().toLowerCase()),
  password: z.string().min(6, 'Password must be at least 6 characters').max(128),
})

export const registerSchema = z.object({
  full_name: z.string().min(2, 'Name must be at least 2 characters').max(100).regex(/^[a-zA-Z\s\-'.]+$/, 'Name contains invalid characters').transform(sanitize),
  business_name: z.string().min(2, 'Business name must be at least 2 characters').max(100).transform(sanitize),
  email: z.string().email('Enter a valid email address').max(254).transform(v => v.trim().toLowerCase()),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128).regex(/[A-Z]/, 'Must have an uppercase letter').regex(/[0-9]/, 'Must have a number'),
  confirmPassword: z.string(),
}).refine(d => d.password === d.confirmPassword, { message: 'Passwords do not match', path: ['confirmPassword'] })

export const productSchema = z.object({
  name: z.string().min(1, 'Product name is required').max(200).transform(sanitize),
  barcode: z.string().max(100).regex(/^[a-zA-Z0-9\-_]*$/, 'Invalid barcode').optional().or(z.literal('')),
  sku: z.string().max(50).regex(/^[a-zA-Z0-9\-_]*$/, 'Invalid SKU').optional().or(z.literal('')),
  price: z.string().min(1, 'Price is required').refine(v => !isNaN(parseFloat(v)) && parseFloat(v) > 0, 'Price must be > 0').refine(v => parseFloat(v) <= 9_999_999, 'Price is too high'),
  stock_qty: z.string().refine(v => !isNaN(parseFloat(v)) && parseFloat(v) >= 0, 'Stock cannot be negative'),
  low_stock_threshold: z.string().refine(v => !isNaN(parseFloat(v)) && parseFloat(v) >= 0, 'Threshold cannot be negative'),
  unit_type: z.enum(['piece', 'kg', 'liter', 'pack', 'gram', 'ml']),
  category_id: z.string().uuid().optional().or(z.literal('')),
})

export const staffSchema = z.object({
  full_name: z.string().min(2).max(100).regex(/^[a-zA-Z\s\-'.]+$/, 'Invalid characters').transform(sanitize),
  email: z.string().email().max(254).transform(v => v.trim().toLowerCase()),
  password: z.string().min(8).max(128).regex(/[A-Z]/, 'Must have uppercase').regex(/[0-9]/, 'Must have number'),
  role: z.enum(['manager', 'cashier']),
})

export const noteSchema = z.string().max(500).transform(sanitize)