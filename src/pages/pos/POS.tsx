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

// Unit types that support fractional / weight quantities
const WEIGHT_UNITS = ['kg', 'liter', 'gram', 'ml'] as const
type WeightUnit = typeof WEIGHT_UNITS[number]
const isWeightUnit = (u: string): u is WeightUnit => WEIGHT_UNITS.includes(u as WeightUnit)

// Quick-pick presets per unit
function getPresets(unit: WeightUnit): { label: string; value: number }[] {
  if (unit === 'kg' || unit === 'liter') {
    return [
      { label: '¼',   value: 0.25 },
      { label: '½',   value: 0.5  },
      { label: '¾',   value: 0.75 },
      { label: '1',   value: 1    },
    ]
  }
  // gram / ml — presets in whole units
  return [
    { label: '100', value: 100 },
    { label: '250', value: 250 },
    { label: '500', value: 500 },
    { label: '1000', value: 1000 },
  ]
}

// ─────────────────────────────────────────────
// WEIGHT PICKER MODAL
// ─────────────────────────────────────────────
function WeightPickerModal({
  product,
  onConfirm,
  onCancel,
}: {
  product: Product
  onConfirm: (qty: number) => void
  onCancel: () => void
}) {
  const unit = product.unit_type as WeightUnit
  const presets = getPresets(unit)
  const [selected, setSelected] = useState<number | null>(null)
  const [custom, setCustom]     = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  const qty = selected !== null ? selected : parseFloat(custom) || 0
  const isValid = qty > 0 && qty <= product.stock_qty

  const handlePreset = (value: number) => {
    setSelected(value)
    setCustom('')
  }

  const handleCustomChange = (v: string) => {
    setCustom(v)
    setSelected(null)
  }

  return (
    <div
      className="fixed inset-0 bg-black/50 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onCancel}
    >
      <div
        className="bg-white w-full sm:max-w-sm rounded-t-2xl sm:rounded-2xl overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
          <div>
            <p className="font-semibold text-gray-900 text-sm leading-tight">{product.name}</p>
            <p className="text-xs text-gray-400 mt-0.5">
              {formatCurrency(product.price)} / {unitLabel(unit)} · {product.stock_qty} {unitLabel(unit)} available
            </p>
          </div>
          <button onClick={onCancel} className="text-gray-300 hover:text-gray-500 ml-3 flex-shrink-0">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="px-5 py-5 space-y-4">

          {/* Quick-pick presets */}
          <div>
            <p className="text-xs font-medium text-gray-500 mb-2 uppercase tracking-wide">Quick pick</p>
            <div className="grid grid-cols-4 gap-2">
              {presets.map(p => (
                <button
                  key={p.value}
                  onClick={() => handlePreset(p.value)}
                  className={`py-3 rounded-xl text-sm font-bold border-2 transition-all ${
                    selected === p.value
                      ? 'border-green-500 bg-green-50 text-green-700'
                      : 'border-gray-200 text-gray-700 hover:border-green-300 hover:bg-green-50/50'
                  }`}
                >
                  {p.label}
                  <span className="block text-xs font-normal text-gray-400 mt-0.5">{unitLabel(unit)}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Custom amount */}
          <div>
            <p className="text-xs font-medium text-gray-500 mb-2 uppercase tracking-wide">Custom amount</p>
            <div className="relative">
              <input
                ref={inputRef}
                type="number"
                value={custom}
                onChange={e => handleCustomChange(e.target.value)}
                onFocus={() => setSelected(null)}
                placeholder={`e.g. 0.35`}
                min="0"
                step={unit === 'kg' || unit === 'liter' ? '0.01' : '1'}
                className={`w-full px-4 py-3 rounded-xl border-2 text-sm transition-all focus:outline-none ${
                  custom && selected === null
                    ? 'border-green-500 bg-green-50/50'
                    : 'border-gray-200 focus:border-green-400'
                }`}
              />
              <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm text-gray-400 pointer-events-none">
                {unitLabel(unit)}
              </span>
            </div>
            {qty > product.stock_qty && (
              <p className="text-xs text-red-500 mt-1.5">
                Only {product.stock_qty} {unitLabel(unit)} in stock
              </p>
            )}
          </div>

          {/* Preview price */}
          {qty > 0 && (
            <div className="bg-gray-50 rounded-xl px-4 py-3 flex items-center justify-between">
              <span className="text-sm text-gray-500">
                {qty} {unitLabel(unit)} × {formatCurrency(product.price)}
              </span>
              <span className="font-bold text-gray-900">{formatCurrency(qty * product.price)}</span>
            </div>
          )}

          {/* Confirm */}
          <button
            onClick={() => isValid && onConfirm(qty)}
            disabled={!isValid}
            className="w-full bg-green-600 hover:bg-green-700 disabled:bg-gray-100 disabled:text-gray-400 text-white font-bold py-3.5 rounded-xl text-sm transition-all"
          >
            {isValid ? `Add ${qty} ${unitLabel(unit)} to cart` : 'Enter a valid amount'}
          </button>
        </div>
      </div>
    </div>
  )
}

// ─────────────────────────────────────────────
// MAIN POS COMPONENT
// ─────────────────────────────────────────────
export default function POS() {
  const { user } = useAuthStore()
  const business_id = user?.profile.business_id!
  const cartStore = useCartStore()

  const [query, setQuery] = useState('')
  const [results, setResults] = useState<Product[]>([])
  const [searching, setSearching] = useState<boolean>(false)
  const [showCheckout, setShowCheckout] = useState<boolean>(false)
  const [showScanner, setShowScanner] = useState<boolean>(false)
  const [weightProduct, setWeightProduct] = useState<Product | null>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  useEffect(() => {
    if (cartStore.tabs.length === 0) cartStore.createTab('Customer')
  }, [])

  const activeTab = cartStore.getActiveTab()

  useEffect(() => {
    if (!query.trim()) { setResults([]); return }
    clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(async () => {
      setSearching(true)
      const products = await searchProducts(business_id, query.trim())
      setResults(products)
      setSearching(false)
    }, 250)
    return () => clearTimeout(debounceRef.current)
  }, [query, business_id])

  const handleAddProduct = (product: Product, qty?: number) => {
    if (!activeTab) return
    if (product.stock_qty <= 0) return
    // Weight-based products: show picker if no qty provided
    if (isWeightUnit(product.unit_type) && qty === undefined) {
      setWeightProduct(product)
      return
    }
    cartStore.addItem(activeTab.id, product, qty ?? 1)
    setQuery('')
    setResults([])
    searchRef.current?.focus()
  }

  const handleWeightConfirm = (qty: number) => {
    if (!weightProduct) return
    handleAddProduct(weightProduct, qty)
    setWeightProduct(null)
  }

  const handleBarcodeScan = async (barcode: string) => {
    setShowScanner(false)
    setQuery(barcode)
    setSearching(true)
    const products = await searchProducts(business_id, barcode)
    setResults(products)
    setSearching(false)
    if (products.length === 1 && products[0].stock_qty > 0) handleAddProduct(products[0])
  }

  const total = activeTab ? cartStore.getTabTotal(activeTab.id) : 0
  const itemCount = activeTab?.items.reduce((s, i) => s + i.qty, 0) ?? 0

  return (
    <div className="flex flex-col md:flex-row h-full -m-4 md:-m-6">

      {/* ══════════════════════════════════════
          LEFT — Product search
      ══════════════════════════════════════ */}
      <div className="flex-1 flex flex-col min-h-0 bg-[#f8f9fb]">

        {/* ── Tab bar ── */}
        <div className="bg-white border-b border-gray-100 px-4 pt-2 pb-0 flex items-center gap-1 overflow-x-auto">
          {cartStore.tabs.map(tab => (
            <button
              key={tab.id}
              onClick={() => cartStore.setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-t-xl text-xs font-semibold whitespace-nowrap border-b-2 transition-all ${
                tab.id === cartStore.activeTabId
                  ? 'border-green-500 text-green-700 bg-green-50/70'
                  : 'border-transparent text-gray-400 hover:text-gray-600 hover:bg-gray-50'
              }`}
            >
              <span>{tab.customer_name}</span>
              {tab.items.length > 0 && (
                <span className={`text-xs px-1.5 py-0.5 rounded-full font-bold leading-none ${
                  tab.id === cartStore.activeTabId
                    ? 'bg-green-100 text-green-700'
                    : 'bg-gray-100 text-gray-500'
                }`}>
                  {tab.items.length}
                </span>
              )}
              {cartStore.tabs.length > 1 && (
                <span
                  onClick={e => { e.stopPropagation(); cartStore.removeTab(tab.id) }}
                  className="text-gray-300 hover:text-red-400 transition-colors cursor-pointer leading-none ml-0.5"
                >×</span>
              )}
            </button>
          ))}
          <button
            onClick={() => cartStore.createTab()}
            className="flex-shrink-0 w-7 h-7 ml-1 mb-1 rounded-lg text-gray-400 hover:text-green-600 hover:bg-green-50 text-base font-bold flex items-center justify-center transition-colors self-center"
            title="New tab"
          >+</button>
        </div>

        {/* ── Search bar ── */}
        <div className="bg-white border-b border-gray-100 px-5 py-3">
          <div className="flex items-center gap-3">
            <div className="relative flex-1">
              {/* search icon */}
              <svg className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              <input
                ref={searchRef}
                type="text"
                value={query}
                onChange={e => setQuery(e.target.value)}
                placeholder="Search product name, barcode, or SKU…"
                className="w-full pl-11 pr-10 py-3 rounded-2xl border border-gray-200 bg-gray-50 text-sm placeholder-gray-400 focus:outline-none focus:border-green-400 focus:bg-white focus:ring-4 focus:ring-green-50 transition-all"
                autoFocus
              />
              {query && (
                <button
                  onClick={() => { setQuery(''); setResults([]) }}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-gray-200 hover:bg-gray-300 flex items-center justify-center transition-colors"
                >
                  <svg className="w-3 h-3 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              )}
            </div>

            {/* Barcode scanner button */}
            <button
              onClick={() => setShowScanner(true)}
              title="Scan barcode"
              className="flex-shrink-0 w-11 h-11 rounded-2xl border-2 border-gray-200 bg-white hover:border-green-400 hover:bg-green-50 flex items-center justify-center text-gray-400 hover:text-green-600 transition-all"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8}
                  d="M3 9V5a2 2 0 012-2h4M3 15v4a2 2 0 002 2h4M15 3h4a2 2 0 012 2v4M15 21h4a2 2 0 002-2v-4M7 8v8M10 8v8M13 8v4M16 8v4M19 8v4" />
              </svg>
            </button>
          </div>
        </div>

        {/* ── Results ── */}
        <div className="flex-1 overflow-y-auto px-5 py-4">

          {/* Searching spinner */}
          {searching && (
            <div className="flex items-center justify-center py-16 gap-2 text-gray-400 text-sm">
              <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 12h4z"/>
              </svg>
              Searching…
            </div>
          )}

          {/* No results */}
          {!searching && query && results.length === 0 && (
            <div className="text-center py-16">
              <p className="text-gray-400 text-sm">
                No products found for <span className="font-semibold text-gray-600">"{query}"</span>
              </p>
            </div>
          )}

          {/* Empty / idle state */}
          {!query && (
            <div className="flex flex-col items-center justify-center h-full pb-10 select-none">
              <div className="w-20 h-20 rounded-3xl bg-white border-2 border-dashed border-gray-200 flex items-center justify-center mb-5 shadow-sm">
                <svg className="w-9 h-9 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
              </div>
              <p className="text-sm font-semibold text-gray-400">Search or scan a product</p>
              <p className="text-xs text-gray-300 mt-1.5">Type a name, SKU, or use the barcode scanner</p>
            </div>
          )}

          {/* Product grid */}
          {results.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
              {results.map(product => (
                <ProductCard
                  key={product.id}
                  product={product}
                  onAdd={() => handleAddProduct(product)}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* ══════════════════════════════════════
          RIGHT — Cart
      ══════════════════════════════════════ */}
      <div className="w-full md:w-80 lg:w-96 bg-white flex flex-col border-t md:border-t-0 md:border-l border-gray-100 max-h-[50vh] md:max-h-full">

        {/* Cart header */}
        <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <h2 className="font-bold text-gray-900">
              {activeTab?.customer_name ?? 'Cart'}
            </h2>
            {itemCount > 0 && (
              <span className="text-xs bg-green-100 text-green-700 font-bold px-2 py-0.5 rounded-full">
                {itemCount}
              </span>
            )}
          </div>
          {activeTab && activeTab.items.length > 0 && (
            <button
              onClick={() => cartStore.clearTab(activeTab.id)}
              className="text-xs text-gray-400 hover:text-red-500 font-medium transition-colors"
            >
              Clear all
            </button>
          )}
        </div>

        {/* Cart items */}
        <div className="flex-1 overflow-y-auto">
          {!activeTab || activeTab.items.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-gray-300 py-8 gap-3 select-none">
              <div className="w-14 h-14 rounded-2xl bg-gray-50 flex items-center justify-center">
                <svg className="w-7 h-7 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" />
                </svg>
              </div>
              <p className="text-sm text-gray-400 font-medium">Cart is empty</p>
            </div>
          ) : (
            <div className="divide-y divide-gray-50">
              {activeTab.items.map(item => (
                <CartItemRow
                  key={item.product_id}
                  item={item}
                  onIncrease={() => cartStore.updateQty(activeTab.id, item.product_id, item.qty + (isWeightUnit(item.unit_type) ? 0.25 : 1))}
                  onDecrease={() => cartStore.updateQty(activeTab.id, item.product_id, item.qty - (isWeightUnit(item.unit_type) ? 0.25 : 1))}
                  onRemove={() => cartStore.removeItem(activeTab.id, item.product_id)}
                />
              ))}
            </div>
          )}
        </div>

        {/* Cart footer */}
        <div className="border-t border-gray-100 px-5 pt-4 pb-5 space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-sm text-gray-500 font-medium">Total</span>
            <span className="text-2xl font-extrabold text-gray-900 tracking-tight">
              {formatCurrency(total)}
            </span>
          </div>
          <button
            onClick={() => setShowCheckout(true)}
            disabled={!activeTab || activeTab.items.length === 0}
            className="w-full bg-green-600 hover:bg-green-700 active:bg-green-800 disabled:bg-gray-100 disabled:text-gray-400 text-white font-bold py-4 rounded-2xl text-sm transition-all disabled:cursor-not-allowed shadow-sm hover:shadow-lg active:scale-[0.98]"
          >
            {activeTab && activeTab.items.length > 0
              ? `Checkout  ·  ${formatCurrency(total)}`
              : 'Checkout'}
          </button>
        </div>
      </div>

      {showCheckout && activeTab && (
        <CheckoutModal
          tab={activeTab}
          total={total}
          onClose={() => setShowCheckout(false)}
          onSuccess={() => { cartStore.clearTab(activeTab.id); setShowCheckout(false) }}
        />
      )}
      {showScanner && (
        <BarcodeScanner
          onScan={handleBarcodeScan}
          onClose={() => setShowScanner(false)}
        />
      )}
      {weightProduct && (
        <WeightPickerModal
          product={weightProduct}
          onConfirm={handleWeightConfirm}
          onCancel={() => setWeightProduct(null)}
        />
      )}
    </div>
  )
}

// ─────────────────────────────────────────────
// PRODUCT CARD
// ─────────────────────────────────────────────
function ProductCard({ product, onAdd }: { product: Product; onAdd: () => void }) {
  const outOfStock = product.stock_qty <= 0
  const lowStock   = !outOfStock && product.stock_qty <= product.low_stock_threshold
  const isWeight   = isWeightUnit(product.unit_type)

  return (
    <button
      onClick={onAdd}
      disabled={outOfStock}
      className={`w-full text-left p-4 rounded-2xl border-2 transition-all group ${
        outOfStock
          ? 'bg-gray-50 border-gray-100 opacity-40 cursor-not-allowed'
          : 'bg-white border-gray-100 hover:border-green-300 hover:shadow-lg active:scale-[0.97] cursor-pointer'
      }`}
    >
      <div className="flex items-start justify-between gap-2 mb-3">
        <p className="text-sm font-semibold text-gray-900 leading-snug line-clamp-2 group-hover:text-green-700 transition-colors">
          {product.name}
        </p>
        <p className="text-base font-extrabold text-green-700 flex-shrink-0 tracking-tight">
          {formatCurrency(product.price)}
        </p>
      </div>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <p className="text-xs text-gray-400">{product.sku}</p>
          {isWeight && !outOfStock && (
            <span className="text-xs bg-blue-50 text-blue-500 font-semibold px-1.5 py-0.5 rounded-md">
              by {unitLabel(product.unit_type)}
            </span>
          )}
        </div>
        <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
          outOfStock ? 'bg-red-50 text-red-500' :
          lowStock   ? 'bg-orange-50 text-orange-500' :
                       'bg-gray-50 text-gray-400'
        }`}>
          {outOfStock
            ? 'Out of stock'
            : `${product.stock_qty} ${unitLabel(product.unit_type)}`}
        </span>
      </div>
    </button>
  )
}

// ─────────────────────────────────────────────
// CART ITEM ROW
// ─────────────────────────────────────────────
function CartItemRow({
  item, onIncrease, onDecrease, onRemove,
}: {
  item: import('../../types').CartItem
  onIncrease: () => void
  onDecrease: () => void
  onRemove: () => void
}) {
  const isWeight = isWeightUnit(item.unit_type)
  // Display qty: show decimals for weight, integer for pieces
  const qtyDisplay = isWeight
    ? (item.qty % 1 === 0 ? item.qty.toString() : item.qty.toFixed(2).replace(/\.?0+$/, ''))
    : item.qty.toString()

  return (
    <div className="flex items-center gap-3 px-5 py-3.5 hover:bg-gray-50/60 transition-colors group">
      {/* Name + unit price */}
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-gray-900 truncate leading-snug">{item.product_name}</p>
        <p className="text-xs text-gray-400 mt-0.5">
          {formatCurrency(item.unit_price)} / {unitLabel(item.unit_type)}
        </p>
      </div>

      {/* Qty stepper */}
      <div className="flex items-center gap-1.5">
        <button
          onClick={onDecrease}
          className="w-7 h-7 rounded-lg bg-gray-100 hover:bg-red-100 hover:text-red-500 flex items-center justify-center text-gray-500 font-bold text-base transition-colors"
        >−</button>
        <span className="text-sm font-bold text-gray-900 w-8 text-center tabular-nums">{qtyDisplay}</span>
        <button
          onClick={onIncrease}
          className="w-7 h-7 rounded-lg bg-gray-100 hover:bg-green-100 hover:text-green-600 flex items-center justify-center text-gray-500 font-bold text-base transition-colors"
        >+</button>
      </div>

      {/* Subtotal */}
      <p className="text-sm font-bold text-gray-900 w-16 text-right tabular-nums flex-shrink-0">
        {formatCurrency(item.subtotal)}
      </p>

      {/* Remove */}
      <button
        onClick={onRemove}
        className="text-gray-200 hover:text-red-400 transition-colors opacity-0 group-hover:opacity-100 flex-shrink-0"
      >
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
        </svg>
      </button>
    </div>
  )
}