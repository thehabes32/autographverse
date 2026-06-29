'use client'

import { useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import type { GuessResult, PuzzleReveal } from '@/types'
import { generateShareText, formatElapsedTime } from '@/lib/game/compareGuess'
import toast from 'react-hot-toast'

interface ResultModalProps {
  won: boolean
  guessCount: number
  guessResults: GuessResult[]
  puzzle: PuzzleReveal
  puzzleDate: string
  finalTimeSeconds?: number | null
  enteredGiveaway?: boolean
  onClose: () => void
}

export function ResultModal({
  won,
  guessCount,
  guessResults,
  puzzle,
  puzzleDate,
  finalTimeSeconds,
  enteredGiveaway,
  onClose,
}: ResultModalProps) {
  const [cardFlipped, setCardFlipped] = useState(false)

  // Trigger the card reveal animation after a short delay
  useState(() => {
    const t = setTimeout(() => setCardFlipped(true), 400)
    return () => clearTimeout(t)
  })

  function handleShare() {
    const text = generateShareText(guessResults, puzzleDate, won, guessCount, finalTimeSeconds)
    if (navigator.share) {
      navigator.share({ text }).catch(() => {})
    } else {
      navigator.clipboard.writeText(text)
      toast.success('Copied to clipboard!')
    }
  }

  function handleTwitterShare() {
    const text = generateShareText(guessResults, puzzleDate, won, guessCount, finalTimeSeconds)
    const url = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`
    window.open(url, '_blank')
  }

  // Guess distribution for simple display
  const distribution: Record<string, number> = { '1': 0, '2': 0, '3': 0, '4': 0, '5': 0, '6': 0 }
  if (won) distribution[String(guessCount)] = 1

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/80 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* Modal */}
      <div className="relative bg-bg-card border border-[#2a2a3a] rounded-2xl w-full max-w-sm shadow-2xl overflow-hidden">
        {/* Top accent */}
        <div className={`h-1.5 ${won ? 'bg-gradient-to-r from-green-600 via-green-400 to-green-600' : 'bg-gradient-to-r from-slate-700 via-slate-500 to-slate-700'}`} />

        <div className="p-6 flex flex-col items-center gap-5">
          {/* Win/Loss heading */}
          <div className="text-center">
            <div className="text-3xl mb-1">{won ? '🎉' : '😔'}</div>
            <h2 className={`text-xl font-black tracking-wide ${won ? 'text-green-400' : 'text-slate-300'}`}>
              {won ? `Got it in ${guessCount}!` : 'Better luck tomorrow'}
            </h2>
            <p className="text-slate-500 text-sm mt-1">
              {won
                ? `You identified the autograph in ${guessCount} guess${guessCount !== 1 ? 'es' : ''}.`
                : 'The card has been revealed below.'}
            </p>
            {finalTimeSeconds != null && (
              <div className="inline-flex items-center gap-1.5 mt-2 px-2.5 py-1 rounded-full bg-gold/10 border border-gold/30 text-gold text-xs font-mono font-bold">
                ⏱ {formatElapsedTime(finalTimeSeconds)}
              </div>
            )}
          </div>

          {/* Signature Sunday giveaway entry callout */}
          {enteredGiveaway && (
            <Link
              href="/giveaway"
              className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-gold/10 border border-gold/30 text-gold
                hover:bg-gold/15 transition-colors card-glow"
            >
              <span className="text-lg">🎟️</span>
              <span className="text-sm font-semibold flex-1 text-left">
                You&apos;re entered in this week&apos;s Signature Sunday giveaway!
              </span>
              <span className="text-xs opacity-70">View →</span>
            </Link>
          )}

          {/* Full card reveal */}
          {puzzle.fullCardImageUrl && (
            <div className={`relative w-48 h-64 ${cardFlipped ? 'card-reveal' : 'opacity-0'}`}>
              {/* Gold border glow */}
              <div className="absolute -inset-1 bg-gold-foil rounded-xl opacity-60 blur-sm" />
              <div className="relative rounded-xl overflow-hidden border border-gold/40 shadow-2xl h-full w-full bg-black/40">
                <Image
                  src={puzzle.fullCardImageUrl}
                  alt={`${puzzle.playerName} autograph card`}
                  fill
                  className="object-contain"
                  sizes="192px"
                />
              </div>
            </div>
          )}

          {/* Player + card info */}
          <div className="text-center">
            <div className="text-lg font-bold text-white">{puzzle.playerName}</div>
            {puzzle.cardName && (
              <div className="text-sm text-slate-400 mt-0.5">
                {puzzle.year} {puzzle.cardSet} — {puzzle.cardName}
              </div>
            )}
          </div>

          {/* Share buttons */}
          <div className="flex gap-3 w-full">
            <button
              onClick={handleShare}
              className="flex-1 py-2.5 rounded-xl bg-[#1a1a2a] border border-[#2a2a3a] text-sm font-semibold text-slate-200
                hover:bg-[#222232] transition-colors flex items-center justify-center gap-2"
            >
              📋 Copy
            </button>
            <button
              onClick={handleTwitterShare}
              className="flex-1 py-2.5 rounded-xl bg-[#1a1a2a] border border-[#2a2a3a] text-sm font-semibold text-slate-200
                hover:bg-[#222232] transition-colors flex items-center justify-center gap-2"
            >
              𝕏 Share
            </button>
          </div>

          {/* Next game / stats links */}
          <div className="flex gap-3 w-full text-xs">
            <Link
              href="/stats"
              className="flex-1 text-center py-2 text-gold hover:text-gold-light transition-colors font-medium"
            >
              View Stats →
            </Link>
            <Link
              href="/upgrade"
              className="flex-1 text-center py-2 text-slate-500 hover:text-slate-300 transition-colors"
            >
              Try Premium →
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}
