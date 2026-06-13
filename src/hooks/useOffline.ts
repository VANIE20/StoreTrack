// ============================================
// STORETRACK - useOffline HOOK
// src/hooks/useOffline.ts
// ============================================
import { useState, useEffect } from 'react'
import { startSyncWatcher, getPendingSyncCount } from '../offline/syncQueue'

export function useOffline() {
  const [isOnline, setIsOnline] = useState(navigator.onLine)
  const [pendingCount, setPendingCount] = useState(0)
  const [lastSynced, setLastSynced] = useState<Date | null>(null)

  useEffect(() => {
    const handleOnline = () => setIsOnline(true)
    const handleOffline = () => setIsOnline(false)

    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)

    // Check pending count
    const refreshPending = async () => {
      const count = await getPendingSyncCount()
      setPendingCount(count)
    }
    refreshPending()

    // Start background sync
    const cleanup = startSyncWatcher((synced) => {
      setLastSynced(new Date())
      refreshPending()
    })

    const interval = setInterval(refreshPending, 10_000)

    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
      cleanup?.()
      clearInterval(interval)
    }
  }, [])

  return { isOnline, pendingCount, lastSynced }
}
