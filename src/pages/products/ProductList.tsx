// ============================================
// STORETRACK - PRODUCT LIST
// src/pages/products/ProductList.tsx
// ============================================
import { useEffect, useState } from 'react'
import { useAuthStore } from '../../store/authStore'
import { getProducts, deleteProduct } from '../../supabase/products'
import { formatCurrency, unitLabel } from '../../utils'
import type { Product } from '../../types'
import ProductForm from './ProductForm'

export default function ProductList() {
  const { user } = useAuthStore()
  const business_id = user?.profile.business_id!

  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [editProduct, setEditProduct] = useState<Product | null>(null)
  const [deleting, setDeleting] = useState<string | null>(null)

  const load = async () => {
    setLoading(true)
    const data = await getProducts(business_id)
    setProducts(data)
    setLoading(false)
  }

  useEffect(() => { load() }, [business_id])

  const filtered = products.filter(p =>
    p.name.toLowerCase().includes(search.toLowerCase()) ||
    p.sku.toLowerCase().includes(search.toLowerCase()) ||
    (p.barcode ?? '').includes(search)
  )

  const handleDelete = async (id: string) => {
    if (!confirm('Archive this product?')) return
    setDeleting(id)
    await deleteProduct(id)
    setProducts(prev => prev.filter(p => p.id !== id))
    setDeleting(null)
  }

  const handleFormDone = (product?: Product) => {
    setShowForm(false)
    setEditProduct(null)
    if (product) {
      setProducts(prev => {
        const exists = prev.find(p => p.id === product.id)
        return exists
          ? prev.map(p => p.id === product.id ? product : p)
          : [product, ...prev]
      })
    }
  }

  if (showForm || editProduct) {
    return (
      <ProductForm
        product={editProduct}
        onDone={handleFormDone}
      />
    )
  }

  return (
    <div className="space-y-4 max-w-5xl mx-auto">

      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Products</h1>
          <p className="text-sm text-gray-500">{products.length} items</p>
        </div>
        <button
          onClick={() => setShowForm(true)}
          className="flex items-center gap-2 bg-green-600 hover:bg-green-700 text-white text-sm font-medium px-4 py-2 rounded-xl transition-colors"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          Add product
        </button>
      </div>

      {/* Search */}
      <div className="relative">
        <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
        </svg>
        <input
          type="text"
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Search products..."
          className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-gray-200 bg-white text-sm focus:outline-none focus:border-green-400"
        />
      </div>

      {/* Table / Cards */}
      {loading ? (
        <div className="flex items-center justify-center h-40">
          <svg className="animate-spin w-6 h-6 text-green-600" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 12h4z"/>
          </svg>
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16 text-gray-400">
          <svg className="w-12 h-12 mx-auto mb-3 text-gray-200" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
          </svg>
          <p className="text-sm">{search ? `No products matching "${search}"` : 'No products yet. Add your first one!'}</p>
        </div>
      ) : (
        <>
          {/* Desktop table */}
          <div className="hidden md:block bg-white rounded-2xl border border-gray-100 overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-100">
                <tr>
                  <th className="text-left px-4 py-3 font-medium text-gray-500 text-xs">Product</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-500 text-xs">SKU</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-500 text-xs">Category</th>
                  <th className="text-right px-4 py-3 font-medium text-gray-500 text-xs">Price</th>
                  <th className="text-right px-4 py-3 font-medium text-gray-500 text-xs">Stock</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {filtered.map(product => (
                  <tr key={product.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-4 py-3 font-medium text-gray-900">
                      {product.name}
                      {product.barcode && <span className="ml-2 text-xs text-gray-400">#{product.barcode}</span>}
                    </td>
                    <td className="px-4 py-3 text-gray-500 font-mono text-xs">{product.sku}</td>
                    <td className="px-4 py-3 text-gray-500">
                      {product.category?.name ?? <span className="text-gray-300">—</span>}
                    </td>
                    <td className="px-4 py-3 text-right font-medium text-gray-900">
                      {formatCurrency(product.price)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <span className={`font-medium ${
                        product.stock_qty <= 0 ? 'text-red-500' :
                        product.stock_qty <= product.low_stock_threshold ? 'text-orange-500' :
                        'text-gray-900'
                      }`}>
                        {product.stock_qty} {unitLabel(product.unit_type)}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => setEditProduct(product)}
                          className="text-xs text-gray-500 hover:text-gray-900 px-2 py-1 rounded-lg hover:bg-gray-100 transition-colors"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => handleDelete(product.id)}
                          disabled={deleting === product.id}
                          className="text-xs text-red-400 hover:text-red-600 px-2 py-1 rounded-lg hover:bg-red-50 transition-colors"
                        >
                          {deleting === product.id ? '...' : 'Archive'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile cards */}
          <div className="md:hidden space-y-2">
            {filtered.map(product => (
              <div key={product.id} className="bg-white rounded-xl border border-gray-100 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-gray-900">{product.name}</p>
                    <p className="text-xs text-gray-400 mt-0.5">{product.sku} · {product.category?.name ?? 'Uncategorized'}</p>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <p className="font-semibold text-gray-900">{formatCurrency(product.price)}</p>
                    <p className={`text-xs mt-0.5 ${
                      product.stock_qty <= 0 ? 'text-red-500' :
                      product.stock_qty <= product.low_stock_threshold ? 'text-orange-500' :
                      'text-gray-400'
                    }`}>
                      {product.stock_qty} {unitLabel(product.unit_type)}
                    </p>
                  </div>
                </div>
                <div className="flex gap-2 mt-3 pt-3 border-t border-gray-50">
                  <button
                    onClick={() => setEditProduct(product)}
                    className="flex-1 text-xs font-medium text-gray-600 border border-gray-200 py-2 rounded-lg hover:bg-gray-50"
                  >
                    Edit
                  </button>
                  <button
                    onClick={() => handleDelete(product.id)}
                    className="flex-1 text-xs font-medium text-red-500 border border-red-100 py-2 rounded-lg hover:bg-red-50"
                  >
                    Archive
                  </button>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
