// ============================================
// STORETRACK - POS SCREEN
// src/pages/pos/POS.tsx
// ============================================
import { useState, useEffect, useRef } from 'react'
import { useAuthStore } from '../../store/authStore'
import { useCartStore } from '../../store/cartStore'
import { searchProducts } from '../../supabase/products'
import { formatCurrency, unitLabel } from '../../utils'
import type { Product } from '../../types'
import CheckoutModal from './CheckoutModal'
import BarcodeScanner from '../../components/barcode/BarcodeScanner'

export default function POS() {
  const { user } = useAuthStore()
  const business_id = user?.profile.business_id!
  const cartStore = useCartStore()

  const [query, setQuery] = useState('')
  const [results, setResults] = useState<Product[]>([])
  const [searching, setSearching] = useState<boolean>(false)
  const [showCheckout, setShowCheckout] = useState<boolean>(false)
  const [showScanner, setShowScanner] = useState<boolean>(false)
  const searchRef = useRef<HTMLInputElement>(null)
const debounceRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  // Ensure at least one tab exists
  useEffect(() => {
    if (cartStore.tabs.length === 0) {
      cartStore.createTab('Customer')
    }
  }, [])

  const activeTab = cartStore.getActiveTab()

  // Debounced product search
  useEffect(() => {
    if (!query.trim()) {
      setResults([])
      return
    }
    clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(async () => {
      setSearching(true)
      const products = await searchProducts(business_id, query.trim())
      setResults(products)
      setSearching(false)
    }, 250)
    return () => clearTimeout(debounceRef.current)
  }, [query, business_id])

  const handleAddProduct = (product: Product) => {
    if (!activeTab) return
    if (product.stock_qty <= 0) return
    cartStore.addItem(activeTab.id, product)
    setQuery('')
    setResults([])
    searchRef.current?.focus()
  }

  // When barcode is scanned, search for it immediately
  const handleBarcodeScan = async (barcode: string) => {
    setShowScanner(false)
    setQuery(barcode)
    setSearching(true)
    const products = await searchProducts(business_id, barcode)
    setResults(products)
    setSearching(false)

    // Auto-add if exactly one product found
    if (products.length === 1 && products[0].stock_qty > 0) {
      handleAddProduct(products[0])
    }
  }

  const total = activeTab ? cartStore.getTabTotal(activeTab.id) : 0

  return (
    <div className="flex flex-col md:flex-row h-[calc(100vh-56px)] md:h-[calc(100vh-0px)] -m-4 md:-m-6">

      {/* ── LEFT: Product Search ── */}
      <div className="flex-1 flex flex-col bg-gray-50 md:border-r border-gray-200 min-h-0">

        {/* Tab bar */}
        <div className="bg-white border-b border-gray-100 px-3 pt-3 pb-0 flex items-center gap-2 overflow-x-auto">
          {cartStore.tabs.map(tab => (
            <button
              key={tab.id}
              onClick={() => cartStore.setActiveTab(tab.id)}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-t-xl text-xs font-medium whitespace-nowrap border-b-2 transition-colors ${
                tab.id === cartStore.activeTabId
                  ? 'border-green-500 text-green-700 bg-green-50'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
            >
              <span>{tab.customer_name}</span>
              {tab.items.length > 0 && (
                <span className="bg-green-100 text-green-700 text-xs px-1.5 rounded-full">
                  {tab.items.length}
                </span>
              )}
              {cartStore.tabs.length > 1 && (
                <span
                  onClick={(e) => { e.stopPropagation(); cartStore.removeTab(tab.id) }}
                  className="text-gray-300 hover:text-red-400 ml-0.5 cursor-pointer"
                >
                  ×
                </span>
              )}
            </button>
          ))}
          <button
            onClick={() => cartStore.createTab()}
            className="flex-shrink-0 px-2 py-2 text-gray-400 hover:text-green-600 text-sm font-bold"
            title="New tab"
          >
            +
          </button>
        </div>

        {/* Search bar */}
        <div className="p-3 bg-white border-b border-gray-100">
          <div className="relative flex items-center gap-2">
            <div className="relative flex-1">
              <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              <input
                ref={searchRef}
                type="text"
                value={query}
                onChange={e => setQuery(e.target.value)}
                placeholder="Search product name, barcode, or SKU..."
                className="w-full pl-9 pr-10 py-2.5 rounded-xl border border-gray-200 bg-gray-50 text-sm focus:outline-none focus:border-green-400 focus:bg-white transition-colors"
                autoFocus
              />
              {query && (
                <button
                  onClick={() => { setQuery(''); setResults([]) }}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              )}
            </div>

            {/* ── Barcode Scanner Button ── */}
            <button
              onClick={() => setShowScanner(true)}
              className="flex-shrink-0 w-10 h-10 rounded-xl border border-gray-200 bg-gray-50 hover:bg-green-50 hover:border-green-300 flex items-center justify-center text-gray-500 hover:text-green-600 transition-colors"
              title="Scan barcode"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8}
                  d="M3 9V5a2 2 0 012-2h4M3 15v4a2 2 0 002 2h4M15 3h4a2 2 0 012 2v4M15 21h4a2 2 0 002-2v-4M7 8v8M10 8v8M13 8v4M16 8v4M19 8v4" />
              </svg>
            </button>
          </div>
        </div>

        {/* Search results */}
        <div className="flex-1 overflow-y-auto p-3">
          {searching && (
            <div className="flex items-center justify-center py-8 text-gray-400 text-sm gap-2">
              <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 12h4z"/>
              </svg>
              Searching...
            </div>
          )}

          {!searching && query && results.length === 0 && (
            <div className="text-center py-8 text-gray-400 text-sm">
              No products found for "{query}"
            </div>
          )}

          {!query && (
            <div className="text-center py-12 text-gray-400">
              <svg className="w-10 h-10 mx-auto mb-3 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              <p className="text-sm">Search or scan a product to add it</p>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2">
            {results.map(product => (
              <ProductCard
                key={product.id}
                product={product}
                onAdd={() => handleAddProduct(product)}
              />
            ))}
          </div>
        </div>
      </div>

      {/* ── RIGHT: Cart ── */}
      <div className="w-full md:w-80 lg:w-96 bg-white flex flex-col border-t md:border-t-0 border-gray-200 max-h-[50vh] md:max-h-full">

        {/* Cart header */}
        <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between">
          <h2 className="font-semibold text-gray-900 text-sm">
            {activeTab?.customer_name ?? 'Cart'}
          </h2>
          {activeTab && activeTab.items.length > 0 && (
            <button
              onClick={() => cartStore.clearTab(activeTab.id)}
              className="text-xs text-red-400 hover:text-red-600"
            >
              Clear all
            </button>
          )}
        </div>

        {/* Cart items */}
        <div className="flex-1 overflow-y-auto">
          {!activeTab || activeTab.items.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-gray-400 py-8">
              <svg className="w-10 h-10 text-gray-200 mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" />
              </svg>
              <p className="text-sm">Cart is empty</p>
            </div>
          ) : (
            <div className="divide-y divide-gray-50">
              {activeTab.items.map(item => (
                <CartItemRow
                  key={item.product_id}
                  item={item}
                  onIncrease={() => cartStore.updateQty(activeTab.id, item.product_id, item.qty + 1)}
                  onDecrease={() => cartStore.updateQty(activeTab.id, item.product_id, item.qty - 1)}
                  onRemove={() => cartStore.removeItem(activeTab.id, item.product_id)}
                />
              ))}
            </div>
          )}
        </div>

        {/* Cart footer */}
        <div className="border-t border-gray-100 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm text-gray-500">Total</span>
            <span className="text-xl font-bold text-gray-900">{formatCurrency(total)}</span>
          </div>
          <button
            onClick={() => setShowCheckout(true)}
            disabled={!activeTab || activeTab.items.length === 0}
            className="w-full bg-green-600 hover:bg-green-700 disabled:bg-gray-200 disabled:text-gray-400 text-white font-semibold py-3 rounded-xl text-sm transition-colors"
          >
            Checkout
          </button>
        </div>
      </div>

      {/* Checkout Modal */}
      {showCheckout && activeTab && (
        <CheckoutModal
          tab={activeTab}
          total={total}
          onClose={() => setShowCheckout(false)}
          onSuccess={() => {
            cartStore.clearTab(activeTab.id)
            setShowCheckout(false)
          }}
        />
      )}

      {/* Barcode Scanner Modal */}
      {showScanner && (
        <BarcodeScanner
          onScan={handleBarcodeScan}
          onClose={() => setShowScanner(false)}
        />
      )}
    </div>
  )
}

// ── PRODUCT CARD ──
function ProductCard({ product, onAdd }: { product: Product; onAdd: () => void }) {
  const outOfStock = product.stock_qty <= 0

  return (
    <button
      onClick={onAdd}
      disabled={outOfStock}
      className={`w-full text-left p-3 rounded-xl border transition-all ${
        outOfStock
          ? 'bg-gray-50 border-gray-100 opacity-50 cursor-not-allowed'
          : 'bg-white border-gray-200 hover:border-green-300 hover:shadow-sm active:scale-[0.98]'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-gray-900 truncate">{product.name}</p>
          <p className="text-xs text-gray-400 mt-0.5">{product.sku}</p>
        </div>
        <div className="text-right flex-shrink-0">
          <p className="text-sm font-bold text-gray-900">{formatCurrency(product.price)}</p>
          <p className={`text-xs mt-0.5 ${
            outOfStock ? 'text-red-500' :
            product.stock_qty <= product.low_stock_threshold ? 'text-orange-500' :
            'text-gray-400'
          }`}>
            {outOfStock ? 'Out of stock' : `${product.stock_qty} ${unitLabel(product.unit_type)}`}
          </p>
        </div>
      </div>
    </button>
  )
}

// ── CART ITEM ROW ──
function CartItemRow({
  item, onIncrease, onDecrease, onRemove,
}: {
  item: import('../../types').CartItem
  onIncrease: () => void
  onDecrease: () => void
  onRemove: () => void
}) {
  return (
    <div className="flex items-center gap-2 px-4 py-3">
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-gray-900 truncate">{item.product_name}</p>
        <p className="text-xs text-gray-400">{formatCurrency(item.unit_price)} / {unitLabel(item.unit_type)}</p>
      </div>

      {/* Qty controls */}
      <div className="flex items-center gap-1.5">
        <button
          onClick={onDecrease}
          className="w-7 h-7 rounded-lg border border-gray-200 flex items-center justify-center text-gray-500 hover:border-red-300 hover:text-red-500 transition-colors text-sm"
        >
          −
        </button>
        <span className="text-sm font-semibold text-gray-900 w-6 text-center">{item.qty}</span>
        <button
          onClick={onIncrease}
          className="w-7 h-7 rounded-lg border border-gray-200 flex items-center justify-center text-gray-500 hover:border-green-300 hover:text-green-600 transition-colors text-sm"
        >
          +
        </button>
      </div>

      <div className="text-right w-16 flex-shrink-0">
        <p className="text-sm font-semibold text-gray-900">{formatCurrency(item.subtotal)}</p>
      </div>

      <button
        onClick={onRemove}
        className="text-gray-300 hover:text-red-400 transition-colors"
      >
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
        </svg>
      </button>
    </div>
  )
}