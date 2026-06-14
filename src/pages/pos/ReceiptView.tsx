// ============================================
// STORETRACK - RECEIPT VIEW
// src/pages/pos/ReceiptView.tsx
// ============================================
import { useState } from 'react'
import { formatCurrency, formatDate } from '../../utils'
import type { Transaction, CartItem } from '../../types'
import { useAuthStore } from '../../store/authStore'
import { generateReceiptPDF } from '../../components/receipt/pdfReceipt'

interface Props {
  transaction: Transaction
  items: CartItem[]
  onDone: () => void
}

export default function ReceiptView({ transaction, items, onDone }: Props) {
  const { user } = useAuthStore()
  const storeName = user?.profile.business?.name ?? 'StoreTrack'
  const storeAddress = user?.profile.business?.address

  const [pdfLoading, setPdfLoading] = useState(false)

  const paymentLabels: Record<string, string> = {
    cash: 'Cash',
    gcash: 'GCash',
    maya: 'Maya',
    bank_transfer: 'Bank Transfer',
    credit: 'Credit',
  }

  const handlePrint = () => window.print()

  const handleDownloadPDF = async () => {
    setPdfLoading(true)
    try {
      // jsPDF is loaded lazily here — import() keeps it out of the initial bundle
      await import('jspdf') // pre-warm the module
      generateReceiptPDF(transaction, items, storeName, storeAddress)
    } catch (err) {
      console.error('PDF generation failed:', err)
    } finally {
      setPdfLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-surface-dark w-full max-w-sm rounded-xl overflow-hidden shadow-xl">

        {/* Success banner */}
        <div className="bg-success px-5 py-4 text-white text-center">
          <div className="w-10 h-10 bg-white/20 rounded-full flex items-center justify-center mx-auto mb-2">
            <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <p className="font-bold text-lg">Payment received!</p>
          <p className="text-emerald-100 dark:text-emerald-200 text-sm">{formatCurrency(transaction.total_amount)}</p>
        </div>

        {/* Receipt body */}
        <div className="p-5 font-mono text-xs space-y-3">
          <div className="text-center">
            <p className="font-bold text-sm text-primary dark:text-primary">{storeName}</p>
            {storeAddress && (
              <p className="text-tertiary dark:text-primary0">{storeAddress}</p>
            )}
            <p className="text-tertiary dark:text-primary0 mt-1">{formatDate(transaction.created_at)}</p>
          </div>

          <div className="border-t border-dashed border-default dark:border-default pt-3">
            <div className="flex justify-between text-primary0 dark:text-tertiary mb-1">
              <span>Receipt</span>
              <span>{transaction.receipt_id}</span>
            </div>
            {transaction.customer_name && (
              <div className="flex justify-between text-primary0 dark:text-tertiary">
                <span>Customer</span>
                <span>{transaction.customer_name}</span>
              </div>
            )}
          </div>

          <div className="border-t border-dashed border-default dark:border-default pt-3 space-y-1">
            {items.map(item => (
              <div key={item.product_id} className="flex justify-between">
                <span className="text-stone-700 dark:text-tertiary flex-1 mr-2">
                  {item.product_name}
                  <br />
                  <span className="text-tertiary dark:text-primary0">{item.qty} × {formatCurrency(item.unit_price)}</span>
                </span>
                <span className="text-primary dark:text-primary font-medium">{formatCurrency(item.subtotal)}</span>
              </div>
            ))}
          </div>

          <div className="border-t border-dashed border-default dark:border-default pt-3 space-y-1">
            <div className="flex justify-between">
              <span className="text-primary0 dark:text-tertiary">Subtotal</span>
              <span>{formatCurrency(transaction.subtotal)}</span>
            </div>
            {transaction.discount_amount > 0 && (
              <div className="flex justify-between text-accent dark:text-accent">
                <span>Discount</span>
                <span>-{formatCurrency(transaction.discount_amount)}</span>
              </div>
            )}
            <div className="flex justify-between font-bold text-sm pt-1">
              <span>TOTAL</span>
              <span>{formatCurrency(transaction.total_amount)}</span>
            </div>
          </div>

          <div className="border-t border-dashed border-default dark:border-default pt-3 space-y-1">
            <div className="flex justify-between text-primary0 dark:text-tertiary">
              <span>Payment</span>
              <span>{paymentLabels[transaction.payment_method]}</span>
            </div>
            {transaction.payment_method === 'cash' && (
              <>
                <div className="flex justify-between text-primary0 dark:text-tertiary">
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
              <div className="flex justify-between text-primary0 dark:text-tertiary">
                <span>Ref#</span>
                <span>{transaction.ref_number}</span>
              </div>
            )}
          </div>

          <div className="text-center text-tertiary dark:text-primary0 pt-2 border-t border-dashed border-default dark:border-default">
            <p>Thank you for your purchase!</p>
            <p>Powered by StoreTrack</p>
          </div>
        </div>

        {/* Actions */}
        <div className="px-5 pb-5 space-y-2">
          {/* Top row: Print + PDF */}
          <div className="flex gap-2">
            <button
              onClick={handlePrint}
              className="flex-1 border border-default dark:border-default text-stone-600 dark:text-tertiary font-medium py-2.5 rounded-xl text-sm hover:bg-stone-50 dark:hover:bg-surface-alt/60 transition-colors flex items-center justify-center gap-1.5"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
              </svg>
              Print
            </button>
            <button
              onClick={handleDownloadPDF}
              disabled={pdfLoading}
              className="flex-1 border border-default dark:border-default text-stone-600 dark:text-tertiary font-medium py-2.5 rounded-xl text-sm hover:bg-stone-50 dark:hover:bg-surface-alt/60 disabled:opacity-50 transition-colors flex items-center justify-center gap-1.5"
            >
              {pdfLoading ? (
                <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V4.708A8 8 0 014 12z"/>
                </svg>
              ) : (
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
              )}
              {pdfLoading ? 'Saving…' : 'Save PDF'}
            </button>
          </div>

          {/* New sale */}
          <button
            onClick={onDone}
            className="w-full btn-primary-bg btn-primary-hover text-white font-medium py-2.5 rounded-xl text-sm transition-colors"
          >
            New sale
          </button>
        </div>
      </div>
    </div>
  )
}