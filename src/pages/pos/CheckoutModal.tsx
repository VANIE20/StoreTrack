// ============================================
// STORETRACK - CHECKOUT MODAL
// src/pages/pos/CheckoutModal.tsx
// ============================================
import { useState, useEffect, useRef } from 'react'
import { useAuthStore } from '../../store/authStore'
import { useCartStore } from '../../store/cartStore'
import { checkout } from '../../supabase/transactions'
import { queueTransaction } from '../../offline/syncQueue'
import { searchCustomers } from '../../supabase/customers'
import { formatCurrency } from '../../utils'
import type { Tab, PaymentMethod, Transaction, Customer } from '../../types'
import ReceiptView from './ReceiptView'

interface Props {
  tab: Tab
  total: number
  onClose: () => void
  onSuccess: () => void
}

const PAYMENT_METHODS: { value: PaymentMethod; label: string; icon: string }[] = [
  { value: 'cash', label: 'Cash', icon: '💵' },
  { value: 'gcash', label: 'GCash', icon: '📱' },
  { value: 'maya', label: 'Maya', icon: '💳' },
  { value: 'bank_transfer', label: 'Bank', icon: '🏦' },
  { value: 'credit', label: 'Credit', icon: '📋' },
]

export default function CheckoutModal({ tab, total, onClose, onSuccess }: Props) {
  const { user } = useAuthStore()
  const setTabCustomer = useCartStore(s => s.setTabCustomer)
  const business_id = user?.profile.business_id!
  const cashier_id = user?.id!

  const [payment, setPayment] = useState<PaymentMethod>('cash')
  const [amountTendered, setAmountTendered] = useState('')
  const [refNumber, setRefNumber] = useState('')
  const [customerName, setCustomerName] = useState(tab.customer_name === 'Customer' ? '' : tab.customer_name)
  const [customerId, setCustomerId] = useState<string | undefined>(tab.customer_id)
  const [customerResults, setCustomerResults] = useState<Customer[]>([])
  const [showResults, setShowResults] = useState(false)
  const [discount, setDiscount] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [receipt, setReceipt] = useState<Transaction | null>(null)
  const searchTimeout = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  // Live search customers as the cashier types
  useEffect(() => {
    if (customerId) return // already linked to a customer, skip search
    if (!customerName.trim()) {
      setCustomerResults([])
      return
    }
    if (searchTimeout.current) clearTimeout(searchTimeout.current)
    searchTimeout.current = setTimeout(async () => {
      const results = await searchCustomers(business_id, customerName.trim())
      setCustomerResults(results)
    }, 250)
    return () => {
      if (searchTimeout.current) clearTimeout(searchTimeout.current)
    }
  }, [customerName, customerId, business_id])

  const handleSelectCustomer = (customer: Customer) => {
    setCustomerName(customer.name)
    setCustomerId(customer.id)
    setCustomerResults([])
    setShowResults(false)
    setTabCustomer(tab.id, { id: customer.id, name: customer.name })
  }

  const handleNameChange = (value: string) => {
    setCustomerName(value)
    setShowResults(true)
    if (customerId) {
      // user is editing after a selection — unlink until they pick again
      setCustomerId(undefined)
    }
  }

  const discountAmt = parseFloat(discount) || 0
  const finalTotal = Math.max(0, total - discountAmt)
  const tendered = parseFloat(amountTendered) || 0
  const change = payment === 'cash' ? Math.max(0, tendered - finalTotal) : 0
  const isCash = payment === 'cash'

  const canCheckout = isCash
    ? tendered >= finalTotal || amountTendered === ''
    : true

  const handleCheckout = async () => {
    if (isCash && amountTendered && tendered < finalTotal) {
      setError('Amount tendered is less than total')
      return
    }

    setLoading(true)
    setError('')

    const checkoutData = {
      tab,
      payment_method: payment,
      ref_number: refNumber || undefined,
      customer_id: customerId,
      customer_name: customerName || undefined,
      amount_tendered: isCash ? (tendered || finalTotal) : finalTotal,
      discount_amount: discountAmt,
    }

    // ── Offline: queue locally and show a pending receipt ──
    if (!navigator.onLine) {
      const receipt_id = await queueTransaction(checkoutData, business_id, cashier_id)
      setLoading(false)
      if (customerName) setTabCustomer(tab.id, { id: customerId, name: customerName })
      // Build a minimal offline receipt so the cashier can print/show it
      setReceipt({
        id: receipt_id,
        receipt_id,
        business_id,
        cashier_id,
        tab_id: tab.id,
        payment_method: payment,
        subtotal: tab.items.reduce((s, i) => s + i.unit_price * i.qty, 0),
        discount_amount: discountAmt,
        total_amount: finalTotal,
        amount_tendered: isCash ? (tendered || finalTotal) : finalTotal,
        change_amount: change,
        status: 'pending_sync',
        customer_id: customerId ?? null,
        customer_name: customerName || null,
        ref_number: refNumber || null,
        created_at: new Date().toISOString(),
        items: [],
      } as any)
      return
    }

    // ── Online: sync to Supabase immediately ──
    const result = await checkout(checkoutData, business_id, cashier_id)

    setLoading(false)

    if (result.error || !result.transaction) {
      setError(result.error ?? 'Checkout failed')
      return
    }

    if (customerName) {
      setTabCustomer(tab.id, { id: customerId, name: customerName })
    }

    setReceipt(result.transaction)
  }

  // Show receipt after success
  if (receipt) {
    return (
      <ReceiptView
        transaction={receipt}
        items={tab.items}
        onDone={() => {
          setReceipt(null)
          onSuccess()
        }}
      />
    )
  }

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white dark:bg-surface-dark w-full sm:max-w-md rounded-t-2xl sm:rounded-xl max-h-[90vh] overflow-y-auto">

        {/* Header */}
        <div className="sticky top-0 bg-white dark:bg-surface-dark border-b border-default dark:border-default px-5 py-4 flex items-center justify-between rounded-t-2xl">
          <h2 className="font-semibold text-primary dark:text-primary">Checkout</h2>
          <button onClick={onClose} className="text-tertiary dark:text-primary0 hover:text-stone-600 dark:hover:text-tertiary">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="p-5 space-y-5">

          {/* Order summary */}
          <div className="bg-stone-50 dark:bg-surface-alt/60 rounded-xl p-4 space-y-2">
            <p className="text-xs font-medium text-primary0 dark:text-tertiary uppercase tracking-wide">Order Summary</p>
            {tab.items.map(item => (
              <div key={item.product_id} className="flex justify-between text-sm">
                <span className="text-stone-700 dark:text-tertiary">{item.product_name} × {item.qty}</span>
                <span className="font-medium text-primary dark:text-primary">{formatCurrency(item.subtotal)}</span>
              </div>
            ))}
            {discountAmt > 0 && (
              <div className="flex justify-between text-sm pt-1 border-t border-default dark:border-default">
                <span className="text-accent dark:text-accent">Discount</span>
                <span className="text-accent dark:text-accent">-{formatCurrency(discountAmt)}</span>
              </div>
            )}
            <div className="flex justify-between pt-2 border-t border-default dark:border-default">
              <span className="font-semibold text-primary dark:text-primary">Total</span>
              <span className="text-xl font-bold text-primary dark:text-primary">{formatCurrency(finalTotal)}</span>
            </div>
          </div>

          {/* Customer name */}
          <div className="relative">
            <label className="block text-sm font-medium text-stone-700 dark:text-tertiary mb-1.5">
              Customer name <span className="text-tertiary dark:text-primary0 font-normal">(optional)</span>
            </label>
            <input
              type="text"
              value={customerName}
              onChange={e => handleNameChange(e.target.value)}
              onFocus={() => setShowResults(true)}
              onBlur={() => setTimeout(() => setShowResults(false), 150)}
              placeholder="e.g. Juan dela Cruz"
              className="w-full px-3 py-2.5 rounded-xl border border-default dark:border-default text-sm focus:outline-none focus:border-accent dark:focus:border-accent"
            />
            {customerId && (
              <span className="absolute right-3 top-9 text-xs text-accent dark:text-accent font-medium">
                ✓ Linked
              </span>
            )}
            {showResults && customerResults.length > 0 && (
              <div className="absolute z-10 mt-1 w-full bg-white dark:bg-surface-dark border border-default dark:border-default rounded-xl shadow-lg max-h-48 overflow-y-auto">
                {customerResults.map(c => (
                  <button
                    key={c.id}
                    onClick={() => handleSelectCustomer(c)}
                    className="w-full text-left px-3 py-2 hover:bg-stone-50 dark:hover:bg-surface-alt/60 text-sm flex flex-col"
                  >
                    <span className="font-medium text-primary dark:text-primary">{c.name}</span>
                    {(c.phone || c.email) && (
                      <span className="text-xs text-tertiary dark:text-primary0">{c.phone || c.email}</span>
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Discount */}
          <div>
            <label className="block text-sm font-medium text-stone-700 dark:text-tertiary mb-1.5">
              Discount <span className="text-tertiary dark:text-primary0 font-normal">(optional)</span>
            </label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-tertiary dark:text-primary0 text-sm">₱</span>
              <input
                type="number"
                value={discount}
                onChange={e => setDiscount(e.target.value)}
                placeholder="0.00"
                min="0"
                max={total}
                className="w-full pl-7 pr-3 py-2.5 rounded-xl border border-default dark:border-default text-sm focus:outline-none focus:border-accent dark:focus:border-accent"
              />
            </div>
          </div>

          {/* Payment method */}
          <div>
            <label className="block text-sm font-medium text-stone-700 dark:text-tertiary mb-2">Payment method</label>
            <div className="grid grid-cols-5 gap-2">
              {PAYMENT_METHODS.map(m => (
                <button
                  key={m.value}
                  onClick={() => setPayment(m.value)}
                  className={`flex flex-col items-center gap-1 py-2.5 px-1 rounded-xl border text-xs font-medium transition-colors ${
                    payment === m.value
                      ? 'border-accent dark:border-accent bg-accent-light dark:bg-accent-light text-accent dark:text-accent'
                      : 'border-default dark:border-default text-stone-600 dark:text-tertiary hover:border-stone-300 dark:hover:border-stone-600'
                  }`}
                >
                  <span className="text-base">{m.icon}</span>
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {/* Reference number (non-cash) */}
          {!isCash && (
            <div>
              <label className="block text-sm font-medium text-stone-700 dark:text-tertiary mb-1.5">
                Reference number <span className="text-tertiary dark:text-primary0 font-normal">(optional)</span>
              </label>
              <input
                type="text"
                value={refNumber}
                onChange={e => setRefNumber(e.target.value)}
                placeholder="Transaction ref no."
                className="w-full px-3 py-2.5 rounded-xl border border-default dark:border-default text-sm focus:outline-none focus:border-accent dark:focus:border-accent"
              />
            </div>
          )}

          {/* Cash tendered */}
          {isCash && (
            <div>
              <label className="block text-sm font-medium text-stone-700 dark:text-tertiary mb-1.5">Amount tendered</label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-tertiary dark:text-primary0 text-sm">₱</span>
                <input
                  type="number"
                  value={amountTendered}
                  onChange={e => setAmountTendered(e.target.value)}
                  placeholder={finalTotal.toFixed(2)}
                  className="w-full pl-7 pr-3 py-2.5 rounded-xl border border-default dark:border-default text-sm focus:outline-none focus:border-accent dark:focus:border-accent"
                />
              </div>
              {/* Quick cash buttons */}
              <div className="flex gap-2 mt-2 flex-wrap">
                {[50, 100, 200, 500, 1000].filter(v => v >= finalTotal).slice(0, 4).map(v => (
                  <button
                    key={v}
                    onClick={() => setAmountTendered(String(v))}
                    className="text-xs px-3 py-1.5 rounded-lg border border-default dark:border-default text-stone-600 dark:text-tertiary hover:border-emerald-300 dark:hover:border-emerald-700 hover:text-accent dark:hover:text-accent transition-colors"
                  >
                    ₱{v}
                  </button>
                ))}
                <button
                  onClick={() => setAmountTendered(String(Math.ceil(finalTotal / 100) * 100))}
                  className="text-xs px-3 py-1.5 rounded-lg border border-default dark:border-default text-stone-600 dark:text-tertiary hover:border-emerald-300 dark:hover:border-emerald-700 hover:text-accent dark:hover:text-accent transition-colors"
                >
                  Exact
                </button>
              </div>

              {/* Change */}
              {tendered > 0 && (
                <div className="mt-3 bg-accent-light dark:bg-accent-light rounded-xl px-4 py-3 flex justify-between items-center">
                  <span className="text-sm text-accent dark:text-accent font-medium">Change</span>
                  <span className="text-lg font-bold text-accent dark:text-accent">{formatCurrency(change)}</span>
                </div>
              )}
            </div>
          )}

          {/* Error */}
          {error && (
            <div className="bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 text-sm rounded-xl px-4 py-3">
              {error}
            </div>
          )}

          {/* Submit */}
          <button
            onClick={handleCheckout}
            disabled={loading || !canCheckout}
            className="w-full btn-primary-bg btn-primary-hover disabled:bg-stone-200 dark:disabled:bg-stone-700 disabled:text-tertiary dark:disabled:text-primary0 text-white font-semibold py-3.5 rounded-xl text-sm transition-colors flex items-center justify-center gap-2"
          >
            {loading ? (
              <>
                <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V4.708A8 8 0 014 12z"/>
                </svg>
                Processing...
              </>
            ) : (
              `Confirm Payment · ${formatCurrency(finalTotal)}`
            )}
          </button>
        </div>
      </div>
    </div>
  )
}