// ============================================
// STORETRACK - TRANSACTION HISTORY
// src/pages/transactions/TransactionHistory.tsx
// ============================================
import { useEffect, useState } from 'react'
import { useAuthStore } from '../../store/authStore'
import { getTransactions, getTransaction } from '../../supabase/transactions'
import { formatCurrency, formatDate } from '../../utils'
import type { Transaction } from '../../types'
import TransactionDetail from './TransactionDetail'

const paymentLabels: Record<string, string> = {
  cash: 'Cash',
  gcash: 'GCash',
  maya: 'Maya',
  bank_transfer: 'Bank Transfer',
  credit: 'Credit',
}

const paymentColors: Record<string, string> = {
  cash: 'bg-accent-light dark:bg-accent-light text-accent dark:text-accent',
  gcash: 'bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-400',
  maya: 'bg-purple-50 dark:bg-purple-900/20 text-purple-700 dark:text-purple-400',
  bank_transfer: 'bg-canvas dark:bg-surface-alt text-stone-700 dark:text-tertiary',
  credit: 'bg-orange-50 dark:bg-orange-900/20 text-orange-700 dark:text-orange-400',
}

export default function TransactionHistory() {
  const { user } = useAuthStore()
  const business_id = user?.profile.business_id!

  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState<Transaction | null>(null)
  const [loadingDetail, setLoadingDetail] = useState(false)

  const load = async () => {
    setLoading(true)
    const data = await getTransactions(business_id)
    setTransactions(data)
    setLoading(false)
  }

  useEffect(() => { load() }, [business_id])

  const filtered = transactions.filter(t =>
    t.receipt_id.toLowerCase().includes(search.toLowerCase()) ||
    (t.customer_name ?? '').toLowerCase().includes(search.toLowerCase()) ||
    (t.cashier?.full_name ?? '').toLowerCase().includes(search.toLowerCase())
  )

  const handleSelect = async (txn: Transaction) => {
    setLoadingDetail(true)
    const full = await getTransaction(txn.id)
    setLoadingDetail(false)
    setSelected(full ?? txn)
  }

  const handleVoided = (id: string) => {
    setTransactions(prev =>
      prev.map(t => t.id === id ? { ...t, status: 'voided' } : t)
    )
  }

  const totalToday = transactions
    .filter(t => t.status === 'paid' && t.created_at.slice(0, 10) === new Date().toISOString().slice(0, 10))
    .reduce((s, t) => s + t.total_amount, 0)

  return (
    <div className="space-y-4 max-w-5xl mx-auto">

      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-primary dark:text-primary">Sales History</h1>
          <p className="text-sm text-primary0 dark:text-tertiary">
            {transactions.length} transactions · Today: {formatCurrency(totalToday)}
          </p>
        </div>
      </div>

      {/* Search */}
      <div className="relative">
        <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-tertiary dark:text-primary0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
        </svg>
        <input
          type="text"
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Search by receipt, customer, or cashier..."
          className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-default dark:border-default bg-white dark:bg-surface-dark text-sm focus:outline-none focus:border-accent dark:focus:border-accent"
        />
      </div>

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
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
          </svg>
          <p className="text-sm">{search ? `No transactions matching "${search}"` : 'No transactions yet'}</p>
        </div>
      ) : (
        <>
          {/* Desktop table */}
          <div className="hidden md:block bg-white dark:bg-surface-dark rounded-xl border border-default dark:border-default overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-stone-50 dark:bg-surface-alt/60 border-b border-default dark:border-default">
                <tr>
                  <th className="text-left px-4 py-3 font-medium text-primary0 dark:text-tertiary text-xs">Receipt</th>
                  <th className="text-left px-4 py-3 font-medium text-primary0 dark:text-tertiary text-xs">Date</th>
                  <th className="text-left px-4 py-3 font-medium text-primary0 dark:text-tertiary text-xs">Cashier</th>
                  <th className="text-left px-4 py-3 font-medium text-primary0 dark:text-tertiary text-xs">Payment</th>
                  <th className="text-right px-4 py-3 font-medium text-primary0 dark:text-tertiary text-xs">Total</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
                {filtered.map(txn => (
                  <tr
                    key={txn.id}
                    onClick={() => handleSelect(txn)}
                    className="hover:bg-stone-50 dark:hover:bg-surface-alt/60 transition-colors cursor-pointer"
                  >
                    <td className="px-4 py-3 font-mono text-xs text-primary dark:text-primary">
                      {txn.receipt_id}
                      {txn.customer_name && <p className="text-tertiary dark:text-primary0 mt-0.5 font-sans">{txn.customer_name}</p>}
                    </td>
                    <td className="px-4 py-3 text-primary0 dark:text-tertiary text-xs">{formatDate(txn.created_at)}</td>
                    <td className="px-4 py-3 text-primary0 dark:text-tertiary">{txn.cashier?.full_name ?? '—'}</td>
                    <td className="px-4 py-3">
                      <span className={`text-xs font-medium px-2 py-1 rounded-full ${paymentColors[txn.payment_method] ?? 'bg-canvas dark:bg-surface-alt text-stone-700 dark:text-tertiary'}`}>
                        {paymentLabels[txn.payment_method] ?? txn.payment_method}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-medium text-primary dark:text-primary">
                      {txn.status === 'voided' ? (
                        <span className="text-red-400 dark:text-red-300 line-through">{formatCurrency(txn.total_amount)}</span>
                      ) : (
                        formatCurrency(txn.total_amount)
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {txn.status === 'voided' && (
                        <span className="text-xs font-medium text-red-400 dark:text-red-300">Voided</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile cards */}
          <div className="md:hidden space-y-2">
            {filtered.map(txn => (
              <div
                key={txn.id}
                onClick={() => handleSelect(txn)}
                className="bg-white dark:bg-surface-dark rounded-xl border border-default dark:border-default p-4 cursor-pointer active:bg-stone-50 dark:active:bg-surface-alt/60"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="font-mono text-xs text-primary dark:text-primary">{txn.receipt_id}</p>
                    {txn.customer_name && <p className="text-xs text-tertiary dark:text-primary0 mt-0.5">{txn.customer_name}</p>}
                    <p className="text-xs text-tertiary dark:text-primary0 mt-0.5">{formatDate(txn.created_at)}</p>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <p className={`font-semibold ${txn.status === 'voided' ? 'text-red-400 dark:text-red-300 line-through' : 'text-primary dark:text-primary'}`}>
                      {formatCurrency(txn.total_amount)}
                    </p>
                    <span className={`text-xs font-medium px-2 py-0.5 rounded-full mt-1 inline-block ${paymentColors[txn.payment_method] ?? 'bg-canvas dark:bg-surface-alt text-stone-700 dark:text-tertiary'}`}>
                      {paymentLabels[txn.payment_method] ?? txn.payment_method}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {/* Detail modal */}
      {(selected || loadingDetail) && (
        loadingDetail && !selected ? (
          <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center">
            <svg className="animate-spin w-6 h-6 text-white" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V4.708A8 8 0 014 12z"/>
            </svg>
          </div>
        ) : selected && (
          <TransactionDetail
            transaction={selected}
            onClose={() => setSelected(null)}
            onVoided={handleVoided}
          />
        )
      )}
    </div>
  )
}