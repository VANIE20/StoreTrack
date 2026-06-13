// ============================================
// STORETRACK - CHECKOUT MODAL
// src/pages/pos/CheckoutModal.tsx
// ============================================
import { useState } from 'react'
import { useAuthStore } from '../../store/authStore'
import { checkout } from '../../supabase/transactions'
import { formatCurrency } from '../../utils'
import type { Tab, PaymentMethod, Transaction } from '../../types'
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
  const business_id = user?.profile.business_id!
  const cashier_id = user?.id!

  const [payment, setPayment] = useState<PaymentMethod>('cash')
  const [amountTendered, setAmountTendered] = useState('')
  const [refNumber, setRefNumber] = useState('')
  const [customerName, setCustomerName] = useState(tab.customer_name === 'Customer' ? '' : tab.customer_name)
  const [discount, setDiscount] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [receipt, setReceipt] = useState<Transaction | null>(null)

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

    const result = await checkout(
      {
        tab,
        payment_method: payment,
        ref_number: refNumber || undefined,
        customer_name: customerName || undefined,
        amount_tendered: isCash ? (tendered || finalTotal) : finalTotal,
        discount_amount: discountAmt,
      },
      business_id,
      cashier_id
    )

    setLoading(false)

    if (result.error || !result.transaction) {
      setError(result.error ?? 'Checkout failed')
      return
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
      <div className="bg-white w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl max-h-[90vh] overflow-y-auto">

        {/* Header */}
        <div className="sticky top-0 bg-white border-b border-gray-100 px-5 py-4 flex items-center justify-between rounded-t-2xl">
          <h2 className="font-semibold text-gray-900">Checkout</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="p-5 space-y-5">

          {/* Order summary */}
          <div className="bg-gray-50 rounded-xl p-4 space-y-2">
            <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">Order Summary</p>
            {tab.items.map(item => (
              <div key={item.product_id} className="flex justify-between text-sm">
                <span className="text-gray-700">{item.product_name} × {item.qty}</span>
                <span className="font-medium text-gray-900">{formatCurrency(item.subtotal)}</span>
              </div>
            ))}
            {discountAmt > 0 && (
              <div className="flex justify-between text-sm pt-1 border-t border-gray-200">
                <span className="text-green-600">Discount</span>
                <span className="text-green-600">-{formatCurrency(discountAmt)}</span>
              </div>
            )}
            <div className="flex justify-between pt-2 border-t border-gray-200">
              <span className="font-semibold text-gray-900">Total</span>
              <span className="text-xl font-bold text-gray-900">{formatCurrency(finalTotal)}</span>
            </div>
          </div>

          {/* Customer name */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">
              Customer name <span className="text-gray-400 font-normal">(optional)</span>
            </label>
            <input
              type="text"
              value={customerName}
              onChange={e => setCustomerName(e.target.value)}
              placeholder="e.g. Juan dela Cruz"
              className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-green-400"
            />
          </div>

          {/* Discount */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">
              Discount <span className="text-gray-400 font-normal">(optional)</span>
            </label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm">₱</span>
              <input
                type="number"
                value={discount}
                onChange={e => setDiscount(e.target.value)}
                placeholder="0.00"
                min="0"
                max={total}
                className="w-full pl-7 pr-3 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-green-400"
              />
            </div>
          </div>

          {/* Payment method */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Payment method</label>
            <div className="grid grid-cols-5 gap-2">
              {PAYMENT_METHODS.map(m => (
                <button
                  key={m.value}
                  onClick={() => setPayment(m.value)}
                  className={`flex flex-col items-center gap-1 py-2.5 px-1 rounded-xl border text-xs font-medium transition-colors ${
                    payment === m.value
                      ? 'border-green-500 bg-green-50 text-green-700'
                      : 'border-gray-200 text-gray-600 hover:border-gray-300'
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
              <label className="block text-sm font-medium text-gray-700 mb-1.5">
                Reference number <span className="text-gray-400 font-normal">(optional)</span>
              </label>
              <input
                type="text"
                value={refNumber}
                onChange={e => setRefNumber(e.target.value)}
                placeholder="Transaction ref no."
                className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-green-400"
              />
            </div>
          )}

          {/* Cash tendered */}
          {isCash && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Amount tendered</label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm">₱</span>
                <input
                  type="number"
                  value={amountTendered}
                  onChange={e => setAmountTendered(e.target.value)}
                  placeholder={finalTotal.toFixed(2)}
                  className="w-full pl-7 pr-3 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-green-400"
                />
              </div>
              {/* Quick cash buttons */}
              <div className="flex gap-2 mt-2 flex-wrap">
                {[50, 100, 200, 500, 1000].filter(v => v >= finalTotal).slice(0, 4).map(v => (
                  <button
                    key={v}
                    onClick={() => setAmountTendered(String(v))}
                    className="text-xs px-3 py-1.5 rounded-lg border border-gray-200 text-gray-600 hover:border-green-300 hover:text-green-600 transition-colors"
                  >
                    ₱{v}
                  </button>
                ))}
                <button
                  onClick={() => setAmountTendered(String(Math.ceil(finalTotal / 100) * 100))}
                  className="text-xs px-3 py-1.5 rounded-lg border border-gray-200 text-gray-600 hover:border-green-300 hover:text-green-600 transition-colors"
                >
                  Exact
                </button>
              </div>

              {/* Change */}
              {tendered > 0 && (
                <div className="mt-3 bg-green-50 rounded-xl px-4 py-3 flex justify-between items-center">
                  <span className="text-sm text-green-700 font-medium">Change</span>
                  <span className="text-lg font-bold text-green-700">{formatCurrency(change)}</span>
                </div>
              )}
            </div>
          )}

          {/* Error */}
          {error && (
            <div className="bg-red-50 text-red-600 text-sm rounded-xl px-4 py-3">
              {error}
            </div>
          )}

          {/* Submit */}
          <button
            onClick={handleCheckout}
            disabled={loading || !canCheckout}
            className="w-full bg-green-600 hover:bg-green-700 disabled:bg-gray-200 disabled:text-gray-400 text-white font-semibold py-3.5 rounded-xl text-sm transition-colors flex items-center justify-center gap-2"
          >
            {loading ? (
              <>
                <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 12h4z"/>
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
