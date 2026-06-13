// ============================================
// STORETRACK - SETTINGS
// src/pages/settings/Settings.tsx
// ============================================
import { useState } from 'react'
import { useAuthStore } from '../../store/authStore'
import { updateBusiness } from '../../supabase/business'
import { changePassword } from '../../supabase/auth'
import { exportProductsCSV, exportTransactionsCSV, exportTransactionItemsCSV } from '../../backup/csvExport'

export default function Settings() {
  const { user, setUser } = useAuthStore()
  const isAdmin = user?.profile.role === 'admin'
  const business = user?.profile.business

  // ── Store info form ──
  const [storeName, setStoreName] = useState(business?.name ?? '')
  const [storePhone, setStorePhone] = useState(business?.phone ?? '')
  const [storeAddress, setStoreAddress] = useState(business?.address ?? '')
  const [savingStore, setSavingStore] = useState(false)
  const [storeMsg, setStoreMsg] = useState('')
  const [storeErr, setStoreErr] = useState('')

  // ── Password form ──
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [savingPassword, setSavingPassword] = useState(false)
  const [passwordMsg, setPasswordMsg] = useState('')
  const [passwordErr, setPasswordErr] = useState('')

  // ── Backup export ──
  const [exporting, setExporting] = useState<string | null>(null)
  const [exportMsg, setExportMsg] = useState('')

  const handleSaveStore = async () => {
    if (!business) return
    if (!storeName.trim()) {
      setStoreErr('Store name is required.')
      return
    }
    setSavingStore(true)
    setStoreErr('')
    setStoreMsg('')

    const { business: updated, error } = await updateBusiness(business.id, {
      name: storeName.trim(),
      phone: storePhone.trim() || undefined,
      address: storeAddress.trim() || undefined,
    })

    setSavingStore(false)

    if (error || !updated) {
      setStoreErr(error ?? 'Failed to save store settings.')
      return
    }

    // Update local state so changes reflect immediately
    if (user) {
      setUser({
        ...user,
        profile: { ...user.profile, business: updated },
      })
    }
    setStoreMsg('Store settings saved.')
  }

  const handleChangePassword = async () => {
    setPasswordErr('')
    setPasswordMsg('')

    if (newPassword.length < 8) {
      setPasswordErr('Password must be at least 8 characters.')
      return
    }
    if (newPassword !== confirmPassword) {
      setPasswordErr('Passwords do not match.')
      return
    }

    setSavingPassword(true)
    const result = await changePassword(newPassword)
    setSavingPassword(false)

    if (!result.success) {
      setPasswordErr(result.error ?? 'Failed to update password.')
      return
    }

    setNewPassword('')
    setConfirmPassword('')
    setPasswordMsg('Password updated.')
  }

  const handleExport = async (type: 'products' | 'transactions' | 'items') => {
    if (!user?.profile.business_id) return
    setExporting(type)
    setExportMsg('')

    try {
      let result: { count: number }
      if (type === 'products') {
        result = await exportProductsCSV(user.profile.business_id)
        setExportMsg(`Exported ${result.count} products.`)
      } else if (type === 'transactions') {
        result = await exportTransactionsCSV(user.profile.business_id)
        setExportMsg(`Exported ${result.count} transactions.`)
      } else {
        result = await exportTransactionItemsCSV(user.profile.business_id)
        setExportMsg(`Exported ${result.count} line items.`)
      }
    } catch {
      setExportMsg('Export failed. Please try again.')
    }

    setExporting(null)
  }

  return (
    <div className="space-y-4 max-w-2xl mx-auto">

      <div>
        <h1 className="text-xl font-bold text-gray-900">Settings</h1>
        <p className="text-sm text-gray-500">{user?.profile.full_name} · {user?.email}</p>
      </div>

      {/* Store info — admin only */}
      {isAdmin && business && (
        <div className="bg-white rounded-2xl border border-gray-100 p-5 space-y-4">
          <p className="text-sm font-semibold text-gray-900">Store information</p>

          <div className="space-y-3">
            <div>
              <label className="text-xs font-medium text-gray-500 mb-1.5 block">Store name</label>
              <input
                type="text"
                value={storeName}
                onChange={e => setStoreName(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-green-400"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-gray-500 mb-1.5 block">Phone</label>
              <input
                type="text"
                value={storePhone}
                onChange={e => setStorePhone(e.target.value)}
                placeholder="e.g. 09171234567"
                className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-green-400"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-gray-500 mb-1.5 block">Address</label>
              <input
                type="text"
                value={storeAddress}
                onChange={e => setStoreAddress(e.target.value)}
                placeholder="e.g. Makati City"
                className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-green-400"
              />
            </div>
          </div>

          {storeErr && <p className="text-xs text-red-500">{storeErr}</p>}
          {storeMsg && <p className="text-xs text-green-600">{storeMsg}</p>}

          <button
            onClick={handleSaveStore}
            disabled={savingStore}
            className="text-sm font-medium text-white bg-green-600 px-4 py-2.5 rounded-xl hover:bg-green-700 disabled:opacity-50"
          >
            {savingStore ? 'Saving...' : 'Save store info'}
          </button>
        </div>
      )}

      {/* Account / password */}
      <div className="bg-white rounded-2xl border border-gray-100 p-5 space-y-4">
        <p className="text-sm font-semibold text-gray-900">Account</p>

        <div className="grid grid-cols-2 gap-3 text-sm">
          <div>
            <p className="text-xs text-gray-400">Name</p>
            <p className="font-medium text-gray-900 mt-0.5">{user?.profile.full_name}</p>
          </div>
          <div>
            <p className="text-xs text-gray-400">Role</p>
            <p className="font-medium text-gray-900 mt-0.5 capitalize">{user?.profile.role}</p>
          </div>
        </div>

        <div className="border-t border-gray-100 pt-4 space-y-3">
          <p className="text-xs font-medium text-gray-500">Change password</p>
          <div>
            <input
              type="password"
              value={newPassword}
              onChange={e => setNewPassword(e.target.value)}
              placeholder="New password (min. 8 characters)"
              className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-green-400"
            />
          </div>
          <div>
            <input
              type="password"
              value={confirmPassword}
              onChange={e => setConfirmPassword(e.target.value)}
              placeholder="Confirm new password"
              className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-green-400"
            />
          </div>

          {passwordErr && <p className="text-xs text-red-500">{passwordErr}</p>}
          {passwordMsg && <p className="text-xs text-green-600">{passwordMsg}</p>}

          <button
            onClick={handleChangePassword}
            disabled={savingPassword}
            className="text-sm font-medium text-white bg-green-600 px-4 py-2.5 rounded-xl hover:bg-green-700 disabled:opacity-50"
          >
            {savingPassword ? 'Saving...' : 'Update password'}
          </button>
        </div>
      </div>

      {/* Backup & export */}
      <div className="bg-white rounded-2xl border border-gray-100 p-5 space-y-4">
        <div>
          <p className="text-sm font-semibold text-gray-900">Backup & export</p>
          <p className="text-xs text-gray-400 mt-0.5">Download CSV files for your records or to import into Excel/Google Sheets.</p>
        </div>

        <div className="space-y-2">
          <button
            onClick={() => handleExport('products')}
            disabled={exporting !== null}
            className="w-full flex items-center justify-between text-sm font-medium text-gray-700 border border-gray-200 px-4 py-3 rounded-xl hover:bg-gray-50 disabled:opacity-50 transition-colors"
          >
            <span>Export products / inventory</span>
            {exporting === 'products' ? (
              <svg className="animate-spin w-4 h-4 text-gray-400" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 12h4z"/>
              </svg>
            ) : (
              <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
              </svg>
            )}
          </button>

          <button
            onClick={() => handleExport('transactions')}
            disabled={exporting !== null}
            className="w-full flex items-center justify-between text-sm font-medium text-gray-700 border border-gray-200 px-4 py-3 rounded-xl hover:bg-gray-50 disabled:opacity-50 transition-colors"
          >
            <span>Export sales / transactions</span>
            {exporting === 'transactions' ? (
              <svg className="animate-spin w-4 h-4 text-gray-400" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 12h4z"/>
              </svg>
            ) : (
              <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
              </svg>
            )}
          </button>

          <button
            onClick={() => handleExport('items')}
            disabled={exporting !== null}
            className="w-full flex items-center justify-between text-sm font-medium text-gray-700 border border-gray-200 px-4 py-3 rounded-xl hover:bg-gray-50 disabled:opacity-50 transition-colors"
          >
            <span>Export sale line items</span>
            {exporting === 'items' ? (
              <svg className="animate-spin w-4 h-4 text-gray-400" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 12h4z"/>
              </svg>
            ) : (
              <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
              </svg>
            )}
          </button>
        </div>

        {exportMsg && <p className="text-xs text-green-600">{exportMsg}</p>}
      </div>
    </div>
  )
}
