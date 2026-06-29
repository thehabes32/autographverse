#!/usr/bin/env node
// ============================================================
// Bulk-imports current team rosters from TheSportsDB into the
// Supabase `players` table, for every sport except basketball
// (which already has a deep local roster).
//
// Why a script instead of admin-form data entry: TheSportsDB
// already has a free, structured "all players on this team"
// endpoint, and this codebase already trusts TheSportsDB as its
// player data source (see src/lib/api/sportsdb.ts, used live by
// the admin Add Game form). This script just walks every team in
// every league and upserts what that same API returns, instead of
// someone re-typing thousands of rows by hand.
//
// Run locally (not from a restricted sandbox) — it needs real
// network access to thesportsdb.com and to your Supabase project:
//
//   node scripts/import-rosters.js                  # every league below
//   node scripts/import-rosters.js --league=MLB      # just one
//   node scripts/import-rosters.js --dry-run         # fetch + log, no writes
//
// Safe to re-run any time (e.g. once NFL cuts to 53, once the
// summer transfer windows close) — it upserts on the existing
// (name, sport) unique index, so re-running just refreshes rows
// instead of duplicating them.
// ============================================================

const fs = require('fs')
const path = require('path')
const { createClient } = require('@supabase/supabase-js')

// ---- Load .env.local (project has no dotenv dependency, so parse by hand) ----
function loadEnv() {
  const envPath = path.join(__dirname, '..', '.env.local')
  const env = {}
  for (const line of fs.readFileSync(envPath, 'utf8').split('\n')) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/)
    if (m) env[m[1]] = m[2].trim().replace(/^["']|["']$/g, '')
  }
  return env
}

const env = loadEnv()
const SUPABASE_URL = env.NEXT_PUBLIC_SUPABASE_URL
const SERVICE_KEY = env.SUPABASE_SERVICE_ROLE_KEY

if (!SUPABASE_URL || !SERVICE_KEY) {
  console.error('Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local')
  process.exit(1)
}

// Service role key bypasses RLS — needed since players writes are
// admin-only. Never expose this key client-side; this script only
// ever runs locally from the terminal.
const supabase = createClient(SUPABASE_URL, SERVICE_KEY)

const SDB_BASE = 'https://www.thesportsdb.com/api/v1/json/3'

// TheSportsDB league name -> our internal `sport` column value.
// If a league comes back with 0 teams, TheSportsDB likely renamed
// it — run `node scripts/import-rosters.js --list-leagues` to see
// every league name TheSportsDB actually has and fix the string below.
const LEAGUES = [
  { sdbName: 'NFL', sport: 'football' },
  { sdbName: 'MLB', sport: 'baseball' },
  { sdbName: 'NHL', sport: 'hockey' },
  { sdbName: 'English Premier League', sport: 'soccer' },
  { sdbName: 'Spanish La Liga', sport: 'soccer' },
  { sdbName: 'Italian Serie A', sport: 'soccer' },
  { sdbName: 'German Bundesliga', sport: 'soccer' },
]

async function fetchJSON(url) {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`)
  return res.json()
}

function parseHeightToInches(str) {
  if (!str) return null
  const ftIn = String(str).match(/(\d+)\s*'\s*(\d+)/)
  if (ftIn) return parseInt(ftIn[1], 10) * 12 + parseInt(ftIn[2], 10)
  const cm = String(str).match(/(\d+(?:\.\d+)?)\s*cm/i)
  if (cm) return Math.round(parseFloat(cm[1]) / 2.54)
  const bare = String(str).match(/^(\d+(?:\.\d+)?)$/) // SDB sometimes returns bare meters, e.g. "1.88"
  if (bare && parseFloat(bare[1]) < 3) return Math.round(parseFloat(bare[1]) * 39.37)
  return null
}

function formatHeightDisplay(inches) {
  if (!inches) return null
  const feet = Math.floor(inches / 12)
  const rem = inches % 12
  return `${feet}'${rem}"`
}

function sanitizeTeam(team) {
  if (!team || team.startsWith('_')) return null
  return team
}

function calcAge(dateBorn) {
  if (!dateBorn) return null
  const born = new Date(dateBorn)
  if (Number.isNaN(born.getTime())) return null
  const now = new Date()
  let age = now.getFullYear() - born.getFullYear()
  const m = now.getMonth() - born.getMonth()
  if (m < 0 || (m === 0 && now.getDate() < born.getDate())) age--
  return age
}

async function importLeague({ sdbName, sport }, { dryRun }) {
  console.log(`\n=== ${sdbName} → sport: ${sport} ===`)

  const teamsRes = await fetchJSON(`${SDB_BASE}/search_all_teams.php?l=${encodeURIComponent(sdbName)}`)
  const teams = teamsRes.teams || []
  if (teams.length === 0) {
    console.warn(`  ! No teams found for "${sdbName}" — TheSportsDB may use a different league name now. Skipping.`)
    return { found: 0, written: 0 }
  }
  console.log(`  Found ${teams.length} teams`)

  let found = 0
  let written = 0

  for (const team of teams) {
    let rosterRes
    try {
      rosterRes = await fetchJSON(`${SDB_BASE}/lookup_all_players.php?id=${team.idTeam}`)
    } catch (err) {
      console.error(`  ${team.strTeam}: roster fetch failed — ${err.message}`)
      continue
    }

    const players = (rosterRes.player || []).filter((p) => p.strPlayer)
    found += players.length
    if (players.length === 0) {
      console.log(`  ${team.strTeam}: 0 players returned`)
      continue
    }

    const rows = players.map((p) => {
      const heightInches = parseHeightToInches(p.strHeight)
      return {
        name: p.strPlayer,
        sport,
        position: p.strPosition || null,
        jersey_number: p.strNumber || null,
        age: calcAge(p.dateBorn),
        height_inches: heightInches,
        height_display: formatHeightDisplay(heightInches),
        team: sanitizeTeam(p.strTeam) || sanitizeTeam(team.strTeam),
        is_active: true,
        thesportsdb_id: p.idPlayer || null,
      }
    })

    if (dryRun) {
      console.log(`  ${team.strTeam}: ${rows.length} players (dry run, not written)`)
      written += rows.length
      continue
    }

    const { error } = await supabase
      .from('players')
      .upsert(rows, { onConflict: 'name,sport' })

    if (error) {
      console.error(`  ${team.strTeam}: upsert failed — ${error.message}`)
    } else {
      console.log(`  ${team.strTeam}: ${rows.length} players upserted`)
      written += rows.length
    }

    // Free tier is rate-limited — stay polite between team lookups.
    await new Promise((r) => setTimeout(r, 250))
  }

  return { found, written }
}

async function listLeagues() {
  const res = await fetchJSON(`${SDB_BASE}/all_leagues.php`)
  const leagues = res.leagues || []
  for (const l of leagues) {
    if (/football|soccer|hockey|baseball|nfl|nhl|mlb/i.test(l.strLeague) || /Soccer/i.test(l.strSport)) {
      console.log(`${l.strLeague}  (sport: ${l.strSport})`)
    }
  }
}

async function main() {
  const args = process.argv.slice(2)
  const dryRun = args.includes('--dry-run')
  const leagueArg = args.find((a) => a.startsWith('--league='))
  const onlyLeague = leagueArg ? leagueArg.split('=')[1].toLowerCase() : null

  if (args.includes('--list-leagues')) {
    await listLeagues()
    return
  }

  const targets = onlyLeague
    ? LEAGUES.filter(
        (l) => l.sdbName.toLowerCase().includes(onlyLeague) || l.sport === onlyLeague
      )
    : LEAGUES

  if (targets.length === 0) {
    console.error(`No league matched "--league=${onlyLeague}". Try one of:`)
    LEAGUES.forEach((l) => console.error(`  ${l.sdbName} (${l.sport})`))
    process.exit(1)
  }

  if (dryRun) console.log('DRY RUN — fetching and logging only, no Supabase writes.\n')

  let totalFound = 0
  let totalWritten = 0
  for (const league of targets) {
    const { found, written } = await importLeague(league, { dryRun })
    totalFound += found
    totalWritten += written
  }

  console.log(`\nDone. ${totalFound} players found across TheSportsDB, ${totalWritten} ${dryRun ? 'would be' : ''} upserted.`)
}

main().catch((err) => {
  console.error('Import failed:', err)
  process.exit(1)
})
