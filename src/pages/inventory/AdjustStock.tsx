// ============================================
// STORETRACK - ADJUST STOCK MODAL
// src/pages/inventory/AdjustStock.tsx
// ============================================
import { useState } from 'react'
import { adjustStock } from '../../supabase/products'
import { useAuthStore } from '../../store/authStore'
import { unitLabel } from '../../utils'
import type { Product } from '../../types'

interface Props {
  product: Product
  onClose: () => void
  onDone: (product_id: string, qty_after: number) => void
}

export default function AdjustStock({ product, onClose, onDone }: Props) {
  const { user } = useAuthStore()
  const [type, setType] = useState<'restock' | 'correction'>('restock')
  const [amount, setAmount] = useState('')
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  // Sack-based restock helper (for kg/gram products bought in sacks)
  const isWeightUnit = product.unit_type === 'kg' || product.unit_type === 'gram'
  const [useSacks, setUseSacks] = useState(false)
  const [sackCount, setSackCount] = useState('')
  const [sackSize, setSackSize] = useState('50') // default 50kg sack

  const business_id = user?.profile.business_id!
  const sackTotalKg = (parseFloat(sackCount) || 0) * (parseFloat(sackSize) || 0)
  // If product unit is grams, convert sack kg total to grams (1kg = 1000g)
  const sackTotalInUnit = product.unit_type === 'gram' ? sackTotalKg * 1000 : sackTotalKg
  const numAmount = (useSacks && type === 'restock') ? sackTotalInUnit : (parseFloat(amount) || 0)

  // For restock, amount is always added.
  // For correction, the amount represents the NEW total stock — qty_change is the difference.
  const qty_change = type === 'restock' ? numAmount : numAmount - product.stock_qty
  const preview = product.stock_qty + qty_change

  const handleSubmit = async () => {
    if (useSacks && type === 'restock') {
      if (numAmount <= 0) {
        setError('Please enter the number of sacks and sack size.')
        return
      }
    } else if (!amount || numAmount < 0) {
      setError('Please enter a valid amount.')
      return
    }
    if (type === 'correction' && !note.trim()) {
      setError('Please add a note explaining the correction.')
      return
    }
    if (preview < 0) {
      setError('Resulting stock cannot be negative.')
      return
    }
    if (qty_change === 0) {
      setError('No change in stock.')
      return
    }

    setSaving(true)
    setError('')
    const { error: adjustError } = await adjustStock(
      product.id,
      qty_change,
      type,
      user!.id,
      business_id,
      note.trim() || undefined
    )
    setSaving(false)

    if (adjustError) {
      setError(adjustError)
      return
    }
    onDone(product.id, preview)
  }

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
      <div className="bg-white w-full max-w-sm rounded-2xl overflow-hidden shadow-xl">

        {/* Header */}
        <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
          <div>
            <p className="font-bold text-gray-900 text-sm">Adjust stock</p>
            <p className="text-xs text-gray-400 mt-0.5">{product.name}</p>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">

          {/* Current stock */}
          <div className="bg-gray-50 rounded-xl px-3 py-2.5 flex items-center justify-between text-sm">
            <span className="text-gray-500">Current stock</span>
            <span className="font-semibold text-gray-900">
              {product.stock_qty} {unitLabel(product.unit_type)}
            </span>
          </div>

          {/* Type selector */}
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => { setType('restock'); setAmount(''); setError('') }}
              className={`text-sm font-medium py-2.5 rounded-xl border transition-colors ${
                type === 'restock'
                  ? 'bg-green-50 border-green-200 text-green-700'
                  : 'border-gray-200 text-gray-500 hover:bg-gray-50'
              }`}
            >
              Restock
            </button>
            <button
              onClick={() => { setType('correction'); setAmount(''); setUseSacks(false); setSackCount(''); setError('') }}
              className={`text-sm font-medium py-2.5 rounded-xl border transition-colors ${
                type === 'correction'
                  ? 'bg-orange-50 border-orange-200 text-orange-700'
                  : 'border-gray-200 text-gray-500 hover:bg-gray-50'
              }`}
            >
              Correction
            </button>
          </div>

          {/* Sack-based restock helper (weight-based products only) */}
          {isWeightUnit && type === 'restock' && (
            <div className="bg-gray-50 rounded-xl p-3 space-y-2">
              <label className="flex items-center gap-2 text-xs font-medium text-gray-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={useSacks}
                  onChange={e => { setUseSacks(e.target.checked); setError('') }}
                  className="rounded accent-green-600"
                />
                Restock by sack/bag
              </label>

              {useSacks && (
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <div>
                    <label className="text-xs text-gray-400 mb-1 block">Number of sacks</label>
                    <input
                      type="number"
                      step="any"
                      min="0"
                      value={sackCount}
                      onChange={e => { setSackCount(e.target.value); setError('') }}
                      placeholder="e.g. 1"
                      className="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm focus:outline-none focus:border-green-400"
                      autoFocus
                    />
                  </div>
                  <div>
                    <label className="text-xs text-gray-400 mb-1 block">Size per sack (kg)</label>
                    <input
                      type="number"
                      step="any"
                      min="0"
                      value={sackSize}
                      onChange={e => { setSackSize(e.target.value); setError('') }}
                      placeholder="e.g. 50"
                      className="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm focus:outline-none focus:border-green-400"
                    />
                  </div>
                  {sackTotalKg > 0 && (
                    <p className="col-span-2 text-xs text-gray-500">
                      = {sackTotalInUnit % 1 === 0 ? sackTotalInUnit : sackTotalInUnit.toFixed(2)} {unitLabel(product.unit_type)} added to stock
                    </p>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Amount input */}
          {!(useSacks && type === 'restock') && (
            <div>
              <label className="text-xs font-medium text-gray-500 mb-1.5 block">
                {type === 'restock'
                  ? `Add quantity (${unitLabel(product.unit_type)})`
                  : `New total stock (${unitLabel(product.unit_type)})`}
              </label>
              <input
                type="number"
                step="any"
                min="0"
                value={amount}
                onChange={e => { setAmount(e.target.value); setError('') }}
                placeholder={type === 'restock' ? 'e.g. 50' : `e.g. ${product.stock_qty}`}
                className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-green-400"
                autoFocus
              />
            </div>
          )}

          {/* Preview */}
          {(amount || (useSacks && numAmount > 0)) && (
            <div className="flex items-center justify-between text-sm px-1">
              <span className="text-gray-500">New stock</span>
              <span className={`font-semibold ${preview < 0 ? 'text-red-500' : 'text-gray-900'}`}>
                {preview} {unitLabel(product.unit_type)}
                <span className={`ml-2 text-xs font-normal ${qty_change >= 0 ? 'text-green-600' : 'text-red-500'}`}>
                  ({qty_change >= 0 ? '+' : ''}{qty_change.toFixed(qty_change % 1 === 0 ? 0 : 2)})
                </span>
              </span>
            </div>
          )}

          {/* Note */}
          <div>
            <label className="text-xs font-medium text-gray-500 mb-1.5 block">
              Note {type === 'correction' && <span className="text-red-400">(required)</span>}
            </label>
            <textarea
              value={note}
              onChange={e => setNote(e.target.value)}
              placeholder={type === 'restock' ? 'e.g. New delivery from supplier' : 'e.g. Recount after spot check'}
              rows={2}
              className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-green-400 resize-none"
            />
          </div>

          {error && <p className="text-xs text-red-500">{error}</p>}

          {/* Actions */}
          <div className="flex gap-2 pt-1">
            <button
              onClick={onClose}
              className="flex-1 text-sm font-medium text-gray-500 border border-gray-200 py-2.5 rounded-xl hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              onClick={handleSubmit}
              disabled={saving}
              className="flex-1 text-sm font-medium text-white bg-green-600 py-2.5 rounded-xl hover:bg-green-700 disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}