'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import type { Card } from '@/types'
import { CalendarTab } from '@/components/admin/CalendarTab'
import toast from 'react-hot-toast'

type Tab = 'cards' | 'calendar' | 'giveaway'

export default function AdminPage() {
  const [tab, setTab] = useState<Tab>('cards')
  const [cards, setCards] = useState<Card[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const supabase = createClient()

  useEffect(() => {
    loadCards()
  }, [])

  async function loadCards() {
    setLoading(true)
    const { data } = await supabase
      .from('cards')
      .select('*, player:players(*)')
      .order('created_at', { ascending: false })
    setCards(data || [])
    setLoading(false)
  }

  const filteredCards = cards.filter(c => {
    const q = search.toLowerCase()
    return (
      !q ||
      c.player?.name.toLowerCase().includes(q) ||
      c.card_set?.toLowerCase().includes(q) ||
      c.card_name?.toLowerCase().includes(q) ||
      c.player?.sport.toLowerCase().includes(q)
    )
  })

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-black text-white">Admin Dashboard</h1>
          <p className="text-slate-500 text-sm mt-1">Manage cards, players, and daily puzzles</p>
        </div>
        <div className="text-xs text-slate-600 bg-bg-card border border-[#1e1e2e] px-3 py-1.5 rounded-full">
          {cards.length} cards total
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-[#0d0d18] border border-[#1e1e2e] rounded-xl p-1 w-fit mb-8">
        {([
          { key: 'cards', label: '📋 All Cards' },
          { key: 'calendar', label: '📅 Calendar' },
          { key: 'giveaway', label: '🎟️ Giveaway' },
        ] as { key: Tab; label: string }[]).map(t => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${
              tab === t.key
                ? 'bg-bg-card text-white shadow'
                : 'text-slate-500 hover:text-slate-300'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab content */}
      {tab === 'cards' && (
        <CardsTab
          cards={filteredCards}
          search={search}
          setSearch={setSearch}
          loading={loading}
          onRefresh={loadCards}
        />
      )}
      {tab === 'calendar' && (
        <CalendarTab />
      )}
      {tab === 'giveaway' && (
        <GiveawayTab />
      )}
    </div>
  )
}

// ─── Cards Table Tab ─────────────────────────────────────────
function CardsTab({
  cards, search, setSearch, loading, onRefresh
}: {
  cards: Card[]
  search: string
  setSearch: (s: string) => void
  loading: boolean
  onRefresh: () => void
}) {
  const supabase = createClient()
  const [editingCard, setEditingCard] = useState<Card | null>(null)

  async function toggleActive(card: Card) {
    await supabase.from('cards').update({ is_active: !card.is_active }).eq('id', card.id)
    toast.success(card.is_active ? 'Card deactivated' : 'Card activated')
    onRefresh()
  }

  async function deleteCard(id: string) {
    if (!confirm('Delete this card? This cannot be undone.')) return
    await supabase.from('cards').delete().eq('id', id)
    toast.success('Card deleted')
    onRefresh()
  }

  async function playNow(cardId: string, playerName: string) {
    const today = new Date().toISOString().split('T')[0]
    // Delete any existing puzzle for today first (handles NULL conflict)
    await supabase.from('daily_puzzles').delete().eq('puzzle_date', today).is('sport_filter', null)
    const { error } = await supabase.from('daily_puzzles').insert({
      card_id: cardId,
      puzzle_date: today,
      sport_filter: null,
    })
    if (error) {
      toast.error(`Failed: ${error.message}`)
    } else {
      toast.success(`✅ ${playerName} is now today's puzzle!`)
    }
  }

  return (
    <div>
      {/* Search */}
      <input
        type="text"
        value={search}
        onChange={e => setSearch(e.target.value)}
        placeholder="Search by player, set, sport..."
        className="w-full max-w-sm bg-bg-card border border-[#2a2a3a] rounded-xl px-4 py-2.5 text-sm text-slate-100
          focus:outline-none focus:border-gold/60 mb-4 transition-colors placeholder-slate-600"
      />

      {loading ? (
        <div className="flex items-center justify-center h-40">
          <div className="w-6 h-6 border-2 border-gold/30 border-t-gold rounded-full animate-spin" />
        </div>
      ) : cards.length === 0 ? (
        <div className="text-center py-16 text-slate-500">
          No cards yet. Add one using the &quot;Add Card&quot; tab.
        </div>
      ) : (
        <div className="bg-bg-card border border-[#1e1e2e] rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#1e1e2e] text-[11px] uppercase tracking-wider text-slate-500">
                  <th className="text-left px-5 py-3">Player</th>
                  <th className="text-left px-4 py-3">Sport</th>
                  <th className="text-left px-4 py-3">Set</th>
                  <th className="text-left px-4 py-3">Year</th>
                  <th className="text-left px-4 py-3">Jersey #</th>
                  <th className="text-center px-4 py-3">Diff.</th>
                  <th className="text-center px-4 py-3">Active</th>
                  <th className="text-right px-5 py-3">Actions</th>
                  <th className="text-right px-5 py-3">Play</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1e1e2e]">
                {cards.map(card => (
                  <tr key={card.id} className="hover:bg-bg-hover transition-colors">
                    <td className="px-5 py-3 font-semibold text-white">{card.player?.name}</td>
                    <td className="px-4 py-3 text-slate-400 capitalize">{card.player?.sport}</td>
                    <td className="px-4 py-3 text-slate-400">{card.card_set || '—'}</td>
                    <td className="px-4 py-3 text-slate-400">{card.year || '—'}</td>
                    <td className="px-4 py-3 text-slate-400">{card.player?.jersey_number || '—'}</td>
                    <td className="px-4 py-3 text-center">
                      <span className="text-gold">{'★'.repeat(card.difficulty)}{'☆'.repeat(5 - card.difficulty)}</span>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <button
                        onClick={() => toggleActive(card)}
                        className={`w-8 h-4 rounded-full transition-colors relative ${
                          card.is_active ? 'bg-green-600' : 'bg-[#2a2a3a]'
                        }`}
                      >
                        <span className={`absolute top-0.5 w-3 h-3 rounded-full bg-white transition-transform ${
                          card.is_active ? 'translate-x-4' : 'translate-x-0.5'
                        }`} />
                      </button>
                    </td>
                    <td className="px-5 py-3 text-right whitespace-nowrap">
                      <button
                        onClick={() => setEditingCard(card)}
                        className="text-gold hover:text-gold-light transition-colors text-xs font-medium mr-3"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => deleteCard(card.id)}
                        className="text-slate-600 hover:text-red-400 transition-colors text-xs font-medium"
                      >
                        Delete
                      </button>
                    </td>
                    <td className="px-5 py-3 text-right">
                      <button
                        onClick={() => playNow(card.id, card.player?.name ?? 'Card')}
                        className="text-gold hover:text-gold-light transition-colors text-xs font-bold"
                      >
                        ▶ Play Now
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Edit player/card modal */}
      {editingCard && (
        <EditCardModal
          card={editingCard}
          onClose={() => setEditingCard(null)}
          onSaved={() => { setEditingCard(null); onRefresh() }}
        />
      )}
    </div>
  )
}

// ─── Edit Player/Card Modal ────────────────────────────────────
// Lets the admin fix up a player's game-relevant fields (jersey number,
// position, age, height, team, conference, division) after a card has
// already been created — the "Add Card" tab can only set these at
// creation time, with no way to go back and correct/add them later.
function EditCardModal({ card, onClose, onSaved }: { card: Card; onClose: () => void; onSaved: () => void }) {
  const supabase = createClient()
  const player = card.player
  const totalInches = player?.height_inches ?? 0

  const [form, setForm] = useState({
    jerseyNumber: player?.jersey_number ?? '',
    position: player?.position ?? '',
    age: player?.age != null ? String(player.age) : '',
    heightFeet: totalInches ? String(Math.floor(totalInches / 12)) : '',
    heightInches: totalInches ? String(totalInches % 12) : '',
    team: player?.team ?? '',
    conference: player?.conference ?? '',
    division: player?.division ?? '',
  })
  const [saving, setSaving] = useState(false)

  function setField(key: string, value: string) {
    setForm(f => ({ ...f, [key]: value }))
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault()
    if (!player) { toast.error('No player linked to this card.'); return }
    setSaving(true)

    const heightInches = (parseInt(form.heightFeet) || 0) * 12 + (parseInt(form.heightInches) || 0)
    const { error } = await supabase
      .from('players')
      .update({
        jersey_number: form.jerseyNumber || null,
        position: form.position || null,
        age: parseInt(form.age) || null,
        height_inches: heightInches || null,
        height_display: heightInches ? `${Math.floor(heightInches / 12)}'${heightInches % 12}"` : null,
        team: form.team || null,
        conference: form.conference || null,
        division: form.division || null,
      })
      .eq('id', player.id)

    setSaving(false)

    if (error) {
      toast.error(`Update failed: ${error.message}`)
      return
    }

    toast.success(`Updated ${player.name}`)
    onSaved()
  }

  const inputCls = "w-full bg-[#0d0d18] border border-[#2a2a3a] rounded-xl px-4 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-gold/60 transition-colors placeholder-slate-600"
  const labelCls = "text-xs text-slate-500 uppercase tracking-wider block mb-1.5"

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/80 backdrop-blur-sm" onClick={onClose} />
      <form
        onSubmit={handleSave}
        className="relative bg-bg-card border border-[#2a2a3a] rounded-2xl w-full max-w-lg shadow-2xl p-6 space-y-5 max-h-[85vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-white">Edit {player?.name}</h3>
          <button type="button" onClick={onClose} className="text-slate-500 hover:text-slate-300 text-sm">✕</button>
        </div>

        <div className="grid grid-cols-3 gap-4">
          <div>
            <label className={labelCls}>Jersey #</label>
            <input type="text" value={form.jerseyNumber} onChange={e => setField('jerseyNumber', e.target.value)} className={inputCls} placeholder="23" />
          </div>
          <div>
            <label className={labelCls}>Position</label>
            <input type="text" value={form.position} onChange={e => setField('position', e.target.value)} className={inputCls} placeholder="PG, QB, OF..." />
          </div>
          <div>
            <label className={labelCls}>Age</label>
            <input type="number" value={form.age} onChange={e => setField('age', e.target.value)} className={inputCls} placeholder="28" min={15} max={60} />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-4">
          <div>
            <label className={labelCls}>Height</label>
            <div className="flex gap-2">
              <input type="number" value={form.heightFeet} onChange={e => setField('heightFeet', e.target.value)} className={inputCls} placeholder="6" min={4} max={8} />
              <input type="number" value={form.heightInches} onChange={e => setField('heightInches', e.target.value)} className={inputCls} placeholder="9" min={0} max={11} />
            </div>
          </div>
          <div>
            <label className={labelCls}>Team</label>
            <input type="text" value={form.team} onChange={e => setField('team', e.target.value)} className={inputCls} placeholder="Lakers" />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className={labelCls}>Conference</label>
            <input type="text" value={form.conference} onChange={e => setField('conference', e.target.value)} className={inputCls} placeholder="Western" />
          </div>
          <div>
            <label className={labelCls}>Division</label>
            <input type="text" value={form.division} onChange={e => setField('division', e.target.value)} className={inputCls} placeholder="Pacific" />
          </div>
        </div>

        <div className="flex gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-2.5 rounded-xl border border-[#2a2a3a] text-sm font-semibold text-slate-300 hover:bg-bg-hover transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="flex-1 py-2.5 rounded-xl bg-gold text-bg-primary text-sm font-bold hover:bg-gold-light transition-colors disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </form>
    </div>
  )
}

// ─── Giveaway Tab ───────────────────────────────────────────
// Draws happen via the admin-gated POST /api/giveaway/draw route — not
// directly against Supabase from the client — because the route does a
// server-side ADMIN_EMAILS check and uses the service-role client to
// bypass RLS (giveaways/giveaway_entries have no UPDATE policy at all).
function GiveawayTab() {
  type GiveawayAdminStatus = {
    giveawayDate: string
    status: 'open' | 'drawn' | 'none'
    entryCount: number
    entries: { id: string; username: string }[]
    winner: { id: string; username: string } | null
  }

  const [status, setStatus] = useState<GiveawayAdminStatus | null>(null)
  const [loading, setLoading] = useState(true)
  const [drawing, setDrawing] = useState(false)

  useEffect(() => {
    loadStatus()
  }, [])

  async function loadStatus() {
    setLoading(true)
    try {
      const res = await fetch('/api/giveaway')
      const data = await res.json()
      setStatus(data)
    } catch {
      toast.error('Failed to load giveaway status')
    } finally {
      setLoading(false)
    }
  }

  async function handleDraw() {
    if (!status || status.entryCount === 0 || status.status === 'drawn') return
    if (!confirm(`Draw a random winner from ${status.entryCount} entrant(s) for ${status.giveawayDate}? This can't be undone.`)) return

    setDrawing(true)
    try {
      const res = await fetch('/api/giveaway/draw', { method: 'POST' })
      const data = await res.json()
      if (!res.ok) {
        toast.error(data.error || 'Failed to draw a winner')
      } else {
        toast.success('Winner drawn! Visible now on the public /giveaway page.')
        await loadStatus()
      }
    } catch {
      toast.error('Network error drawing the winner')
    } finally {
      setDrawing(false)
    }
  }

  if (loading) {
    return <p className="text-slate-500 text-sm">Loading giveaway status...</p>
  }

  if (!status) {
    return <p className="text-slate-500 text-sm">Couldn&apos;t load giveaway status.</p>
  }

  return (
    <div className="max-w-2xl space-y-6">
      <div className="bg-bg-card border border-[#1e1e2e] rounded-2xl p-6">
        <div className="flex items-center justify-between mb-1">
          <h3 className="text-sm font-bold text-white">Signature Sunday — {status.giveawayDate}</h3>
          <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${
            status.status === 'drawn'
              ? 'bg-green-500/10 text-green-400 border border-green-500/30'
              : status.status === 'open'
              ? 'bg-gold/10 text-gold border border-gold/30'
              : 'bg-[#1a1a2a] text-slate-500 border border-[#2a2a3a]'
          }`}>
            {status.status === 'drawn' ? 'Drawn' : status.status === 'open' ? 'Open' : 'No entries yet'}
          </span>
        </div>
        <p className="text-slate-500 text-sm mb-5">
          {status.entryCount} signed-in {status.entryCount === 1 ? 'entrant' : 'entrants'} this week. Only
          accounts that solved Sunday&apos;s free puzzle while signed in are eligible — enforced by RLS,
          not just the UI.
        </p>

        {status.winner ? (
          <div className="rounded-xl bg-green-500/10 border border-green-500/30 px-4 py-3 text-sm text-green-400 font-semibold mb-2">
            🏆 Winner: {status.winner.username}
          </div>
        ) : (
          <button
            onClick={handleDraw}
            disabled={drawing || status.entryCount === 0}
            className="w-full py-3 bg-gold text-bg-primary font-bold text-sm rounded-xl hover:bg-gold-light transition-colors disabled:opacity-50"
          >
            {drawing ? 'Drawing...' : 'Draw Random Winner'}
          </button>
        )}
      </div>

      {/* Entrant list */}
      <div className="bg-bg-card border border-[#1e1e2e] rounded-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#1e1e2e]">
          <h3 className="text-sm font-bold text-white">Entrants</h3>
        </div>
        {status.entries.length === 0 ? (
          <div className="px-5 py-8 text-center text-slate-500 text-sm">No one has entered yet.</div>
        ) : (
          <div className="divide-y divide-[#1e1e2e]">
            {status.entries.map((e) => (
              <div key={e.id} className="px-5 py-2.5 text-sm text-slate-300">
                {e.username}
                {status.winner?.id && e.username === status.winner.username && (
                  <span className="ml-2 text-gold text-xs font-bold">🏆 Winner</span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
