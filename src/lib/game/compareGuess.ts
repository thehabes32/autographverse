// ============================================================
// AUTOGRAPHVERSE — Core Game Comparison Logic
// compareGuess() takes the guessed player + correct player
// and returns an array of tile feedbacks, one per category.
// ============================================================

import type { Player, TileFeedback, GuessResult, Sport } from '@/types'

// The ordered list of categories for the general (free) game
const FREE_CATEGORIES: CategoryConfig[] = [
  { key: 'sport',          label: 'Sport',    type: 'exact' },
  { key: 'position',       label: 'Position', type: 'exact' },
  { key: 'jersey_number',  label: 'Jersey #', type: 'numeric' },
  { key: 'age',            label: 'Age',      type: 'numeric' },
  { key: 'height_inches',  label: 'Height',   type: 'numeric' },
  { key: 'team',           label: 'Team',     type: 'exact' },
  { key: 'conference',     label: 'Conference', type: 'exact' },
  { key: 'division',       label: 'Division', type: 'exact' },
]

interface CategoryConfig {
  key: keyof Player
  label: string
  type: 'exact' | 'numeric'
}

/**
 * Compare a guessed player to the correct answer.
 *
 * @param guess      - The player the user guessed
 * @param answer     - The correct player (from today's puzzle)
 * @param sportMode  - If set (e.g. 'basketball'), removes the Sport category
 * @returns GuessResult with per-category tile feedback
 */
export function compareGuess(
  guess: Player,
  answer: Player,
  sportMode?: Sport | null
): GuessResult {
  // In sport-specific mode, the sport is already known — remove it
  const categories = sportMode
    ? FREE_CATEGORIES.filter(c => c.key !== 'sport')
    : FREE_CATEGORIES

  const feedback: TileFeedback[] = categories.map(cat => {
    const guessVal = guess[cat.key]
    const answerVal = answer[cat.key]

    if (cat.type === 'numeric') {
      const gNum = typeof guessVal === 'number' ? guessVal : null
      const aNum = typeof answerVal === 'number' ? answerVal : null
      const isHeight = cat.key === 'height_inches'

      // Display value: use height_display for height, raw number otherwise
      const displayValue = isHeight
        ? guess.height_display ?? formatHeight(gNum)
        : String(gNum ?? '?')

      if (gNum === null || aNum === null) {
        return {
          category: cat.key as string,
          label: cat.label,
          value: displayValue,
          result: 'wrong',
          direction: null,
        }
      }

      const diff = Math.abs(gNum - aNum)

      // Height: exact = green, within 2 inches = yellow, else gray. Shows ↑↓ like age/jersey.
      if (isHeight) {
        return {
          category: cat.key as string,
          label: cat.label,
          value: displayValue,
          result: gNum === aNum ? 'correct' : diff <= 2 ? 'close' : 'wrong',
          direction: gNum === aNum ? null : gNum < aNum ? 'higher' : 'lower',
        }
      }

      // Age & jersey: exact = green, else gray with ↑↓ arrow
      return {
        category: cat.key as string,
        label: cat.label,
        value: displayValue,
        result: gNum === aNum ? 'correct' : 'wrong',
        direction: gNum === aNum ? null : gNum < aNum ? 'higher' : 'lower',
      }
    }

    // Exact match
    const strGuess = guessVal ? String(guessVal).toLowerCase().trim() : ''
    const strAnswer = answerVal ? String(answerVal).toLowerCase().trim() : ''

    return {
      category: cat.key as string,
      label: cat.label,
      value: String(guessVal ?? '?'),
      result: strGuess === strAnswer ? 'correct' : 'wrong',
      direction: null,
    }
  })

  return {
    player: guess,
    feedback,
    isCorrect: guess.id === answer.id,
  }
}

/** Convert raw inches to display string, e.g. 81 → "6'9\"" */
function formatHeight(inches: number | null): string {
  if (inches === null) return '?'
  const feet = Math.floor(inches / 12)
  const remaining = inches % 12
  return `${feet}'${remaining}"`
}

/**
 * Parse a height string to total inches. Handles:
 *  - TheSportsDB's standard format: "6 ft 6 in (1.98 m)"
 *  - Symbol formats: "6'9", "6'9\"", "6-9", "6 9"
 *  - Meters: "1.98 m" / "(1.98 m)"
 *  - Centimeters: "198 cm"
 *  - Feet only: "6 ft" / "6'"
 *  - Plain numbers (assumes feet if <=9, cm if >=100, else already inches)
 */
export function parseHeightToInches(heightStrRaw: string): number | null {
  if (!heightStrRaw) return null
  const s = heightStrRaw.trim()
  if (!s) return null

  // "6 ft 6 in" (TheSportsDB's standard format, e.g. "6 ft 6 in (1.98 m)")
  const ftInWords = s.match(/(\d+)\s*ft\s*(\d+)\s*in/i)
  if (ftInWords) {
    return parseInt(ftInWords[1]) * 12 + parseInt(ftInWords[2])
  }

  const normalized = s
    .replace(/[‘’′]/g, "'")
    .replace(/[“”″]/g, '"')

  // "6'6\"" / "6'6" / "6-6" / "6 6"
  const ftInSymbol = normalized.match(/(\d+)\s*['\-]\s*(\d+)/)
  if (ftInSymbol) {
    return parseInt(ftInSymbol[1]) * 12 + parseInt(ftInSymbol[2])
  }

  // Meters, e.g. "1.98 m" / "(1.98 m)"
  const meters = s.match(/(\d+\.\d+)\s*m\b/i)
  if (meters) {
    return Math.round(parseFloat(meters[1]) * 39.3701)
  }

  // Centimeters, e.g. "198 cm"
  const cm = s.match(/(\d+)\s*cm/i)
  if (cm) {
    return Math.round(parseInt(cm[1]) / 2.54)
  }

  // Feet only, e.g. "6 ft" or "6'"
  const ftOnly = normalized.match(/^(\d+)\s*(?:ft|')\s*$/i)
  if (ftOnly) {
    return parseInt(ftOnly[1]) * 12
  }

  // Plain number fallback — infer units from plausible range
  const plain = parseFloat(s)
  if (!isNaN(plain)) {
    if (plain > 0 && plain <= 9) return Math.round(plain * 12)  // looks like feet only
    if (plain >= 100) return Math.round(plain / 2.54)            // looks like cm
    return Math.round(plain)                                      // assume already total inches
  }

  return null
}

/** Format a duration in seconds as "M:SS", e.g. 83 → "1:23" */
export function formatElapsedTime(totalSeconds: number | null | undefined): string {
  if (totalSeconds == null || isNaN(totalSeconds)) return '0:00'
  const mins = Math.floor(totalSeconds / 60)
  const secs = totalSeconds % 60
  return `${mins}:${String(secs).padStart(2, '0')}`
}

/**
 * Generate the shareable results string (Wordle-style emoji grid).
 * Called when the user clicks "Share Results".
 */
export function generateShareText(
  guessResults: GuessResult[],
  puzzleDate: string,
  won: boolean,
  totalGuesses: number,
  elapsedSeconds?: number | null
): string {
  const dateStr = new Date(puzzleDate).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })

  const timeStr = elapsedSeconds != null ? ` ⏱ ${formatElapsedTime(elapsedSeconds)}` : ''
  const header = `Autographverse ${dateStr}\n${won ? totalGuesses : 'X'}/6${timeStr}\n\n`

  const grid = guessResults
    .map(result =>
      result.feedback
        .map(tile => (tile.result === 'correct' ? '🟩' : '⬜'))
        .join('')
    )
    .join('\n')

  return header + grid + '\n\nautographverse.com'
}

/**
 * Calculate stats for a user's guess distribution.
 * Returns the percentage for each guess count (1-6 + X for losses).
 */
export function calcGuessDistributionPercents(
  distribution: Record<string, number>
): Record<string, number> {
  const total = Object.values(distribution).reduce((sum, v) => sum + v, 0)
  if (total === 0) return distribution

  return Object.fromEntries(
    Object.entries(distribution).map(([k, v]) => [k, Math.round((v / total) * 100)])
  )
}
