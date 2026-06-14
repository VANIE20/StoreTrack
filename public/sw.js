// ============================================
// STORETRACK - SERVICE WORKER
// public/sw.js
// ============================================
// Implements a Cache-First strategy for static
// assets and a Network-First strategy for API
// calls (Supabase). Falls back to cache when
// offline so the app shell always loads.
// ============================================

const CACHE_NAME = 'storetrack-v1'

// App-shell assets to pre-cache on install
// (Vite hashes these at build time; we also
//  add the root path so the shell always loads)
const PRECACHE_URLS = [
  '/',
  '/index.html',
]

// ── Install: pre-cache the shell ─────────────────────────────────────────────
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(PRECACHE_URLS))
  )
  // Activate immediately, don't wait for old tabs to close
  self.skipWaiting()
})

// ── Activate: clean up old caches ────────────────────────────────────────────
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys
          .filter(k => k !== CACHE_NAME)
          .map(k => caches.delete(k))
      )
    )
  )
  self.clients.claim()
})

// ── Fetch: routing strategy ───────────────────────────────────────────────────
self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)

  // Skip non-GET and chrome-extension requests
  if (request.method !== 'GET') return
  if (!url.protocol.startsWith('http')) return

  // Supabase API → Network First (fresh data when online, cache fallback)
  if (url.hostname.includes('supabase.co')) {
    event.respondWith(networkFirst(request))
    return
  }

  // Static assets (JS/CSS/images/fonts) → Cache First
  if (
    url.pathname.match(/\.(js|css|woff2?|png|svg|ico|webp|jpg|jpeg)$/)
  ) {
    event.respondWith(cacheFirst(request))
    return
  }

  // HTML navigation → Network First so app always reflects latest deploy
  if (request.mode === 'navigate') {
    event.respondWith(networkFirst(request))
    return
  }

  // Default: network first
  event.respondWith(networkFirst(request))
})

// ── Strategies ────────────────────────────────────────────────────────────────

async function cacheFirst(request) {
  const cached = await caches.match(request)
  if (cached) return cached

  try {
    const response = await fetch(request)
    if (response.ok) {
      const cache = await caches.open(CACHE_NAME)
      cache.put(request, response.clone())
    }
    return response
  } catch {
    return new Response('Offline', { status: 503 })
  }
}

async function networkFirst(request) {
  try {
    const response = await fetch(request)
    if (response.ok || response.type === 'opaque') {
      const cache = await caches.open(CACHE_NAME)
      cache.put(request, response.clone())
    }
    return response
  } catch {
    const cached = await caches.match(request)
    if (cached) return cached

    // For navigate requests, return the cached index.html shell
    if (request.mode === 'navigate') {
      const shell = await caches.match('/')
      if (shell) return shell
    }

    return new Response('Offline', { status: 503 })
  }
}

// ── Background sync (triggered by syncQueue.ts) ───────────────────────────────
self.addEventListener('sync', (event) => {
  if (event.tag === 'storetrack-sync') {
    // The actual sync logic lives in syncQueue.ts (in-app).
    // This event just wakes the SW when connectivity returns,
    // letting the app re-run its sync on next focus.
    event.waitUntil(Promise.resolve())
  }
})
