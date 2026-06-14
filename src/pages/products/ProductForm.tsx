// ============================================
// STORETRACK - PRODUCT FORM
// src/pages/products/ProductForm.tsx
// ============================================
import { useState, useEffect } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { useAuthStore } from '../../store/authStore'
import { createProduct, updateProduct, getCategories, createCategory } from '../../supabase/products'
import type { Product, Category, UnitType } from '../../types'
import BarcodeScanner from '../../components/barcode/BarcodeScanner'

const schema = z.object({
  name: z.string().min(1, 'Product name is required'),
  barcode: z.string().optional(),
  sku: z.string().optional(),
  category_id: z.string().optional(),
  unit_type: z.enum(['piece', 'kg', 'liter', 'pack', 'gram', 'ml']),
  price: z.string().min(1, 'Price is required'),
  stock_qty: z.string(),
  low_stock_threshold: z.string(),
})

interface FormData {
  name: string
  barcode?: string
  sku?: string
  category_id?: string
  unit_type: UnitType
  price: string
  stock_qty: string
  low_stock_threshold: string
}

const UNIT_TYPES: { value: UnitType; label: string }[] = [
  { value: 'piece', label: 'Piece (pc)' },
  { value: 'kg',    label: 'Kilogram (kg)' },
  { value: 'liter', label: 'Liter (L)' },
  { value: 'pack',  label: 'Pack (pk)' },
  { value: 'gram',  label: 'Gram (g)' },
  { value: 'ml',    label: 'Milliliter (ml)' },
]

// ── Bulk-container config (same logic as AdjustStock) ───────────────────────
interface BulkConfig {
  label: string
  inputLabel: string
  sizeLabel: string
  sizeUnit: string
  presets: number[]
  defaultSize: string
}

function getBulkConfig(unit_type: UnitType): BulkConfig | null {
  switch (unit_type) {
    case 'kg':
      return { label: 'sack / bag', inputLabel: 'Number of sacks', sizeLabel: 'Size per sack (kg)', sizeUnit: 'kg', presets: [25, 30, 50], defaultSize: '50' }
    case 'gram':
      return { label: 'sack / bag', inputLabel: 'Number of sacks', sizeLabel: 'Size per sack (kg)', sizeUnit: 'kg', presets: [1, 5, 25], defaultSize: '1' }
    case 'liter':
      return { label: 'container / bottle', inputLabel: 'Number of containers', sizeLabel: 'Size per container (L)', sizeUnit: 'L', presets: [1, 5, 20], defaultSize: '1' }
    case 'ml':
      return { label: 'container / bottle', inputLabel: 'Number of containers', sizeLabel: 'Size per container (mL)', sizeUnit: 'mL', presets: [250, 500, 1000], defaultSize: '500' }
    default:
      return null
  }
}

function sizeToProductUnit(sizeInBulkUnit: number, unit_type: UnitType): number {
  if (unit_type === 'gram') return sizeInBulkUnit * 1000
  return sizeInBulkUnit
}

function fmt(n: number) { return n % 1 === 0 ? String(n) : n.toFixed(2) }

interface Props {
  product?: Product | null
  onDone: (product?: Product) => void
}

export default function ProductForm({ product, onDone }: Props) {
  const { user } = useAuthStore()
  const business_id = user?.profile.business_id!

  const [categories, setCategories] = useState<Category[]>([])
  const [newCategory, setNewCategory] = useState('')
  const [addingCategory, setAddingCategory] = useState<boolean>(false)
  const [serverError, setServerError] = useState('')
  const [showBarcodeScanner, setShowBarcodeScanner] = useState<boolean>(false)

  // Bulk stock entry state
  const [useBulk, setUseBulk] = useState(false)
  const [bulkCount, setBulkCount] = useState('')
  const [bulkSize, setBulkSize] = useState('')

  const isEdit = !!product

  const {
    register,
    handleSubmit,
    setValue,
    control,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({
    resolver: zodResolver(schema) as any,
    defaultValues: product
      ? {
          name: product.name,
          barcode: product.barcode ?? '',
          sku: product.sku,
          category_id: product.category_id ?? '',
          unit_type: product.unit_type,
          price: String(product.price),
          stock_qty: String(product.stock_qty),
          low_stock_threshold: String(product.low_stock_threshold),
        }
      : {
          unit_type: 'piece',
          stock_qty: '0',
          low_stock_threshold: '5',
        },
  })

  // Watch unit_type so the bulk helper reacts live
  const watchedUnit = useWatch({ control, name: 'unit_type' }) as UnitType
  const bulkConfig = getBulkConfig(watchedUnit)

  // Reset bulk state when unit type changes
  useEffect(() => {
    setUseBulk(false)
    setBulkCount('')
    setBulkSize(getBulkConfig(watchedUnit)?.defaultSize ?? '')
  }, [watchedUnit])

  // Sync bulk total → stock_qty field
  const bulkSizeInUnit = sizeToProductUnit(parseFloat(bulkSize) || 0, watchedUnit)
  const bulkTotal = (parseFloat(bulkCount) || 0) * bulkSizeInUnit
  useEffect(() => {
    if (useBulk && bulkConfig) {
      setValue('stock_qty', bulkTotal > 0 ? fmt(bulkTotal) : '0')
    }
  }, [useBulk, bulkTotal, bulkConfig, setValue])

  useEffect(() => {
    getCategories(business_id).then(setCategories)
  }, [business_id])

  const handleAddCategory = async () => {
    if (!newCategory.trim()) return
    setAddingCategory(true)
    const cat = await createCategory(business_id, newCategory.trim())
    if (cat) {
      setCategories(prev => [...prev, cat])
      setNewCategory('')
    }
    setAddingCategory(false)
  }

  const handleBarcodeScan = (barcode: string) => {
    setValue('barcode', barcode)
    setShowBarcodeScanner(false)
  }

  const onSubmit = async (data: FormData) => {
    setServerError('')

    const price = parseFloat(data.price)
    const stock_qty = parseFloat(data.stock_qty)
    const low_stock_threshold = parseFloat(data.low_stock_threshold)

    if (isNaN(price) || price <= 0) { setServerError('Price must be greater than 0'); return }
    if (isNaN(stock_qty) || stock_qty < 0) { setServerError('Stock cannot be negative'); return }

    const formData = {
      name: data.name,
      barcode: data.barcode || undefined,
      sku: data.sku || undefined,
      category_id: data.category_id || undefined,
      unit_type: data.unit_type,
      price,
      stock_qty,
      low_stock_threshold: isNaN(low_stock_threshold) ? 5 : low_stock_threshold,
    }

    if (isEdit) {
      const { product: updated, error } = await updateProduct(product.id, formData)
      if (error) { setServerError(error); return }
      onDone(updated ?? undefined)
    } else {
      const { product: created, error } = await createProduct(business_id, formData)
      if (error) { setServerError(error); return }
      onDone(created ?? undefined)
    }
  }

  return (
    <div className="max-w-xl mx-auto">

      {/* Header */}
      <div className="flex items-center gap-3 mb-6">
        <button onClick={() => onDone()} className="text-tertiary dark:text-primary0 hover:text-stone-700 dark:hover:text-tertiary">
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
        </button>
        <div>
          <h1 className="text-xl font-bold text-primary dark:text-primary">{isEdit ? 'Edit product' : 'Add product'}</h1>
          <p className="text-sm text-primary0 dark:text-tertiary">{isEdit ? product.name : 'Create a new product'}</p>
        </div>
      </div>

      <form onSubmit={handleSubmit(onSubmit as any)} className="space-y-4">

        {serverError && (
          <div className="bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 text-sm rounded-xl px-4 py-3">{serverError}</div>
        )}

        {/* Name */}
        <Field label="Product name *" error={errors.name?.message}>
          <input
            {...register('name')}
            placeholder="e.g. Mang Juan Rice 5kg"
            className={inputClass(!!errors.name)}
          />
        </Field>

        <div className="grid grid-cols-2 gap-3">
          {/* Barcode */}
          <Field label="Barcode" error={errors.barcode?.message}>
            <div className="flex gap-2">
              <input
                {...register('barcode')}
                placeholder="Scan or type"
                className={`flex-1 ${inputClass(!!errors.barcode)}`}
              />
              <button
                type="button"
                onClick={() => setShowBarcodeScanner(true)}
                className="flex-shrink-0 w-10 h-10 rounded-xl border border-default dark:border-default bg-stone-50 dark:bg-surface-alt/60 hover:bg-accent-light dark:hover:bg-accent-light hover:border-emerald-300 dark:hover:border-emerald-700 flex items-center justify-center text-primary0 dark:text-tertiary hover:text-accent dark:hover:text-accent transition-colors"
                title="Scan barcode"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8}
                    d="M3 9V5a2 2 0 012-2h4M3 15v4a2 2 0 002 2h4M15 3h4a2 2 0 012 2v4M15 21h4a2 2 0 002-2v-4M7 8v8M10 8v8M13 8v4M16 8v4M19 8v4" />
                </svg>
              </button>
            </div>
          </Field>

          {/* SKU */}
          <Field label="SKU (auto if blank)" error={errors.sku?.message}>
            <input
              {...register('sku')}
              placeholder="e.g. RIC-1001"
              className={inputClass(!!errors.sku)}
            />
          </Field>
        </div>

        {/* Category */}
        <Field label="Category" error={undefined}>
          <div className="flex gap-2">
            <select {...register('category_id')} className={`flex-1 ${inputClass(false)}`}>
              <option value="">— No category —</option>
              {categories.map(c => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
          <div className="flex gap-2 mt-2">
            <input
              value={newCategory}
              onChange={e => setNewCategory(e.target.value)}
              placeholder="New category name"
              className="flex-1 px-3 py-2 rounded-xl border border-default dark:border-default text-sm focus:outline-none focus:border-accent dark:focus:border-accent"
              onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), handleAddCategory())}
            />
            <button
              type="button"
              onClick={handleAddCategory}
              disabled={addingCategory}
              className="px-3 py-2 border border-default dark:border-default rounded-xl text-sm text-stone-600 dark:text-tertiary hover:bg-stone-50 dark:hover:bg-surface-alt/60"
            >
              Add
            </button>
          </div>
        </Field>

        {/* Unit type */}
        <Field label="Unit type *" error={errors.unit_type?.message}>
          <select {...register('unit_type')} className={inputClass(!!errors.unit_type)}>
            {UNIT_TYPES.map(u => (
              <option key={u.value} value={u.value}>{u.label}</option>
            ))}
          </select>
        </Field>

        {/* Price */}
        <Field label="Price (₱) *" error={errors.price?.message}>
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-tertiary dark:text-primary0 text-sm">₱</span>
            <input
              {...register('price')}
              type="number"
              step="0.01"
              min="0"
              placeholder="0.00"
              className={`${inputClass(!!errors.price)} pl-7`}
            />
          </div>
        </Field>

        {/* ── Stock qty with bulk helper ─────────────────────── */}
        <div className="grid grid-cols-2 gap-3">
          <Field label="Current stock *" error={errors.stock_qty?.message}>
            <input
              {...register('stock_qty')}
              type="number"
              step="any"
              min="0"
              placeholder="0"
              disabled={useBulk && !!bulkConfig}
              className={`${inputClass(!!errors.stock_qty)} ${useBulk && bulkConfig ? 'bg-stone-50 dark:bg-surface-alt/60 text-tertiary dark:text-primary0' : ''}`}
            />
          </Field>

          <Field label="Low stock alert at" error={errors.low_stock_threshold?.message}>
            <input
              {...register('low_stock_threshold')}
              type="number"
              min="0"
              placeholder="5"
              className={inputClass(!!errors.low_stock_threshold)}
            />
          </Field>
        </div>

        {/* Bulk entry panel — only for weight/volume units */}
        {bulkConfig && (
          <div className="bg-stone-50 dark:bg-surface-alt/60 rounded-xl p-3 space-y-2">
            <label className="flex items-center gap-2 text-xs font-medium text-stone-600 dark:text-tertiary cursor-pointer">
              <input
                type="checkbox"
                checked={useBulk}
                onChange={e => {
                  setUseBulk(e.target.checked)
                  if (!e.target.checked) setValue('stock_qty', '0')
                }}
                className="rounded accent-green-600"
              />
              Enter opening stock by {bulkConfig.label}
            </label>

            {useBulk && (
              <div className="space-y-2 pt-1">
                {/* Preset sizes */}
                <div>
                  <p className="text-xs text-tertiary dark:text-primary0 mb-1">Common sizes ({bulkConfig.sizeUnit})</p>
                  <div className="flex gap-1.5 flex-wrap">
                    {bulkConfig.presets.map(p => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => setBulkSize(String(p))}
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
                      type="button"
                      onClick={() => setBulkSize('')}
                      className={`text-xs px-2.5 py-1 rounded-lg border transition-colors ${
                        bulkSize !== '' && !bulkConfig.presets.includes(parseFloat(bulkSize))
                          ? 'btn-primary-bg text-white border-emerald-600 dark:border-accent'
                          : 'border-default dark:border-default text-primary0 dark:text-tertiary hover:bg-canvas dark:hover:bg-surface-alt'
                      }`}
                    >
                      Custom
                    </button>
                  </div>
                </div>

                {/* Count + size inputs */}
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-xs text-tertiary dark:text-primary0 mb-1 block">{bulkConfig.inputLabel}</label>
                    <input
                      type="number"
                      step="any"
                      min="0"
                      value={bulkCount}
                      onChange={e => setBulkCount(e.target.value)}
                      placeholder="e.g. 2"
                      className="w-full px-3 py-2 rounded-lg border border-default dark:border-default text-sm focus:outline-none focus:border-accent dark:focus:border-accent"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-tertiary dark:text-primary0 mb-1 block">{bulkConfig.sizeLabel}</label>
                    <input
                      type="number"
                      step="any"
                      min="0"
                      value={bulkSize}
                      onChange={e => setBulkSize(e.target.value)}
                      placeholder={bulkConfig.defaultSize}
                      className="w-full px-3 py-2 rounded-lg border border-default dark:border-default text-sm focus:outline-none focus:border-accent dark:focus:border-accent"
                    />
                  </div>
                </div>

                {/* Running total */}
                {bulkTotal > 0 && (
                  <div className="text-xs text-primary0 dark:text-tertiary pt-0.5">
                    {fmt(parseFloat(bulkCount))} × {fmt(parseFloat(bulkSize))} {bulkConfig.sizeUnit}
                    {' '}= <span className="font-semibold text-stone-700 dark:text-tertiary">{fmt(bulkTotal)} {watchedUnit}</span> opening stock
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Submit */}
        <div className="flex gap-3 pt-2">
          <button
            type="button"
            onClick={() => onDone()}
            className="flex-1 border border-default dark:border-default text-stone-600 dark:text-tertiary font-medium py-3 rounded-xl text-sm hover:bg-stone-50 dark:hover:bg-surface-alt/60 transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="flex-1 btn-primary-bg btn-primary-hover disabled:bg-emerald-300 dark:disabled:bg-emerald-700 text-white font-semibold py-3 rounded-xl text-sm transition-colors"
          >
            {isSubmitting ? 'Saving...' : isEdit ? 'Save changes' : 'Add product'}
          </button>
        </div>
      </form>

      {showBarcodeScanner && (
        <BarcodeScanner
          onScan={handleBarcodeScan}
          onClose={() => setShowBarcodeScanner(false)}
        />
      )}
    </div>
  )
}

function Field({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-sm font-medium text-stone-700 dark:text-tertiary mb-1.5">{label}</label>
      {children}
      {error && <p className="text-red-500 dark:text-red-400 text-xs mt-1">{error}</p>}
    </div>
  )
}

function inputClass(hasError: boolean) {
  return `w-full px-3 py-2.5 rounded-xl border text-sm focus:outline-none transition-colors ${
    hasError
      ? 'border-red-300 dark:border-red-700 bg-red-50 dark:bg-red-900/20 focus:border-red-400 dark:focus:border-red-500'
      : 'border-default dark:border-default bg-white dark:bg-surface-dark focus:border-accent dark:focus:border-accent'
  }`
}