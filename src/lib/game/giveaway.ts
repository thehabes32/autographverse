// ============================================================
// AUTOGRAPHVERSE — Sunday Giveaway ("Signature Sunday")
// Signed-in users who solve that Sunday's general (free) puzzle
// are entered into a weekly card giveaway. An admin later draws
// one random winner, revealed to everyone on /giveaway.
// ============================================================

import type { SupabaseClient } from '@supabase/supabase-js'

/** True if the given puzzle_date (YYYY-MM-DD) falls on a Sunday. */
export function isSunday(dateStr: string): boolean {
  // Parse at noon UTC so timezone offsets can't roll the date to Saturday/Monday.
  return new Date(`${dateStr}T12:00:00`).getDay() === 0
}

/**
 * Enter a signed-in user into that week's Sunday giveaway.
 *
 * IMPORTANT: `supabase` here must be the service-role admin client
 * (see lib/supabase/server.ts → createAdminClient). The `giveaways`
 * table intentionally has no INSERT/UPDATE policy for normal users —
 * only this server-verified code path (called after the guess route
 * has already confirmed the win and the user's identity) is allowed
 * to create or touch a giveaway row. The RLS insert policy on
 * `giveaway_entries` (auth.uid() = user_id) remains as a second layer
 * of protection against any other, less-trusted write path.
 *
 * Returns true once the user is confirmed entered (whether this call
 * created the entry or they were already in), false if entry wasn't
 * possible (e.g. that Sunday's giveaway has already been drawn).
 */
export async function enterGiveaway(
  supabase: SupabaseClient,
  userId: string,
  puzzleDate: string,
  puzzleId: string
): Promise<boolean> {
  // Find or create the giveaway row for this Sunday. Upsert only touches
  // the columns we pass, so an existing row's `status`/`winner_user_id`
  // are left untouched if it already exists.
  const { data: giveaway, error: giveawayError } = await supabase
    .from('giveaways')
    .upsert(
      { giveaway_date: puzzleDate, puzzle_id: puzzleId },
      { onConflict: 'giveaway_date' }
    )
    .select('id, status')
    .single()

  if (giveawayError || !giveaway) return false

  // Once a winner has been drawn, the giveaway is closed to new entries.
  if (giveaway.status === 'drawn') return false

  const { error: entryError } = await supabase
    .from('giveaway_entries')
    .insert({ giveaway_id: giveaway.id, user_id: userId })

  // Postgres unique-violation just means they were already entered —
  // that counts as success from the caller's perspective.
  if (entryError && entryError.code !== '23505') return false

  return true
}
