// GET /api/giveaway
// Returns the status of this week's "Signature Sunday" giveaway: the
// full entrant list (everyone can see who's entered — the wheel needs
// this to render), whether the signed-in caller (if any) is entered,
// and the winner once an admin has drawn one. Visible to everyone,
// signed in or not — entering is gated elsewhere, viewing is not.

import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import type { GiveawayStatus } from '@/types'

/** YYYY-MM-DD for the most recent Sunday on or before today (local server date). */
function currentGiveawayDate(): string {
  const now = new Date()
  const day = now.getDay() // 0 = Sunday
  const sunday = new Date(now)
  sunday.setDate(now.getDate() - day)
  return sunday.toISOString().split('T')[0]
}

export async function GET() {
  const supabase = await createClient()
  const giveawayDate = currentGiveawayDate()

  const { data: { user } } = await supabase.auth.getUser()

  const { data: giveaway } = await supabase
    .from('giveaways')
    .select('id, status, winner_user_id')
    .eq('giveaway_date', giveawayDate)
    .single()

  // No giveaway row yet this week (nobody has solved Sunday's puzzle yet) —
  // that's a normal, valid state, not an error.
  if (!giveaway) {
    const status: GiveawayStatus = {
      giveawayDate,
      status: 'none',
      entryCount: 0,
      isEntered: false,
      entries: [],
      winner: null,
    }
    return NextResponse.json(status)
  }

  // Ordered consistently (by entry time) so the wheel's slice layout is
  // stable across reloads instead of reshuffling for every visitor.
  const { data: entries } = await supabase
    .from('giveaway_entries_with_username')
    .select('id, user_id, username')
    .eq('giveaway_id', giveaway.id)
    .order('created_at', { ascending: true })

  const entryList = entries ?? []

  let winner: { id: string; username: string } | null = null
  if (giveaway.status === 'drawn' && giveaway.winner_user_id) {
    const winnerEntry = entryList.find((e) => e.user_id === giveaway.winner_user_id)
    if (winnerEntry) {
      winner = { id: giveaway.winner_user_id, username: winnerEntry.username }
    } else {
      // Fallback in case the winner's entry row isn't in the list for some
      // reason — look up the profile directly so the reveal never breaks.
      const { data: profile } = await supabase
        .from('profiles')
        .select('username')
        .eq('id', giveaway.winner_user_id)
        .single()
      winner = { id: giveaway.winner_user_id, username: profile?.username ?? 'Unknown' }
    }
  }

  const status: GiveawayStatus = {
    giveawayDate,
    status: giveaway.status as 'open' | 'drawn',
    entryCount: entryList.length,
    isEntered: user ? entryList.some((e) => e.user_id === user.id) : false,
    entries: entryList.map((e) => ({ id: e.id, username: e.username })),
    winner,
  }

  return NextResponse.json(status)
}
