// Slackers — push notification sender (Supabase Edge Function)
//
// Reads unsent rows from `notifications`, resolves each recipient's Expo push
// tokens, sends them via the Expo push API, and stamps `sent_at`.
//
// Deploy:
//   supabase functions deploy send-push --no-verify-jwt
//
// Trigger it either way (or both):
//   • Database Webhook: Table `notifications`, event INSERT -> HTTP POST to
//     this function's URL. Near-instant.
//   • Cron (pg_cron + pg_net): POST the function URL every minute as a
//     catch-up for reminders / missed webhooks.
//
// It uses the SERVICE ROLE key (set automatically for deployed functions) so it
// can read `push_tokens` past RLS. Nothing else should.

import { createClient } from 'jsr:@supabase/supabase-js@2'

const EXPO_ENDPOINT = 'https://exp.host/--/api/v2/push/send'
const BATCH = 100

const supabase = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
)

type Notification = {
  id: string
  recipient: string
  type: string
  title: string | null
  body: string | null
  data: Record<string, unknown>
}

const chunk = <T,>(items: T[], size: number): T[][] => {
  const out: T[][] = []
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size))
  return out
}

Deno.serve(async () => {
  const { data: pending, error } = await supabase
    .from('notifications')
    .select('id, recipient, type, title, body, data')
    .is('sent_at', null)
    .order('created_at', { ascending: true })
    .limit(500)

  if (error) {
    return new Response(JSON.stringify({ error: error.message }), { status: 500 })
  }
  if (!pending || pending.length === 0) {
    return Response.json({ sent: 0 })
  }

  const notifications = pending as Notification[]
  const recipients = [...new Set(notifications.map(n => n.recipient))]

  const { data: tokenRows } = await supabase
    .from('push_tokens')
    .select('user_id, token')
    .in('user_id', recipients)

  const tokensByUser = new Map<string, string[]>()
  for (const row of tokenRows ?? []) {
    const list = tokensByUser.get(row.user_id) ?? []
    list.push(row.token)
    tokensByUser.set(row.user_id, list)
  }

  const messages: Array<Record<string, unknown>> = []
  const handled: string[] = []

  for (const n of notifications) {
    const tokens = tokensByUser.get(n.recipient) ?? []
    // No device registered -> nothing to send, but still mark it handled so it
    // doesn't sit in the queue forever. It remains in the in-app feed.
    handled.push(n.id)
    for (const token of tokens) {
      messages.push({
        to: token,
        title: n.title ?? 'Slackers',
        body: n.body ?? '',
        data: { ...n.data, notificationId: n.id, type: n.type },
        sound: 'default',
        channelId: 'default',
      })
    }
  }

  const invalidTokens = new Set<string>()

  for (const group of chunk(messages, BATCH)) {
    const res = await fetch(EXPO_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(group),
    })
    const json = await res.json().catch(() => null)
    const tickets = json?.data ?? []
    tickets.forEach((ticket: any, i: number) => {
      if (
        ticket?.status === 'error' &&
        ticket?.details?.error === 'DeviceNotRegistered'
      ) {
        invalidTokens.add(group[i].to as string)
      }
    })
  }

  if (invalidTokens.size) {
    await supabase
      .from('push_tokens')
      .delete()
      .in('token', [...invalidTokens])
  }

  if (handled.length) {
    await supabase
      .from('notifications')
      .update({ sent_at: new Date().toISOString() })
      .in('id', handled)
  }

  return Response.json({
    sent: messages.length - invalidTokens.size,
    notifications: handled.length,
    prunedTokens: invalidTokens.size,
  })
})
