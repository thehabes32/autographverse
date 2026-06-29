'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import type { UserStats } from '@/types'
import { calcGuessDistributionPercents } from '@/lib/game/compareGuess'

export default function StatsPage() {
  const [stats, setStats] = useState<UserStats | null>(null)

  useEffect(() => {
    const raw = localStorage.getItem('av_stats')
    if (raw) setStats(JSON.parse(raw))
  }, [])

  const defaultStats: UserStats = {
    gamesPlayed: 0,
    gamesWon: 0,
    currentStreak: 0,
    maxStreak: 0,
    guessDistribution: { '1': 0, '2': 0, '3': 0, '4': 0, '5': 0, '6': 0, 'X': 0 },
    lastPlayedDate: null,
    lastWonDate: null,
  }

  const s = stats ?? defaultStats
  const winPct = s.gamesPlayed > 0 ? Math.round((s.gamesWon / s.gamesPlayed) * 100) : 0
  const avgGuesses = (() => {
    let total = 0, count = 0
    for (let i = 1; i <= 6; i++) {
      const val = s.guessDistribution[String(i)] || 0
      total += i * val
      count += val
    }
    return count > 0 ? (total / count).toFixed(1) : '—'
  })()

  const percents = calcGuessDistributionPercents(s.guessDistribution)
  const maxPct = Math.max(...Object.values(percents), 1)

  return (
    <div className="max-w-lg mx-auto px-4 py-12">
      <h1 className="text-2xl font-black tracking-tight text-white mb-8 text-center">
        Your Stats
      </h1>

      {/* Summary tiles */}
      <div className="grid grid-cols-4 gap-3 mb-10">
        {[
          { label: 'Played', value: s.gamesPlayed },
          { label: 'Win %', value: `${winPct}%` },
          { label: 'Streak', value: s.currentStreak },
          { label: 'Best', value: s.maxStreak },
        ].map(item => (
          <div key={item.label} className="bg-bg-card border border-[#1e1e2e] rounded-xl p-3 text-center">
            <div className="text-2xl font-black text-white">{item.value}</div>
            <div className="text-[10px] text-slate-500 uppercase tracking-wider mt-1">{item.label}</div>
          </div>
        ))}
      </div>

      {/* Guess distribution */}
      <div className="bg-bg-card border border-[#1e1e2e] rounded-2xl p-6 mb-8">
        <h2 className="text-xs uppercase tracking-widest text-slate-500 mb-5">Guess Distribution</h2>

        <div className="space-y-2">
          {['1', '2', '3', '4', '5', '6', 'X'].map(key => {
            const count = s.guessDistribution[key] || 0
            const pct = percents[key] || 0
            const barWidth = maxPct > 0 ? (pct / maxPct) * 100 : 0

            return (
              <div key={key} className="flex items-center gap-3">
                <span className="text-xs font-bold text-slate-400 w-4 text-right flex-shrink-0">
                  {key}
                </span>
                <div className="flex-1 relative h-7 bg-[#0d0d18] rounded overflow-hidden">
                  <div
                    className={`h-full rounded transition-all duration-700 flex items-center justify-end pr-2 ${
                      key === 'X' ? 'bg-[#3a3a4a]' : 'bg-tile-correct'
                    }`}
                    style={{ width: `${Math.max(barWidth, count > 0 ? 8 : 0)}%` }}
                  >
                    {count > 0 && (
                      <span className="text-xs font-bold text-white">{count}</span>
                    )}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* Avg guesses */}
      <div className="text-center text-slate-500 text-sm mb-8">
        Average guesses: <span className="text-white font-bold">{avgGuesses}</span>
      </div>

      {/* Sign up CTA (for guests) */}
      <div className="bg-bg-card border border-[#1e1e2e] rounded-2xl p-6 text-center">
        <div className="text-gold text-2xl mb-3">🏆</div>
        <h3 className="text-base font-bold text-white mb-2">Save Your Stats</h3>
        <p className="text-slate-500 text-sm mb-4">
          Create a free account to save your streak and see your stats on any device.
        </p>
        <Link
          href="/auth/signup"
          className="inline-block px-6 py-2.5 bg-gold text-bg-primary font-bold text-sm rounded-xl hover:bg-gold-light transition-colors"
        >
          Create Free Account
        </Link>
      </div>

      {/* Play today */}
      <div className="text-center mt-6">
        <Link href="/play" className="text-gold text-sm font-semibold hover:text-gold-light transition-colors">
          ← Play Today&apos;s Puzzle
        </Link>
      </div>
    </div>
  )
}
