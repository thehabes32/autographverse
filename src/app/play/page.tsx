'use client'

import { Suspense, useState, useEffect, useCallback } from 'react'
import { useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { AutographDisplay } from '@/components/game/AutographDisplay'
import { GuessInput } from '@/components/game/GuessInput'
import { GuessRow, EmptyGuessRow, GuessGridHeader } from '@/components/game/GuessRow'
import { ResultModal } from '@/components/game/ResultModal'
import type { GuessResult, PuzzleData, PuzzleReveal, PlayerSearchResult, UserStats, Sport } from '@/types'
import { compareGuess, formatElapsedTime } from '@/lib/game/compareGuess'
import toast from 'react-hot-toast'

const MAX_GUESSES = 6

// Categories shown in the header (must match compareGuess output)
const FREE_CATEGORIES = [
  { key: 'sport', label: 'Sport' },
  { key: 'position', label: 'Position' },
  { key: 'jersey_number', label: 'Jersey #' },
  { key: 'age', label: 'Age' },
  { key: 'height_inches', label: 'Height' },
  { key: 'team', label: 'Team' },
  { key: 'conference', label: 'Conf.' },
  { key: 'division', label: 'Division' },
]

const VALID_SPORTS: Sport[] = ['basketball', 'football', 'baseball', 'hockey', 'soccer']

const SPORT_META: Record<Sport, { label: string; emoji: string }> = {
  basketball: { label: 'Basketball', emoji: '🏀' },
  football: { label: 'Football', emoji: '🏈' },
  baseball: { label: 'Baseball', emoji: '⚾' },
  hockey: { label: 'Hockey', emoji: '🏒' },
  soccer: { label: 'Soccer', emoji: '⚽' },
}

export default function PlayPage() {
  return (
    <Suspense fallback={
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="w-8 h-8 border-2 border-gold/30 border-t-gold rounded-full animate-spin" />
      </div>
    }>
      <PlayPageContent />
    </Suspense>
  )
}

function PlayPageContent() {
  const searchParams = useSearchParams()
  const sportParam = searchParams.get('sport')
  const sport: Sport | null = VALID_SPORTS.includes(sportParam as Sport) ? (sportParam as Sport) : null

  const [puzzle, setPuzzle] = useState<PuzzleData | null>(null)
  const [reveal, setReveal] = useState<PuzzleReveal | null>(null)
  const [guessResults, setGuessResults] = useState<GuessResult[]>([])
  const [gameStatus, setGameStatus] = useState<'playing' | 'won' | 'lost'>('playing')
  const [showModal, setShowModal] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [elapsedSeconds, setElapsedSeconds] = useState(0)
  const [finalTimeSeconds, setFinalTimeSeconds] = useState<number | null>(null)
  const [enteredGiveaway, setEnteredGiveaway] = useState(false)

  // Load today's puzzle on mount — and whenever the chosen sport changes
  useEffect(() => {
    async function loadPuzzle() {
      setLoading(true)
      setError(null)
      setPuzzle(null)
      setGuessResults([])
      setGameStatus('playing')
      setReveal(null)
      setElapsedSeconds(0)
      setFinalTimeSeconds(null)
      setEnteredGiveaway(false)
      try {
        const url = sport ? `/api/daily-puzzle?sport=${sport}` : '/api/daily-puzzle'
        const res = await fetch(url)
        if (!res.ok) {
          setError(
            sport
              ? `No ${SPORT_META[sport].label} puzzle today. Check back soon!`
              : 'No puzzle found for today. Check back soon!'
          )
          return
        }
        const data = await res.json()
        setPuzzle(data.puzzle)

        // Timer: anchor to a persisted start time so it survives page reloads
        const timerKey = `av_timer_${data.puzzle.puzzleId}`
        let startTime = Number(localStorage.getItem(timerKey))
        if (!startTime) {
          startTime = Date.now()
          localStorage.setItem(timerKey, String(startTime))
        }

        // Check if user already played today (stored in localStorage)
        const savedState = localStorage.getItem(`av_game_${data.puzzle.puzzleId}`)
        if (savedState) {
          const state = JSON.parse(savedState)
          setGuessResults(state.guessResults || [])
          setGameStatus(state.gameStatus || 'playing')
          if (state.reveal) setReveal(state.reveal)
          if (typeof state.finalTimeSeconds === 'number') {
            setFinalTimeSeconds(state.finalTimeSeconds)
            setElapsedSeconds(state.finalTimeSeconds)
          } else {
            setElapsedSeconds(Math.floor((Date.now() - startTime) / 1000))
          }
          if (state.enteredGiveaway) setEnteredGiveaway(true)
          if (state.gameStatus !== 'playing') {
            setTimeout(() => setShowModal(true), 600)
          }
        }
      } catch {
        setError('Failed to load today\'s puzzle.')
      } finally {
        setLoading(false)
      }
    }
    loadPuzzle()
  }, [sport])

  // Live ticking timer while the game is in progress
  useEffect(() => {
    if (!puzzle || gameStatus !== 'playing' || finalTimeSeconds !== null) return
    const timerKey = `av_timer_${puzzle.puzzleId}`
    const startTime = Number(localStorage.getItem(timerKey)) || Date.now()
    const tick = () => setElapsedSeconds(Math.floor((Date.now() - startTime) / 1000))
    tick()
    const interval = setInterval(tick, 1000)
    return () => clearInterval(interval)
  }, [puzzle, gameStatus, finalTimeSeconds])

  // Save game state to localStorage whenever it changes
  useEffect(() => {
    if (!puzzle || guessResults.length === 0) return
    localStorage.setItem(`av_game_${puzzle.puzzleId}`, JSON.stringify({
      guessResults,
      gameStatus,
      reveal,
      finalTimeSeconds,
      enteredGiveaway,
    }))
  }, [guessResults, gameStatus, puzzle, reveal, finalTimeSeconds, enteredGiveaway])

  const handleGuess = useCallback(async (selectedPlayer: PlayerSearchResult) => {
    if (!puzzle || gameStatus !== 'playing') return

    // Prevent duplicate guesses
    if (guessResults.some(r => r.player.id === selectedPlayer.id)) {
      toast.error('You already guessed that player!')
      return
    }

    try {
      const res = await fetch('/api/guess', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          puzzleId: puzzle.puzzleId,
          playerId: selectedPlayer.id,
          guessNumber: guessResults.length + 1,
        }),
      })

      if (!res.ok) {
        toast.error('Something went wrong. Please try again.')
        return
      }

      const { result, reveal: puzzleReveal, enteredGiveaway: justEnteredGiveaway } = await res.json()
      const newResults = [...guessResults, result]
      setGuessResults(newResults)

      if (result.isCorrect) {
        const finalTime = puzzle
          ? Math.floor((Date.now() - (Number(localStorage.getItem(`av_timer_${puzzle.puzzleId}`)) || Date.now())) / 1000)
          : elapsedSeconds
        setGameStatus('won')
        setReveal(puzzleReveal)
        setFinalTimeSeconds(finalTime)
        if (justEnteredGiveaway) setEnteredGiveaway(true)
        updateStats(true, newResults.length)
        setTimeout(() => setShowModal(true), 800)
      } else if (newResults.length >= MAX_GUESSES) {
        const finalTime = puzzle
          ? Math.floor((Date.now() - (Number(localStorage.getItem(`av_timer_${puzzle.puzzleId}`)) || Date.now())) / 1000)
          : elapsedSeconds
        setGameStatus('lost')
        setReveal(puzzleReveal)
        setFinalTimeSeconds(finalTime)
        updateStats(false, newResults.length)
        setTimeout(() => setShowModal(true), 800)
      }
    } catch {
      toast.error('Network error. Please try again.')
    }
  }, [puzzle, gameStatus, guessResults, elapsedSeconds])

  function updateStats(won: boolean, guessCount: number) {
    const raw = localStorage.getItem('av_stats')
    const stats: UserStats = raw ? JSON.parse(raw) : {
      gamesPlayed: 0,
      gamesWon: 0,
      currentStreak: 0,
      maxStreak: 0,
      guessDistribution: { '1': 0, '2': 0, '3': 0, '4': 0, '5': 0, '6': 0, 'X': 0 },
      lastPlayedDate: null,
      lastWonDate: null,
    }

    const today = new Date().toISOString().split('T')[0]
    stats.gamesPlayed++
    stats.lastPlayedDate = today

    if (won) {
      stats.gamesWon++
      stats.currentStreak++
      stats.maxStreak = Math.max(stats.maxStreak, stats.currentStreak)
      stats.lastWonDate = today
      stats.guessDistribution[String(guessCount)] = (stats.guessDistribution[String(guessCount)] || 0) + 1
    } else {
      stats.currentStreak = 0
      stats.guessDistribution['X'] = (stats.guessDistribution['X'] || 0) + 1
    }

    localStorage.setItem('av_stats', JSON.stringify(stats))
  }

  const guessesRemaining = MAX_GUESSES - guessResults.length
  const emptyRows = Math.max(0, guessesRemaining - (gameStatus === 'playing' ? 0 : 0))

  // ─── Loading state ─────────────────────────────────────────
  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="flex flex-col items-center gap-4">
          <div className="w-8 h-8 border-2 border-gold/30 border-t-gold rounded-full animate-spin" />
          <p className="text-slate-500 text-sm">Loading today&apos;s card...</p>
        </div>
      </div>
    )
  }

  // ─── Error state ───────────────────────────────────────────
  if (error || !puzzle) {
    return (
      <div className="flex items-center justify-center min-h-[60vh] px-4">
        <div className="text-center">
          <div className="text-4xl mb-4">🃏</div>
          <h2 className="text-lg font-bold text-white mb-2">No puzzle today</h2>
          <p className="text-slate-500 text-sm mb-4">{error || 'Check back soon!'}</p>
          <Link href="/" className="text-xs text-slate-600 hover:text-gold transition-colors">
            ← Switch sport
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-2xl mx-auto px-3 py-8 flex flex-col items-center gap-6">
      {/* Page header */}
      <div className="text-center">
        <h1 className="text-xs uppercase tracking-widest text-slate-500 mb-1">
          {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
        </h1>
        <p className="text-slate-400 text-sm">
          {sport
            ? <>{SPORT_META[sport].emoji} Guess today&apos;s {SPORT_META[sport].label} autograph</>
            : 'Guess the player from their autograph'}
        </p>
        <div className="flex items-center justify-center gap-1.5 mt-2 text-sm font-mono font-bold text-gold">
          <span>⏱</span>
          <span>{formatElapsedTime(finalTimeSeconds ?? elapsedSeconds)}</span>
        </div>
        <Link href="/" className="inline-block mt-2 text-xs text-slate-600 hover:text-gold transition-colors">
          ← Switch sport
        </Link>
      </div>

      {/* Autograph image */}
      {puzzle.autographImageUrl && (
        <AutographDisplay
          autographUrl={puzzle.autographImageUrl}
          difficulty={puzzle.difficulty}
          guessesRemaining={guessesRemaining}
        />
      )}

      {/* Guess input */}
      {gameStatus === 'playing' && (
        <GuessInput
          onGuess={handleGuess}
          disabled={gameStatus !== 'playing'}
        />
      )}

      {/* Game over message */}
      {gameStatus !== 'playing' && (
        <button
          onClick={() => setShowModal(true)}
          className={`px-6 py-2.5 rounded-xl font-bold text-sm ${
            gameStatus === 'won'
              ? 'bg-green-500/10 border border-green-500/30 text-green-400'
              : 'bg-[#1a1a2a] border border-[#2a2a3a] text-slate-300'
          }`}
        >
          {gameStatus === 'won' ? '🎉 See Results' : '😔 See Answer'}
        </button>
      )}

      {/* Guess grid */}
      <div className="w-full space-y-1.5">
        {/* Column headers */}
        <GuessGridHeader categories={FREE_CATEGORIES} />

        {/* Filled guess rows */}
        {guessResults.map((result, i) => (
          <GuessRow key={i} result={result} rowIndex={i} />
        ))}

        {/* Empty placeholder rows */}
        {gameStatus === 'playing' && Array.from({ length: guessesRemaining }).map((_, i) => (
          <EmptyGuessRow key={`empty-${i}`} categories={FREE_CATEGORIES.map(c => c.key)} />
        ))}
      </div>

      {/* Result modal */}
      {showModal && reveal && (
        <ResultModal
          won={gameStatus === 'won'}
          guessCount={guessResults.length}
          guessResults={guessResults}
          puzzle={reveal}
          puzzleDate={puzzle.puzzleDate}
          finalTimeSeconds={finalTimeSeconds}
          enteredGiveaway={enteredGiveaway}
          onClose={() => setShowModal(false)}
        />
      )}
    </div>
  )
}
