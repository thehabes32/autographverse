'use client'

// Add / edit a single day's puzzle for a single sport mode.
//
// Three ways this gets opened from CalendarTab:
//  1. Fresh add  — empty day+sport slot clicked. lockSlot=false, editingCard=null.
//  2. Resume draft — "Resume" clicked on a Drafts-panel card. lockSlot=false,
//     editingCard=the draft (never been scheduled), date/sport are just sane
//     defaults the admin can still change before publishing.
//  3. Edit live slot — a filled day+sport row clicked. lockSlot=true,
//     editingCard=the card currently scheduled there. Date/sport are fixed
//     (shown read-only) so editing in place can never orphan a duplicate
//     daily_puzzles row at a different date.
//
// Every path goes through a Preview step before anything commits — that's
// the "check it before it goes live" requirement: the autograph + full card
// images and all player/card fields are rendered exactly as the public game
// will show them, with a confirm action gating the actual write.

import { useEffect, useRef, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import type { Card, Player, Sport } from '@/types'
import { searchSportsDBPlayers, mapSportsDBToPlayer, getTeamConferenceDivision, sanitizeTeam } from '@/lib/api/sportsdb'
import { SPORT_META_LIST, sportMeta } from '@/lib/admin/sportMeta'
import toast from 'react-hot-toast'

const SPORTS: Sport[] = ['basketball', 'football', 'baseball', 'hockey', 'soccer']

interface AddGameModalProps {
  initialDate: string
  initialSport: Sport | null
  lockSlot: boolean
  editingCard: Card | null
  onClose: () => void
  onSaved: () => void
}

export function AddGameModal({ initialDate, initialSport, lockSlot, editingCard, onClose, onSaved }: AddGameModalProps) {
  const supabase = createClient()
  const autographInputRef = useRef<HTMLInputElement>(null)
  const fullCardInputRef = useRef<HTMLInputElement>(null)
  const player = editingCard?.player

  const [step, setStep] = useState<'form' | 'preview'>('form')
  const [date, setDate] = useState(initialDate)
  const [sportFilter, setSportFilter] = useState<Sport | null>(initialSport)

  // Player search state
  const [playerQuery, setPlayerQuery] = useState(player?.name ?? '')
  const [playerResults, setPlayerResults] = useState<Partial<Player>[]>([])
  const [playerSearching, setPlayerSearching] = useState(false)
  const [playerLocked, setPlayerLocked] = useState(!!player)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const totalInches = player?.height_inches ?? 0
  const [form, setForm] = useState({
    name: player?.name ?? '',
    sport: player?.sport ?? initialSport ?? 'basketball',
    position: player?.position ?? '',
    jerseyNumber: player?.jersey_number ?? '',
    age: player?.age != null ? String(player.age) : '',
    heightFeet: totalInches ? String(Math.floor(totalInches / 12)) : '',
    heightInches: totalInches ? String(totalInches % 12) : '',
    team: player?.team ?? '',
    conference: player?.conference ?? '',
    division: player?.division ?? '',
    careerStartYear: player?.career_start_year != null ? String(player.career_start_year) : '',
    careerEndYear: player?.career_end_year != null ? String(player.career_end_year) : '',
    cardName: editingCard?.card_name ?? '',
    cardSet: editingCard?.card_set ?? '',
    year: editingCard?.year != null ? String(editingCard.year) : '',
    difficulty: editingCard?.difficulty ?? 3,
    notes: editingCard?.notes ?? '',
    sportsdbId: player?.thesportsdb_id ?? '',
  })

  const [autographFile, setAutographFile] = useState<File | null>(null)
  const [fullCardFile, setFullCardFile] = useState<File | null>(null)
  const [existingAutographUrl, setExistingAutographUrl] = useState<string | null>(editingCard?.autograph_image_url ?? null)
  const [existingFullCardUrl, setExistingFullCardUrl] = useState<string | null>(editingCard?.full_card_image_url ?? null)
  const [autographPreview, setAutographPreview] = useState<string | null>(existingAutographUrl)
  const [fullCardPreview, setFullCardPreview] = useState<string | null>(existingFullCardUrl)

  const [saving, setSaving] = useState(false)
  const [removing, setRemoving] = useState(false)

  // Local object-URL previews for newly chosen files, falling back to
  // whatever's already saved — revoked on cleanup to avoid leaking.
  useEffect(() => {
    if (!autographFile) { setAutographPreview(existingAutographUrl); return }
    const url = URL.createObjectURL(autographFile)
    setAutographPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [autographFile, existingAutographUrl])

  useEffect(() => {
    if (!fullCardFile) { setFullCardPreview(existingFullCardUrl); return }
    const url = URL.createObjectURL(fullCardFile)
    setFullCardPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [fullCardFile, existingFullCardUrl])

  // Search TheSportsDB when player name is typed
  useEffect(() => {
    if (playerLocked) return
    if (debounceRef.current) clearTimeout(debounceRef.current)
    if (!playerQuery || playerQuery.length < 3) { setPlayerResults([]); return }

    debounceRef.current = setTimeout(async () => {
      setPlayerSearching(true)
      const results = await searchSportsDBPlayers(playerQuery)
      setPlayerResults(results.slice(0, 8).map((r) => mapSportsDBToPlayer(r)))
      setPlayerSearching(false)
    }, 400)
  }, [playerQuery, playerLocked])

  function selectPlayer(p: Partial<Player>) {
    const team = sanitizeTeam(p.team)
    const conf = team && p.sport ? getTeamConferenceDivision(team, p.sport) : { conference: null, division: null }
    const totalIn = p.height_inches ?? 0
    setForm((f) => ({
      ...f,
      name: p.name ?? '',
      sport: p.sport ?? f.sport,
      position: p.position ?? '',
      age: String(p.age ?? ''),
      heightFeet: String(Math.floor(totalIn / 12) || ''),
      heightInches: String(totalIn % 12 || ''),
      team,
      conference: conf.conference ?? '',
      division: conf.division ?? '',
      sportsdbId: p.thesportsdb_id ?? '',
    }))
    setPlayerQuery(p.name ?? '')
    setPlayerResults([])
    setPlayerLocked(true)
  }

  function setField(key: string, value: string | number) {
    setForm((f) => ({ ...f, [key]: value }))
  }

  // Picking a slot sport mode also points the player's own "sport" field at
  // it by default — a dedicated Football day should default to a football
  // player. General mode leaves it alone since it mixes every sport.
  function selectSlotSport(key: Sport | null) {
    setSportFilter(key)
    if (key) setField('sport', key)
  }

  async function uploadImage(file: File, bucket: string): Promise<string> {
    const ext = file.name.split('.').pop()
    const path = `${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`
    const { error } = await supabase.storage.from(bucket).upload(path, file)
    if (error) throw error
    const { data } = supabase.storage.from(bucket).getPublicUrl(path)
    return data.publicUrl
  }

  function goToPreview(e: React.FormEvent) {
    e.preventDefault()
    if (!form.name.trim()) { toast.error('Player name is required.'); return }
    if (!autographFile && !existingAutographUrl) { toast.error('Please upload the autograph image.'); return }
    setStep('preview')
  }

  /** Uploads any newly chosen images, upserts the player, and inserts/updates the card. Returns the card id. */
  async function persistCardAndPlayer(isActive: boolean): Promise<string> {
    let autographUrl = existingAutographUrl
    if (autographFile) autographUrl = await uploadImage(autographFile, 'autographs')
    let fullCardUrl = existingFullCardUrl
    if (fullCardFile) fullCardUrl = await uploadImage(fullCardFile, 'full-cards')

    const heightInchesTotal = (parseInt(form.heightFeet) || 0) * 12 + (parseInt(form.heightInches) || 0)
    const playerData = {
      name: form.name.trim(),
      sport: form.sport,
      position: form.position || null,
      jersey_number: form.jerseyNumber || null,
      age: parseInt(form.age) || null,
      height_inches: heightInchesTotal || null,
      height_display: heightInchesTotal ? `${Math.floor(heightInchesTotal / 12)}'${heightInchesTotal % 12}"` : null,
      team: form.team || null,
      conference: form.conference || null,
      division: form.division || null,
      career_start_year: parseInt(form.careerStartYear) || null,
      career_end_year: parseInt(form.careerEndYear) || null,
      thesportsdb_id: form.sportsdbId || null,
    }

    const { data: existingPlayer } = await supabase
      .from('players')
      .select('id')
      .eq('name', playerData.name)
      .eq('sport', playerData.sport)
      .maybeSingle()

    let playerId: string
    if (existingPlayer) {
      const { error } = await supabase.from('players').update(playerData).eq('id', existingPlayer.id)
      if (error) throw new Error(`Player update failed: ${error.message}`)
      playerId = existingPlayer.id
    } else {
      const { data: newPlayer, error } = await supabase.from('players').insert(playerData).select('id').single()
      if (error) throw new Error(`Player insert failed: ${error.message}`)
      playerId = newPlayer.id
    }

    const cardPayload = {
      player_id: playerId,
      card_name: form.cardName || null,
      card_set: form.cardSet || null,
      year: parseInt(form.year) || null,
      autograph_image_url: autographUrl,
      full_card_image_url: fullCardUrl,
      difficulty: form.difficulty,
      notes: form.notes || null,
      is_active: isActive,
    }

    if (editingCard) {
      const { error } = await supabase.from('cards').update(cardPayload).eq('id', editingCard.id)
      if (error) throw new Error(`Card save failed: ${error.message}`)
      return editingCard.id
    } else {
      const { data: newCard, error } = await supabase.from('cards').insert(cardPayload).select('id').single()
      if (error) throw new Error(`Card save failed: ${error.message}`)
      return newCard.id
    }
  }

  async function handleSaveDraft() {
    setSaving(true)
    try {
      await persistCardAndPlayer(false)
      toast.success('Saved as draft — not visible in the game yet.')
      onSaved()
      onClose()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save draft', { duration: 6000 })
    } finally {
      setSaving(false)
    }
  }

  async function handlePublish() {
    if (!date) { toast.error('Pick a date first.'); return }
    setSaving(true)
    try {
      let existingQuery = supabase
        .from('daily_puzzles')
        .select('id, card_id, cards(players(name))')
        .eq('puzzle_date', date)
      existingQuery = sportFilter ? existingQuery.eq('sport_filter', sportFilter) : existingQuery.is('sport_filter', null)
      const { data: existing } = await existingQuery.maybeSingle()

      if (existing && existing.card_id !== editingCard?.id) {
        const nestedCard = existing.cards as unknown as Record<string, unknown> | null
        const nestedPlayer = nestedCard?.players as Record<string, unknown> | undefined
        const existingName = (nestedPlayer?.name as string) ?? 'another card'
        const slotLabel = sportMeta(sportFilter).label
        if (!confirm(`${date} (${slotLabel}) already has "${existingName}" scheduled. Replace it?`)) {
          setSaving(false)
          return
        }
      }

      const cardId = await persistCardAndPlayer(true)
      const { error } = await supabase
        .from('daily_puzzles')
        .upsert({ card_id: cardId, puzzle_date: date, sport_filter: sportFilter }, { onConflict: 'puzzle_date,sport_filter' })
      if (error) throw new Error(error.message)

      toast.success(`Published — live on ${date}!`)
      onSaved()
      onClose()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to publish', { duration: 6000 })
    } finally {
      setSaving(false)
    }
  }

  async function handleSaveChanges() {
    setSaving(true)
    try {
      await persistCardAndPlayer(true)
      toast.success('Changes saved.')
      onSaved()
      onClose()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save changes', { duration: 6000 })
    } finally {
      setSaving(false)
    }
  }

  async function handleRemoveFromCalendar() {
    if (!editingCard) return
    if (!confirm(`Remove ${form.name || 'this card'} from ${date}? It'll go back to Drafts, not get deleted.`)) return
    setRemoving(true)
    try {
      let delQuery = supabase.from('daily_puzzles').delete().eq('puzzle_date', date)
      delQuery = sportFilter ? delQuery.eq('sport_filter', sportFilter) : delQuery.is('sport_filter', null)
      const { error: delErr } = await delQuery
      if (delErr) throw new Error(delErr.message)

      const { error: updErr } = await supabase.from('cards').update({ is_active: false }).eq('id', editingCard.id)
      if (updErr) throw new Error(updErr.message)

      toast.success('Removed from calendar — saved back to Drafts.')
      onSaved()
      onClose()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to remove', { duration: 6000 })
    } finally {
      setRemoving(false)
    }
  }

  const inputCls = "w-full bg-[#0d0d18] border border-[#2a2a3a] rounded-xl px-4 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-gold/60 transition-colors placeholder-slate-600"
  const labelCls = "text-xs text-slate-500 uppercase tracking-wider block mb-1.5"
  const modeLabel = lockSlot ? 'Edit Scheduled Game' : editingCard ? 'Resume Draft' : 'Add New Game'
  const dateLabel = date ? new Date(`${date}T12:00:00`).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }) : null

  const previewRows: [string, string][] = [
    ['Name', form.name || '—'],
    ['Sport', form.sport],
    ['Position', form.position || '—'],
    ['Jersey #', form.jerseyNumber || '—'],
    ['Age', form.age || '—'],
    ['Height', form.heightFeet ? `${form.heightFeet}'${form.heightInches || 0}"` : '—'],
    ['Team', form.team || '—'],
    ['Conference', form.conference || '—'],
    ['Division', form.division || '—'],
    ['Career', form.careerStartYear ? `${form.careerStartYear}–${form.careerEndYear || 'Present'}` : '—'],
    ['Card', [form.cardName, form.cardSet, form.year].filter(Boolean).join(' · ') || '—'],
    ['Difficulty', '★'.repeat(form.difficulty) + '☆'.repeat(5 - form.difficulty)],
  ]

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/80 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-bg-primary border border-[#2a2a3a] rounded-2xl w-full max-w-2xl shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-bg-primary/95 backdrop-blur-sm border-b border-[#1e1e2e] px-6 py-4 flex items-center justify-between z-10">
          <h2 className="text-base font-bold text-white">{modeLabel}</h2>
          <button onClick={onClose} className="text-slate-500 hover:text-slate-300 text-sm">✕</button>
        </div>

        <div className="p-6">
          {step === 'form' ? (
            <form onSubmit={goToPreview} className="space-y-8">
              {/* When & Where */}
              <section className="bg-bg-card border border-[#1e1e2e] rounded-2xl p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-white">When &amp; Where</h3>
                  {lockSlot && (
                    <button
                      type="button"
                      onClick={handleRemoveFromCalendar}
                      disabled={removing}
                      className="text-xs font-semibold text-red-400 hover:text-red-300 transition-colors disabled:opacity-50"
                    >
                      {removing ? 'Removing...' : '✕ Remove from Calendar'}
                    </button>
                  )}
                </div>

                {lockSlot ? (
                  <div className="flex items-center gap-2 text-sm">
                    <span className="text-lg">{sportMeta(sportFilter).emoji}</span>
                    <span className="font-semibold text-white">{dateLabel}</span>
                    <span className="text-slate-500">— {sportMeta(sportFilter).label}</span>
                  </div>
                ) : (
                  <>
                    <div>
                      <label className={labelCls}>Date *</label>
                      <input type="date" value={date} onChange={(e) => setDate(e.target.value)} required className={inputCls} />
                    </div>
                    <div>
                      <label className={labelCls}>Game Mode *</label>
                      <div className="flex flex-wrap gap-2">
                        {SPORT_META_LIST.map((m) => (
                          <button
                            key={m.short}
                            type="button"
                            onClick={() => selectSlotSport(m.key)}
                            className={`px-3 py-2 rounded-xl text-xs font-bold border transition-colors flex items-center gap-1.5 ${
                              sportFilter === m.key ? 'border-transparent text-bg-primary' : 'border-[#2a2a3a] text-slate-400 hover:text-slate-200'
                            }`}
                            style={sportFilter === m.key ? { backgroundColor: m.color } : undefined}
                          >
                            <span>{m.emoji}</span>{m.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </>
                )}
              </section>

              {/* Player lookup */}
              <section className="bg-bg-card border border-[#1e1e2e] rounded-2xl p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-white">Player Info</h3>
                  <span className="text-xs text-slate-600">Auto-filled from TheSportsDB</span>
                </div>

                <div className="relative">
                  <label className={labelCls}>Player Name *</label>
                  <input
                    type="text"
                    value={playerQuery}
                    onChange={(e) => { setPlayerQuery(e.target.value); setPlayerLocked(false) }}
                    className={inputCls}
                    placeholder="Start typing a player name..."
                    required
                  />
                  {playerSearching && (
                    <div className="absolute right-3 top-9">
                      <div className="w-4 h-4 border-2 border-gold/30 border-t-gold rounded-full animate-spin" />
                    </div>
                  )}
                  {playerResults.length > 0 && (
                    <div className="absolute top-full left-0 right-0 mt-1 bg-bg-card border border-[#2a2a3a] rounded-xl shadow-2xl z-50 overflow-hidden">
                      {playerResults.map((p, i) => (
                        <button
                          key={i}
                          type="button"
                          onClick={() => selectPlayer(p)}
                          className="w-full text-left px-4 py-2.5 hover:bg-bg-hover text-sm border-b border-[#1e1e2e] last:border-0 transition-colors"
                        >
                          <div className="font-medium text-slate-100">{p.name}</div>
                          <div className="text-xs text-slate-500 capitalize">
                            {p.sport}{sanitizeTeam(p.team) ? ` · ${sanitizeTeam(p.team)}` : ''}
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className={labelCls}>Sport *</label>
                    <select value={form.sport} onChange={(e) => setField('sport', e.target.value)} className={inputCls}>
                      {SPORTS.map((s) => <option key={s} value={s} className="bg-bg-primary capitalize">{s}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className={labelCls}>Position</label>
                    <input type="text" value={form.position} onChange={(e) => setField('position', e.target.value)} className={inputCls} placeholder="PG, QB, OF..." />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <label className={labelCls}>Jersey #</label>
                    <input type="text" value={form.jerseyNumber} onChange={(e) => setField('jerseyNumber', e.target.value)} className={inputCls} placeholder="23" />
                  </div>
                  <div>
                    <label className={labelCls}>Age</label>
                    <input type="number" value={form.age} onChange={(e) => setField('age', e.target.value)} className={inputCls} placeholder="28" min={15} max={60} />
                  </div>
                  <div>
                    <label className={labelCls}>Height</label>
                    <div className="flex gap-2">
                      <input type="number" value={form.heightFeet} onChange={(e) => setField('heightFeet', e.target.value)} className={inputCls} placeholder="6" min={4} max={8} />
                      <input type="number" value={form.heightInches} onChange={(e) => setField('heightInches', e.target.value)} className={inputCls} placeholder="9" min={0} max={11} />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <label className={labelCls}>Team</label>
                    <input type="text" value={form.team} onChange={(e) => setField('team', e.target.value)} className={inputCls} placeholder="Lakers" />
                  </div>
                  <div>
                    <label className={labelCls}>Conference</label>
                    <input type="text" value={form.conference} onChange={(e) => setField('conference', e.target.value)} className={inputCls} placeholder="Western" />
                  </div>
                  <div>
                    <label className={labelCls}>Division</label>
                    <input type="text" value={form.division} onChange={(e) => setField('division', e.target.value)} className={inputCls} placeholder="Pacific" />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className={labelCls}>Career Start Year</label>
                    <input type="number" value={form.careerStartYear} onChange={(e) => setField('careerStartYear', e.target.value)} className={inputCls} placeholder="2003" min={1900} max={2030} />
                  </div>
                  <div>
                    <label className={labelCls}>Career End Year</label>
                    <input type="number" value={form.careerEndYear} onChange={(e) => setField('careerEndYear', e.target.value)} className={inputCls} placeholder="Leave blank if still active" min={1900} max={2030} />
                  </div>
                </div>
              </section>

              {/* Card info */}
              <section className="bg-bg-card border border-[#1e1e2e] rounded-2xl p-6 space-y-4">
                <h3 className="text-sm font-bold text-white">Card Info</h3>

                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <label className={labelCls}>Card Name</label>
                    <input type="text" value={form.cardName} onChange={(e) => setField('cardName', e.target.value)} className={inputCls} placeholder="Prizm Auto" />
                  </div>
                  <div>
                    <label className={labelCls}>Set</label>
                    <input type="text" value={form.cardSet} onChange={(e) => setField('cardSet', e.target.value)} className={inputCls} placeholder="Panini Prizm" />
                  </div>
                  <div>
                    <label className={labelCls}>Year</label>
                    <input type="number" value={form.year} onChange={(e) => setField('year', e.target.value)} className={inputCls} placeholder="2023" min={1950} max={2030} />
                  </div>
                </div>

                <div>
                  <label className={labelCls}>Difficulty (1–5)</label>
                  <div className="flex gap-2">
                    {[1, 2, 3, 4, 5].map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setField('difficulty', d)}
                        className={`px-4 py-2 rounded-xl text-sm font-bold border transition-colors ${
                          form.difficulty === d ? 'bg-gold text-bg-primary border-gold' : 'border-[#2a2a3a] text-slate-500 hover:text-slate-300'
                        }`}
                      >
                        {d}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className={labelCls}>Notes (optional)</label>
                  <textarea value={form.notes} onChange={(e) => setField('notes', e.target.value)} className={`${inputCls} h-20 resize-none`} placeholder="Any notes about this card..." />
                </div>
              </section>

              {/* Images */}
              <section className="bg-bg-card border border-[#1e1e2e] rounded-2xl p-6 space-y-4">
                <h3 className="text-sm font-bold text-white">Images</h3>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className={labelCls}>Autograph Image * (cropped)</label>
                    <div
                      onClick={() => autographInputRef.current?.click()}
                      className="border-2 border-dashed border-[#2a2a3a] rounded-xl p-3 text-center cursor-pointer hover:border-gold/40 transition-colors"
                    >
                      {autographPreview ? (
                        <div className="space-y-2">
                          <img src={autographPreview} alt="Autograph preview" className="w-full h-28 object-cover rounded-lg" />
                          <div className="text-green-400 text-xs font-medium truncate">{autographFile?.name ?? 'Current image — click to replace'}</div>
                        </div>
                      ) : (
                        <div className="text-slate-600 text-sm py-6">Click to upload<br /><span className="text-xs">PNG, JPG, WEBP</span></div>
                      )}
                    </div>
                    <input ref={autographInputRef} type="file" accept="image/*" className="hidden" onChange={(e) => setAutographFile(e.target.files?.[0] ?? null)} />
                  </div>

                  <div>
                    <label className={labelCls}>Full Card Image (optional)</label>
                    <div
                      onClick={() => fullCardInputRef.current?.click()}
                      className="border-2 border-dashed border-[#2a2a3a] rounded-xl p-3 text-center cursor-pointer hover:border-gold/40 transition-colors"
                    >
                      {fullCardPreview ? (
                        <div className="space-y-2">
                          <img src={fullCardPreview} alt="Full card preview" className="w-full h-44 object-contain bg-black/30 rounded-lg" />
                          <div className="text-green-400 text-xs font-medium truncate">{fullCardFile?.name ?? 'Current image — click to replace'}</div>
                        </div>
                      ) : (
                        <div className="text-slate-600 text-sm py-6">Click to upload<br /><span className="text-xs">Shown on win/loss</span></div>
                      )}
                    </div>
                    <input ref={fullCardInputRef} type="file" accept="image/*" className="hidden" onChange={(e) => setFullCardFile(e.target.files?.[0] ?? null)} />
                  </div>
                </div>
              </section>

              <div className="flex gap-4">
                <button type="button" onClick={onClose} className="px-5 py-3 rounded-xl border border-[#2a2a3a] text-sm font-semibold text-slate-300 hover:bg-bg-hover transition-colors">
                  Cancel
                </button>
                <button type="submit" className="flex-1 py-3 bg-gold text-bg-primary font-black text-sm rounded-xl hover:bg-gold-light transition-colors">
                  Preview →
                </button>
              </div>
            </form>
          ) : (
            <div className="space-y-6">
              <div className="flex items-center gap-2 text-sm text-slate-400">
                <span className="text-lg">{sportMeta(sportFilter).emoji}</span>
                <span className="font-semibold text-white">{dateLabel ?? 'No date set'}</span>
                <span>— {sportMeta(sportFilter).label}</span>
              </div>

              <section className="bg-bg-card border border-[#1e1e2e] rounded-2xl p-6">
                <h3 className="text-sm font-bold text-white mb-4">This is exactly what players will see</h3>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <div className="text-xs text-slate-500 uppercase tracking-wider mb-2">Autograph (the puzzle)</div>
                    {autographPreview ? (
                      <img src={autographPreview} alt="Autograph" className="w-full rounded-xl border border-[#2a2a3a]" />
                    ) : (
                      <div className="text-slate-600 text-sm">No image</div>
                    )}
                  </div>
                  <div>
                    <div className="text-xs text-slate-500 uppercase tracking-wider mb-2">Full Card (revealed on win/loss)</div>
                    {fullCardPreview ? (
                      <img src={fullCardPreview} alt="Full card" className="w-full rounded-xl border border-[#2a2a3a]" />
                    ) : (
                      <div className="text-slate-600 text-sm">No image uploaded</div>
                    )}
                  </div>
                </div>
              </section>

              <section className="bg-bg-card border border-[#1e1e2e] rounded-2xl p-6">
                <h3 className="text-sm font-bold text-white mb-4">Player &amp; Card Details</h3>
                <dl className="grid grid-cols-2 gap-y-2.5 text-sm">
                  {previewRows.map(([label, value]) => (
                    <div key={label}>
                      <dt className="text-xs text-slate-500 uppercase tracking-wider">{label}</dt>
                      <dd className="text-slate-200 font-medium capitalize">{value}</dd>
                    </div>
                  ))}
                </dl>
                {form.notes && (
                  <div className="mt-4 pt-4 border-t border-[#1e1e2e]">
                    <div className="text-xs text-slate-500 uppercase tracking-wider mb-1">Notes</div>
                    <div className="text-slate-300 text-sm">{form.notes}</div>
                  </div>
                )}
              </section>

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setStep('form')}
                  className="px-5 py-3 rounded-xl border border-[#2a2a3a] text-sm font-semibold text-slate-300 hover:bg-bg-hover transition-colors"
                >
                  ← Back to Edit
                </button>
                {lockSlot ? (
                  <button
                    type="button"
                    onClick={handleSaveChanges}
                    disabled={saving}
                    className="flex-1 py-3 bg-gold text-bg-primary font-black text-sm rounded-xl hover:bg-gold-light transition-colors disabled:opacity-50"
                  >
                    {saving ? 'Saving...' : 'Save Changes'}
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={handleSaveDraft}
                      disabled={saving}
                      className="px-5 py-3 rounded-xl border border-gold/40 text-gold text-sm font-bold hover:bg-gold/10 transition-colors disabled:opacity-50"
                    >
                      {saving ? 'Saving...' : 'Save as Draft'}
                    </button>
                    <button
                      type="button"
                      onClick={handlePublish}
                      disabled={saving || !date}
                      className="flex-1 py-3 bg-gold text-bg-primary font-black text-sm rounded-xl hover:bg-gold-light transition-colors disabled:opacity-50"
                    >
                      {saving ? 'Publishing...' : `Publish to ${date || '...'}`}
                    </button>
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
