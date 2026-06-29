'use client'

// Click-to-add game calendar. Each day shows one slot per game mode
// (General + every sport) — click an empty slot to schedule a new game on
// that exact day, click a filled slot to review/edit what's already there.
// Drafts (cards saved but never scheduled anywhere) live below the grid so
// the admin can park player/card work and slot it onto a day later.

import { useEffect, useState, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import type { Card, Player, Sport } from '@/types'
import { SPORT_META_LIST, sportSlotKey } from '@/lib/admin/sportMeta'
import { AddGameModal } from './AddGameModal'
import toast from 'react-hot-toast'

type CardWithPlayer = Card & { player: Player }

type RawPuzzleRow = {
  id: string
  puzzle_date: string
  sport_filter: Sport | null
  card_id: string
  card: CardWithPlayer | null
}

type DaySlots = Partial<Record<string, { card: CardWithPlayer }>>

interface ModalState {
  initialDate: string
  initialSport: Sport | null
  lockSlot: boolean
  editingCard: Card | null
}

function toISODate(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function CalendarTab() {
  const supabase = createClient()
  const today = new Date()
  const [viewYear, setViewYear] = useState(today.getFullYear())
  const [viewMonth, setViewMonth] = useState(today.getMonth())
  const [slotsByDate, setSlotsByDate] = useState<Record<string, DaySlots>>({})
  const [drafts, setDrafts] = useState<CardWithPlayer[]>([])
  const [loading, setLoading] = useState(true)
  const [modal, setModal] = useState<ModalState | null>(null)

  const gridStart = new Date(viewYear, viewMonth, 1)
  gridStart.setDate(gridStart.getDate() - gridStart.getDay())
  const gridDates: Date[] = Array.from({ length: 42 }, (_, i) => {
    const d = new Date(gridStart)
    d.setDate(gridStart.getDate() + i)
    return d
  })

  const loadMonth = useCallback(async () => {
    setLoading(true)
    const startStr = toISODate(gridDates[0])
    const endStr = toISODate(gridDates[41])

    const { data, error } = await supabase
      .from('daily_puzzles')
      .select('id, puzzle_date, sport_filter, card_id, card:cards(*, player:players(*))')
      .gte('puzzle_date', startStr)
      .lte('puzzle_date', endStr)

    if (error) {
      toast.error(`Failed to load calendar: ${error.message}`)
      setLoading(false)
      return
    }

    const map: Record<string, DaySlots> = {}
    for (const row of (data ?? []) as unknown as RawPuzzleRow[]) {
      if (!row.card) continue
      const key = sportSlotKey(row.sport_filter)
      if (!map[row.puzzle_date]) map[row.puzzle_date] = {}
      map[row.puzzle_date][key] = { card: row.card }
    }
    setSlotsByDate(map)

    // Drafts = inactive cards that have never been scheduled anywhere. Once
    // a card is removed from the calendar, its daily_puzzles row is gone
    // too, so it correctly reappears here.
    const { data: inactiveCards } = await supabase
      .from('cards')
      .select('*, player:players(*)')
      .eq('is_active', false)
      .order('created_at', { ascending: false })
    const { data: usedPuzzles } = await supabase.from('daily_puzzles').select('card_id')
    const usedIds = new Set((usedPuzzles ?? []).map((p) => p.card_id))
    const draftCards = ((inactiveCards ?? []) as unknown as CardWithPlayer[]).filter((c) => !usedIds.has(c.id))
    setDrafts(draftCards)

    setLoading(false)
    // gridDates is derived fresh each render from viewYear/viewMonth, so depend on those instead
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewYear, viewMonth])

  useEffect(() => {
    loadMonth()
  }, [loadMonth])

  function openSlot(dateStr: string, sport: Sport | null) {
    const key = sportSlotKey(sport)
    const existing = slotsByDate[dateStr]?.[key]
    if (existing) {
      setModal({ initialDate: dateStr, initialSport: sport, lockSlot: true, editingCard: existing.card })
    } else {
      setModal({ initialDate: dateStr, initialSport: sport, lockSlot: false, editingCard: null })
    }
  }

  function openResumeDraft(card: CardWithPlayer) {
    setModal({ initialDate: toISODate(today), initialSport: null, lockSlot: false, editingCard: card })
  }

  function openFreshAdd() {
    setModal({ initialDate: toISODate(today), initialSport: null, lockSlot: false, editingCard: null })
  }

  function goToMonth(delta: number) {
    const d = new Date(viewYear, viewMonth + delta, 1)
    setViewYear(d.getFullYear())
    setViewMonth(d.getMonth())
  }

  function goToToday() {
    setViewYear(today.getFullYear())
    setViewMonth(today.getMonth())
  }

  const monthLabel = new Date(viewYear, viewMonth, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
  const todayStr = toISODate(today)
  const weekdayLabels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-lg font-bold text-white">Game Calendar</h2>
          <p className="text-xs text-slate-500 mt-0.5">Click any slot on a day to add or edit that game.</p>
        </div>
        <button
          onClick={openFreshAdd}
          className="px-4 py-2.5 bg-gold text-bg-primary font-black text-sm rounded-xl hover:bg-gold-light transition-colors"
        >
          + Add New Game
        </button>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap gap-3 bg-bg-card border border-[#1e1e2e] rounded-xl px-4 py-3">
        {SPORT_META_LIST.map((m) => (
          <div key={m.short} className="flex items-center gap-1.5 text-xs text-slate-400">
            <span className="w-3 h-3 rounded-full inline-block" style={{ backgroundColor: m.color }} />
            <span>{m.emoji} {m.label}</span>
          </div>
        ))}
      </div>

      {/* Month nav */}
      <div className="flex items-center justify-between">
        <button onClick={() => goToMonth(-1)} className="px-3 py-1.5 rounded-lg border border-[#2a2a3a] text-slate-300 text-sm hover:bg-bg-hover transition-colors">
          ← Prev
        </button>
        <div className="flex items-center gap-3">
          <h3 className="text-base font-bold text-white">{monthLabel}</h3>
          <button onClick={goToToday} className="text-xs font-semibold text-gold hover:text-gold-light transition-colors">
            Today
          </button>
        </div>
        <button onClick={() => goToMonth(1)} className="px-3 py-1.5 rounded-lg border border-[#2a2a3a] text-slate-300 text-sm hover:bg-bg-hover transition-colors">
          Next →
        </button>
      </div>

      {/* Grid */}
      <div className="grid grid-cols-7 gap-1.5">
        {weekdayLabels.map((w) => (
          <div key={w} className="text-center text-xs font-semibold text-slate-500 uppercase tracking-wider pb-1">
            {w}
          </div>
        ))}

        {gridDates.map((d) => {
          const dateStr = toISODate(d)
          const inMonth = d.getMonth() === viewMonth
          const isToday = dateStr === todayStr
          const daySlots = slotsByDate[dateStr] ?? {}

          return (
            <div
              key={dateStr}
              className={`rounded-xl border p-2 min-h-[112px] flex flex-col gap-1.5 ${
                isToday ? 'border-gold/60 bg-gold/5' : 'border-[#1e1e2e] bg-bg-card'
              } ${inMonth ? '' : 'opacity-40'}`}
            >
              <div className={`text-xs font-semibold ${isToday ? 'text-gold' : 'text-slate-400'}`}>{d.getDate()}</div>
              <div className="flex flex-wrap gap-1 flex-1">
                {SPORT_META_LIST.map((m) => {
                  const key = sportSlotKey(m.key)
                  const slot = daySlots[key]
                  const filled = !!slot
                  return (
                    <button
                      key={m.short}
                      type="button"
                      onClick={() => openSlot(dateStr, m.key)}
                      title={filled ? `${slot!.card.player?.name ?? 'Card'} — ${m.label}` : `Add ${m.label}`}
                      className={`w-6 h-6 rounded-md flex items-center justify-center text-[11px] transition-transform hover:scale-110 ${
                        filled ? '' : 'border border-dashed border-[#2a2a3a] text-slate-600'
                      }`}
                      style={filled ? { backgroundColor: m.color } : undefined}
                    >
                      {filled ? m.emoji : '+'}
                    </button>
                  )
                })}
              </div>
            </div>
          )
        })}
      </div>

      {loading && <div className="text-center text-sm text-slate-500 py-4">Loading...</div>}

      {/* Drafts */}
      <div className="bg-bg-card border border-[#1e1e2e] rounded-2xl p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-bold text-white">Drafts {drafts.length > 0 && <span className="text-slate-500">({drafts.length})</span>}</h3>
          <span className="text-xs text-slate-600">Saved but not yet scheduled</span>
        </div>

        {drafts.length === 0 ? (
          <div className="text-sm text-slate-600 py-2">No drafts. Use &quot;Save as Draft&quot; while adding a game to park it here.</div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {drafts.map((card) => (
              <div key={card.id} className="border border-[#1e1e2e] rounded-xl overflow-hidden bg-bg-primary/40">
                {card.autograph_image_url ? (
                  <img src={card.autograph_image_url} alt={card.player?.name ?? 'Draft'} className="w-full h-24 object-cover" />
                ) : (
                  <div className="w-full h-24 bg-bg-hover" />
                )}
                <div className="p-2.5 space-y-1.5">
                  <div className="text-sm font-semibold text-slate-100 truncate">{card.player?.name ?? 'Unnamed'}</div>
                  <div className="text-xs text-slate-500 capitalize">{card.player?.sport}</div>
                  <button
                    onClick={() => openResumeDraft(card)}
                    className="w-full text-xs font-bold bg-gold/10 text-gold rounded-lg py-1.5 hover:bg-gold/20 transition-colors"
                  >
                    Resume →
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {modal && (
        <AddGameModal
          initialDate={modal.initialDate}
          initialSport={modal.initialSport}
          lockSlot={modal.lockSlot}
          editingCard={modal.editingCard}
          onClose={() => setModal(null)}
          onSaved={loadMonth}
        />
      )}
    </div>
  )
}
