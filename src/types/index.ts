// ============================================
// STORETRACK - ALL TYPES
// src/types/index.ts
// ============================================

export type Role = 'admin' | 'manager' | 'cashier'

export type UnitType = 'piece' | 'kg' | 'liter' | 'pack' | 'gram' | 'ml'

export type PaymentMethod = 'cash' | 'gcash' | 'maya' | 'bank_transfer' | 'credit'

export type TransactionStatus = 'pending' | 'paid' | 'voided'

export type InventoryLogType = 'sale' | 'restock' | 'correction' | 'void_return'

// ============================================
// AUTH / USER
// ============================================
export interface Business {
  id: string
  name: string
  address?: string
  phone?: string
  logo_url?: string
  created_at: string
  updated_at: string
}

export interface Profile {
  id: string
  business_id: string
  full_name: string
  role: Role
  is_active: boolean
  created_at: string
  updated_at: string
  business?: Business
}

export interface AuthUser {
  id: string
  email: string
  profile: Profile
}

// ============================================
// PRODUCTS
// ============================================
export interface Category {
  id: string
  business_id: string
  name: string
  created_at: string
}

export interface Product {
  id: string
  business_id: string
  category_id?: string
  name: string
  barcode?: string
  sku: string
  unit_type: UnitType
  price: number
  stock_qty: number
  low_stock_threshold: number
  is_active: boolean
  created_at: string
  updated_at: string
  category?: Category
}

export interface ProductFormData {
  name: string
  barcode?: string
  sku?: string
  category_id?: string
  unit_type: UnitType
  price: number
  stock_qty: number
  low_stock_threshold: number
}

// ============================================
// CART / POS
// ============================================
export interface CartItem {
  product_id: string
  product_name: string
  product_sku: string
  unit_type: UnitType
  qty: number
  unit_price: number
  subtotal: number
}

export interface Tab {
  id: string
  customer_name: string
  customer_id?: string
  items: CartItem[]
  created_at: string
}

// ============================================
// TRANSACTIONS
// ============================================
export interface TransactionItem {
  id: string
  transaction_id: string
  product_id?: string
  product_name: string
  product_sku: string
  unit_type: UnitType
  qty: number
  unit_price: number
  subtotal: number
}

export interface Transaction {
  id: string
  receipt_id: string
  business_id: string
  cashier_id: string
  customer_id?: string
  customer_name?: string
  customer_phone?: string
  payment_method: PaymentMethod
  ref_number?: string
  subtotal: number
  discount_amount: number
  total_amount: number
  amount_tendered?: number
  change_due: number
  status: TransactionStatus
  void_reason?: string
  voided_by?: string
  voided_at?: string
  synced: boolean
  notes?: string
  created_at: string
  items?: TransactionItem[]
  cashier?: Profile
}

export interface CheckoutData {
  tab: Tab
  payment_method: PaymentMethod
  ref_number?: string
  customer_id?: string
  customer_name?: string
  customer_phone?: string
  amount_tendered?: number
  discount_amount?: number
  notes?: string
}

// ============================================
// CUSTOMERS
// ============================================
export interface Customer {
  id: string
  business_id: string
  name: string
  phone?: string
  email?: string
  total_spent: number
  visit_count: number
  created_at: string
  updated_at: string
}

// ============================================
// INVENTORY
// ============================================
export interface InventoryLog {
  id: string
  business_id: string
  product_id: string
  type: InventoryLogType
  qty_before: number
  qty_change: number
  qty_after: number
  performed_by: string
  transaction_id?: string
  note?: string
  created_at: string
  product?: Product
  performer?: Profile
}

// ============================================
// REPORTS
// ============================================
export interface DailySales {
  date: string
  total_revenue: number
  transaction_count: number
  avg_transaction: number
}

export interface TopProduct {
  product_id: string
  product_name: string
  product_sku: string
  total_qty_sold: number
  total_revenue: number
}

export interface DashboardStats {
  today_revenue: number
  today_transactions: number
  week_revenue: number
  month_revenue: number
  low_stock_count: number
  pending_sync_count: number
}

// ============================================
// OFFLINE SYNC
// ============================================
export interface PendingTransaction {
  local_id: string
  data: CheckoutData & {
    receipt_id: string
    business_id: string
    cashier_id: string
    created_at: string
  }
  retry_count: number
  created_at: string
}

// ============================================
// BACKUP
// ============================================
export interface BackupLog {
  id: string
  business_id: string
  backup_type: 'csv' | 'excel' | 'usb' | 'google_drive'
  file_name: string
  file_path?: string
  performed_by: string
  status: 'success' | 'failed'
  error_message?: string
  created_at: string
}