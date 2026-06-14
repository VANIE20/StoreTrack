// ============================================
// STORETRACK - TRANSACTION DETAIL MODAL
// src/pages/transactions/TransactionDetail.tsx
// ============================================
import { useState } from 'react'
import { formatCurrency, formatDate, unitLabel } from '../../utils'
import { voidTransaction } from '../../supabase/transactions'
import { useAuthStore } from '../../store/authStore'
import type { Transaction } from '../../types'

interface Props {
  transaction: Transaction
  onClose: () => void
  onVoided: (id: string) => void
}

const paymentLabels: Record<string, string> = {
  cash: 'Cash',
  gcash: 'GCash',
  maya: 'Maya',
  bank_transfer: 'Bank Transfer',
  credit: 'Credit',
}

export default function TransactionDetail({ transaction, onClose, onVoided }: Props) {
  const { user } = useAuthStore()
  const [voiding, setVoiding] = useState(false)
  const [reason, setReason] = useState('')
  const [showVoidForm, setShowVoidForm] = useState(false)
  const [error, setError] = useState('')

  const canVoid = user?.profile.role === 'admin' || user?.profile.role === 'manager'

  const handleVoid = async () => {
    if (!reason.trim()) {
      setError('Please provide a reason for voiding this transaction.')
      return
    }
    setVoiding(true)
    setError('')
    const { error: voidError } = await voidTransaction(transaction.id, user!.id, reason.trim())
    setVoiding(false)
    if (voidError) {
      setError(voidError)
      return
    }
    onVoided(transaction.id)
    onClose()
  }

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-surface-dark w-full max-w-sm rounded-xl overflow-hidden shadow-xl max-h-[90vh] flex flex-col">

        {/* Header */}
        <div className="px-5 py-4 border-b border-default dark:border-default flex items-center justify-between">
          <div>
            <p className="font-bold text-primary dark:text-primary text-sm">{transaction.receipt_id}</p>
            <p className="text-xs text-tertiary dark:text-primary0 mt-0.5">{formatDate(transaction.created_at)}</p>
          </div>
          <button onClick={onClose} className="text-tertiary dark:text-primary0 hover:text-stone-600 dark:hover:text-tertiary">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4 text-sm">

          {transaction.status === 'voided' && (
            <div className="bg-red-50 dark:bg-red-900/20 border border-red-100 dark:border-red-800 rounded-xl px-3 py-2 text-xs text-red-600 dark:text-red-400">
              <p className="font-medium">Voided</p>
              {transaction.void_reason && <p className="mt-0.5">{transaction.void_reason}</p>}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <p className="text-tertiary dark:text-primary0">Cashier</p>
              <p className="font-medium text-primary dark:text-primary mt-0.5">{transaction.cashier?.full_name ?? '—'}</p>
            </div>
            <div>
              <p className="text-tertiary dark:text-primary0">Payment</p>
              <p className="font-medium text-primary dark:text-primary mt-0.5">
                {paymentLabels[transaction.payment_method] ?? transaction.payment_method}
                {transaction.ref_number && <span className="text-tertiary dark:text-primary0"> · {transaction.ref_number}</span>}
              </p>
            </div>
            {transaction.customer_name && (
              <div className="col-span-2">
                <p className="text-tertiary dark:text-primary0">Customer</p>
                <p className="font-medium text-primary dark:text-primary mt-0.5">
                  {transaction.customer_name}
                  {transaction.customer_phone && <span className="text-tertiary dark:text-primary0"> · {transaction.customer_phone}</span>}
                </p>
              </div>
            )}
          </div>

          {/* Items */}
          <div className="border-t border-default dark:border-default pt-3 space-y-2">
            {transaction.items?.map(item => (
              <div key={item.id} className="flex justify-between text-xs">
                <div>
                  <p className="font-medium text-primary dark:text-primary">{item.product_name}</p>
                  <p className="text-tertiary dark:text-primary0 mt-0.5">
                    {item.qty} {unitLabel(item.unit_type)} × {formatCurrency(item.unit_price)}
                  </p>
                </div>
                <p className="font-medium text-primary dark:text-primary">{formatCurrency(item.subtotal)}</p>
              </div>
            ))}
          </div>

          {/* Totals */}
          <div className="border-t border-default dark:border-default pt-3 space-y-1.5 text-xs">
            <div className="flex justify-between text-primary0 dark:text-tertiary">
              <span>Subtotal</span>
              <span>{formatCurrency(transaction.subtotal)}</span>
            </div>
            {transaction.discount_amount > 0 && (
              <div className="flex justify-between text-primary0 dark:text-tertiary">
                <span>Discount</span>
                <span>-{formatCurrency(transaction.discount_amount)}</span>
              </div>
            )}
            <div className="flex justify-between font-bold text-primary dark:text-primary text-sm pt-1">
              <span>Total</span>
              <span>{formatCurrency(transaction.total_amount)}</span>
            </div>
            {transaction.payment_method === 'cash' && (
              <>
                <div className="flex justify-between text-primary0 dark:text-tertiary">
                  <span>Tendered</span>
                  <span>{formatCurrency(transaction.amount_tendered ?? 0)}</span>
                </div>
                <div className="flex justify-between text-primary0 dark:text-tertiary">
                  <span>Change</span>
                  <span>{formatCurrency(transaction.change_due)}</span>
                </div>
              </>
            )}
          </div>

          {transaction.notes && (
            <div className="border-t border-default dark:border-default pt-3 text-xs">
              <p className="text-tertiary dark:text-primary0">Notes</p>
              <p className="text-stone-700 dark:text-tertiary mt-0.5">{transaction.notes}</p>
            </div>
          )}

          {/* Void form */}
          {canVoid && transaction.status === 'paid' && (
            <div className="border-t border-default dark:border-default pt-3">
              {!showVoidForm ? (
                <button
                  onClick={() => setShowVoidForm(true)}
                  className="w-full text-xs font-medium text-red-500 dark:text-red-400 border border-red-100 dark:border-red-800 py-2 rounded-xl hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
                >
                  Void transaction
                </button>
              ) : (
                <div className="space-y-2">
                  <textarea
                    value={reason}
                    onChange={e => setReason(e.target.value)}
                    placeholder="Reason for voiding..."
                    rows={2}
                    className="w-full px-3 py-2 rounded-xl border border-default dark:border-default text-xs focus:outline-none focus:border-red-300 dark:focus:border-red-700 resize-none"
                  />
                  {error && <p className="text-xs text-red-500 dark:text-red-400">{error}</p>}
                  <div className="flex gap-2">
                    <button
                      onClick={() => { setShowVoidForm(false); setError('') }}
                      className="flex-1 text-xs font-medium text-primary0 dark:text-tertiary border border-default dark:border-default py-2 rounded-xl hover:bg-stone-50 dark:hover:bg-surface-alt/60"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={handleVoid}
                      disabled={voiding}
                      className="flex-1 text-xs font-medium text-white bg-red-500 py-2 rounded-xl hover:bg-red-600 disabled:opacity-50"
                    >
                      {voiding ? 'Voiding...' : 'Confirm void'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
