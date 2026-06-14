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

// ── Bulk-container config per unit type ─────────────────────────────────────
type BulkMode = 'sack' | 'container' | null

interface BulkConfig {
  mode: BulkMode
  label: string           // e.g. "sack/bag", "container/bottle"
  inputLabel: string      // e.g. "Number of sacks", "Number of containers"
  sizeLabel: string       // e.g. "Size per sack (kg)", "Size per container (L)"
  sizeUnit: string        // the base unit for the size field
  presets: number[]       // common sizes to quick-select
  defaultSize: string
}

function getBulkConfig(unit_type: string): BulkConfig | null {
  switch (unit_type) {
    case 'kg':
      return {
        mode: 'sack',
        label: 'sack / bag',
        inputLabel: 'Number of sacks',
        sizeLabel: 'Size per sack (kg)',
        sizeUnit: 'kg',
        presets: [25, 30, 50],
        defaultSize: '50',
      }
    case 'gram':
      return {
        mode: 'sack',
        label: 'sack / bag',
        inputLabel: 'Number of sacks',
        sizeLabel: 'Size per sack (kg)',
        sizeUnit: 'kg',
        presets: [1, 5, 25],
        defaultSize: '1',
      }
    case 'liter':
      return {
        mode: 'container',
        label: 'container / bottle',
        inputLabel: 'Number of containers',
        sizeLabel: 'Size per container (L)',
        sizeUnit: 'L',
        presets: [1, 5, 20],
        defaultSize: '1',
      }
    case 'ml':
      return {
        mode: 'container',
        label: 'container / bottle',
        inputLabel: 'Number of containers',
        sizeLabel: 'Size per container (mL)',
        sizeUnit: 'mL',
        presets: [250, 500, 1000],
        defaultSize: '500',
      }
    default:
      return null
  }
}

// Convert bulk size to the product's actual unit
// e.g. kg sack → grams if unit_type === 'gram'
// e.g. liter container → ml if unit_type === 'ml'
function sizeToProductUnit(sizeInBulkUnit: number, unit_type: string): number {
  if (unit_type === 'gram') return sizeInBulkUnit * 1000   // kg → g
  if (unit_type === 'ml')   return sizeInBulkUnit           // mL stays mL
  return sizeInBulkUnit                                      // kg→kg, L→L
}

export default function AdjustStock({ product, onClose, onDone }: Props) {
  const { user } = useAuthStore()
  const [type, setType] = useState<'restock' | 'correction'>('restock')
  const [amount, setAmount] = useState('')
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const bulkConfig = getBulkConfig(product.unit_type)
  const [useBulk, setUseBulk] = useState(false)
  const [bulkCount, setBulkCount] = useState('')
  const [bulkSize, setBulkSize] = useState(bulkConfig?.defaultSize ?? '')

  const business_id = user?.profile.business_id!

  // Total units added via bulk mode
  const bulkSizeInUnit = sizeToProductUnit(parseFloat(bulkSize) || 0, product.unit_type)
  const bulkTotal = (parseFloat(bulkCount) || 0) * bulkSizeInUnit

  // The effective numeric amount
  const numAmount = (useBulk && type === 'restock')
    ? bulkTotal
    : (parseFloat(amount) || 0)

  const qty_change = type === 'restock' ? numAmount : numAmount - product.stock_qty
  const preview = product.stock_qty + qty_change

  const fmt = (n: number) => n % 1 === 0 ? String(n) : n.toFixed(2)

  const handleSubmit = async () => {
    if (useBulk && type === 'restock') {
      if (bulkTotal <= 0) {
        setError(`Please enter the number of ${bulkConfig?.label ?? 'containers'} and size.`)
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
      <div className="bg-white dark:bg-surface-dark w-full max-w-sm rounded-xl overflow-hidden shadow-xl">

        {/* Header */}
        <div className="px-5 py-4 border-b border-default dark:border-default flex items-center justify-between">
          <div>
            <p className="font-bold text-primary dark:text-primary text-sm">Adjust stock</p>
            <p className="text-xs text-tertiary dark:text-primary0 mt-0.5">{product.name}</p>
          </div>
          <button onClick={onClose} className="text-tertiary dark:text-primary0 hover:text-stone-600 dark:hover:text-tertiary">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">

          {/* Current stock */}
          <div className="bg-stone-50 dark:bg-surface-alt/60 rounded-xl px-3 py-2.5 flex items-center justify-between text-sm">
            <span className="text-primary0 dark:text-tertiary">Current stock</span>
            <span className="font-semibold text-primary dark:text-primary">
              {fmt(product.stock_qty)} {unitLabel(product.unit_type)}
            </span>
          </div>

          {/* Type selector */}
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => { setType('restock'); setAmount(''); setError('') }}
              className={`text-sm font-medium py-2.5 rounded-xl border transition-colors ${
                type === 'restock'
                  ? 'bg-accent-light dark:bg-accent-light border-emerald-200 dark:border-emerald-800 text-accent dark:text-accent'
                  : 'border-default dark:border-default text-primary0 dark:text-tertiary hover:bg-stone-50 dark:hover:bg-surface-alt/60'
              }`}
            >
              Restock
            </button>
            <button
              onClick={() => { setType('correction'); setAmount(''); setUseBulk(false); setBulkCount(''); setError('') }}
              className={`text-sm font-medium py-2.5 rounded-xl border transition-colors ${
                type === 'correction'
                  ? 'bg-orange-50 dark:bg-orange-900/20 border-orange-200 dark:border-orange-800 text-orange-700 dark:text-orange-400'
                  : 'border-default dark:border-default text-primary0 dark:text-tertiary hover:bg-stone-50 dark:hover:bg-surface-alt/60'
              }`}
            >
              Correction
            </button>
          </div>

          {/* ── Bulk restock helper (kg, gram, liter, ml) ── */}
          {bulkConfig && type === 'restock' && (
            <div className="bg-stone-50 dark:bg-surface-alt/60 rounded-xl p-3 space-y-2">

              {/* Toggle */}
              <label className="flex items-center gap-2 text-xs font-medium text-stone-600 dark:text-tertiary cursor-pointer">
                <input
                  type="checkbox"
                  checked={useBulk}
                  onChange={e => { setUseBulk(e.target.checked); setBulkCount(''); setError('') }}
                  className="rounded accent-green-600"
                />
                Restock by {bulkConfig.label}
              </label>

              {useBulk && (
                <div className="space-y-2 pt-1">

                  {/* Preset size quick-select */}
                  <div>
                    <p className="text-xs text-tertiary dark:text-primary0 mb-1">Common sizes ({bulkConfig.sizeUnit})</p>
                    <div className="flex gap-1.5 flex-wrap">
                      {bulkConfig.presets.map(p => (
                        <button
                          key={p}
                          onClick={() => { setBulkSize(String(p)); setError('') }}
                          className={`text-xs px-2.5 py-1 rounded-lg border transition-colors ${
                            bulkSize === String(p)
                              ? 'btn-primary-bg text-white border-emerald-600 dark:border-accent'
                              : 'border-default dark:border-default text-primary0 dark:text-tertiary hover:bg-canvas dark:hover:bg-surface-alt'
                          }`}
                        >
                          {p} {bulkConfig.sizeUnit}
                        </button>
                      ))}
                      <button
                        onClick={() => { setBulkSize(''); setError('') }}
                        className={`text-xs px-2.5 py-1 rounded-lg border transition-colors ${
                          !bulkConfig.presets.includes(parseFloat(bulkSize))
                            ? 'btn-primary-bg text-white border-emerald-600 dark:border-accent'
                            : 'border-default dark:border-default text-primary0 dark:text-tertiary hover:bg-canvas dark:hover:bg-surface-alt'
                        }`}
                      >
                        Custom
                      </button>
                    </div>
                  </div>

                  {/* Count + Size inputs */}
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-xs text-tertiary dark:text-primary0 mb-1 block">{bulkConfig.inputLabel}</label>
                      <input
                        type="number"
                        step="any"
                        min="0"
                        value={bulkCount}
                        onChange={e => { setBulkCount(e.target.value); setError('') }}
                        placeholder="e.g. 2"
                        className="w-full px-3 py-2 rounded-lg border border-default dark:border-default text-sm focus:outline-none focus:border-accent dark:focus:border-accent"
                        autoFocus
                      />
                    </div>
                    <div>
                      <label className="text-xs text-tertiary dark:text-primary0 mb-1 block">{bulkConfig.sizeLabel}</label>
                      <input
                        type="number"
                        step="any"
                        min="0"
                        value={bulkSize}
                        onChange={e => { setBulkSize(e.target.value); setError('') }}
                        placeholder={`e.g. ${bulkConfig.defaultSize}`}
                        className="w-full px-3 py-2 rounded-lg border border-default dark:border-default text-sm focus:outline-none focus:border-accent dark:focus:border-accent"
                      />
                    </div>
                  </div>

                  {/* Running total */}
                  {bulkTotal > 0 && (
                    <div className="text-xs text-primary0 dark:text-tertiary pt-0.5">
                      {fmt(parseFloat(bulkCount))} × {fmt(parseFloat(bulkSize))} {bulkConfig.sizeUnit}
                      {' '}= <span className="font-semibold text-stone-700 dark:text-tertiary">{fmt(bulkTotal)} {unitLabel(product.unit_type)}</span> added
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Manual amount input (shown when NOT in bulk mode) */}
          {!(useBulk && type === 'restock') && (
            <div>
              <label className="text-xs font-medium text-primary0 dark:text-tertiary mb-1.5 block">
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
                className="w-full px-3 py-2.5 rounded-xl border border-default dark:border-default text-sm focus:outline-none focus:border-accent dark:focus:border-accent"
                autoFocus
              />
            </div>
          )}

          {/* Preview */}
          {(amount || (useBulk && bulkTotal > 0)) && (
            <div className="flex items-center justify-between text-sm px-1">
              <span className="text-primary0 dark:text-tertiary">New stock</span>
              <span className={`font-semibold ${preview < 0 ? 'text-red-500 dark:text-red-400' : 'text-primary dark:text-primary'}`}>
                {fmt(preview)} {unitLabel(product.unit_type)}
                <span className={`ml-2 text-xs font-normal ${qty_change >= 0 ? 'text-accent dark:text-accent' : 'text-red-500 dark:text-red-400'}`}>
                  ({qty_change >= 0 ? '+' : ''}{fmt(qty_change)})
                </span>
              </span>
            </div>
          )}

          {/* Note */}
          <div>
            <label className="text-xs font-medium text-primary0 dark:text-tertiary mb-1.5 block">
              Note {type === 'correction' && <span className="text-red-400 dark:text-red-300">(required)</span>}
            </label>
            <textarea
              value={note}
              onChange={e => setNote(e.target.value)}
              placeholder={
                type === 'restock'
                  ? 'e.g. New delivery from supplier'
                  : 'e.g. Recount after spot check'
              }
              rows={2}
              className="w-full px-3 py-2 rounded-xl border border-default dark:border-default text-sm focus:outline-none focus:border-accent dark:focus:border-accent resize-none"
            />
          </div>

          {error && <p className="text-xs text-red-500 dark:text-red-400">{error}</p>}

          {/* Actions */}
          <div className="flex gap-2 pt-1">
            <button
              onClick={onClose}
              className="flex-1 text-sm font-medium text-primary0 dark:text-tertiary border border-default dark:border-default py-2.5 rounded-xl hover:bg-stone-50 dark:hover:bg-surface-alt/60"
            >
              Cancel
            </button>
            <button
              onClick={handleSubmit}
              disabled={saving}
              className="flex-1 text-sm font-medium text-white btn-primary-bg py-2.5 rounded-xl btn-primary-hover disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}