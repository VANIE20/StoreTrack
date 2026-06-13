// ============================================
// STORETRACK - RECEIPT VIEW
// src/pages/pos/ReceiptView.tsx
// ============================================
import { formatCurrency, formatDate } from '../../utils'
import type { Transaction, CartItem } from '../../types'
import { useAuthStore } from '../../store/authStore'

interface Props {
  transaction: Transaction
  items: CartItem[]
  onDone: () => void
}

export default function ReceiptView({ transaction, items, onDone }: Props) {
  const { user } = useAuthStore()
  const storeName = user?.profile.business?.name ?? 'StoreTrack'

  const paymentLabels: Record<string, string> = {
    cash: 'Cash',
    gcash: 'GCash',
    maya: 'Maya',
    bank_transfer: 'Bank Transfer',
    credit: 'Credit',
  }

  const handlePrint = () => window.print()

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
      <div className="bg-white w-full max-w-sm rounded-2xl overflow-hidden shadow-xl">

        {/* Success banner */}
        <div className="bg-green-500 px-5 py-4 text-white text-center">
          <div className="w-10 h-10 bg-white/20 rounded-full flex items-center justify-center mx-auto mb-2">
            <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <p className="font-bold text-lg">Payment received!</p>
          <p className="text-green-100 text-sm">{formatCurrency(transaction.total_amount)}</p>
        </div>

        {/* Receipt body */}
        <div className="p-5 font-mono text-xs space-y-3">
          <div className="text-center">
            <p className="font-bold text-sm text-gray-900">{storeName}</p>
            {user?.profile.business?.address && (
              <p className="text-gray-400">{user.profile.business.address}</p>
            )}
            <p className="text-gray-400 mt-1">{formatDate(transaction.created_at)}</p>
          </div>

          <div className="border-t border-dashed border-gray-200 pt-3">
            <div className="flex justify-between text-gray-500 mb-1">
              <span>Receipt</span>
              <span>{transaction.receipt_id}</span>
            </div>
            {transaction.customer_name && (
              <div className="flex justify-between text-gray-500">
                <span>Customer</span>
                <span>{transaction.customer_name}</span>
              </div>
            )}
          </div>

          <div className="border-t border-dashed border-gray-200 pt-3 space-y-1">
            {items.map(item => (
              <div key={item.product_id} className="flex justify-between">
                <span className="text-gray-700 flex-1 mr-2">
                  {item.product_name}
                  <br />
                  <span className="text-gray-400">{item.qty} × {formatCurrency(item.unit_price)}</span>
                </span>
                <span className="text-gray-900 font-medium">{formatCurrency(item.subtotal)}</span>
              </div>
            ))}
          </div>

          <div className="border-t border-dashed border-gray-200 pt-3 space-y-1">
            <div className="flex justify-between">
              <span className="text-gray-500">Subtotal</span>
              <span>{formatCurrency(transaction.subtotal)}</span>
            </div>
            {transaction.discount_amount > 0 && (
              <div className="flex justify-between text-green-600">
                <span>Discount</span>
                <span>-{formatCurrency(transaction.discount_amount)}</span>
              </div>
            )}
            <div className="flex justify-between font-bold text-sm pt-1">
              <span>TOTAL</span>
              <span>{formatCurrency(transaction.total_amount)}</span>
            </div>
          </div>

          <div className="border-t border-dashed border-gray-200 pt-3 space-y-1">
            <div className="flex justify-between text-gray-500">
              <span>Payment</span>
              <span>{paymentLabels[transaction.payment_method]}</span>
            </div>
            {transaction.payment_method === 'cash' && (
              <>
                <div className="flex justify-between text-gray-500">
                  <span>Tendered</span>
                  <span>{formatCurrency(transaction.amount_tendered ?? 0)}</span>
                </div>
                <div className="flex justify-between font-medium">
                  <span>Change</span>
                  <span>{formatCurrency(transaction.change_due)}</span>
                </div>
              </>
            )}
            {transaction.ref_number && (
              <div className="flex justify-between text-gray-500">
                <span>Ref#</span>
                <span>{transaction.ref_number}</span>
              </div>
            )}
          </div>

          <div className="text-center text-gray-400 pt-2 border-t border-dashed border-gray-200">
            <p>Thank you for your purchase!</p>
            <p>Powered by StoreTrack</p>
          </div>
        </div>

        {/* Actions */}
        <div className="px-5 pb-5 flex gap-2">
          <button
            onClick={handlePrint}
            className="flex-1 border border-gray-200 text-gray-600 font-medium py-2.5 rounded-xl text-sm hover:bg-gray-50 transition-colors"
          >
            Print
          </button>
          <button
            onClick={onDone}
            className="flex-1 bg-green-600 hover:bg-green-700 text-white font-medium py-2.5 rounded-xl text-sm transition-colors"
          >
            New sale
          </button>
        </div>
      </div>
    </div>
  )
}
