// ============================================
// STORETRACK - INDEXEDDB OFFLINE STORAGE
// src/offline/indexedDB.ts
// ============================================
import { openDB, type IDBPDatabase } from 'idb'
import type { PendingTransaction, Product } from '../types'

const DB_NAME = 'storetrack-offline'
const DB_VERSION = 1

let db: IDBPDatabase | null = null

export async function getDB(): Promise<IDBPDatabase> {
  if (db) return db

  db = await openDB(DB_NAME, DB_VERSION, {
    upgrade(database) {
      // Pending transactions to sync
      if (!database.objectStoreNames.contains('pending_transactions')) {
        const store = database.createObjectStore('pending_transactions', { keyPath: 'local_id' })
        store.createIndex('by_created_at', 'created_at')
      }

      // Product cache for offline search
      if (!database.objectStoreNames.contains('products_cache')) {
        const store = database.createObjectStore('products_cache', { keyPath: 'id' })
        store.createIndex('by_business', 'business_id')
        store.createIndex('by_name', 'name')
      }

      // Sync metadata
      if (!database.objectStoreNames.contains('sync_meta')) {
        database.createObjectStore('sync_meta', { keyPath: 'key' })
      }
    },
  })

  return db
}

// ── PENDING TRANSACTIONS ──

export async function savePendingTransaction(txn: PendingTransaction): Promise<void> {
  const database = await getDB()
  await database.put('pending_transactions', txn)
}

export async function getPendingTransactions(): Promise<PendingTransaction[]> {
  const database = await getDB()
  return database.getAllFromIndex('pending_transactions', 'by_created_at')
}

export async function deletePendingTransaction(local_id: string): Promise<void> {
  const database = await getDB()
  await database.delete('pending_transactions', local_id)
}

export async function getPendingCount(): Promise<number> {
  const database = await getDB()
  return database.count('pending_transactions')
}

// ── PRODUCT CACHE ──

export async function cacheProducts(products: Product[]): Promise<void> {
  const database = await getDB()
  const tx = database.transaction('products_cache', 'readwrite')
  await Promise.all([
    ...products.map(p => tx.store.put(p)),
    tx.done,
  ])
  // Update last cache time
  await setSyncMeta('products_cached_at', new Date().toISOString())
}

export async function getCachedProducts(business_id: string): Promise<Product[]> {
  const database = await getDB()
  return database.getAllFromIndex('products_cache', 'by_business', business_id)
}

export async function searchCachedProducts(business_id: string, query: string): Promise<Product[]> {
  const all = await getCachedProducts(business_id)
  const q = query.toLowerCase()
  return all.filter(p =>
    p.name.toLowerCase().includes(q) ||
    p.sku.toLowerCase().includes(q) ||
    (p.barcode && p.barcode.includes(q))
  ).slice(0, 20)
}

export async function updateCachedProductStock(product_id: string, qty_after: number): Promise<void> {
  const database = await getDB()
  const product = await database.get('products_cache', product_id)
  if (product) {
    await database.put('products_cache', { ...product, stock_qty: qty_after })
  }
}

// ── SYNC METADATA ──

export async function setSyncMeta(key: string, value: string): Promise<void> {
  const database = await getDB()
  await database.put('sync_meta', { key, value })
}

export async function getSyncMeta(key: string): Promise<string | null> {
  const database = await getDB()
  const record = await database.get('sync_meta', key)
  return record?.value ?? null
}
