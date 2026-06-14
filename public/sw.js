// ============================================
// STORETRACK - SERVICE WORKER
// public/sw.js
//
// Handles:
//   • Offline caching (cache-first for static assets)
//   • Background sync (storetrack-sync tag)
//   • Push notifications → auto Google Drive backup
// ============================================

const CACHE_NAME = 'storetrack-v1'

// ── Install & cache shell ─────────────────────────────────────────────────────
self.addEventListener('install', (event) => {
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  )
  self.clients.claim()
})

// ── Fetch — network first, fall back to cache ─────────────────────────────────
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return
  event.respondWith(
    fetch(event.request)
      .then((res) => {
        const clone = res.clone()
        caches.open(CACHE_NAME).then((c) => c.put(event.request, clone))
        return res
      })
      .catch(() => caches.match(event.request))
  )
})

// ── Background sync ───────────────────────────────────────────────────────────
self.addEventListener('sync', (event) => {
  if (event.tag === 'storetrack-sync') {
    // Notify open clients to flush their sync queue
    event.waitUntil(
      self.clients.matchAll({ type: 'window' }).then((clients) =>
        clients.forEach((c) => c.postMessage({ type: 'SYNC_QUEUE' }))
      )
    )
  }
})

// ── Push notification → auto backup ──────────────────────────────────────────
self.addEventListener('push', (event) => {
  if (!event.data) return

  let payload
  try {
    payload = JSON.parse(event.data.text())
  } catch {
    return
  }

  if (payload.type !== 'TRIGGER_BACKUP') return

  event.waitUntil(
    (async () => {
      // 1. Tell any open StoreTrack tabs to run the backup
      const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })

      if (clients.length > 0) {
        // App is open — delegate to it so it can use the stored Google token
        clients.forEach((client) =>
          client.postMessage({ type: 'RUN_AUTO_BACKUP', business_id: payload.business_id })
        )
        // The client will postMessage back with the result; we wait up to 30 s
        const result = await new Promise((resolve) => {
          const timeout = setTimeout(() => resolve({ success: false, error: 'Timeout' }), 30_000)
          const handler = (event) => {
            if (event.data?.type === 'AUTO_BACKUP_RESULT') {
              clearTimeout(timeout)
              self.removeEventListener('message', handler)
              resolve(event.data)
            }
          }
          self.addEventListener('message', handler)
        })
        await showNotification(result, payload.scheduled_time)
      } else {
        // App is closed — we can't call Google Drive API from the SW directly
        // (no OAuth token). Instead we show a notification prompting the user
        // to open the app, which will auto-trigger the backup on launch.
        await self.registration.showNotification('⏰ StoreTrack Backup Due', {
          body: `Your scheduled backup (${payload.scheduled_time}) is ready. Tap to back up now.`,
          icon: '/icon-192.png',
          badge: '/badge-72.png',
          tag: 'storetrack-backup',
          data: { url: '/?auto_backup=1', business_id: payload.business_id },
          actions: [{ action: 'open', title: 'Back up now' }],
        })
      }
    })()
  )
})

async function showNotification(result, scheduledTime) {
  const now = new Date()
  const dateStr = now.toLocaleDateString('en-PH', { month: 'long', day: 'numeric' })
  const timeStr = now.toLocaleTimeString('en-PH', { hour: '2-digit', minute: '2-digit' })

  if (result.success !== false) {
    await self.registration.showNotification('✅ StoreTrack Backup Complete', {
      body: `Backed up to Google Drive on ${dateStr} at ${timeStr}.`,
      icon: '/icon-192.png',
      badge: '/badge-72.png',
      tag: 'storetrack-backup',
      data: { url: '/settings' },
    })
  } else {
    await self.registration.showNotification('⚠️ StoreTrack Backup Failed', {
      body: `Backup at ${scheduledTime} failed: ${result.error ?? 'unknown error'}. Tap to retry.`,
      icon: '/icon-192.png',
      badge: '/badge-72.png',
      tag: 'storetrack-backup',
      data: { url: '/settings' },
    })
  }
}

// ── Notification click → open / focus app ────────────────────────────────────
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const targetUrl = event.notification.data?.url ?? '/'

  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((clients) => {
        const existing = clients.find((c) => c.url.includes(self.location.origin))
        if (existing) {
          existing.focus()
          existing.navigate(targetUrl)
        } else {
          self.clients.openWindow(self.location.origin + targetUrl)
        }
      })
  )
})
