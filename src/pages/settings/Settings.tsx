// ============================================
// STORETRACK - SETTINGS
// src/pages/settings/Settings.tsx
// ============================================
import { useState, useEffect } from 'react'
import { useAuthStore } from '../../store/authStore'
import { updateBusiness } from '../../supabase/business'
import { changePassword } from '../../supabase/auth'
import { exportProductsCSV, exportTransactionsCSV, exportTransactionItemsCSV } from '../../backup/csvExport'
import { exportProductsExcel, exportTransactionsExcel } from '../../backup/excelExport'
import { syncToGoogleDrive, isGoogleDriveConfigured } from '../../backup/googleDriveSync'
import { exportToUSB, supportsDirectoryPicker } from '../../backup/usbExport'
import {
  subscribeToPush,
  unsubscribeFromPush,
  saveBackupSchedule,
  getBackupSchedule,
  getPushPermission,
  isCurrentlySubscribed,
  type BackupSchedule,
} from '../../backup/autoBackup'

type ExportKey =
  | 'csv-products' | 'csv-transactions' | 'csv-items'
  | 'excel-products' | 'excel-transactions'
  | 'drive' | 'usb'

export default function Settings() {
  const { user, setUser } = useAuthStore()
  const isAdmin = user?.profile.role === 'admin'
  const business = user?.profile.business

  // ── Store info ──────────────────────────────────────────────────────────────
  const [storeName, setStoreName]     = useState(business?.name ?? '')
  const [storePhone, setStorePhone]   = useState(business?.phone ?? '')
  const [storeAddress, setStoreAddress] = useState(business?.address ?? '')
  const [savingStore, setSavingStore] = useState(false)
  const [storeMsg, setStoreMsg]       = useState('')
  const [storeErr, setStoreErr]       = useState('')

  // ── Password ────────────────────────────────────────────────────────────────
  const [newPassword, setNewPassword]         = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [savingPassword, setSavingPassword]   = useState(false)
  const [passwordMsg, setPasswordMsg]         = useState('')
  const [passwordErr, setPasswordErr]         = useState('')

  // ── Exports ─────────────────────────────────────────────────────────────────
  const [exporting, setExporting] = useState<ExportKey | null>(null)
  const [exportMsg, setExportMsg] = useState<{ text: string; ok: boolean } | null>(null)

  // ── Auto backup ──────────────────────────────────────────────────────────────
  const [schedule, setSchedule]         = useState<BackupSchedule | null>(null)
  const [backupTime, setBackupTime]     = useState('02:00')
  const [timezone]                      = useState(Intl.DateTimeFormat().resolvedOptions().timeZone)
  const [pushSubscribed, setPushSubscribed] = useState(false)
  const [pushPermission, setPushPermission] = useState<string>('default')
  const [savingSchedule, setSavingSchedule] = useState(false)
  const [scheduleMsg, setScheduleMsg]   = useState('')
  const [scheduleErr, setScheduleErr]   = useState('')

  useEffect(() => {
    if (!bid) return
    // Load existing schedule + push state
    getBackupSchedule(bid).then((s) => {
      if (s) {
        setSchedule(s)
        setBackupTime(s.backup_time)
      }
    })
    isCurrentlySubscribed().then(setPushSubscribed)
    setPushPermission(getPushPermission())
  }, [bid])

  // ── Handlers ────────────────────────────────────────────────────────────────

  const handleSaveStore = async () => {
    if (!business) return
    if (!storeName.trim()) { setStoreErr('Store name is required.'); return }
    setSavingStore(true); setStoreErr(''); setStoreMsg('')

    const { business: updated, error } = await updateBusiness(business.id, {
      name: storeName.trim(),
      phone: storePhone.trim() || undefined,
      address: storeAddress.trim() || undefined,
    })
    setSavingStore(false)

    if (error || !updated) { setStoreErr(error ?? 'Failed to save.'); return }
    if (user) setUser({ ...user, profile: { ...user.profile, business: updated } })
    setStoreMsg('Store settings saved.')
  }

  const handleChangePassword = async () => {
    setPasswordErr(''); setPasswordMsg('')
    if (newPassword.length < 8) { setPasswordErr('Password must be at least 8 characters.'); return }
    if (newPassword !== confirmPassword) { setPasswordErr('Passwords do not match.'); return }
    setSavingPassword(true)
    const result = await changePassword(newPassword)
    setSavingPassword(false)
    if (!result.success) { setPasswordErr(result.error ?? 'Failed to update password.'); return }
    setNewPassword(''); setConfirmPassword('')
    setPasswordMsg('Password updated.')
  }

  const handleSaveSchedule = async () => {
    if (!bid) return
    setSavingSchedule(true); setScheduleErr(''); setScheduleMsg('')
    const [ok1, ok2] = await Promise.all([
      saveBackupSchedule(bid, backupTime, timezone),
      pushSubscribed ? Promise.resolve(true) : Promise.resolve(true), // push sub handled separately
    ])
    setSavingSchedule(false)
    if (!ok1) { setScheduleErr('Failed to save schedule.'); return }
    setSchedule({ backup_time: backupTime, timezone, last_backed_up: schedule?.last_backed_up ?? null })
    setScheduleMsg('Schedule saved.')
  }

  const handleTogglePush = async () => {
    if (!bid) return
    setScheduleErr(''); setScheduleMsg('')
    if (pushSubscribed) {
      await unsubscribeFromPush()
      setPushSubscribed(false)
      setScheduleMsg('Notifications disabled.')
    } else {
      const ok = await subscribeToPush(bid)
      if (ok) {
        setPushSubscribed(true)
        setPushPermission('granted')
        setScheduleMsg('Notifications enabled! Set a time and save.')
      } else {
        setScheduleErr(
          Notification.permission === 'denied'
            ? 'Notifications are blocked. Allow them in browser settings.'
            : 'Could not enable notifications.'
        )
      }
    }
  }

  const runExport = async (key: ExportKey, fn: () => Promise<{ count: number } | { success: boolean; error?: string; filesWritten?: string[]; webViewLink?: string }>) => {
    if (!user?.profile.business_id) return
    setExporting(key); setExportMsg(null)
    try {
      const result = await fn()
      if ('count' in result) {
        setExportMsg({ text: `Exported ${result.count} records.`, ok: true })
      } else if (result.success) {
        const extra = result.webViewLink ? ' — view in Drive' : ''
        const files = result.filesWritten?.join(', ') ?? ''
        setExportMsg({ text: `Saved: ${files}${extra}`, ok: true })
      } else {
        setExportMsg({ text: result.error ?? 'Export failed.', ok: false })
      }
    } catch (err: any) {
      setExportMsg({ text: err?.message ?? 'Export failed.', ok: false })
    }
    setExporting(null)
  }

  const bid = user?.profile.business_id ?? ''

  // ── UI helpers ──────────────────────────────────────────────────────────────

  const Spinner = () => (
    <svg className="animate-spin w-4 h-4 text-gray-400" fill="none" viewBox="0 0 24 24">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 12h4z"/>
    </svg>
  )

  const DownloadIcon = () => (
    <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
    </svg>
  )

  function ExportButton({ id, label, onPress }: { id: ExportKey; label: string; onPress: () => void }) {
    const busy = exporting === id
    return (
      <button
        onClick={onPress}
        disabled={exporting !== null}
        className="w-full flex items-center justify-between text-sm font-medium text-gray-700 border border-gray-200 px-4 py-3 rounded-xl hover:bg-gray-50 disabled:opacity-50 transition-colors"
      >
        <span>{label}</span>
        {busy ? <Spinner /> : <DownloadIcon />}
      </button>
    )
  }

  return (
    <div className="space-y-4 max-w-2xl mx-auto">

      <div>
        <h1 className="text-xl font-bold text-gray-900">Settings</h1>
        <p className="text-sm text-gray-500">{user?.profile.full_name} · {user?.email}</p>
      </div>

      {/* ── Store info — admin only ───────────────────────────────────────── */}
      {isAdmin && business && (
        <div className="bg-white rounded-2xl border border-gray-100 p-5 space-y-4">
          <p className="text-sm font-semibold text-gray-900">Store information</p>
          <div className="space-y-3">
            <div>
              <label className="text-xs font-medium text-gray-500 mb-1.5 block">Store name</label>
              <input type="text" value={storeName} onChange={e => setStoreName(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-green-400" />
            </div>
            <div>
              <label className="text-xs font-medium text-gray-500 mb-1.5 block">Phone</label>
              <input type="text" value={storePhone} onChange={e => setStorePhone(e.target.value)}
                placeholder="e.g. 09171234567"
                className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-green-400" />
            </div>
            <div>
              <label className="text-xs font-medium text-gray-500 mb-1.5 block">Address</label>
              <input type="text" value={storeAddress} onChange={e => setStoreAddress(e.target.value)}
                placeholder="e.g. Makati City"
                className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-green-400" />
            </div>
          </div>
          {storeErr && <p className="text-xs text-red-500">{storeErr}</p>}
          {storeMsg && <p className="text-xs text-green-600">{storeMsg}</p>}
          <button onClick={handleSaveStore} disabled={savingStore}
            className="text-sm font-medium text-white bg-green-600 px-4 py-2.5 rounded-xl hover:bg-green-700 disabled:opacity-50">
            {savingStore ? 'Saving...' : 'Save store info'}
          </button>
        </div>
      )}

      {/* ── Account / password ───────────────────────────────────────────── */}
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
          <input type="password" value={newPassword} onChange={e => setNewPassword(e.target.value)}
            placeholder="New password (min. 8 characters)"
            className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-green-400" />
          <input type="password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)}
            placeholder="Confirm new password"
            className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-green-400" />
          {passwordErr && <p className="text-xs text-red-500">{passwordErr}</p>}
          {passwordMsg && <p className="text-xs text-green-600">{passwordMsg}</p>}
          <button onClick={handleChangePassword} disabled={savingPassword}
            className="text-sm font-medium text-white bg-green-600 px-4 py-2.5 rounded-xl hover:bg-green-700 disabled:opacity-50">
            {savingPassword ? 'Saving...' : 'Update password'}
          </button>
        </div>
      </div>

      {/* ── Auto Google Drive Backup ───────────────────────────────────────── */}
      {isAdmin && (
        <div className="bg-white rounded-2xl border border-gray-100 p-5 space-y-4">
          <div>
            <p className="text-sm font-semibold text-gray-900">Auto backup to Google Drive</p>
            <p className="text-xs text-gray-400 mt-0.5">
              Backs up automatically every day at your chosen time — even when the app is closed (requires PWA install).
            </p>
          </div>

          {/* Time picker */}
          <div>
            <label className="text-xs font-medium text-gray-500 mb-1.5 block">Backup time</label>
            <input
              type="time"
              value={backupTime}
              onChange={e => setBackupTime(e.target.value)}
              className="px-3 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-green-400"
            />
            <p className="text-xs text-gray-400 mt-1">
              Timezone: {timezone}
            </p>
          </div>

          {/* Push notification toggle */}
          <div className="flex items-center justify-between py-3 border border-gray-100 rounded-xl px-4">
            <div>
              <p className="text-sm font-medium text-gray-700">Backup notifications</p>
              <p className="text-xs text-gray-400 mt-0.5">
                {pushSubscribed
                  ? 'This device will be notified after each backup.'
                  : 'Enable to receive a confirmation after each backup.'}
              </p>
            </div>
            <button
              onClick={handleTogglePush}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                pushSubscribed ? 'bg-green-500' : 'bg-gray-200'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                  pushSubscribed ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          {/* Last backed up */}
          {schedule?.last_backed_up && (
            <p className="text-xs text-gray-400">
              Last backed up:{' '}
              {new Date(schedule.last_backed_up).toLocaleString('en-PH', {
                month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit',
              })}
            </p>
          )}

          {scheduleErr && <p className="text-xs text-red-500">{scheduleErr}</p>}
          {scheduleMsg && <p className="text-xs text-green-600">{scheduleMsg}</p>}

          <button
            onClick={handleSaveSchedule}
            disabled={savingSchedule || !isGoogleDriveConfigured()}
            className="text-sm font-medium text-white bg-green-600 px-4 py-2.5 rounded-xl hover:bg-green-700 disabled:opacity-50"
          >
            {savingSchedule ? 'Saving...' : 'Save schedule'}
          </button>
          {!isGoogleDriveConfigured() && (
            <p className="text-xs text-amber-500">Set VITE_GOOGLE_CLIENT_ID in .env to enable auto backup.</p>
          )}
        </div>
      )}

      {/* ── CSV export ───────────────────────────────────────────────────── */}
      <div className="bg-white rounded-2xl border border-gray-100 p-5 space-y-4">
        <div>
          <p className="text-sm font-semibold text-gray-900">Export to CSV</p>
          <p className="text-xs text-gray-400 mt-0.5">Download CSV files for Excel, Google Sheets, or your own records.</p>
        </div>
        <div className="space-y-2">
          <ExportButton id="csv-products"     label="Products / inventory"   onPress={() => runExport('csv-products',     () => exportProductsCSV(bid))} />
          <ExportButton id="csv-transactions" label="Sales / transactions"   onPress={() => runExport('csv-transactions', () => exportTransactionsCSV(bid))} />
          <ExportButton id="csv-items"        label="Sale line items"        onPress={() => runExport('csv-items',        () => exportTransactionItemsCSV(bid))} />
        </div>
      </div>

      {/* ── Excel export ─────────────────────────────────────────────────── */}
      <div className="bg-white rounded-2xl border border-gray-100 p-5 space-y-4">
        <div>
          <p className="text-sm font-semibold text-gray-900">Export to Excel</p>
          <p className="text-xs text-gray-400 mt-0.5">Download .xlsx files with formatted sheets ready for Excel.</p>
        </div>
        <div className="space-y-2">
          <ExportButton id="excel-products"     label="Products (.xlsx)"      onPress={() => runExport('excel-products',     () => exportProductsExcel(bid))} />
          <ExportButton id="excel-transactions" label="Transactions (.xlsx)"  onPress={() => runExport('excel-transactions', () => exportTransactionsExcel(bid))} />
        </div>
      </div>

      {/* ── Google Drive sync ─────────────────────────────────────────────── */}
      <div className="bg-white rounded-2xl border border-gray-100 p-5 space-y-4">
        <div>
          <p className="text-sm font-semibold text-gray-900">Google Drive backup</p>
          <p className="text-xs text-gray-400 mt-0.5">
            Upload products + transactions CSVs to a "StoreTrack Backups" folder in your Google Drive.
            {!isGoogleDriveConfigured() && (
              <span className="text-amber-500"> Set VITE_GOOGLE_CLIENT_ID in .env to enable.</span>
            )}
          </p>
        </div>
        <button
          onClick={() => runExport('drive', () => syncToGoogleDrive(bid))}
          disabled={exporting !== null || !isGoogleDriveConfigured()}
          className="w-full flex items-center justify-between text-sm font-medium text-gray-700 border border-gray-200 px-4 py-3 rounded-xl hover:bg-gray-50 disabled:opacity-50 transition-colors"
        >
          <span className="flex items-center gap-2">
            {/* Google Drive icon */}
            <svg viewBox="0 0 87.3 78" className="w-4 h-4" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M6.6 66.85l3.85 6.65c.8 1.4 1.95 2.5 3.3 3.3L28 48.35H0c0 1.55.4 3.1 1.2 4.5z" fill="#0066da"/>
              <path d="M43.65 25L29.35 0c-1.35.8-2.5 1.9-3.3 3.3l-25.8 44.7A9.06 9.06 0 000 52.5h28z" fill="#00ac47"/>
              <path d="M73.55 76.8c1.35-.8 2.5-1.9 3.3-3.3l1.6-2.75 7.65-13.25c.8-1.4 1.2-2.95 1.2-4.5H59.3l5.9 10.8z" fill="#ea4335"/>
              <path d="M43.65 25L57.95 0H29.35z" fill="#00832d"/>
              <path d="M59.3 52.5h28l-15.75-27.25L57.95 0 43.65 25z" fill="#2684fc"/>
              <path d="M28 52.5H0L13.8 76.8c.8 1.4 1.95 2.5 3.3 3.3L43.65 25z" fill="#ffba00"/>
            </svg>
            Backup to Google Drive
          </span>
          {exporting === 'drive' ? <Spinner /> : <DownloadIcon />}
        </button>
      </div>

      {/* ── USB / local folder export ─────────────────────────────────────── */}
      <div className="bg-white rounded-2xl border border-gray-100 p-5 space-y-4">
        <div>
          <p className="text-sm font-semibold text-gray-900">USB / local folder export</p>
          <p className="text-xs text-gray-400 mt-0.5">
            {supportsDirectoryPicker()
              ? 'Choose a folder (including a USB drive) and write backup CSVs directly into it.'
              : 'Your browser doesn\'t support folder selection — files will download to your Downloads folder instead.'}
          </p>
        </div>
        <button
          onClick={() => runExport('usb', () => exportToUSB(bid))}
          disabled={exporting !== null}
          className="w-full flex items-center justify-between text-sm font-medium text-gray-700 border border-gray-200 px-4 py-3 rounded-xl hover:bg-gray-50 disabled:opacity-50 transition-colors"
        >
          <span className="flex items-center gap-2">
            <svg className="w-4 h-4 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V4" />
            </svg>
            {supportsDirectoryPicker() ? 'Save to folder / USB drive' : 'Download all backup files'}
          </span>
          {exporting === 'usb' ? <Spinner /> : <DownloadIcon />}
        </button>
      </div>

      {/* ── Export status message ─────────────────────────────────────────── */}
      {exportMsg && (
        <div className={`rounded-xl px-4 py-3 text-sm ${exportMsg.ok ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-600'}`}>
          {exportMsg.text}
        </div>
      )}

    </div>
  )
}
