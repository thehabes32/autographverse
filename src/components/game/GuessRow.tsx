'use client'

import type { GuessResult, TileFeedback } from '@/types'

interface GuessRowProps {
  result: GuessResult
  rowIndex: number
  sportMode?: string | null
}

export function GuessRow({ result, rowIndex }: GuessRowProps) {
  return (
    <div
      className="flex gap-1.5 sm:gap-2 row-enter w-full"
      style={{ animationDelay: `${rowIndex * 50}ms` }}
    >
      {/* Player name tile */}
      <PlayerNameTile name={result.player.name} isCorrect={result.isCorrect} />

      {/* Category tiles */}
      {result.feedback.map((tile, i) => (
        <CategoryTile key={tile.category} tile={tile} animDelay={i * 80} sport={result.player.sport} />
      ))}
    </div>
  )
}

// ─── Player name tile ────────────────────────────────────────
function PlayerNameTile({ name, isCorrect }: { name: string; isCorrect: boolean }) {
  return (
    <div
      className={`flex-shrink-0 flex items-center justify-center rounded-lg px-2 py-2 text-xs font-semibold
        text-center leading-tight min-w-0 w-20 sm:w-28 transition-all duration-300
        ${isCorrect
          ? 'bg-tile-correct text-white border border-green-400/40 win-glow'
          : 'bg-tile-wrong text-slate-300 border border-[#2a2a3a]'
        }`}
    >
      <span className="truncate w-full text-center">{name}</span>
    </div>
  )
}

// ─── Single category tile ────────────────────────────────────
function CategoryTile({ tile, animDelay, sport }: { tile: TileFeedback; animDelay: number; sport: string }) {
  const isCorrect = tile.result === 'correct'
  const isClose   = tile.result === 'close'

  const bgClass = isCorrect
    ? 'bg-tile-correct border-green-400/40 text-white'
    : isClose
    ? 'bg-yellow-500/80 border-yellow-400/40 text-white'
    : 'bg-tile-wrong border-[#2a2a3a] text-slate-300'

  // Format display value based on category (sport-aware — e.g. conference
  // "Eastern" → "East", team "Golden State Warriors" → "GSW")
  const displayValue = formatDisplayValue(tile.category, tile.value, sport)
  // Shrink the font for longer abbreviations/divisions so they don't get
  // clipped inside the narrow tile (e.g. "Northwest", "Atlantic").
  const isLong = displayValue.length > 6

  return (
    <div
      className={`flex-1 min-w-0 flex flex-col items-center justify-center rounded-lg px-1 py-2
        text-center tile-flip border transition-all duration-300 ${bgClass}`}
      style={{ animationDelay: `${animDelay}ms` }}
    >
      {/* Value — sport gets a league badge, others get bigger centered text.
          Category label is intentionally omitted here; the column header above
          the grid (GuessGridHeader) already labels each column. */}
      {tile.category === 'sport' ? (
        <LeagueBadge sport={tile.value} isCorrect={isCorrect} />
      ) : (
        <span className={`font-black leading-tight w-full px-0.5 break-words ${isLong ? 'text-[11px] sm:text-xs' : 'text-sm sm:text-base'}`}>
          {displayValue || '—'}
        </span>
      )}

      {/* Direction arrows for age, jersey, and height (not shown once correct) */}
      {!isCorrect && tile.direction && (
        <span className="text-[11px] mt-0.5 leading-none">
          {tile.direction === 'higher' ? '↑' : '↓'}
        </span>
      )}
    </div>
  )
}

// ─── Format display value per category ──────────────────────
function formatDisplayValue(category: string, value: string, sport: string): string {
  if (!value || value === '?' || value === 'null') return '—'

  if (category === 'position') {
    return toPositionAcronym(value, sport)
  }

  if (category === 'age') {
    const n = parseInt(value)
    return isNaN(n) ? value : String(n)
  }

  if (category === 'conference') {
    return toConferenceShort(value)
  }

  if (category === 'division') {
    return toDivisionShort(value)
  }

  if (category === 'team') {
    return toTeamAbbr(value, sport)
  }

  return value
}

// ─── Conference → short label ────────────────────────────────
// Values are distinct enough across sports that this doesn't need to be
// sport-keyed: "Eastern"/"Western" (NBA, NHL) → East/West, "American
// League"/"National League" (MLB) → AL/NL, "AFC"/"NFC" (NFL) are already short.
const CONFERENCE_SHORT: Record<string, string> = {
  'eastern': 'East',
  'western': 'West',
  'american league': 'AL',
  'national league': 'NL',
}

function toConferenceShort(value: string): string {
  const key = value.toLowerCase().trim()
  return CONFERENCE_SHORT[key] ?? value
}

// ─── Division → short label ──────────────────────────────────
// NFL/MLB divisions already include their conference prefix (e.g. "AFC
// East", "AL West") — strip it since the Conference column already shows
// that, leaving just "East" / "West". NBA divisions (e.g. "Northwest",
// "Southeast") have no prefix to strip and are left as-is (the tile shrinks
// its font for anything over 6 characters, so they still fit).
function toDivisionShort(value: string): string {
  return value.replace(/^(AFC|NFC|AL|NL)\s+/i, '').trim()
}

// ─── Team → city/franchise abbreviation ──────────────────────
const TEAM_ABBR: Record<string, Record<string, string>> = {
  basketball: {
    'atlanta hawks': 'ATL', 'boston celtics': 'BOS', 'brooklyn nets': 'BKN',
    'charlotte hornets': 'CHA', 'chicago bulls': 'CHI', 'cleveland cavaliers': 'CLE',
    'dallas mavericks': 'DAL', 'denver nuggets': 'DEN', 'detroit pistons': 'DET',
    'golden state warriors': 'GSW', 'houston rockets': 'HOU', 'indiana pacers': 'IND',
    'la clippers': 'LAC', 'los angeles lakers': 'LAL', 'memphis grizzlies': 'MEM',
    'miami heat': 'MIA', 'milwaukee bucks': 'MIL', 'minnesota timberwolves': 'MIN',
    'new orleans pelicans': 'NOP', 'new york knicks': 'NYK', 'oklahoma city thunder': 'OKC',
    'orlando magic': 'ORL', 'philadelphia 76ers': 'PHI', 'phoenix suns': 'PHX',
    'portland trail blazers': 'POR', 'sacramento kings': 'SAC', 'san antonio spurs': 'SAS',
    'toronto raptors': 'TOR', 'utah jazz': 'UTA', 'washington wizards': 'WAS',
  },
  football: {
    'buffalo bills': 'BUF', 'miami dolphins': 'MIA', 'new england patriots': 'NE',
    'new york jets': 'NYJ', 'baltimore ravens': 'BAL', 'cincinnati bengals': 'CIN',
    'cleveland browns': 'CLE', 'pittsburgh steelers': 'PIT', 'houston texans': 'HOU',
    'indianapolis colts': 'IND', 'jacksonville jaguars': 'JAX', 'tennessee titans': 'TEN',
    'denver broncos': 'DEN', 'kansas city chiefs': 'KC', 'las vegas raiders': 'LV',
    'los angeles chargers': 'LAC', 'dallas cowboys': 'DAL', 'new york giants': 'NYG',
    'philadelphia eagles': 'PHI', 'washington commanders': 'WAS', 'chicago bears': 'CHI',
    'detroit lions': 'DET', 'green bay packers': 'GB', 'minnesota vikings': 'MIN',
    'atlanta falcons': 'ATL', 'carolina panthers': 'CAR', 'new orleans saints': 'NO',
    'tampa bay buccaneers': 'TB', 'arizona cardinals': 'ARI', 'los angeles rams': 'LAR',
    'san francisco 49ers': 'SF', 'seattle seahawks': 'SEA',
  },
  baseball: {
    'baltimore orioles': 'BAL', 'boston red sox': 'BOS', 'new york yankees': 'NYY',
    'tampa bay rays': 'TB', 'toronto blue jays': 'TOR', 'chicago white sox': 'CWS',
    'cleveland guardians': 'CLE', 'detroit tigers': 'DET', 'kansas city royals': 'KC',
    'minnesota twins': 'MIN', 'houston astros': 'HOU', 'los angeles angels': 'LAA',
    'athletics': 'ATH', 'seattle mariners': 'SEA', 'texas rangers': 'TEX',
    'atlanta braves': 'ATL', 'miami marlins': 'MIA', 'new york mets': 'NYM',
    'philadelphia phillies': 'PHI', 'washington nationals': 'WSH', 'chicago cubs': 'CHC',
    'cincinnati reds': 'CIN', 'milwaukee brewers': 'MIL', 'pittsburgh pirates': 'PIT',
    'st. louis cardinals': 'STL', 'arizona diamondbacks': 'ARI', 'colorado rockies': 'COL',
    'los angeles dodgers': 'LAD', 'san diego padres': 'SD', 'san francisco giants': 'SF',
  },
}

function toTeamAbbr(value: string, sport: string): string {
  const abbr = TEAM_ABBR[sport?.toLowerCase()]?.[value.toLowerCase().trim()]
  if (abbr) return abbr
  // No entry for this sport/team (e.g. hockey/soccer aren't mapped yet, or a
  // team not in the lookup) — fall back to the team's initials so it still
  // fits, rather than truncating mid-word.
  const words = value.trim().split(/\s+/)
  if (words.length === 1) return value.length <= 5 ? value : value.slice(0, 4).toUpperCase()
  return words.map(w => w[0]?.toUpperCase() ?? '').join('').slice(0, 4)
}

// ─── Position → Acronym ──────────────────────────────────────
function toPositionAcronym(pos: string, sport: string): string {
  const key = pos.toLowerCase().trim()

  // "Forward" is ambiguous across sports (basketball "F" vs soccer "FW") —
  // resolve it by sport before falling back to the shared lookup table below.
  if (key === 'forward') return sport === 'soccer' ? 'FW' : 'F'

  const map: Record<string, string> = {
    // Basketball
    'point guard': 'PG', 'pg': 'PG',
    'shooting guard': 'SG', 'sg': 'SG',
    'small forward': 'SF', 'sf': 'SF',
    'power forward': 'PF', 'pf': 'PF',
    'center': 'C', 'c': 'C',
    'guard': 'G',
    'guard-forward': 'G-F', 'forward-center': 'F-C',
    'forward-guard': 'F-G',

    // Football
    'quarterback': 'QB', 'qb': 'QB',
    'wide receiver': 'WR', 'wr': 'WR',
    'running back': 'RB', 'rb': 'RB',
    'tight end': 'TE', 'te': 'TE',
    'fullback': 'FB', 'fb': 'FB',
    'offensive tackle': 'OT', 'ot': 'OT',
    'offensive guard': 'OG', 'og': 'OG',
    'offensive lineman': 'OL', 'ol': 'OL',
    'defensive tackle': 'DT', 'dt': 'DT',
    'defensive end': 'DE', 'de': 'DE',
    'linebacker': 'LB', 'lb': 'LB',
    'inside linebacker': 'ILB', 'outside linebacker': 'OLB',
    'cornerback': 'CB', 'cb': 'CB',
    'safety': 'S', 'free safety': 'FS', 'strong safety': 'SS',
    'kicker': 'K', 'punter': 'P',
    'long snapper': 'LS',

    // Baseball
    'pitcher': 'P',
    'catcher': 'C',
    'first base': '1B', 'first baseman': '1B',
    'second base': '2B', 'second baseman': '2B',
    'third base': '3B', 'third baseman': '3B',
    'shortstop': 'SS',
    'left field': 'LF', 'left fielder': 'LF',
    'center field': 'CF', 'center fielder': 'CF',
    'right field': 'RF', 'right fielder': 'RF',
    'designated hitter': 'DH', 'dh': 'DH',
    'outfield': 'OF', 'infield': 'IF',
    'starting pitcher': 'SP', 'relief pitcher': 'RP',
    'closing pitcher': 'CP', 'closer': 'CP',

    // Hockey
    'left wing': 'LW', 'lw': 'LW',
    'right wing': 'RW', 'rw': 'RW',
    'defenseman': 'D', 'd': 'D',
    'defence': 'D', 'defense': 'D',
    'goalie': 'G', 'goaltender': 'G',
    'winger': 'W',

    // Soccer
    'goalkeeper': 'GK', 'gk': 'GK',
    'defender': 'DEF', 'def': 'DEF',
    'midfielder': 'MID', 'mid': 'MID',
    'striker': 'ST', 'st': 'ST',
    'fw': 'FW',
    'attacking midfielder': 'AM',
    'defensive midfielder': 'DM',
    'central midfielder': 'CM', 'cm': 'CM',
    'left back': 'LB', 'right back': 'RB',
    'centre back': 'CB', 'center back': 'CB',
  }

  // Direct match
  if (map[key]) return map[key]
  // Try to find a partial match
  for (const [k, v] of Object.entries(map)) {
    if (key.includes(k)) return v
  }
  // Already an acronym (2-3 caps chars)
  if (/^[A-Z]{1,3}$/.test(pos.trim())) return pos.trim()
  // Fallback: uppercase first letters
  return pos.split(' ').map(w => w[0]?.toUpperCase() ?? '').join('').slice(0, 3) || pos
}

// ─── League badge ─────────────────────────────────────────────
const LEAGUE_CONFIG: Record<string, { abbr: string; bg: string; text: string }> = {
  basketball: { abbr: 'NBA', bg: '#C9082A', text: '#ffffff' },
  football:   { abbr: 'NFL', bg: '#013087', text: '#ffffff' },
  baseball:   { abbr: 'MLB', bg: '#002D72', text: '#ffffff' },
  hockey:     { abbr: 'NHL', bg: '#000000', text: '#ffffff' },
  soccer:     { abbr: 'MLS', bg: '#23326C', text: '#ffffff' },
}

function LeagueBadge({ sport, isCorrect }: { sport: string; isCorrect: boolean }) {
  const config = LEAGUE_CONFIG[sport?.toLowerCase()] ?? { abbr: sport?.toUpperCase().slice(0, 3) ?? '?', bg: '#374151', text: '#fff' }

  return (
    <span
      className="text-[10px] sm:text-[11px] font-black tracking-wider px-1.5 py-0.5 rounded"
      style={isCorrect
        ? { background: 'rgba(255,255,255,0.25)', color: '#fff' }
        : { background: config.bg, color: config.text }
      }
    >
      {config.abbr}
    </span>
  )
}

// ─── Empty placeholder rows ───────────────────────────────────
export function EmptyGuessRow({ categories }: { categories: string[] }) {
  const tileCount = categories.length + 1
  return (
    <div className="flex gap-1.5 sm:gap-2 w-full">
      {Array.from({ length: tileCount }).map((_, i) => (
        <div
          key={i}
          className={`rounded-lg border border-[#1e1e2e] bg-[#0d0d18]
            ${i === 0 ? 'flex-shrink-0 w-20 sm:w-28 h-14' : 'flex-1 min-w-0 h-14'}`}
        />
      ))}
    </div>
  )
}

// ─── Column headers ───────────────────────────────────────────
export function GuessGridHeader({ categories }: { categories: { key: string; label: string }[] }) {
  return (
    <div className="flex gap-1.5 sm:gap-2 w-full mb-1">
      <div className="flex-shrink-0 w-20 sm:w-28 text-center">
        <span className="text-[9px] sm:text-[10px] uppercase tracking-wider text-slate-600 font-medium">Player</span>
      </div>
      {categories.map(cat => (
        <div key={cat.key} className="flex-1 min-w-0 text-center">
          <span className="text-[9px] sm:text-[10px] uppercase tracking-wider text-slate-600 font-medium truncate block px-0.5">
            {cat.label}
          </span>
        </div>
      ))}
    </div>
  )
}
