// POST /api/giveaway/draw
// Admin-only. Randomly draws one winner from this week's giveaway
// entrants and marks the giveaway as drawn so everyone sees the result
// on /giveaway. Mirrors the ADMIN_EMAILS check in middleware.ts — that
// middleware only guards page navigation, not this API route, so the
// same check is re-done here server-side. Never trust a client-side
// "is admin" flag for this — it uses the service-role client specifically
// so the draw can run even though `giveaways`/`giveaway_entries` have no
// UPDATE policy for ordinary users.

import { NextResponse } from 'next/server'
import { createClient, createAdminClient } from '@/lib/supabase/server'

/** YYYY-MM-DD for the most recent Sunday on or before today (local server date). */
function currentGiveawayDate(): string {
  const now = new Date()
  const day = now.getDay()
  const sunday = new Date(now)
  sunday.setDate(now.getDate() - day)
  return sunday.toISOString().split('T')[0]
}

export async function POST() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: 'Not signed in' }, { status: 401 })
  }

  const adminEmails = (process.env.ADMIN_EMAILS || '').split(',').map((e) => e.trim())
  if (!adminEmails.includes(user.email || '')) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const admin = await createAdminClient()
  const giveawayDate = currentGiveawayDate()

  const { data: giveaway, error: giveawayError } = await admin
    .from('giveaways')
    .select('id, status')
    .eq('giveaway_date', giveawayDate)
    .single()

  if (giveawayError || !giveaway) {
    return NextResponse.json({ error: 'No giveaway open for this week yet' }, { status: 404 })
  }

  if (giveaway.status === 'drawn') {
    return NextResponse.json({ error: "This week's giveaway has already been drawn" }, { status: 409 })
  }

  const { data: entries, error: entriesError } = await admin
    .from('giveaway_entries')
    .select('user_id')
    .eq('giveaway_id', giveaway.id)

  if (entriesError || !entries || entries.length === 0) {
    return NextResponse.json({ error: 'No entrants yet' }, { status: 400 })
  }

  // The actual random draw — every entrant has an equal chance.
  const winner = entries[Math.floor(Math.random() * entries.length)]

  const { error: updateError } = await admin
    .from('giveaways')
    .update({
      status: 'drawn',
      winner_user_id: winner.user_id,
      drawn_at: new Date().toISOString(),
    })
    .eq('id', giveaway.id)

  if (updateError) {
    return NextResponse.json({ error: 'Failed to save winner' }, { status: 500 })
  }

  return NextResponse.json({ success: true, winnerUserId: winner.user_id })
}
