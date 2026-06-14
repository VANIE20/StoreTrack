// ============================================
// STORETRACK - BACKUP CRON JOB
// api/cron/backup.ts  (Vercel cron function)
// ============================================
// Runs every minute via Vercel Cron.
// Checks which businesses have a backup scheduled
// for the current minute and sends a Web Push
// notification to wake their service worker.
//
// The service worker (public/sw.js) receives the
// push, runs the Google Drive sync, and shows a
// notification to the user — even if the app is closed.
//
// vercel.json cron config:
//   { "crons": [{ "path": "/api/cron/backup", "schedule": "* * * * *" }] }
// ============================================
import type { VercelRequest, VercelResponse } from '@vercel/node'
import { createClient } from '@supabase/supabase-js'
import webpush from 'web-push'

const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

// VAPID keys — generate once with: npx web-push generate-vapid-keys
// Add to Vercel env vars: VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_EMAIL
webpush.setVapidDetails(
  `mailto:${process.env.VAPID_EMAIL}`,
  process.env.VAPID_PUBLIC_KEY!,
  process.env.VAPID_PRIVATE_KEY!
)

// Protect endpoint — Vercel sets this automatically for cron routes
function isAuthorized(req: VercelRequest): boolean {
  return req.headers.authorization === `Bearer ${process.env.CRON_SECRET}`
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!isAuthorized(req)) return res.status(401).json({ error: 'Unauthorized' })

  const now = new Date()

  // Fetch all schedules
  const { data: schedules, error: schedErr } = await supabase
    .from('backup_schedule')
    .select('business_id, backup_time, timezone')

  if (schedErr) {
    console.error('[cron/backup] fetch schedules error:', schedErr)
    return res.status(500).json({ error: schedErr.message })
  }

  const triggered: string[] = []

  for (const sched of schedules ?? []) {
    // Convert current UTC time to the business's timezone
    const localNow = new Date(
      now.toLocaleString('en-US', { timeZone: sched.timezone })
    )
    const hh = String(localNow.getHours()).padStart(2, '0')
    const mm = String(localNow.getMinutes()).padStart(2, '0')
    const currentTime = `${hh}:${mm}`

    if (currentTime !== sched.backup_time) continue

    // Fetch all push subscriptions for this business
    const { data: subs, error: subErr } = await supabase
      .from('push_subscriptions')
      .select('endpoint, p256dh, auth')
      .eq('business_id', sched.business_id)

    if (subErr || !subs?.length) continue

    // Send push to each registered device
    const payload = JSON.stringify({
      type: 'TRIGGER_BACKUP',
      business_id: sched.business_id,
      scheduled_time: sched.backup_time,
    })

    for (const sub of subs) {
      try {
        await webpush.sendNotification(
          { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
          payload
        )
      } catch (err: any) {
        // 410 Gone = subscription expired/revoked — clean it up
        if (err.statusCode === 410) {
          await supabase
            .from('push_subscriptions')
            .delete()
            .eq('endpoint', sub.endpoint)
        } else {
          console.error('[cron/backup] push error:', err.message)
        }
      }
    }

    // Record last triggered time
    await supabase
      .from('backup_schedule')
      .update({ last_backed_up: now.toISOString() })
      .eq('business_id', sched.business_id)

    triggered.push(sched.business_id)
  }

  return res.status(200).json({ ok: true, triggered })
}
