// ============================================
// STORETRACK - SYNC QUEUE (offline → Supabase)
// src/offline/syncQueue.ts
// ============================================
import {
  getPendingTransactions,
  savePendingTransaction,
  deletePendingTransaction,
  getPendingCount,
} from './indexedDB'
import { checkout } from '../supabase/transactions'
import { generateReceiptId } from '../utils'
import type { CheckoutData, PendingTransaction } from '../types'

const MAX_RETRIES = 3
let isSyncing = false

// ── QUEUE A TRANSACTION FOR LATER SYNC ──
export async function queueTransaction(
  data: CheckoutData,
  business_id: string,
  cashier_id: string
): Promise<string> {
  const local_id = crypto.randomUUID()
  const receipt_id = generateReceiptId()

  const pending: PendingTransaction = {
    local_id,
    data: {
      ...data,
      receipt_id,
      business_id,
      cashier_id,
      created_at: new Date().toISOString(),
    },
    retry_count: 0,
    created_at: new Date().toISOString(),
  }

  await savePendingTransaction(pending)
  return receipt_id
}

// ── SYNC ALL PENDING TO SUPABASE ──
export async function syncPendingTransactions(): Promise<{
  synced: number
  failed: number
}> {
  if (isSyncing) return { synced: 0, failed: 0 }
  isSyncing = true

  const pending = await getPendingTransactions()
  let synced = 0
  let failed = 0

  for (const item of pending) {
    try {
      const { data, ...checkoutData } = item.data as any
      const { error } = await checkout(
        item.data,
        item.data.business_id,
        item.data.cashier_id
      )

      if (error) {
        failed++
        if (item.retry_count >= MAX_RETRIES) {
          // Give up after max retries
          await deletePendingTransaction(item.local_id)
          console.error('Gave up syncing transaction', item.local_id, error)
        } else {
          await savePendingTransaction({ ...item, retry_count: item.retry_count + 1 })
        }
      } else {
        await deletePendingTransaction(item.local_id)
        synced++
      }
    } catch (err) {
      failed++
      console.error('Sync error:', err)
    }
  }

  isSyncing = false
  return { synced, failed }
}

// ── GET PENDING COUNT ──
export async function getPendingSyncCount(): Promise<number> {
  return getPendingCount()
}

// ── START SYNC WATCHER (call on app init) ──
export function startSyncWatcher(onSynced?: (count: number) => void) {
  const trySync = async () => {
    if (!navigator.onLine) return
    const { synced } = await syncPendingTransactions()
    if (synced > 0) {
      onSynced?.(synced)
    }
  }

  // Sync on reconnect
  window.addEventListener('online', trySync)

  // Sync every 60 seconds if online
  const interval = setInterval(() => {
    if (navigator.onLine) trySync()
  }, 60_000)

  // Initial sync if online
  if (navigator.onLine) trySync()

  // Cleanup
  return () => {
    window.removeEventListener('online', trySync)
    clearInterval(interval)
  }
}
