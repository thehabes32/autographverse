'use client'

import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import Link from 'next/link'
import toast from 'react-hot-toast'
import type { Squad, SquadMember, Profile } from '@/types'

interface LeaderboardEntry {
  username: string
  guessCount: number | null // null = hasn't played yet
  won: boolean
}

export default function SquadPage() {
  const { id } = useParams<{ id: string }>()
  const [squad, setSquad] = useState<Squad | null>(null)
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [joined, setJoined] = useState(false)
  const supabase = createClient()

  useEffect(() => {
    async function load() {
      // Load squad info
      const { data: squadData } = await supabase
        .from('squads')
        .select('*, squad_members(*, profiles(username))')
        .eq('id', id)
        .single()

      if (!squadData) {
        setLoading(false)
        return
      }

      setSquad(squadData)

      // Check if current user is a member
      const { data: { user } } = await supabase.auth.getUser()
      if (user) {
        const isMember = squadData.squad_members?.some(
          (m: SquadMember) => m.user_id === user.id
        )
        setJoined(!!isMember)
      }

      // Build leaderboard from today's game sessions
      const today = new Date().toISOString().split('T')[0]
      const memberUserIds = (squadData.squad_members || []).map((m: SquadMember) => m.user_id)

      // Get today's puzzle
      const { data: puzzle } = await supabase
        .from('daily_puzzles')
        .select('id')
        .eq('puzzle_date', today)
        .is('sport_filter', null)
        .single()

      let entries: LeaderboardEntry[] = []

      if (puzzle) {
        // Get sessions for squad members
        const { data: sessions } = await supabase
          .from('game_sessions')
          .select('user_id, is_won, guess_count')
          .eq('puzzle_id', puzzle.id)
          .in('user_id', memberUserIds)

        entries = (squadData.squad_members || []).map((m: SquadMember & { profiles: Profile }) => {
          const session = sessions?.find(s => s.user_id === m.user_id)
          return {
            username: m.profiles?.username ?? 'Unknown',
            guessCount: session?.is_won ? session.guess_count : session ? null : null,
            won: session?.is_won ?? false,
          }
        })

        // Sort: winners first (by guess count), then non-players
        entries.sort((a, b) => {
          if (a.won && b.won) return (a.guessCount ?? 99) - (b.guessCount ?? 99)
          if (a.won) return -1
          if (b.won) return 1
          return 0
        })
      }

      setLeaderboard(entries)
      setLoading(false)
    }
    load()
  }, [id])

  async function handleJoin() {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      toast.error('Sign in to join a squad.')
      return
    }
    const { error } = await supabase
      .from('squad_members')
      .insert({ squad_id: id, user_id: user.id })

    if (error) {
      toast.error('Failed to join squad.')
    } else {
      toast.success('Joined squad!')
      setJoined(true)
    }
  }

  function handleCopyInvite() {
    const url = `${window.location.origin}/squad/${id}`
    navigator.clipboard.writeText(url)
    toast.success('Invite link copied!')
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="w-8 h-8 border-2 border-gold/30 border-t-gold rounded-full animate-spin" />
      </div>
    )
  }

  if (!squad) {
    return (
      <div className="flex items-center justify-center min-h-[60vh] text-center px-4">
        <div>
          <div className="text-4xl mb-4">🔍</div>
          <h2 className="text-lg font-bold text-white mb-2">Squad not found</h2>
          <p className="text-slate-500 text-sm">This link may be invalid or the squad was deleted.</p>
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-lg mx-auto px-4 py-10">
      {/* Header */}
      <div className="flex items-start justify-between mb-8">
        <div>
          <div className="text-xs text-slate-500 uppercase tracking-widest mb-1">Squad</div>
          <h1 className="text-2xl font-black text-white">{squad.name}</h1>
        </div>
        <div className="flex gap-2">
          {!joined && (
            <button
              onClick={handleJoin}
              className="px-4 py-2 bg-gold text-bg-primary font-bold text-sm rounded-xl hover:bg-gold-light transition-colors"
            >
              Join
            </button>
          )}
          <button
            onClick={handleCopyInvite}
            className="px-4 py-2 bg-[#1a1a2a] border border-[#2a2a3a] text-slate-300 font-semibold text-sm rounded-xl hover:bg-bg-hover transition-colors"
          >
            📋 Invite
          </button>
        </div>
      </div>

      {/* Today's Leaderboard */}
      <div className="bg-bg-card border border-[#1e1e2e] rounded-2xl overflow-hidden mb-6">
        <div className="px-5 py-3.5 border-b border-[#1e1e2e]">
          <h2 className="text-sm font-bold text-white">Today&apos;s Leaderboard</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}
          </p>
        </div>

        {leaderboard.length === 0 ? (
          <div className="px-5 py-8 text-center text-slate-500 text-sm">
            No one has played yet today. Be first!
          </div>
        ) : (
          <div className="divide-y divide-[#1e1e2e]">
            {leaderboard.map((entry, i) => (
              <div key={entry.username} className="flex items-center gap-4 px-5 py-3.5">
                <span className={`text-sm font-bold w-5 text-center ${
                  i === 0 ? 'text-gold' : i === 1 ? 'text-slate-300' : i === 2 ? 'text-amber-600' : 'text-slate-600'
                }`}>
                  {i + 1}
                </span>
                <span className="flex-1 text-sm font-medium text-slate-200">{entry.username}</span>
                {entry.won ? (
                  <span className="text-sm font-bold text-green-400">
                    {entry.guessCount}/6
                  </span>
                ) : (
                  <span className="text-sm text-slate-600">—</span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="text-center">
        <Link
          href="/play"
          className="inline-block px-6 py-2.5 bg-gold text-bg-primary font-bold text-sm rounded-xl hover:bg-gold-light transition-colors"
        >
          Play Today&apos;s Puzzle
        </Link>
      </div>
    </div>
  )
}
