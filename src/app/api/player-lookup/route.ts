// GET /api/player-lookup?q=lebron
// Searches the local players table for the guess dropdown.
// Falls back to TheSportsDB if fewer than 5 local results.
//
// Ranking: prefix matches (name starts with the query) are ranked above
// matches where the query appears mid-name or mid-word, so typing "le"
// surfaces "LeBron James" / "LeMelo Ball" before something like "Charles".

import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { searchSportsDBPlayers, mapSportsDBToPlayer } from '@/lib/api/sportsdb'
import type { PlayerSearchResult } from '@/types'

const RESULT_LIMIT = 8

/** "2003-…" + null end → "2003–Present"; both set → "1996–2016"; no start → null */
function formatEra(start: number | null, end: number | null): string | null {
  if (!start) return null
  return `${start}–${end ?? 'Present'}`
}

/**
 * Rank score for a name against a query — lower is better.
 * 0 = name starts with query
 * 1 = a word inside the name starts with query (e.g. "Ball" matches "le" → no, but "James" matches "ja")
 * 2 = query appears anywhere else in the name
 */
function rankScore(name: string, q: string): number {
  const lower = name.toLowerCase()
  if (lower.startsWith(q)) return 0
  if (lower.split(/\s+/).some(word => word.startsWith(q))) return 1
  return 2
}

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get('q')?.trim().toLowerCase()
  if (!q) {
    return NextResponse.json({ players: [] })
  }

  const supabase = await createClient()

  // 1. Search local Supabase players table
  const { data: localPlayers, error: localError } = await supabase
    .from('players')
    .select('id, name, sport, career_start_year, career_end_year')
    .ilike('name', `%${q}%`)
    .eq('is_active', true)
    .limit(25)

  if (localError) {
    // Surface this loudly — a silent failure here (e.g. a stale PostgREST
    // schema cache after a migration) used to make the dropdown look
    // completely broken with no error in the UI.
    console.error('[player-lookup] Supabase query failed:', localError.message)
  }

  const ranked = (localPlayers || [])
    .map(p => ({ p, score: rankScore(p.name, q) }))
    .sort((a, b) => a.score - b.score || a.p.name.localeCompare(b.p.name))
    .map(({ p }) => p)

  const localResults: PlayerSearchResult[] = ranked.slice(0, RESULT_LIMIT).map(p => ({
    id: p.id,
    name: p.name,
    sport: p.sport,
    careerStartYear: p.career_start_year,
    careerEndYear: p.career_end_year,
    era: formatEra(p.career_start_year, p.career_end_year),
  }))

  if (localResults.length >= 5) {
    return NextResponse.json({ players: localResults })
  }

  // 2. If not enough local results, also fetch from TheSportsDB
  // and merge (deduplicating by name). Era is unknown for these until
  // an admin adds the card and fills it in, so it's left null.
  const sdbResults = await searchSportsDBPlayers(q)
  const localNames = new Set(localResults.map(p => p.name.toLowerCase()))

  const remoteResults: PlayerSearchResult[] = sdbResults
    .filter(p => !localNames.has(p.strPlayer.toLowerCase()))
    .map(p => ({ p, score: rankScore(p.strPlayer, q) }))
    .sort((a, b) => a.score - b.score || a.p.strPlayer.localeCompare(b.p.strPlayer))
    .slice(0, RESULT_LIMIT - localResults.length)
    .map(({ p }) => {
      const mapped = mapSportsDBToPlayer(p)
      return {
        id: `sdb_${p.idPlayer}`, // temporary ID — not in DB yet
        name: mapped.name ?? p.strPlayer,
        sport: mapped.sport ?? 'basketball',
        careerStartYear: null,
        careerEndYear: null,
        era: null,
      }
    })

  return NextResponse.json({ players: [...localResults, ...remoteResults] })
}
