'use client'

import { useState, useEffect, useRef } from 'react'
import type { PlayerSearchResult } from '@/types'

interface GuessInputProps {
  onGuess: (player: PlayerSearchResult) => void
  disabled: boolean
  placeholder?: string
}

const DEBOUNCE_MS = 90

export function GuessInput({ onGuess, disabled, placeholder = 'Search for a player...' }: GuessInputProps) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<PlayerSearchResult[]>([])
  const [loading, setLoading] = useState(false)
  const [open, setOpen] = useState(false)
  const [selected, setSelected] = useState<PlayerSearchResult | null>(null)
  const [highlightedIndex, setHighlightedIndex] = useState(-1)
  const inputRef = useRef<HTMLInputElement>(null)
  const dropdownRef = useRef<HTMLDivElement>(null)
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([])
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Debounced search — fires fast (90ms) so it feels near-instant while typing
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current)
    if (!query) {
      setResults([])
      setOpen(false)
      return
    }

    debounceRef.current = setTimeout(async () => {
      setLoading(true)
      try {
        const res = await fetch(`/api/player-lookup?q=${encodeURIComponent(query)}`)
        const data = await res.json()
        const players: PlayerSearchResult[] = data.players || []
        setResults(players)
        setOpen(true)
        setHighlightedIndex(players.length > 0 ? 0 : -1)
      } catch (err) {
        // Without this, a failed fetch (bad response, network blip) used to
        // fail silently — spinner would flash and the dropdown just never
        // appeared, with nothing in the console to explain why.
        console.error('[GuessInput] player lookup failed:', err)
        setResults([])
        setOpen(false)
      } finally {
        setLoading(false)
      }
    }, DEBOUNCE_MS)

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current)
    }
  }, [query])

  // Keep the highlighted row scrolled into view as it changes via keyboard nav
  useEffect(() => {
    const el = itemRefs.current[highlightedIndex]
    if (el) el.scrollIntoView({ block: 'nearest' })
  }, [highlightedIndex])

  // Close dropdown on outside click
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node) &&
        inputRef.current &&
        !inputRef.current.contains(e.target as Node)
      ) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  function selectAndSubmit(player: PlayerSearchResult) {
    if (disabled) return
    onGuess(player)
    setSelected(null)
    setQuery('')
    setResults([])
    setOpen(false)
    setHighlightedIndex(-1)
  }

  function handleSelect(player: PlayerSearchResult) {
    setSelected(player)
    setQuery(player.name)
    setOpen(false)
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (!open || results.length === 0) return

    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setHighlightedIndex(i => Math.min(i + 1, results.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setHighlightedIndex(i => Math.max(i - 1, 0))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      const player = results[highlightedIndex] ?? results[0]
      if (player) selectAndSubmit(player)
    } else if (e.key === 'Escape') {
      setOpen(false)
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!selected || disabled) return
    onGuess(selected)
    setSelected(null)
    setQuery('')
    setResults([])
  }

  const sportEmoji: Record<string, string> = {
    basketball: '🏀',
    football: '🏈',
    baseball: '⚾',
    hockey: '🏒',
    soccer: '⚽',
  }

  return (
    <form onSubmit={handleSubmit} className="w-full max-w-lg">
      <div className="relative flex gap-2">
        {/* Search input */}
        <div className="relative flex-1">
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={e => {
              setQuery(e.target.value)
              setSelected(null)
            }}
            onKeyDown={handleKeyDown}
            disabled={disabled}
            placeholder={placeholder}
            role="combobox"
            aria-expanded={open}
            aria-autocomplete="list"
            className="w-full bg-bg-card border border-[#2a2a3a] rounded-xl px-4 py-3 text-sm text-slate-100 placeholder-slate-600
              focus:outline-none focus:border-gold/60 focus:ring-1 focus:ring-gold/30
              disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            autoComplete="off"
          />

          {/* Loading spinner */}
          {loading && (
            <div className="absolute right-3 top-1/2 -translate-y-1/2">
              <div className="w-4 h-4 border-2 border-gold/30 border-t-gold rounded-full animate-spin" />
            </div>
          )}

          {/* Dropdown — Poeltl-style: scrollable, keyboard-navigable, highlighted row "lit up" */}
          {open && results.length > 0 && (
            <div
              ref={dropdownRef}
              role="listbox"
              className="absolute top-full left-0 right-0 mt-1.5 bg-bg-card border border-[#2a2a3a] rounded-xl shadow-2xl z-50 overflow-y-auto max-h-64"
            >
              {results.map((player, i) => {
                const isHighlighted = i === highlightedIndex
                return (
                  <button
                    key={player.id}
                    ref={el => { itemRefs.current[i] = el }}
                    type="button"
                    role="option"
                    aria-selected={isHighlighted}
                    onMouseEnter={() => setHighlightedIndex(i)}
                    onClick={() => handleSelect(player)}
                    className={`w-full flex items-center gap-3 px-4 py-2.5 text-left transition-colors text-sm border-l-2
                      ${isHighlighted
                        ? 'bg-gold/10 border-gold'
                        : 'border-transparent hover:bg-bg-hover'
                      }`}
                  >
                    <span className="text-base flex-shrink-0">{sportEmoji[player.sport] ?? '🎯'}</span>
                    <div className="min-w-0">
                      <div className={`font-medium truncate ${isHighlighted ? 'text-gold' : 'text-slate-100'}`}>
                        {player.name}
                      </div>
                      {player.era && (
                        <div className="text-xs text-slate-500 truncate">{player.era}</div>
                      )}
                    </div>
                  </button>
                )
              })}
            </div>
          )}

          {/* No results */}
          {open && !loading && query.length >= 1 && results.length === 0 && (
            <div
              ref={dropdownRef}
              className="absolute top-full left-0 right-0 mt-1.5 bg-bg-card border border-[#2a2a3a] rounded-xl shadow-2xl z-50 px-4 py-3 text-sm text-slate-500"
            >
              No players found for &ldquo;{query}&rdquo;
            </div>
          )}
        </div>

        {/* Submit button */}
        <button
          type="submit"
          disabled={disabled || !selected}
          className="px-5 py-3 bg-gold text-bg-primary font-bold text-sm rounded-xl
            hover:bg-gold-light transition-colors
            disabled:opacity-40 disabled:cursor-not-allowed
            active:scale-95 transition-transform"
        >
          Guess
        </button>
      </div>
    </form>
  )
}
