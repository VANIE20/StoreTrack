// ============================================
// STORETRACK - LOW STOCK ALERTS PAGE
// src/pages/inventory/LowStockAlerts.tsx
// ============================================
import { useState, useEffect } from 'react'
import { useAuthStore } from '../../store/authStore'
import { getLowStockProducts } from '../../supabase/products'
import { formatCurrency, unitLabel } from '../../utils'
import type { Product } from '../../types'
import AdjustStock from './AdjustStock'

export default function LowStockAlerts() {
  const { user } = useAuthStore()
  const business_id = user?.profile.business_id!

  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const [adjusting, setAdjusting] = useState<Product | null>(null)

  const load = async () => {
    setLoading(true)
    const data = await getLowStockProducts(business_id)
    setProducts(data)
    setLoading(false)
  }

  useEffect(() => { load() }, [business_id])

  const handleAdjustDone = (product_id: string, qty_after: number) => {
    setProducts(prev =>
      qty_after > (prev.find(p => p.id === product_id)?.low_stock_threshold ?? 0)
        ? prev.filter(p => p.id !== product_id)
        : prev.map(p => p.id === product_id ? { ...p, stock_qty: qty_after } : p)
    )
    setAdjusting(null)
  }

  const outOfStock = products.filter(p => p.stock_qty === 0)
  const lowStock = products.filter(p => p.stock_qty > 0)

  return (
    <div className="max-w-2xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-lg font-bold text-primary dark:text-primary">Low Stock Alerts</h1>
          <p className="text-sm text-primary0 dark:text-tertiary mt-0.5">
            {products.length} product{products.length !== 1 ? 's' : ''} need attention
          </p>
        </div>
        <button
          onClick={load}
          className="text-sm text-primary0 dark:text-tertiary hover:text-stone-700 dark:hover:text-tertiary flex items-center gap-1"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
              d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
          Refresh
        </button>
      </div>

      {loading ? (
        <div className="text-center py-12 text-tertiary dark:text-primary0 text-sm">Loading...</div>
      ) : products.length === 0 ? (
        <div className="text-center py-16">
          <div className="w-14 h-14 bg-accent-light dark:bg-accent-light rounded-full flex items-center justify-center mx-auto mb-3">
            <svg className="w-7 h-7 text-accent dark:text-accent" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <p className="font-medium text-stone-700 dark:text-tertiary">All stock levels are good</p>
          <p className="text-sm text-tertiary dark:text-primary0 mt-1">No products are below their low stock threshold.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {outOfStock.length > 0 && (
            <section>
              <div className="flex items-center gap-2 mb-2">
                <span className="inline-flex items-center gap-1 text-xs font-medium text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 px-2 py-1 rounded-lg">
                  <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                  </svg>
                  Out of Stock ({outOfStock.length})
                </span>
              </div>
              <div className="space-y-2">
                {outOfStock.map(p => (
                  <StockCard key={p.id} product={p} onAdjust={() => setAdjusting(p)} />
                ))}
              </div>
            </section>
          )}

          {lowStock.length > 0 && (
            <section>
              <div className="flex items-center gap-2 mb-2">
                <span className="inline-flex items-center gap-1 text-xs font-medium text-orange-600 dark:text-orange-400 bg-orange-50 dark:bg-orange-900/20 px-2 py-1 rounded-lg">
                  <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                  </svg>
                  Low Stock ({lowStock.length})
                </span>
              </div>
              <div className="space-y-2">
                {lowStock.map(p => (
                  <StockCard key={p.id} product={p} onAdjust={() => setAdjusting(p)} />
                ))}
              </div>
            </section>
          )}
        </div>
      )}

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

function StockCard({ product, onAdjust }: { product: Product; onAdjust: () => void }) {
  const isOut = product.stock_qty === 0
  const pct = Math.min(100, (product.stock_qty / Math.max(1, product.low_stock_threshold * 2)) * 100)

  return (
    <div className="bg-white dark:bg-surface-dark rounded-xl border border-default dark:border-default p-4 flex items-center gap-4">
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <p className="text-sm font-semibold text-primary dark:text-primary truncate">{product.name}</p>
          <span className="text-xs text-tertiary dark:text-primary0 font-mono">{product.sku}</span>
        </div>
        <div className="mt-2 flex items-center gap-3">
          <div className="flex-1 h-1.5 bg-canvas dark:bg-surface-alt rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all ${isOut ? 'bg-red-400 dark:bg-red-500' : 'bg-orange-400 dark:bg-orange-500'}`}
              style={{ width: `${pct}%` }}
            />
          </div>
          <span className={`text-xs font-medium whitespace-nowrap ${isOut ? 'text-red-600 dark:text-red-400' : 'text-orange-600 dark:text-orange-400'}`}>
            {product.stock_qty} / {product.low_stock_threshold} {unitLabel(product.unit_type)}
          </span>
        </div>
        <p className="text-xs text-tertiary dark:text-primary0 mt-1">
          Price: {formatCurrency(product.price)} · Threshold: {product.low_stock_threshold} {unitLabel(product.unit_type)}
        </p>
      </div>
      <button
        onClick={onAdjust}
        className="flex-shrink-0 px-3 py-1.5 btn-primary-bg btn-primary-hover text-white text-xs font-medium rounded-lg transition-colors"
      >
        Restock
      </button>
    </div>
  )
}
