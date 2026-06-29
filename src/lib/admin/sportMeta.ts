// Shared sport display metadata for the admin Calendar + Add Game UI.
// `key: null` represents the "General (Free)" mode — the same
// sport_filter IS NULL convention used throughout daily_puzzles.

import type { Sport } from '@/types'

export interface SportMeta {
  key: Sport | null
  label: string
  short: string
  emoji: string
  color: string
}

export const SPORT_META_LIST: SportMeta[] = [
  { key: null, label: 'General (Free)', short: 'General', emoji: '🎲', color: '#d4af37' },
  { key: 'basketball', label: 'Basketball', short: 'Hoops', emoji: '🏀', color: '#f97316' },
  { key: 'football', label: 'Football', short: 'Football', emoji: '🏈', color: '#22c55e' },
  { key: 'baseball', label: 'Baseball', short: 'Baseball', emoji: '⚾', color: '#ef4444' },
  { key: 'hockey', label: 'Hockey', short: 'Hockey', emoji: '🏒', color: '#38bdf8' },
  { key: 'soccer', label: 'Soccer', short: 'Soccer', emoji: '⚽', color: '#2dd4bf' },
]

export function sportMeta(sport: Sport | null): SportMeta {
  return SPORT_META_LIST.find((s) => s.key === sport) ?? SPORT_META_LIST[0]
}

/** Stable string key for use in maps/objects (Sport | null isn't a valid object key on its own). */
export function sportSlotKey(sport: Sport | null): string {
  return sport ?? 'general'
}
