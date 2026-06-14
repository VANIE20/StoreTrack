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

export async function subscribeToPush(business_id: string): Promise<boolean> {
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
    console.warn('[autoBackup] Push not supported')
    return false
  }

  try {
    // 1. Request notification permission
    const permission = await Notification.requestPermission()
    if (permission !== 'granted') return false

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
      body: JSON.stringify({ business_id, subscription: sub.toJSON() }),
    })

    return res.ok
  } catch (err) {
    console.error('[autoBackup] subscribeToPush error:', err)
    return false
  }
}

// ── Unsubscribe ───────────────────────────────────────────────────────────────

export async function unsubscribeFromPush(): Promise<void> {
  const reg = await navigator.serviceWorker.ready
  const sub = await reg.pushManager.getSubscription()
  if (sub) await sub.unsubscribe()
}

// ── Save schedule to server ───────────────────────────────────────────────────

export async function saveBackupSchedule(
  business_id: string,
  backup_time: string,   // "HH:MM"
  timezone: string
): Promise<boolean> {
  const res = await fetch('/api/backup/schedule', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ business_id, backup_time, timezone }),
  })
  return res.ok
}

// ── Fetch current schedule ────────────────────────────────────────────────────

export interface BackupSchedule {
  backup_time: string
  timezone: string
  last_backed_up: string | null
}

export async function getBackupSchedule(
  business_id: string
): Promise<BackupSchedule | null> {
  const res = await fetch(`/api/backup/schedule?business_id=${business_id}`)
  if (!res.ok) return null
  const { schedule } = await res.json()
  return schedule
}

// ── Listen for SW → client backup trigger ────────────────────────────────────
// Call this once on app mount (e.g. in main.tsx or App.tsx).

export function listenForAutoBackup(business_id: string): () => void {
  const handler = async (event: MessageEvent) => {
    if (event.data?.type !== 'RUN_AUTO_BACKUP') return
    if (event.data.business_id !== business_id) return

    const result = await syncToGoogleDrive(business_id)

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
  await syncToGoogleDrive(business_id)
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
