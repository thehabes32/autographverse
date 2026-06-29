// ============================================================
// AUTOGRAPHVERSE — TheSportsDB API Integration
// Used in the admin dashboard to auto-populate player stats
// when the admin types a player name.
// Free tier: https://www.thesportsdb.com/api.php
// ============================================================

import type { SportsDBPlayer, Player, Sport } from '@/types'
import { parseHeightToInches } from '@/lib/game/compareGuess'

const BASE_URL = 'https://www.thesportsdb.com/api/v1/json/3'

// Map TheSportsDB sport names to our internal sport keys
const SPORT_MAP: Record<string, Sport> = {
  'American Football': 'football',
  'Baseball': 'baseball',
  'Basketball': 'basketball',
  'Ice Hockey': 'hockey',
  'Soccer': 'soccer',
  'Football': 'soccer', // international
}

/**
 * Search TheSportsDB for players by name.
 * Returns up to 10 results for the admin autocomplete.
 */
export async function searchSportsDBPlayers(
  name: string
): Promise<SportsDBPlayer[]> {
  if (!name || name.length < 2) return []

  try {
    const res = await fetch(
      `${BASE_URL}/searchplayers.php?p=${encodeURIComponent(name)}`,
      { next: { revalidate: 3600 } } // cache for 1 hour
    )
    if (!res.ok) return []

    const data = await res.json()
    return data.player || []
  } catch {
    console.error('TheSportsDB fetch failed:', name)
    return []
  }
}

/**
 * Fetch a single player from TheSportsDB by their ID.
 */
export async function getSportsDBPlayer(
  playerId: string
): Promise<SportsDBPlayer | null> {
  try {
    const res = await fetch(`${BASE_URL}/lookupplayer.php?id=${playerId}`)
    if (!res.ok) return null
    const data = await res.json()
    return data.players?.[0] ?? null
  } catch {
    return null
  }
}

/**
 * Convert a TheSportsDB player object into our Player shape.
 * The admin can review and edit before saving to Supabase.
 */
export function mapSportsDBToPlayer(
  sdb: SportsDBPlayer
): Partial<Player> {
  const sport = SPORT_MAP[sdb.strSport] ?? 'basketball'
  const heightInches = parseHeightToInches(sdb.strHeight ?? '')

  // Calculate age from date of birth
  let age: number | null = null
  if (sdb.dateBorn) {
    const born = new Date(sdb.dateBorn)
    const now = new Date()
    age = now.getFullYear() - born.getFullYear()
    // Adjust if birthday hasn't happened yet this year
    const m = now.getMonth() - born.getMonth()
    if (m < 0 || (m === 0 && now.getDate() < born.getDate())) age--
  }

  return {
    name: sdb.strPlayer,
    sport,
    position: sdb.strPosition ?? null,
    team: sdb.strTeam ?? null,
    age,
    height_inches: heightInches,
    height_display: formatHeightDisplay(heightInches),
    thesportsdb_id: sdb.idPlayer,
  }
}

// TheSportsDB uses placeholder team names like "_Deceased Basketball" or
// "_Retired Basketball" for players with no current team. Treat those as
// "no team" rather than showing the raw placeholder text. Shared by every
// admin form that consumes search results (Add Game modal, etc.)
export function sanitizeTeam(team: string | null | undefined): string {
  if (!team || team.startsWith('_')) return ''
  return team
}

/** Format inches to display string, e.g. 81 → "6'9\"" */
function formatHeightDisplay(inches: number | null): string | null {
  if (!inches) return null
  const feet = Math.floor(inches / 12)
  const remaining = inches % 12
  return `${feet}'${remaining}"`
}

/**
 * Get conference and division for a team.
 * This is a lookup table since TheSportsDB doesn't always have this.
 * Expand this as needed.
 */
export function getTeamConferenceDivision(
  team: string,
  sport: Sport
): { conference: string | null; division: string | null } {
  const lookup = TEAM_LOOKUP[sport]?.[team.toLowerCase()]
  return lookup ?? { conference: null, division: null }
}

// ============================================================
// Team → Conference/Division lookup table
// Add more teams as needed
// ============================================================
const TEAM_LOOKUP: Partial<Record<Sport, Record<string, { conference: string; division: string }>>> = {
  basketball: {
    // Eastern Conference
    'boston celtics':       { conference: 'Eastern', division: 'Atlantic' },
    'brooklyn nets':        { conference: 'Eastern', division: 'Atlantic' },
    'new york knicks':      { conference: 'Eastern', division: 'Atlantic' },
    'philadelphia 76ers':   { conference: 'Eastern', division: 'Atlantic' },
    'toronto raptors':      { conference: 'Eastern', division: 'Atlantic' },
    'chicago bulls':        { conference: 'Eastern', division: 'Central' },
    'cleveland cavaliers':  { conference: 'Eastern', division: 'Central' },
    'detroit pistons':      { conference: 'Eastern', division: 'Central' },
    'indiana pacers':       { conference: 'Eastern', division: 'Central' },
    'milwaukee bucks':      { conference: 'Eastern', division: 'Central' },
    'atlanta hawks':        { conference: 'Eastern', division: 'Southeast' },
    'charlotte hornets':    { conference: 'Eastern', division: 'Southeast' },
    'miami heat':           { conference: 'Eastern', division: 'Southeast' },
    'orlando magic':        { conference: 'Eastern', division: 'Southeast' },
    'washington wizards':   { conference: 'Eastern', division: 'Southeast' },
    // Western Conference
    'denver nuggets':       { conference: 'Western', division: 'Northwest' },
    'minnesota timberwolves': { conference: 'Western', division: 'Northwest' },
    'oklahoma city thunder': { conference: 'Western', division: 'Northwest' },
    'portland trail blazers': { conference: 'Western', division: 'Northwest' },
    'utah jazz':            { conference: 'Western', division: 'Northwest' },
    'golden state warriors': { conference: 'Western', division: 'Pacific' },
    'la clippers':          { conference: 'Western', division: 'Pacific' },
    'los angeles lakers':   { conference: 'Western', division: 'Pacific' },
    'phoenix suns':         { conference: 'Western', division: 'Pacific' },
    'sacramento kings':     { conference: 'Western', division: 'Pacific' },
    'dallas mavericks':     { conference: 'Western', division: 'Southwest' },
    'houston rockets':      { conference: 'Western', division: 'Southwest' },
    'memphis grizzlies':    { conference: 'Western', division: 'Southwest' },
    'new orleans pelicans': { conference: 'Western', division: 'Southwest' },
    'san antonio spurs':    { conference: 'Western', division: 'Southwest' },
  },
  football: {
    // AFC
    'buffalo bills':        { conference: 'AFC', division: 'AFC East' },
    'miami dolphins':       { conference: 'AFC', division: 'AFC East' },
    'new england patriots': { conference: 'AFC', division: 'AFC East' },
    'new york jets':        { conference: 'AFC', division: 'AFC East' },
    'baltimore ravens':     { conference: 'AFC', division: 'AFC North' },
    'cincinnati bengals':   { conference: 'AFC', division: 'AFC North' },
    'cleveland browns':     { conference: 'AFC', division: 'AFC North' },
    'pittsburgh steelers':  { conference: 'AFC', division: 'AFC North' },
    'houston texans':       { conference: 'AFC', division: 'AFC South' },
    'indianapolis colts':   { conference: 'AFC', division: 'AFC South' },
    'jacksonville jaguars': { conference: 'AFC', division: 'AFC South' },
    'tennessee titans':     { conference: 'AFC', division: 'AFC South' },
    'denver broncos':       { conference: 'AFC', division: 'AFC West' },
    'kansas city chiefs':   { conference: 'AFC', division: 'AFC West' },
    'las vegas raiders':    { conference: 'AFC', division: 'AFC West' },
    'los angeles chargers': { conference: 'AFC', division: 'AFC West' },
    // NFC
    'dallas cowboys':       { conference: 'NFC', division: 'NFC East' },
    'new york giants':      { conference: 'NFC', division: 'NFC East' },
    'philadelphia eagles':  { conference: 'NFC', division: 'NFC East' },
    'washington commanders': { conference: 'NFC', division: 'NFC East' },
    'chicago bears':        { conference: 'NFC', division: 'NFC North' },
    'detroit lions':        { conference: 'NFC', division: 'NFC North' },
    'green bay packers':    { conference: 'NFC', division: 'NFC North' },
    'minnesota vikings':    { conference: 'NFC', division: 'NFC North' },
    'atlanta falcons':      { conference: 'NFC', division: 'NFC South' },
    'carolina panthers':    { conference: 'NFC', division: 'NFC South' },
    'new orleans saints':   { conference: 'NFC', division: 'NFC South' },
    'tampa bay buccaneers': { conference: 'NFC', division: 'NFC South' },
    'arizona cardinals':    { conference: 'NFC', division: 'NFC West' },
    'los angeles rams':     { conference: 'NFC', division: 'NFC West' },
    'san francisco 49ers':  { conference: 'NFC', division: 'NFC West' },
    'seattle seahawks':     { conference: 'NFC', division: 'NFC West' },
  },
  baseball: {
    // AL
    'baltimore orioles':    { conference: 'American League', division: 'AL East' },
    'boston red sox':       { conference: 'American League', division: 'AL East' },
    'new york yankees':     { conference: 'American League', division: 'AL East' },
    'tampa bay rays':       { conference: 'American League', division: 'AL East' },
    'toronto blue jays':    { conference: 'American League', division: 'AL East' },
    'chicago white sox':    { conference: 'American League', division: 'AL Central' },
    'cleveland guardians':  { conference: 'American League', division: 'AL Central' },
    'detroit tigers':       { conference: 'American League', division: 'AL Central' },
    'kansas city royals':   { conference: 'American League', division: 'AL Central' },
    'minnesota twins':      { conference: 'American League', division: 'AL Central' },
    'houston astros':       { conference: 'American League', division: 'AL West' },
    'los angeles angels':   { conference: 'American League', division: 'AL West' },
    'athletics':            { conference: 'American League', division: 'AL West' },
    'seattle mariners':     { conference: 'American League', division: 'AL West' },
    'texas rangers':        { conference: 'American League', division: 'AL West' },
    // NL
    'atlanta braves':       { conference: 'National League', division: 'NL East' },
    'miami marlins':        { conference: 'National League', division: 'NL East' },
    'new york mets':        { conference: 'National League', division: 'NL East' },
    'philadelphia phillies': { conference: 'National League', division: 'NL East' },
    'washington nationals': { conference: 'National League', division: 'NL East' },
    'chicago cubs':         { conference: 'National League', division: 'NL Central' },
    'cincinnati reds':      { conference: 'National League', division: 'NL Central' },
    'milwaukee brewers':    { conference: 'National League', division: 'NL Central' },
    'pittsburgh pirates':   { conference: 'National League', division: 'NL Central' },
    'st. louis cardinals':  { conference: 'National League', division: 'NL Central' },
    'arizona diamondbacks': { conference: 'National League', division: 'NL West' },
    'colorado rockies':     { conference: 'National League', division: 'NL West' },
    'los angeles dodgers':  { conference: 'National League', division: 'NL West' },
    'san diego padres':     { conference: 'National League', division: 'NL West' },
    'san francisco giants': { conference: 'National League', division: 'NL West' },
  },
  hockey: {
    // Eastern Conference
    'boston bruins':        { conference: 'Eastern', division: 'Atlantic' },
    'buffalo sabres':       { conference: 'Eastern', division: 'Atlantic' },
    'detroit red wings':    { conference: 'Eastern', division: 'Atlantic' },
    'florida panthers':     { conference: 'Eastern', division: 'Atlantic' },
    'montreal canadiens':   { conference: 'Eastern', division: 'Atlantic' },
    'ottawa senators':      { conference: 'Eastern', division: 'Atlantic' },
    'tampa bay lightning':  { conference: 'Eastern', division: 'Atlantic' },
    'toronto maple leafs':  { conference: 'Eastern', division: 'Atlantic' },
    'carolina hurricanes':  { conference: 'Eastern', division: 'Metropolitan' },
    'columbus blue jackets': { conference: 'Eastern', division: 'Metropolitan' },
    'new jersey devils':    { conference: 'Eastern', division: 'Metropolitan' },
    'new york islanders':   { conference: 'Eastern', division: 'Metropolitan' },
    'new york rangers':     { conference: 'Eastern', division: 'Metropolitan' },
    'philadelphia flyers':  { conference: 'Eastern', division: 'Metropolitan' },
    'pittsburgh penguins':  { conference: 'Eastern', division: 'Metropolitan' },
    'washington capitals':  { conference: 'Eastern', division: 'Metropolitan' },
    // Western Conference
    'chicago blackhawks':   { conference: 'Western', division: 'Central' },
    'colorado avalanche':   { conference: 'Western', division: 'Central' },
    'dallas stars':         { conference: 'Western', division: 'Central' },
    'minnesota wild':       { conference: 'Western', division: 'Central' },
    'nashville predators':  { conference: 'Western', division: 'Central' },
    'st. louis blues':      { conference: 'Western', division: 'Central' },
    'utah mammoth':         { conference: 'Western', division: 'Central' },
    'winnipeg jets':        { conference: 'Western', division: 'Central' },
    'anaheim ducks':        { conference: 'Western', division: 'Pacific' },
    'calgary flames':       { conference: 'Western', division: 'Pacific' },
    'edmonton oilers':      { conference: 'Western', division: 'Pacific' },
    'los angeles kings':    { conference: 'Western', division: 'Pacific' },
    'san jose sharks':      { conference: 'Western', division: 'Pacific' },
    'seattle kraken':       { conference: 'Western', division: 'Pacific' },
    'vancouver canucks':    { conference: 'Western', division: 'Pacific' },
    'vegas golden knights': { conference: 'Western', division: 'Pacific' },
  },
}
