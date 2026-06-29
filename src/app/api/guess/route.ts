// POST /api/guess
// Receives { puzzleId, playerId, guessNumber }
// Looks up both the guessed player and the correct answer on the server,
// runs the comparison, and returns tile feedback.
// On the final correct/incorrect guess, also returns the full card reveal.

import { NextRequest, NextResponse } from 'next/server'
import { createClient, createAdminClient } from '@/lib/supabase/server'
import { compareGuess } from '@/lib/game/compareGuess'
import { isSunday, enterGiveaway } from '@/lib/game/giveaway'
import type { Player, PuzzleReveal, GuessResult } from '@/types'

export async function POST(req: NextRequest) {
  const body = await req.json()
  const { puzzleId, playerId, guessNumber } = body

  if (!puzzleId || !playerId || !guessNumber) {
    return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
  }

  const supabase = await createClient()

  // 1. Get the puzzle + correct answer (all server-side — never sent to client until game over)
  const { data: puzzle, error: puzzleError } = await supabase
    .from('daily_puzzles')
    .select(`
      id,
      puzzle_date,
      sport_filter,
      cards (
        full_card_image_url,
        card_name,
        card_set,
        year,
        players (*)
      )
    `)
    .eq('id', puzzleId)
    .single()

  if (puzzleError || !puzzle) {
    return NextResponse.json({ error: 'Puzzle not found' }, { status: 404 })
  }

  const card = puzzle.cards as Record<string, unknown>
  const correctPlayer = card.players as Player

  // 2. Get the guessed player
  // Handle TheSportsDB temp IDs (format: sdb_XXXXX) — look up and auto-create
  let guessedPlayer: Player | null = null

  if (playerId.startsWith('sdb_')) {
    // Player from TheSportsDB not yet in our DB — create on the fly
    const sdbId = playerId.replace('sdb_', '')
    const { searchSportsDBPlayers, mapSportsDBToPlayer, getTeamConferenceDivision } = await import('@/lib/api/sportsdb')

    // Try to find in DB by thesportsdb_id first
    const { data: existing } = await supabase
      .from('players')
      .select('*')
      .eq('thesportsdb_id', sdbId)
      .single()

    if (existing) {
      guessedPlayer = existing
    } else {
      // Fetch from TheSportsDB and insert
      const { getSportsDBPlayer } = await import('@/lib/api/sportsdb')
      const sdbPlayer = await getSportsDBPlayer(sdbId)

      if (sdbPlayer) {
        const mapped = mapSportsDBToPlayer(sdbPlayer)
        const confDiv = mapped.team ? getTeamConferenceDivision(mapped.team, mapped.sport!) : {}

        const { data: newPlayer } = await supabase
          .from('players')
          .insert({
            ...mapped,
            conference: confDiv.conference ?? null,
            division: confDiv.division ?? null,
          })
          .select()
          .single()

        guessedPlayer = newPlayer
      }
    }
  } else {
    const { data } = await supabase
      .from('players')
      .select('*')
      .eq('id', playerId)
      .single()
    guessedPlayer = data
  }

  if (!guessedPlayer) {
    return NextResponse.json({ error: 'Player not found' }, { status: 404 })
  }

  // 3. Run comparison
  const result: GuessResult = compareGuess(
    guessedPlayer,
    correctPlayer,
    puzzle.sport_filter as string | null
  )

  // 4. Determine if game is over
  const isLastGuess = guessNumber >= 6
  const gameOver = result.isCorrect || isLastGuess

  // 5. Build reveal (only sent when game ends)
  let reveal: PuzzleReveal | null = null
  if (gameOver) {
    reveal = {
      playerName: correctPlayer.name,
      fullCardImageUrl: card.full_card_image_url as string,
      cardName: card.card_name as string | null,
      cardSet: card.card_set as string | null,
      year: card.year as number | null,
    }
  }

  // 6. Optionally persist session/guess to Supabase (if user is logged in)
  const { data: { user } } = await supabase.auth.getUser()
  if (user) {
    // Upsert game session
    const { data: session } = await supabase
      .from('game_sessions')
      .upsert({
        user_id: user.id,
        puzzle_id: puzzleId,
        is_complete: gameOver,
        is_won: result.isCorrect ? true : gameOver ? false : null,
        guess_count: guessNumber,
        completed_at: gameOver ? new Date().toISOString() : null,
      }, { onConflict: 'user_id,puzzle_id' })
      .select()
      .single()

    if (session) {
      // Save this guess
      await supabase.from('guesses').insert({
        session_id: session.id,
        player_id: guessedPlayer.id,
        guess_number: guessNumber,
        feedback: result.feedback,
      })
    }
  }

  // 7. "Signature Sunday" giveaway — signed-in users who solve the
  // general (free) puzzle on a Sunday get entered automatically.
  // Guests never reach this branch, since it requires `user`.
  let enteredGiveaway = false
  if (user && result.isCorrect && puzzle.sport_filter === null && isSunday(puzzle.puzzle_date)) {
    const adminSupabase = await createAdminClient()
    enteredGiveaway = await enterGiveaway(adminSupabase, user.id, puzzle.puzzle_date, puzzle.id)
  }

  return NextResponse.json({ result, reveal, enteredGiveaway })
}
