// ============================================
// STORETRACK - INVENTORY
// src/pages/inventory/InventoryList.tsx
// ============================================
import { useEffect, useMemo, useState } from 'react'
import { useAuthStore } from '../../store/authStore'
import { getProducts } from '../../supabase/products'
import { formatCurrency, unitLabel } from '../../utils'
import type { Product } from '../../types'
import AdjustStock from './AdjustStock'

type Filter = 'all' | 'low' | 'out'

export default function InventoryList() {
  const { user } = useAuthStore()
  const business_id = user?.profile.business_id!

  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [adjusting, setAdjusting] = useState<Product | null>(null)

  const load = async () => {
    setLoading(true)
    const data = await getProducts(business_id)
    setProducts(data)
    setLoading(false)
  }

  useEffect(() => { load() }, [business_id])

  const lowStockCount = products.filter(p => p.stock_qty > 0 && p.stock_qty <= p.low_stock_threshold).length
  const outOfStockCount = products.filter(p => p.stock_qty <= 0).length
  const totalStockValue = products.reduce((s, p) => s + p.stock_qty * p.price, 0)

  const filtered = useMemo(() => {
    return products.filter(p => {
      const matchesSearch =
        p.name.toLowerCase().includes(search.toLowerCase()) ||
        p.sku.toLowerCase().includes(search.toLowerCase())

      if (!matchesSearch) return false

      if (filter === 'low') return p.stock_qty > 0 && p.stock_qty <= p.low_stock_threshold
      if (filter === 'out') return p.stock_qty <= 0
      return true
    })
  }, [products, search, filter])

  const handleAdjustDone = (product_id: string, qty_after: number) => {
    setProducts(prev => prev.map(p => p.id === product_id ? { ...p, stock_qty: qty_after } : p))
    setAdjusting(null)
  }

  const stockStatus = (p: Product) => {
    if (p.stock_qty <= 0) return { label: 'Out of stock', color: 'text-red-500 dark:text-red-400 bg-red-50 dark:bg-red-900/20' }
    if (p.stock_qty <= p.low_stock_threshold) return { label: 'Low stock', color: 'text-orange-500 dark:text-orange-400 bg-orange-50 dark:bg-orange-900/20' }
    return { label: 'In stock', color: 'text-accent dark:text-accent bg-accent-light dark:bg-accent-light' }
  }

  return (
    <div className="space-y-4 max-w-5xl mx-auto">

      {/* Header */}
      <div>
        <h1 className="text-xl font-bold text-primary dark:text-primary">Inventory</h1>
        <p className="text-sm text-primary0 dark:text-tertiary">{products.length} products · Stock value {formatCurrency(totalStockValue)}</p>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-3 gap-2">
        <button
          onClick={() => setFilter('all')}
          className={`text-left bg-white dark:bg-surface-dark rounded-xl border p-3 transition-colors ${filter === 'all' ? 'border-emerald-300 dark:border-emerald-700 ring-1 ring-emerald-100 dark:ring-emerald-900/30' : 'border-default dark:border-default'}`}
        >
          <p className="text-xs text-tertiary dark:text-primary0">Total products</p>
          <p className="text-lg font-bold text-primary dark:text-primary mt-0.5">{products.length}</p>
        </button>
        <button
          onClick={() => setFilter('low')}
          className={`text-left bg-white dark:bg-surface-dark rounded-xl border p-3 transition-colors ${filter === 'low' ? 'border-orange-300 dark:border-orange-700 ring-1 ring-orange-100 dark:ring-orange-900/30' : 'border-default dark:border-default'}`}
        >
          <p className="text-xs text-tertiary dark:text-primary0">Low stock</p>
          <p className="text-lg font-bold text-orange-500 dark:text-orange-400 mt-0.5">{lowStockCount}</p>
        </button>
        <button
          onClick={() => setFilter('out')}
          className={`text-left bg-white dark:bg-surface-dark rounded-xl border p-3 transition-colors ${filter === 'out' ? 'border-red-300 dark:border-red-700 ring-1 ring-red-100 dark:ring-red-900/30' : 'border-default dark:border-default'}`}
        >
          <p className="text-xs text-tertiary dark:text-primary0">Out of stock</p>
          <p className="text-lg font-bold text-red-500 dark:text-red-400 mt-0.5">{outOfStockCount}</p>
        </button>
      </div>

      {/* Search + active filter */}
      <div className="flex gap-2">
        <div className="relative flex-1">
          <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-tertiary dark:text-primary0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search products..."
            className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-default dark:border-default bg-white dark:bg-surface-dark text-sm focus:outline-none focus:border-accent dark:focus:border-accent"
          />
        </div>
        {filter !== 'all' && (
          <button
            onClick={() => setFilter('all')}
            className="flex items-center gap-1.5 text-xs font-medium text-primary0 dark:text-tertiary border border-default dark:border-default px-3 rounded-xl hover:bg-stone-50 dark:hover:bg-surface-alt/60"
          >
            {filter === 'low' ? 'Low stock' : 'Out of stock'}
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        )}
      </div>

      {/* List */}
      {loading ? (
        <div className="flex items-center justify-center h-40">
          <svg className="animate-spin w-6 h-6 text-accent dark:text-accent" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V4.708A8 8 0 014 12z"/>
          </svg>
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16 text-tertiary dark:text-primary0">
          <svg className="w-12 h-12 mx-auto mb-3 text-stone-200 dark:text-stone-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 7v10c0 2.21 3.582 4 8 4s8-1.79 8-4V7M4 7c0 2.21 3.582 4 8 4s8-1.79 8-4M4 7c0-2.21 3.582-4 8-4s8 1.79 8 4" />
          </svg>
          <p className="text-sm">
            {search ? `No products matching "${search}"` : filter === 'low' ? 'No low stock items' : filter === 'out' ? 'No out-of-stock items' : 'No products yet'}
          </p>
        </div>
      ) : (
        <>
          {/* Desktop table */}
          <div className="hidden md:block bg-white dark:bg-surface-dark rounded-xl border border-default dark:border-default overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-stone-50 dark:bg-surface-alt/60 border-b border-default dark:border-default">
                <tr>
                  <th className="text-left px-4 py-3 font-medium text-primary0 dark:text-tertiary text-xs">Product</th>
                  <th className="text-right px-4 py-3 font-medium text-primary0 dark:text-tertiary text-xs">Stock</th>
                  <th className="text-right px-4 py-3 font-medium text-primary0 dark:text-tertiary text-xs">Threshold</th>
                  <th className="text-right px-4 py-3 font-medium text-primary0 dark:text-tertiary text-xs">Value</th>
                  <th className="text-left px-4 py-3 font-medium text-primary0 dark:text-tertiary text-xs">Status</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
                {filtered.map(product => {
                  const status = stockStatus(product)
                  return (
                    <tr key={product.id} className="hover:bg-stone-50 dark:hover:bg-surface-alt/60 transition-colors">
                      <td className="px-4 py-3 font-medium text-primary dark:text-primary">
                        {product.name}
                        <p className="text-xs text-tertiary dark:text-primary0 font-mono mt-0.5">{product.sku}</p>
                      </td>
                      <td className="px-4 py-3 text-right font-medium text-primary dark:text-primary">
                        {product.stock_qty} {unitLabel(product.unit_type)}
                      </td>
                      <td className="px-4 py-3 text-right text-tertiary dark:text-primary0">
                        {product.low_stock_threshold} {unitLabel(product.unit_type)}
                      </td>
                      <td className="px-4 py-3 text-right text-primary0 dark:text-tertiary">
                        {formatCurrency(product.stock_qty * product.price)}
                      </td>
                      <td className="px-4 py-3">
                        <span className={`text-xs font-medium px-2 py-1 rounded-full ${status.color}`}>
                          {status.label}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          onClick={() => setAdjusting(product)}
                          className="text-xs font-medium text-accent dark:text-accent hover:text-emerald-800 dark:hover:text-emerald-300 px-2 py-1 rounded-lg hover:bg-accent-light dark:hover:bg-accent-light transition-colors"
                        >
                          Adjust
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile cards */}
          <div className="md:hidden space-y-2">
            {filtered.map(product => {
              const status = stockStatus(product)
              return (
                <div key={product.id} className="bg-white dark:bg-surface-dark rounded-xl border border-default dark:border-default p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-primary dark:text-primary">{product.name}</p>
                      <p className="text-xs text-tertiary dark:text-primary0 font-mono mt-0.5">{product.sku}</p>
                    </div>
                    <span className={`text-xs font-medium px-2 py-1 rounded-full flex-shrink-0 ${status.color}`}>
                      {status.label}
                    </span>
                  </div>
                  <div className="flex items-center justify-between mt-3 pt-3 border-t border-stone-50 dark:border-default">
                    <div>
                      <p className="text-xs text-tertiary dark:text-primary0">Stock</p>
                      <p className="font-semibold text-primary dark:text-primary">{product.stock_qty} {unitLabel(product.unit_type)}</p>
                    </div>
                    <button
                      onClick={() => setAdjusting(product)}
                      className="text-xs font-medium text-accent dark:text-accent border border-emerald-100 dark:border-emerald-800 px-4 py-2 rounded-lg hover:bg-accent-light dark:hover:bg-accent-light"
                    >
                      Adjust stock
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        </>
      )}

      {/* Adjust modal */}
      {adjusting && (
        <AdjustStock
          product={adjusting}
          onClose={() => setAdjusting(null)}
          onDone={handleAdjustDone}
        />
      )}
    </div>
  )
}