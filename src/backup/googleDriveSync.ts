// ============================================
// STORETRACK - GOOGLE DRIVE SYNC BACKUP
// src/backup/googleDriveSync.ts
// ============================================
// Uploads a backup ZIP (products + transactions
// CSVs) to the user's Google Drive in a dedicated
// "StoreTrack Backups" folder.
//
// Auth flow: Google Identity Services (GIS) popup.
// No server-side secret required — uses a public
// OAuth client configured for browser / installed
// apps with drive.file scope (access only to files
// this app creates).
//
// SETUP (one-time):
//   1. Create an OAuth 2.0 Client ID in Google Cloud
//      Console (Web application).
//   2. Add your domain to Authorized JS origins.
//   3. Set VITE_GOOGLE_CLIENT_ID in your .env.
// ============================================
import { supabase } from '../supabase/client'
import type { Product, Transaction } from '../types'
import { formatDate } from '../utils'

const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined

// Tell TypeScript about the Google Identity Services global
declare const google: {
  accounts: {
    oauth2: {
      initTokenClient: (config: {
        client_id: string
        scope: string
        callback: (response: { access_token?: string; error?: string }) => void
      }) => { requestAccessToken: (options?: { prompt?: string }) => void }
    }
  }
}
const SCOPES = 'https://www.googleapis.com/auth/drive.file'
const FOLDER_NAME = 'StoreTrack Backups'

// ── Types ─────────────────────────────────────────────────────────────────────

export interface DriveBackupResult {
  success: boolean
  fileId?: string
  fileName?: string
  webViewLink?: string
  error?: string
}

// ── GIS token helper ──────────────────────────────────────────────────────────

function loadGISScript(): Promise<void> {
  if (typeof google !== 'undefined' && google?.accounts?.oauth2) return Promise.resolve()
  return new Promise((resolve, reject) => {
    const existing = document.getElementById('gis-script')
    if (existing) { existing.addEventListener('load', () => resolve()); return }
    const script = document.createElement('script')
    script.id = 'gis-script'
    script.src = 'https://accounts.google.com/gsi/client'
    script.async = true
    script.defer = true
    script.onload = () => resolve()
    script.onerror = () => reject(new Error('Failed to load Google Identity Services'))
    document.head.appendChild(script)
  })
}

function getAccessToken(): Promise<string> {
  return new Promise(async (resolve, reject) => {
    if (!CLIENT_ID) {
      reject(new Error('VITE_GOOGLE_CLIENT_ID is not set. Add it to your .env file.'))
      return
    }

    await loadGISScript()

    const client = google.accounts.oauth2.initTokenClient({
      client_id: CLIENT_ID,
      scope: SCOPES,
      callback: (response: { access_token?: string; error?: string }) => {
        if (response.error || !response.access_token) {
          reject(new Error(response.error ?? 'Google auth failed'))
          return
        }
        resolve(response.access_token)
      },
    })

    client.requestAccessToken({ prompt: 'consent' })
  })
}

// ── Drive API helpers ─────────────────────────────────────────────────────────

async function findOrCreateSubfolder(
  token: string,
  name: string,
  parentId?: string
): Promise<string> {
  const parentClause = parentId ? `+and+%22${parentId}%22+in+parents` : ''
  const q = `name%3D%22${encodeURIComponent(name)}%22+and+mimeType%3D%22application%2Fvnd.google-apps.folder%22+and+trashed%3Dfalse${parentClause}`
  const searchRes = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name)`,
    { headers: { Authorization: `Bearer ${token}` } }
  )
  const searchData = await searchRes.json()
  if (searchData.files?.length > 0) return searchData.files[0].id as string

  const body: Record<string, unknown> = {
    name,
    mimeType: 'application/vnd.google-apps.folder',
  }
  if (parentId) body.parents = [parentId]

  const createRes = await fetch('https://www.googleapis.com/drive/v3/files', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  const folder = await createRes.json()
  return folder.id as string
}

// Builds: StoreTrack Backups / 2025 / June / 14
async function findOrCreateDayFolder(token: string): Promise<string> {
  const now = new Date()
  const year  = String(now.getFullYear())
  const month = now.toLocaleString('en-US', { month: 'long' })
  const day   = String(now.getDate()).padStart(2, '0')

  const root     = await findOrCreateSubfolder(token, FOLDER_NAME)
  const yearDir  = await findOrCreateSubfolder(token, year,  root)
  const monthDir = await findOrCreateSubfolder(token, month, yearDir)
  const dayDir   = await findOrCreateSubfolder(token, day,   monthDir)
  return dayDir
}

async function uploadFile(
  token: string,
  folderId: string,
  fileName: string,
  content: string,
  mimeType: string
): Promise<{ id: string; webViewLink: string }> {
  const metadata = { name: fileName, parents: [folderId] }
  const form = new FormData()
  form.append(
    'metadata',
    new Blob([JSON.stringify(metadata)], { type: 'application/json' })
  )
  form.append('file', new Blob(['\uFEFF' + content], { type: mimeType }))

  const res = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,webViewLink',
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: form,
    }
  )
  return res.json()
}

// ── CSV builders (inline — no separate import to keep things self-contained) ──

function csvField(value: unknown): string {
  if (value === null || value === undefined) return ''
  const str = String(value)
  return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str
}

function toCSV(headers: string[], rows: (string | number)[][]): string {
  return [headers, ...rows].map(r => r.map(csvField).join(',')).join('\n')
}

async function buildProductsCSV(business_id: string): Promise<string> {
  const { data } = await supabase
    .from('products')
    .select('*, category:categories(name)')
    .eq('business_id', business_id)
    .order('name')

  const products = (data ?? []) as (Product & { category?: { name: string } })[]
  return toCSV(
    ['SKU', 'Barcode', 'Name', 'Category', 'Unit', 'Price', 'Stock', 'Low Stock Threshold', 'Active'],
    products.map(p => [
      p.sku, p.barcode ?? '', p.name, p.category?.name ?? '',
      p.unit_type, p.price, p.stock_qty, p.low_stock_threshold,
      p.is_active ? 'Yes' : 'No',
    ])
  )
}

async function buildTransactionsCSV(business_id: string): Promise<string> {
  const { data } = await supabase
    .from('transactions')
    .select('*, items:transaction_items(*)')
    .eq('business_id', business_id)
    .order('created_at', { ascending: false })

  const transactions = (data ?? []) as Transaction[]
  return toCSV(
    ['Receipt ID', 'Date', 'Customer', 'Payment', 'Subtotal', 'Discount', 'Total', 'Status'],
    transactions.map(t => [
      t.receipt_id, formatDate(t.created_at), t.customer_name ?? '',
      t.payment_method, t.subtotal, t.discount_amount, t.total_amount, t.status,
    ])
  )
}

// ── Main export ───────────────────────────────────────────────────────────────

export async function syncToGoogleDrive(business_id: string): Promise<DriveBackupResult> {
  try {
    // 1. Auth
    const token = await getAccessToken()

    // 2. Fetch data
    const [productsCsv, transactionsCsv] = await Promise.all([
      buildProductsCSV(business_id),
      buildTransactionsCSV(business_id),
    ])

    // 3. Find / create year → month → day folder
    const folderId = await findOrCreateDayFolder(token)

    // 4. Upload both files
    const today = new Date().toISOString().slice(0, 10)
    const [pFile, tFile] = await Promise.all([
      uploadFile(token, folderId, `storetrack-products-${today}.csv`, productsCsv, 'text/csv'),
      uploadFile(token, folderId, `storetrack-transactions-${today}.csv`, transactionsCsv, 'text/csv'),
    ])

    return {
      success: true,
      fileId: pFile.id,
      fileName: `storetrack-backup-${today}`,
      webViewLink: tFile.webViewLink,
    }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Google Drive sync failed'
    return { success: false, error: message }
  }
}

// ── Availability check ────────────────────────────────────────────────────────

export function isGoogleDriveConfigured(): boolean {
  return Boolean(CLIENT_ID)
}