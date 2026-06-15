// ============================================
// STORETRACK — SETTINGS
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
  isCurrentlySubscribed,
  type BackupSchedule,
} from '../../backup/autoBackup'

type ExportKey =
  | 'csv-products' | 'csv-transactions' | 'csv-items'
  | 'excel-products' | 'excel-transactions'
  | 'drive' | 'usb'

// ── Shared sub-components ─────────────────────────────────────────────────────

function SectionCard({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-xl border p-5 space-y-4"
      style={{ background: 'var(--bg-surface)', borderColor: 'var(--border)' }}>
      {children}
    </div>
  )
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
      {children}
    </p>
  )
}

function FieldLabel({ children }: { children: React.ReactNode }) {
  return (
    <label className="block text-xs font-semibold mb-1.5 uppercase tracking-wide"
      style={{ color: 'var(--text-secondary)' }}>
      {children}
    </label>
  )
}

function Spinner() {
  return (
    <svg className="animate-spin w-4 h-4" style={{ color: 'var(--text-tertiary)' }} fill="none" viewBox="0 0 24 24">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V4.708A8 8 0 014 12z"/>
    </svg>
  )
}

function DownloadIcon() {
  return (
    <svg className="w-4 h-4" style={{ color: 'var(--text-tertiary)' }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
    </svg>
  )
}

// ── Main component ────────────────────────────────────────────────────────────

export default function Settings() {
  const { user, setUser } = useAuthStore()
  const isAdmin = user?.profile.role === 'admin'
  const isAdminOrManager = isAdmin || user?.profile.role === 'manager'
  const business = user?.profile.business
  const bid = user?.profile.business_id ?? ''

  // Store info
  const [storeName, setStoreName]       = useState(business?.name ?? '')
  const [storePhone, setStorePhone]     = useState(business?.phone ?? '')
  const [storeAddress, setStoreAddress] = useState(business?.address ?? '')
  const [savingStore, setSavingStore]   = useState(false)
  const [storeMsg, setStoreMsg]         = useState('')
  const [storeErr, setStoreErr]         = useState('')

  // Password
  const [newPassword, setNewPassword]         = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [savingPassword, setSavingPassword]   = useState(false)
  const [passwordMsg, setPasswordMsg]         = useState('')
  const [passwordErr, setPasswordErr]         = useState('')

  // Exports
  const [exporting, setExporting] = useState<ExportKey | null>(null)
  const [exportMsg, setExportMsg] = useState<{ text: string; ok: boolean } | null>(null)

  // Auto-backup schedule
  const [scheduleTime, setScheduleTime]         = useState('02:00')
  const [scheduleTimezone, setScheduleTimezone] = useState('Asia/Manila')
  const [scheduleEnabled, setScheduleEnabled]   = useState(false)
  const [lastBackupAt, setLastBackupAt]         = useState<string | null>(null)
  const [savingSchedule, setSavingSchedule]     = useState(false)
  const [scheduleMsg, setScheduleMsg]           = useState<{ text: string; ok: boolean } | null>(null)

  // Push notifications
  const [pushEnabled, setPushEnabled] = useState(false)
  const [pushLoading, setPushLoading] = useState(false)
  const [pushMsg, setPushMsg]         = useState<{ text: string; ok: boolean } | null>(null)

  useEffect(() => {
    if (!bid) return
    getBackupSchedule(bid).then((s: BackupSchedule | null) => {
      if (s) {
        setScheduleTime(s.backup_time?.slice(0, 5) ?? '02:00')
        setScheduleTimezone(s.timezone ?? 'Asia/Manila')
        setScheduleEnabled(s.enabled ?? false)
        setLastBackupAt(s.last_backup_at ?? null)
      }
    })
    isCurrentlySubscribed().then(setPushEnabled)
  }, [bid])

  // ── Handlers ─────────────────────────────────────────────────────────────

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
    if (newPassword.length < 8) { setPasswordErr('Minimum 8 characters.'); return }
    if (newPassword !== confirmPassword) { setPasswordErr('Passwords do not match.'); return }
    setSavingPassword(true)
    const result = await changePassword(newPassword)
    setSavingPassword(false)
    if (!result.success) { setPasswordErr(result.error ?? 'Failed.'); return }
    setNewPassword(''); setConfirmPassword('')
    setPasswordMsg('Password updated.')
  }

  const runExport = async (key: ExportKey, fn: () => Promise<any>) => {
    if (!bid) return
    setExporting(key); setExportMsg(null)
    try {
      const result = await fn()
      if ('count' in result) {
        setExportMsg({ text: `Exported ${result.count} records.`, ok: true })
      } else if (result.success) {
        setExportMsg({ text: `Saved: ${result.filesWritten?.join(', ') ?? 'done'}`, ok: true })
      } else {
        setExportMsg({ text: result.error ?? 'Export failed.', ok: false })
      }
    } catch (err: any) {
      setExportMsg({ text: err?.message ?? 'Export failed.', ok: false })
    }
    setExporting(null)
  }

  const handleSaveSchedule = async () => {
    setSavingSchedule(true); setScheduleMsg(null)
    const result = await saveBackupSchedule(bid, scheduleTime, scheduleTimezone, scheduleEnabled)
    setSavingSchedule(false)
    setScheduleMsg(result.success
      ? { text: 'Schedule saved.', ok: true }
      : { text: result.error ?? 'Failed.', ok: false }
    )
  }

  const handleTogglePush = async () => {
    setPushLoading(true); setPushMsg(null)
    if (pushEnabled) {
      const result = await unsubscribeFromPush(user?.id ?? '')
      setPushEnabled(false)
      setPushMsg({ text: result.success ? 'Notifications disabled.' : result.error ?? 'Failed.', ok: result.success })
    } else {
      const result = await subscribeToPush(bid, user?.id ?? '')
      if (result.success) setPushEnabled(true)
      setPushMsg({ text: result.success ? 'Notifications enabled for this device.' : result.error ?? 'Failed.', ok: result.success })
    }
    setPushLoading(false)
  }

  function ExportButton({ id, label, onPress }: { id: ExportKey; label: string; onPress: () => void }) {
    const busy = exporting === id
    return (
      <button
        onClick={onPress}
        disabled={exporting !== null}
        className="w-full flex items-center justify-between text-sm font-medium px-4 py-3 rounded-xl border disabled:opacity-50 transition-colors"
        style={{
          color: 'var(--text-primary)',
          borderColor: 'var(--border)',
          background: 'transparent',
        }}
        onMouseOver={e => (e.currentTarget.style.background = 'var(--bg-canvas)')}
        onMouseOut={e => (e.currentTarget.style.background = 'transparent')}
      >
        <span>{label}</span>
        {busy ? <Spinner /> : <DownloadIcon />}
      </button>
    )
  }

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="space-y-4 max-w-2xl mx-auto">

      {/* Header */}
      <div>
        <h1 className="page-title">Settings</h1>
        <p className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>
          {user?.profile.full_name} · {user?.email}
        </p>
      </div>

      {/* ── Store information ── */}
      {isAdmin && business && (
        <SectionCard>
          <SectionTitle>Store information</SectionTitle>
          <div className="space-y-3">
            <div>
              <FieldLabel>Store name</FieldLabel>
              <input
                type="text"
                value={storeName}
                onChange={e => setStoreName(e.target.value)}
                className="input"
              />
            </div>
            <div>
              <FieldLabel>Phone</FieldLabel>
              <input
                type="text"
                value={storePhone}
                onChange={e => setStorePhone(e.target.value)}
                placeholder="e.g. 09171234567"
                className="input"
              />
            </div>
            <div>
              <FieldLabel>Address</FieldLabel>
              <input
                type="text"
                value={storeAddress}
                onChange={e => setStoreAddress(e.target.value)}
                placeholder="e.g. Makati City"
                className="input"
              />
            </div>
          </div>
          {storeErr && <p className="text-xs" style={{ color: 'var(--danger)' }}>{storeErr}</p>}
          {storeMsg && <p className="text-xs" style={{ color: 'var(--success)' }}>{storeMsg}</p>}
          <button onClick={handleSaveStore} disabled={savingStore} className="btn-primary">
            {savingStore ? 'Saving…' : 'Save store info'}
          </button>
        </SectionCard>
      )}

      {/* ── Account ── */}
      <SectionCard>
        <SectionTitle>Account</SectionTitle>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <p className="text-xs uppercase tracking-wide font-semibold mb-0.5" style={{ color: 'var(--text-tertiary)' }}>Name</p>
            <p className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>{user?.profile.full_name}</p>
          </div>
          <div>
            <p className="text-xs uppercase tracking-wide font-semibold mb-0.5" style={{ color: 'var(--text-tertiary)' }}>Role</p>
            <p className="text-sm font-medium capitalize" style={{ color: 'var(--text-primary)' }}>{user?.profile.role}</p>
          </div>
        </div>

        <div className="pt-3 border-t space-y-3" style={{ borderColor: 'var(--border)' }}>
          <p className="text-xs font-semibold uppercase tracking-wide" style={{ color: 'var(--text-secondary)' }}>
            Change password
          </p>
          <input
            type="password"
            value={newPassword}
            onChange={e => setNewPassword(e.target.value)}
            placeholder="New password (min. 8 characters)"
            className="input"
          />
          <input
            type="password"
            value={confirmPassword}
            onChange={e => setConfirmPassword(e.target.value)}
            placeholder="Confirm new password"
            className="input"
          />
          {passwordErr && <p className="text-xs" style={{ color: 'var(--danger)' }}>{passwordErr}</p>}
          {passwordMsg && <p className="text-xs" style={{ color: 'var(--success)' }}>{passwordMsg}</p>}
          <button onClick={handleChangePassword} disabled={savingPassword} className="btn-primary">
            {savingPassword ? 'Saving…' : 'Update password'}
          </button>
        </div>
      </SectionCard>

      {/* ── Auto-backup schedule ── */}
      {isAdminOrManager && (
        <SectionCard>
          <SectionTitle>Automatic backup schedule</SectionTitle>
          <p className="text-xs" style={{ color: 'var(--text-tertiary)' }}>
            Set a daily time to automatically back up your data to Google Drive.
            {lastBackupAt && (
              <span style={{ color: 'var(--success)' }}>
                {' '}Last backup: {new Date(lastBackupAt).toLocaleString('en-PH', {
                  month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
                })}.
              </span>
            )}
          </p>

          {/* Toggle */}
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
              Enable auto-backup
            </span>
            <button
              onClick={() => setScheduleEnabled(v => !v)}
              className="relative inline-flex h-6 w-11 items-center rounded-full transition-colors"
              style={{ background: scheduleEnabled ? 'var(--accent)' : 'var(--border-strong)' }}
            >
              <span
                className="inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform"
                style={{ transform: scheduleEnabled ? 'translateX(22px)' : 'translateX(4px)' }}
              />
            </button>
          </div>

          {scheduleEnabled && (
            <div className="space-y-3">
              <div>
                <FieldLabel>Backup time</FieldLabel>
                <input
                  type="time"
                  value={scheduleTime}
                  onChange={e => setScheduleTime(e.target.value)}
                  className="input"
                />
              </div>
              <div>
                <FieldLabel>Timezone</FieldLabel>
                <select
                  value={scheduleTimezone}
                  onChange={e => setScheduleTimezone(e.target.value)}
                  className="input"
                >
                  {['Asia/Manila','Asia/Singapore','Asia/Tokyo','Asia/Hong_Kong','Asia/Bangkok','Asia/Jakarta','UTC'].map(tz => (
                    <option key={tz} value={tz}>{tz.replace('_', ' ')}</option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {scheduleMsg && (
            <p className="text-xs" style={{ color: scheduleMsg.ok ? 'var(--success)' : 'var(--danger)' }}>
              {scheduleMsg.text}
            </p>
          )}
          <button onClick={handleSaveSchedule} disabled={savingSchedule} className="btn-primary">
            {savingSchedule ? 'Saving…' : 'Save schedule'}
          </button>
        </SectionCard>
      )}

      {/* ── Push notifications ── */}
      {isAdminOrManager && (
        <SectionCard>
          <SectionTitle>Backup notifications</SectionTitle>
          <p className="text-xs" style={{ color: 'var(--text-tertiary)' }}>
            Get notified on this device when a backup completes — even if the app is closed.
          </p>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
                {pushEnabled ? '🔔 Enabled' : '🔕 Disabled'}
              </p>
              <p className="text-xs mt-0.5" style={{ color: 'var(--text-tertiary)' }}>This device only</p>
            </div>
            <button
              onClick={handleTogglePush}
              disabled={pushLoading}
              className="relative inline-flex h-6 w-11 items-center rounded-full transition-colors disabled:opacity-50"
              style={{ background: pushEnabled ? 'var(--accent)' : 'var(--border-strong)' }}
            >
              <span
                className="inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform"
                style={{ transform: pushEnabled ? 'translateX(22px)' : 'translateX(4px)' }}
              />
            </button>
          </div>
          {pushMsg && (
            <p className="text-xs" style={{ color: pushMsg.ok ? 'var(--success)' : 'var(--danger)' }}>
              {pushMsg.text}
            </p>
          )}
        </SectionCard>
      )}

      {/* ── CSV export ── */}
      <SectionCard>
        <SectionTitle>Export to CSV</SectionTitle>
        <p className="text-xs" style={{ color: 'var(--text-tertiary)' }}>
          Download CSV files for Excel, Google Sheets, or your own records.
        </p>
        <div className="space-y-2">
          <ExportButton id="csv-products"     label="Products / inventory"  onPress={() => runExport('csv-products',     () => exportProductsCSV(bid))} />
          <ExportButton id="csv-transactions" label="Sales / transactions"  onPress={() => runExport('csv-transactions', () => exportTransactionsCSV(bid))} />
          <ExportButton id="csv-items"        label="Sale line items"       onPress={() => runExport('csv-items',        () => exportTransactionItemsCSV(bid))} />
        </div>
      </SectionCard>

      {/* ── Excel export ── */}
      <SectionCard>
        <SectionTitle>Export to Excel</SectionTitle>
        <p className="text-xs" style={{ color: 'var(--text-tertiary)' }}>
          Download formatted .xlsx files ready for Excel.
        </p>
        <div className="space-y-2">
          <ExportButton id="excel-products"     label="Products (.xlsx)"     onPress={() => runExport('excel-products',     () => exportProductsExcel(bid))} />
          <ExportButton id="excel-transactions" label="Transactions (.xlsx)" onPress={() => runExport('excel-transactions', () => exportTransactionsExcel(bid))} />
        </div>
      </SectionCard>

      {/* ── Google Drive ── */}
      <SectionCard>
        <SectionTitle>Google Drive backup</SectionTitle>
        <p className="text-xs" style={{ color: 'var(--text-tertiary)' }}>
          Upload a backup now to your Google Drive.
          {!isGoogleDriveConfigured() && (
            <span style={{ color: 'var(--warning)' }}> Set VITE_GOOGLE_CLIENT_ID in .env to enable.</span>
          )}
        </p>
        <button
          onClick={() => runExport('drive', () => syncToGoogleDrive(bid, user?.id ?? ''))}
          disabled={exporting !== null || !isGoogleDriveConfigured()}
          className="w-full flex items-center justify-between text-sm font-medium px-4 py-3 rounded-xl border disabled:opacity-50 transition-colors"
          style={{ color: 'var(--text-primary)', borderColor: 'var(--border)', background: 'transparent' }}
          onMouseOver={e => (e.currentTarget.style.background = 'var(--bg-canvas)')}
          onMouseOut={e => (e.currentTarget.style.background = 'transparent')}
        >
          <span className="flex items-center gap-2">
            <svg viewBox="0 0 87.3 78" className="w-4 h-4" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M6.6 66.85l3.85 6.65c.8 1.4 1.95 2.5 3.3 3.3L28 48.35H0c0 1.55.4 3.1 1.2 4.5z" fill="#0066da"/>
              <path d="M43.65 25L29.35 0c-1.35.8-2.5 1.9-3.3 3.3l-25.8 44.7A9.06 9.06 0 000 52.5h28z" fill="#00ac47"/>
              <path d="M73.55 76.8c1.35-.8 2.5-1.9 3.3-3.3l1.6-2.75 7.65-13.25c.8-1.4 1.2-2.95 1.2-4.5H59.3l5.9 10.8z" fill="#ea4335"/>
              <path d="M43.65 25L57.95 0H29.35z" fill="#00832d"/>
              <path d="M59.3 52.5h28l-15.75-27.25L57.95 0 43.65 25z" fill="#2684fc"/>
              <path d="M28 52.5H0L13.8 76.8c.8 1.4 1.95 2.5 3.3 3.3L43.65 25z" fill="#ffba00"/>
            </svg>
            Backup to Google Drive now
          </span>
          {exporting === 'drive' ? <Spinner /> : <DownloadIcon />}
        </button>
      </SectionCard>

      {/* ── USB / local folder ── */}
      <SectionCard>
        <SectionTitle>USB / local folder export</SectionTitle>
        <p className="text-xs" style={{ color: 'var(--text-tertiary)' }}>
          {supportsDirectoryPicker()
            ? 'Choose a folder (including a USB drive) and write backup CSVs directly into it.'
            : "Files will download to your Downloads folder."}
        </p>
        <button
          onClick={() => runExport('usb', () => exportToUSB(bid))}
          disabled={exporting !== null}
          className="w-full flex items-center justify-between text-sm font-medium px-4 py-3 rounded-xl border disabled:opacity-50 transition-colors"
          style={{ color: 'var(--text-primary)', borderColor: 'var(--border)', background: 'transparent' }}
          onMouseOver={e => (e.currentTarget.style.background = 'var(--bg-canvas)')}
          onMouseOut={e => (e.currentTarget.style.background = 'transparent')}
        >
          <span className="flex items-center gap-2">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"
              style={{ color: 'var(--text-tertiary)' }}>
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V4" />
            </svg>
            {supportsDirectoryPicker() ? 'Save to folder / USB drive' : 'Download all backup files'}
          </span>
          {exporting === 'usb' ? <Spinner /> : <DownloadIcon />}
        </button>
      </SectionCard>

      {/* Export status */}
      {exportMsg && (
        <div className="rounded-xl px-4 py-3 text-sm"
          style={{
            background: exportMsg.ok ? 'var(--success-light)' : 'var(--danger-light)',
            color: exportMsg.ok ? 'var(--success)' : 'var(--danger)',
          }}>
          {exportMsg.text}
        </div>
      )}

    </div>
  )
}