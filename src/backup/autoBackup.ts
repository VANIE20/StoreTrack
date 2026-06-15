// ============================================
// STORETRACK - AUTO BACKUP HOOK
// src/backup/autoBackup.ts
// ============================================
// Manages:
//   • Subscribing/unsubscribing to Web Push
//   • Saving backup schedule to the server
//   • Listening for RUN_AUTO_BACKUP messages
//     from the service worker and executing the
//     Google Drive sync, then replying with the result.
// ============================================
import { syncToGoogleDrive } from './googleDriveSync'

const VAPID_PUBLIC_KEY = import.meta.env.VITE_VAPID_PUBLIC_KEY as string

// ── VAPID key conversion ──────────────────────────────────────────────────────

function urlBase64ToUint8Array(base64String: string): ArrayBuffer {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')
  const rawData = atob(base64)
  const buffer = new Uint8Array(rawData.length)
  for (let i = 0; i < rawData.length; i++) {
    buffer[i] = rawData.charCodeAt(i)
  }
  return buffer.buffer
}

// ── Subscribe device to Web Push ──────────────────────────────────────────────

export async function subscribeToPush(
  business_id: string,
  user_id: string
): Promise<{ success: boolean; error?: string }> {
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
    return { success: false, error: 'Push notifications are not supported on this device.' }
  }

  try {
    // 1. Request notification permission
    const permission = await Notification.requestPermission()
    if (permission !== 'granted') {
      return { success: false, error: 'Notification permission was not granted.' }
    }

    // 2. Get SW registration
    const reg = await navigator.serviceWorker.ready

    // 3. Subscribe (or reuse existing)
    const existing = await reg.pushManager.getSubscription()
    const sub =
      existing ??
      (await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
      }))

    // 4. Save to server
    const res = await fetch('/api/push/subscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ business_id, user_id, subscription: sub.toJSON() }),
    })

    if (!res.ok) {
      return { success: false, error: 'Failed to save subscription on the server.' }
    }
    return { success: true }
  } catch (err) {
    console.error('[autoBackup] subscribeToPush error:', err)
    return { success: false, error: 'An unexpected error occurred while subscribing.' }
  }
}

// ── Unsubscribe ───────────────────────────────────────────────────────────────

export async function unsubscribeFromPush(
  user_id: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const reg = await navigator.serviceWorker.ready
    const sub = await reg.pushManager.getSubscription()
    if (sub) {
      await sub.unsubscribe()
      await fetch('/api/push/unsubscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id }),
      })
    }
    return { success: true }
  } catch (err) {
    console.error('[autoBackup] unsubscribeFromPush error:', err)
    return { success: false, error: 'An unexpected error occurred while unsubscribing.' }
  }
}

// ── Save schedule to server ───────────────────────────────────────────────────

export async function saveBackupSchedule(
  business_id: string,
  backup_time: string,   // "HH:MM"
  timezone: string,
  enabled: boolean
): Promise<{ success: boolean; error?: string }> {
  try {
    const res = await fetch('/api/backup/schedule', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ business_id, backup_time, timezone, enabled }),
    })
    if (!res.ok) {
      return { success: false, error: 'Failed to save backup schedule.' }
    }
    return { success: true }
  } catch (err) {
    console.error('[autoBackup] saveBackupSchedule error:', err)
    return { success: false, error: 'An unexpected error occurred while saving the schedule.' }
  }
}

// ── Fetch current schedule ────────────────────────────────────────────────────

export interface BackupSchedule {
  backup_time: string
  timezone: string
  enabled: boolean
  last_backup_at: string | null
}

export async function getBackupSchedule(
  business_id: string
): Promise<BackupSchedule | null> {
  const res = await fetch(`/api/backup/schedule?business_id=${business_id}`)
  if (!res.ok) return null
  const { schedule } = await res.json()
  return schedule
}

// ── Auto-backup enabled key
const AUTO_BACKUP_KEY = 'storetrack-auto-backup-enabled'
export function isAutoBackupEnabled(): boolean {
  try { return localStorage.getItem(AUTO_BACKUP_KEY) !== 'false' } catch { return true }
}

// ── Listen for SW → client backup trigger ────────────────────────────────────
// Call this once on app mount (e.g. in main.tsx or App.tsx).

export function listenForAutoBackup(business_id: string): () => void {
  const handler = async (event: MessageEvent) => {
    if (event.data?.type !== 'RUN_AUTO_BACKUP') return
    if (event.data.business_id !== business_id) return

    if (!isAutoBackupEnabled()) {
      console.log("[autoBackup] Skipped — auto backup is paused.")
      return
    }
    const result = await syncToGoogleDrive(business_id, 'auto')

    // Reply to the SW so it can show the right notification
    const reg = await navigator.serviceWorker.ready
    reg.active?.postMessage({ type: 'AUTO_BACKUP_RESULT', ...result })
  }

  navigator.serviceWorker.addEventListener('message', handler)
  return () => navigator.serviceWorker.removeEventListener('message', handler)
}

// ── Handle auto_backup=1 URL param (app opened from notification) ─────────────

export async function handleAutoBackupOnLoad(business_id: string): Promise<void> {
  const params = new URLSearchParams(window.location.search)
  if (params.get('auto_backup') !== '1') return

  // Remove the param from the URL cleanly
  params.delete('auto_backup')
  const newUrl = window.location.pathname + (params.toString() ? '?' + params : '')
  window.history.replaceState({}, '', newUrl)

  // Run the backup
  await syncToGoogleDrive(business_id, 'auto')
}

// ── Current push permission state ─────────────────────────────────────────────

export function getPushPermission(): NotificationPermission | 'unsupported' {
  if (!('Notification' in window)) return 'unsupported'
  return Notification.permission
}

export async function isCurrentlySubscribed(): Promise<boolean> {
  if (!('serviceWorker' in navigator)) return false
  const reg = await navigator.serviceWorker.ready
  const sub = await reg.pushManager.getSubscription()
  return sub !== null
}