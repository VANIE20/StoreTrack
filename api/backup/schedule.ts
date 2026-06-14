// ============================================
// STORETRACK - BACKUP SCHEDULE ENDPOINT
// api/backup/schedule.ts  (Vercel serverless function)
// ============================================
// GET  ?business_id=xxx  → returns current schedule
// POST { business_id, backup_time, timezone }  → upserts schedule
// ============================================
import type { VercelRequest, VercelResponse } from '@vercel/node'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method === 'GET') {
    const { business_id } = req.query
    if (!business_id) return res.status(400).json({ error: 'Missing business_id' })

    const { data, error } = await supabase
      .from('backup_schedule')
      .select('*')
      .eq('business_id', business_id)
      .single()

    if (error && error.code !== 'PGRST116') {   // PGRST116 = no rows
      return res.status(500).json({ error: error.message })
    }

    return res.status(200).json({ schedule: data ?? null })
  }

  if (req.method === 'POST') {
    const { business_id, backup_time, timezone } = req.body as {
      business_id: string
      backup_time: string   // "HH:MM"
      timezone: string
    }

    if (!business_id || !backup_time) {
      return res.status(400).json({ error: 'Missing fields' })
    }

    const { error } = await supabase.from('backup_schedule').upsert(
      { business_id, backup_time, timezone, updated_at: new Date().toISOString() },
      { onConflict: 'business_id' }
    )

    if (error) return res.status(500).json({ error: error.message })
    return res.status(200).json({ ok: true })
  }

  return res.status(405).json({ error: 'Method not allowed' })
}
