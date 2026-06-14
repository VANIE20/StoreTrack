// ============================================
// STORETRACK - PWA / SERVICE WORKER REGISTRATION
// src/pwa/registerSW.ts
// ============================================
// Call registerSW() once at app startup (main.tsx).
// Exposes usePWAInstall() hook for the install
// prompt banner in Layout.tsx.
// ============================================
import { listenForAutoBackup, handleAutoBackupOnLoad } from '../backup/autoBackup'
import { useAuthStore } from '../store/authStore'

// ── Service worker registration ───────────────────────────────────────────────

export function registerSW() {
  if (!('serviceWorker' in navigator)) return

  window.addEventListener('load', async () => {
    try {
      const registration = await navigator.serviceWorker.register('/sw.js', {
        scope: '/',
      })

      // Log update found
      registration.addEventListener('updatefound', () => {
        const newWorker = registration.installing
        if (!newWorker) return
        newWorker.addEventListener('statechange', () => {
          if (
            newWorker.state === 'installed' &&
            navigator.serviceWorker.controller
          ) {
            console.log('[StoreTrack SW] Update available — reload to apply.')
          }
        })
      })

      // Wire Background Sync tag when coming back online
      window.addEventListener('online', () => {
        const reg = registration as ServiceWorkerRegistration & {
          sync?: { register: (tag: string) => Promise<void> }
        }
        if (reg.sync) {
          reg.sync.register('storetrack-sync').catch(() => {})
        }
      })

      // Start listening for auto-backup messages from the SW.
      // We wait until auth is ready so we have a business_id.
      const waitForAuth = () => {
        const { user } = useAuthStore.getState()
        if (user?.profile.business_id) {
          const bid = user.profile.business_id
          listenForAutoBackup(bid)
          handleAutoBackupOnLoad(bid)
        } else {
          // Poll until logged in (covers page reload before auth resolves)
          const unsub = useAuthStore.subscribe((state) => {
            if (state.user?.profile.business_id) {
              const bid = state.user.profile.business_id
              listenForAutoBackup(bid)
              handleAutoBackupOnLoad(bid)
              unsub()
            }
          })
        }
      }

      waitForAuth()
    } catch (err) {
      console.error('[StoreTrack SW] Registration failed:', err)
    }
  })
}

// ── Install prompt ────────────────────────────────────────────────────────────

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

let deferredPrompt: BeforeInstallPromptEvent | null = null
const listeners: Array<(canInstall: boolean) => void> = []

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault()
  deferredPrompt = e as BeforeInstallPromptEvent
  listeners.forEach(fn => fn(true))
})

window.addEventListener('appinstalled', () => {
  deferredPrompt = null
  listeners.forEach(fn => fn(false))
})

export function onInstallAvailable(fn: (canInstall: boolean) => void): () => void {
  listeners.push(fn)
  fn(deferredPrompt !== null)
  return () => {
    const i = listeners.indexOf(fn)
    if (i !== -1) listeners.splice(i, 1)
  }
}

export async function triggerInstallPrompt(): Promise<'accepted' | 'dismissed' | 'unavailable'> {
  if (!deferredPrompt) return 'unavailable'
  await deferredPrompt.prompt()
  const { outcome } = await deferredPrompt.userChoice
  deferredPrompt = null
  listeners.forEach(fn => fn(false))
  return outcome
}
