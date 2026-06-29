// GET /api/daily-puzzle?sport=basketball
// Returns today's puzzle data (without revealing the answer).
// The answer player ID is stored server-side only for comparison.
//
// `sport` is optional. When omitted (or invalid), falls back to the
// General puzzle (sport_filter IS NULL) for backward compatibility.
// When a valid sport is passed, returns that sport's own daily puzzle.

import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import type { PuzzleData, Sport } from '@/types'

const VALID_SPORTS: Sport[] = ['basketball', 'football', 'baseball', 'hockey', 'soccer']

export async function GET(req: NextRequest) {
  const supabase = await createClient()

  const sportParam = req.nextUrl.searchParams.get('sport')
  const sport: Sport | null = VALID_SPORTS.includes(sportParam as Sport) ? (sportParam as Sport) : null

  // Use the database's own current date to avoid timezone mismatches
  // between the Next.js server clock and Supabase's clock
  let query = supabase
    .from('daily_puzzles')
    .select(`
      id,
      puzzle_date,
      sport_filter,
      cards (
        id,
        autograph_image_url,
        full_card_image_url,
        difficulty,
        card_name,
        card_set,
        year,
        players (
          id,
          name,
          sport,
          position,
          jersey_number,
          age,
          height_inches,
          height_display,
          team,
          conference,
          division
        )
      )
    `)
    .lte('puzzle_date', new Date().toISOString().split('T')[0])
    .order('puzzle_date', { ascending: false })
    .limit(1)

  query = sport ? query.eq('sport_filter', sport) : query.is('sport_filter', null)

  const { data: puzzle, error } = await query.single()

  if (error || !puzzle) {
    return NextResponse.json({ error: 'No puzzle for today' }, { status: 404 })
  }

  const card = puzzle.cards as Record<string, unknown>

  // Return only what the client needs — NOT the player identity
  const puzzleData: PuzzleData = {
    puzzleId: puzzle.id,
    puzzleDate: puzzle.puzzle_date,
    autographImageUrl: card.autograph_image_url as string,
    sportFilter: puzzle.sport_filter as Sport | null,
    difficulty: card.difficulty as number,
  }

  return NextResponse.json({ puzzle: puzzleData })
}
