// ============================================================
// AUTOGRAPHVERSE — Core TypeScript Types
// ============================================================

export type Sport = 'basketball' | 'football' | 'baseball' | 'hockey' | 'soccer'

export type TileResult = 'correct' | 'wrong' | 'close' | 'pending'
export type Direction = 'higher' | 'lower' | null

// ============================================================
// Database Row Types (mirrors Supabase schema)
// ============================================================

export interface Profile {
  id: string
  username: string | null
  email: string | null
  avatar_url: string | null
  is_premium: boolean
  created_at: string
  updated_at: string
}

export interface Player {
  id: string
  name: string
  sport: Sport
  position: string | null
  jersey_number: string | null
  age: number | null
  height_inches: number | null
  height_display: string | null
  team: string | null
  conference: string | null
  division: string | null
  is_active: boolean
  thesportsdb_id: string | null
  career_start_year: number | null
  career_end_year: number | null
  created_at: string
  updated_at: string
}

export interface Card {
  id: string
  player_id: string
  card_name: string | null
  card_set: string | null
  year: number | null
  autograph_image_url: string | null
  full_card_image_url: string | null
  difficulty: number
  notes: string | null
  is_active: boolean
  created_by: string | null
  created_at: string
  updated_at: string
  // Joined
  player?: Player
}

export interface DailyPuzzle {
  id: string
  card_id: string
  puzzle_date: string
  sport_filter: Sport | null
  created_at: string
  // Joined
  card?: Card
}

export interface GameSession {
  id: string
  user_id: string | null
  guest_id: string | null
  puzzle_id: string
  is_complete: boolean
  is_won: boolean | null
  guess_count: number
  completed_at: string | null
  created_at: string
}

export interface Guess {
  id: string
  session_id: string
  player_id: string
  guess_number: number
  feedback: TileFeedback[]
  created_at: string
  // Joined
  player?: Player
}

export interface Squad {
  id: string
  name: string
  invite_code: string
  created_by: string
  created_at: string
  // Joined
  members?: SquadMember[]
}

export interface SquadMember {
  id: string
  squad_id: string
  user_id: string
  joined_at: string
  // Joined
  profile?: Profile
}

export interface Subscription {
  id: string
  user_id: string
  status: 'free' | 'active' | 'cancelled' | 'past_due'
  sport_modes: Sport[]
  stripe_customer_id: string | null
  stripe_subscription_id: string | null
  current_period_end: string | null
  created_at: string
  updated_at: string
}

// ============================================================
// Giveaway Types — "Signature Sunday"
// ============================================================

export interface Giveaway {
  id: string
  giveaway_date: string
  puzzle_id: string | null
  status: 'open' | 'drawn'
  winner_user_id: string | null
  drawn_at: string | null
  created_at: string
}

export interface GiveawayEntry {
  id: string
  giveaway_id: string
  user_id: string
  created_at: string
  // Joined from profiles, via giveaway_entries_with_username
  username: string
}

// What the client receives from GET /api/giveaway
export interface GiveawayStatus {
  giveawayDate: string
  status: 'open' | 'drawn' | 'none'
  entryCount: number
  isEntered: boolean
  entries: { id: string; username: string }[]
  winner: { id: string; username: string } | null
}

// ============================================================
// Game Logic Types
// ============================================================

// One tile in the guess row — one category's feedback
export interface TileFeedback {
  category: string        // 'sport' | 'position' | 'jersey_number' | etc.
  label: string           // human-readable label: "Sport", "Position", etc.
  value: string           // the guessed player's value for this category
  result: TileResult      // 'correct' | 'wrong'
  direction?: Direction   // for numeric categories: 'higher' | 'lower' | null
}

// A complete guess with all tile feedbacks
export interface GuessResult {
  player: Player
  feedback: TileFeedback[]
  isCorrect: boolean
}

// The full puzzle data sent to the client (answer is kept server-side)
export interface PuzzleData {
  puzzleId: string
  puzzleDate: string
  autographImageUrl: string
  sportFilter: Sport | null
  difficulty: number
}

// Revealed after game ends
export interface PuzzleReveal {
  playerName: string
  fullCardImageUrl: string
  cardName: string | null
  cardSet: string | null
  year: number | null
}

// Stats stored in localStorage (for guests) or Supabase (for users)
export interface UserStats {
  gamesPlayed: number
  gamesWon: number
  currentStreak: number
  maxStreak: number
  guessDistribution: Record<string, number> // "1"-"6" -> count, "X" -> losses
  lastPlayedDate: string | null
  lastWonDate: string | null
}

// ============================================================
// API Response Types
// ============================================================

export interface ApiResponse<T> {
  data?: T
  error?: string
}

export interface PlayerSearchResult {
  id: string
  name: string
  sport: Sport
  careerStartYear: number | null
  careerEndYear: number | null
  /** e.g. "2003–Present" or "1996–2016"; null if no era data */
  era: string | null
}

// TheSportsDB API shape (simplified)
export interface SportsDBPlayer {
  idPlayer: string
  strPlayer: string
  strSport: string
  strPosition: string | null
  strHeight: string | null
  strWeight: string | null
  strTeam: string | null
  strNationality: string | null
  dateBorn: string | null
  strThumb: string | null
}

// ============================================================
// Admin Types
// ============================================================

export interface CardFormData {
  playerName: string
  sport: Sport
  position: string
  jerseyNumber: string
  age: string
  heightFeet: string
  heightInches: string
  team: string
  conference: string
  division: string
  careerStartYear: string
  careerEndYear: string
  cardName: string
  cardSet: string
  year: string
  difficulty: number
  notes: string
  isActive: boolean
  scheduledDate: string
}
