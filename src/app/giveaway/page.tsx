'use client'

// Public "Signature Sunday" giveaway page. Visible to everyone — signed
// in or not — so the winner reveal is never gated behind an account.
// Entering, however, requires a signed-in account; that's enforced
// server-side in /api/guess + the giveaway_entries RLS policy, not here.

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { GiveawayWheel } from '@/components/giveaway/GiveawayWheel'
import type { GiveawayStatus } from '@/types'

export default function GiveawayPage() {
  const [status, setStatus] = useState<GiveawayStatus | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)

  useEffect(() => {
    let cancelled = false
    async function load() {
      try {
        const res = await fetch('/api/giveaway')
        if (!res.ok) throw new Error('failed to load')
        const data = await res.json()
        if (!cancelled) setStatus(data)
      } catch {
        if (!cancelled) setError(true)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [])

  const sundayLabel = status
    ? new Date(`${status.giveawayDate}T12:00:00`).toLocaleDateString('en-US', {
        weekday: 'long',
        month: 'long',
        day: 'numeric',
      })
    : ''

  return (
    <div className="max-w-lg mx-auto px-4 py-12">
      <div className="text-center mb-8">
        <div className="text-3xl mb-2">🎟️</div>
        <h1 className="text-2xl font-black tracking-tight text-white">Signature Sunday Giveaway</h1>
        <p className="text-slate-500 text-sm mt-2">
          Solve every Sunday&apos;s free daily puzzle while signed in and you&apos;re automatically entered.
          One winner is drawn at random, live, for everyone to see.
        </p>
      </div>

      {loading && (
        <div className="flex items-center justify-center py-16">
          <div className="w-8 h-8 border-2 border-gold/30 border-t-gold rounded-full animate-spin" />
        </div>
      )}

      {!loading && error && (
        <p className="text-center text-slate-500 text-sm py-16">
          Couldn&apos;t load the giveaway right now. Try again soon.
        </p>
      )}

      {!loading && !error && status && (
        <>
          <div className="text-center mb-4">
            <span className="inline-block text-xs uppercase tracking-widest text-slate-500">{sundayLabel}</span>
          </div>

          <div className="flex justify-center">
            <GiveawayWheel entries={status.entries} winnerUsername={status.winner?.username ?? null} />
          </div>

          {status.status === 'none' && (
            <p className="text-center text-slate-500 text-sm mt-6">
              Nobody has solved this Sunday&apos;s puzzle yet — be the first!
            </p>
          )}

          {status.isEntered && status.status !== 'drawn' && (
            <p className="text-center text-green-400 text-sm font-semibold mt-6">
              ✓ You&apos;re entered this week
            </p>
          )}

          {/* Eligibility note — entering always requires a real account */}
          <div className="bg-bg-card border border-[#1e1e2e] rounded-2xl p-6 text-center mt-8">
            <div className="text-gold text-2xl mb-3">🔒</div>
            <h3 className="text-base font-bold text-white mb-2">Only account holders can enter</h3>
            <p className="text-slate-500 text-sm mb-4">
              Guests can watch the draw, but entries are reserved for signed-in accounts. Sign in (or create a
              free one), then solve Sunday&apos;s free daily puzzle to be entered automatically.
            </p>
            <div className="flex gap-3 justify-center">
              <Link
                href="/auth/signup"
                className="inline-block px-5 py-2.5 bg-gold text-bg-primary font-bold text-sm rounded-xl hover:bg-gold-light transition-colors"
              >
                Create Free Account
              </Link>
              <Link
                href="/auth/login"
                className="inline-block px-5 py-2.5 bg-[#1a1a2a] border border-[#2a2a3a] text-slate-200 font-bold text-sm rounded-xl hover:bg-[#222232] transition-colors"
              >
                Sign In
              </Link>
            </div>
          </div>
        </>
      )}

      <div className="text-center mt-6">
        <Link href="/play" className="text-gold text-sm font-semibold hover:text-gold-light transition-colors">
          ← Play Today&apos;s Puzzle
        </Link>
      </div>
    </div>
  )
}
