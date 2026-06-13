// ============================================
// STORETRACK - PRODUCTS SUPABASE FUNCTIONS
// src/supabase/products.ts
// ============================================
import { supabase } from './client'
import type { Product, Category, ProductFormData } from '../types'

// ── FETCH ALL PRODUCTS ──
export async function getProducts(business_id: string): Promise<Product[]> {
  const { data, error } = await supabase
    .from('products')
    .select(`*, category:categories(*)`)
    .eq('business_id', business_id)
    .eq('is_active', true)
    .order('name')

  if (error) { console.error(error); return [] }
  return data as Product[]
}

// ── FETCH SINGLE PRODUCT ──
export async function getProduct(id: string): Promise<Product | null> {
  const { data, error } = await supabase
    .from('products')
    .select(`*, category:categories(*)`)
    .eq('id', id)
    .single()

  if (error) return null
  return data as Product
}

// ── SEARCH PRODUCTS (for POS) ──
export async function searchProducts(business_id: string, query: string): Promise<Product[]> {
  const { data, error } = await supabase
    .from('products')
    .select(`*, category:categories(*)`)
    .eq('business_id', business_id)
    .eq('is_active', true)
    .or(`name.ilike.%${query}%,barcode.eq.${query},sku.ilike.%${query}%`)
    .order('name')
    .limit(20)

  if (error) { console.error(error); return [] }
  return data as Product[]
}

// ── CREATE PRODUCT ──
export async function createProduct(
  business_id: string,
  form: ProductFormData
): Promise<{ product: Product | null; error: string | null }> {
  const sku = form.sku || generateSKU(form.name)

  const { data, error } = await supabase
    .from('products')
    .insert({ ...form, business_id, sku, is_active: true })
    .select(`*, category:categories(*)`)
    .single()

  if (error) return { product: null, error: error.message }
  return { product: data as Product, error: null }
}

// ── UPDATE PRODUCT ──
export async function updateProduct(
  id: string,
  form: Partial<ProductFormData>
): Promise<{ product: Product | null; error: string | null }> {
  const { data, error } = await supabase
    .from('products')
    .update({ ...form, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select(`*, category:categories(*)`)
    .single()

  if (error) return { product: null, error: error.message }
  return { product: data as Product, error: null }
}

// ── SOFT DELETE ──
export async function deleteProduct(id: string): Promise<{ error: string | null }> {
  const { error } = await supabase
    .from('products')
    .update({ is_active: false })
    .eq('id', id)

  if (error) return { error: error.message }
  return { error: null }
}

// ── ADJUST STOCK ──
export async function adjustStock(
  product_id: string,
  qty_change: number,
  type: 'restock' | 'correction',
  performed_by: string,
  business_id: string,
  note?: string
): Promise<{ error: string | null }> {
  // Get current stock
  const { data: product } = await supabase
    .from('products')
    .select('stock_qty')
    .eq('id', product_id)
    .single()

  if (!product) return { error: 'Product not found' }

  const qty_before = product.stock_qty
  const qty_after = qty_before + qty_change

  if (qty_after < 0) return { error: 'Stock cannot go below 0' }

  // Update stock
  const { error: stockError } = await supabase
    .from('products')
    .update({ stock_qty: qty_after })
    .eq('id', product_id)

  if (stockError) return { error: stockError.message }

  // Log it
  await supabase.from('inventory_logs').insert({
    business_id,
    product_id,
    type,
    qty_before,
    qty_change,
    qty_after,
    performed_by,
    note,
  })

  return { error: null }
}

// ── GET CATEGORIES ──
export async function getCategories(business_id: string): Promise<Category[]> {
  const { data, error } = await supabase
    .from('categories')
    .select('*')
    .eq('business_id', business_id)
    .order('name')

  if (error) return []
  return data as Category[]
}

// ── CREATE CATEGORY ──
export async function createCategory(
  business_id: string,
  name: string
): Promise<Category | null> {
  const { data, error } = await supabase
    .from('categories')
    .insert({ business_id, name })
    .select()
    .single()

  if (error) return null
  return data as Category
}

// ── LOW STOCK PRODUCTS ──
export async function getLowStockProducts(business_id: string): Promise<Product[]> {
  const { data, error } = await supabase
    .from('products')
    .select(`*, category:categories(*)`)
    .eq('business_id', business_id)
    .eq('is_active', true)
    .filter('stock_qty', 'lte', 'low_stock_threshold')
    .order('stock_qty')

  if (error) return []
  return data as Product[]
}

// ── HELPERS ──
function generateSKU(name: string): string {
  const prefix = name.slice(0, 3).toUpperCase().replace(/[^A-Z]/g, 'X')
  const suffix = Math.floor(Math.random() * 9000 + 1000)
  return `${prefix}-${suffix}`
}
