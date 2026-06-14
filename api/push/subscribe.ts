// ============================================
// STORETRACK - PUSH SUBSCRIPTION ENDPOINT
// api/push/subscribe.ts  (Vercel serverless function)
// ============================================
// Saves (or replaces) the browser's push subscription
// object for a given business so the cron job can
// later POST a push notification to it.
//
// Called from the client when the owner enables
// "Auto-backup notifications" in Settings.
// ============================================
import type { VercelRequest, VercelResponse } from '@vercel/node'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!   // server-side only — never expose to client
)

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })

  const { business_id, subscription } = req.body as {
    business_id: string
    subscription: PushSubscriptionJSON
  }

  if (!business_id || !subscription?.endpoint) {
    return res.status(400).json({ error: 'Missing business_id or subscription' })
  }

  const keys = subscription.keys as { p256dh: string; auth: string } | undefined
  if (!keys?.p256dh || !keys?.auth) {
    return res.status(400).json({ error: 'Subscription missing keys' })
  }

  const { error } = await supabase.from('push_subscriptions').upsert(
    {
      business_id,
      endpoint: subscription.endpoint,
      p256dh:   keys.p256dh,
      auth:     keys.auth,
    },
    { onConflict: 'business_id,endpoint' }
  )

  if (error) {
    console.error('[push/subscribe] Supabase error:', error)
    return res.status(500).json({ error: error.message })
  }

  return res.status(200).json({ ok: true })
}
