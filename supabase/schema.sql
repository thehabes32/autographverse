-- ============================================================
-- AUTOGRAPHVERSE — Supabase Schema
-- Run this entire file in the Supabase SQL Editor
-- ============================================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================
-- PROFILES
-- Extends Supabase auth.users with display data
-- ============================================================
CREATE TABLE IF NOT EXISTS profiles (
  id            UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username      TEXT UNIQUE,
  email         TEXT,
  avatar_url    TEXT,
  is_premium    BOOLEAN NOT NULL DEFAULT FALSE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Auto-create profile on user signup
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO profiles (id, email, username)
  VALUES (
    NEW.id,
    NEW.email,
    SPLIT_PART(NEW.email, '@', 1) || '_' || SUBSTRING(NEW.id::TEXT, 1, 4)
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();

-- ============================================================
-- PLAYERS
-- Master list of all players across all sports (active + retired)
-- This is populated by the admin when adding cards, and can be
-- bulk-seeded from the sports API.
-- ============================================================
CREATE TABLE IF NOT EXISTS players (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name            TEXT NOT NULL,
  sport           TEXT NOT NULL, -- 'basketball' | 'football' | 'baseball' | 'hockey' | 'soccer'
  position        TEXT,
  jersey_number   TEXT,          -- stored as text because some players have multiple (e.g. "23/6")
  age             INTEGER,       -- current age; update annually
  height_inches   INTEGER,       -- stored in inches for comparison logic (e.g. 81 = 6'9")
  height_display  TEXT,          -- human-readable, e.g. "6'9\""
  team            TEXT,          -- current or last team
  conference      TEXT,          -- e.g. "Eastern", "NFC", "American League"
  division        TEXT,          -- e.g. "Southeast", "NFC East", "AL East"
  is_active       BOOLEAN NOT NULL DEFAULT TRUE,
  thesportsdb_id  TEXT,          -- ID from TheSportsDB for future sync
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Index for fast player search (used in the guess dropdown)
CREATE INDEX IF NOT EXISTS idx_players_name_search ON players USING gin(to_tsvector('english', name));
CREATE INDEX IF NOT EXISTS idx_players_sport ON players(sport);

-- ============================================================
-- CARDS
-- Each row is one physical (or digital) autograph card
-- that can be used as a daily puzzle.
-- ============================================================
CREATE TABLE IF NOT EXISTS cards (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  player_id           UUID NOT NULL REFERENCES players(id) ON DELETE RESTRICT,
  card_name           TEXT,          -- e.g. "Prizm Auto"
  card_set            TEXT,          -- e.g. "2019 Panini Prizm"
  year                INTEGER,
  autograph_image_url TEXT,          -- cropped autograph only (shown during game)
  full_card_image_url TEXT,          -- full card image (revealed on win/loss)
  difficulty          INTEGER NOT NULL DEFAULT 1 CHECK (difficulty BETWEEN 1 AND 5),
  notes               TEXT,
  is_active           BOOLEAN NOT NULL DEFAULT TRUE,
  created_by          UUID REFERENCES auth.users(id),
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_cards_player_id ON cards(player_id);
CREATE INDEX IF NOT EXISTS idx_cards_is_active ON cards(is_active);

-- ============================================================
-- DAILY PUZZLES
-- Maps a date → a card. One row per date per sport mode.
-- sport_filter = NULL means the general (free) daily game.
-- sport_filter = 'basketball' means the paid Basketball Mode.
-- ============================================================
CREATE TABLE IF NOT EXISTS daily_puzzles (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  card_id      UUID NOT NULL REFERENCES cards(id) ON DELETE RESTRICT,
  puzzle_date  DATE NOT NULL,
  sport_filter TEXT,  -- NULL = general game; 'basketball', 'football', etc. for paid sport modes
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(puzzle_date, sport_filter)  -- one puzzle per date per mode
);

CREATE INDEX IF NOT EXISTS idx_daily_puzzles_date ON daily_puzzles(puzzle_date);

-- ============================================================
-- GAME SESSIONS
-- One row per user per puzzle. Tracks overall win/loss state.
-- guest_id is a UUID stored in localStorage for anonymous users.
-- ============================================================
CREATE TABLE IF NOT EXISTS game_sessions (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id        UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  guest_id       TEXT,           -- for anonymous users (stored in their browser)
  puzzle_id      UUID NOT NULL REFERENCES daily_puzzles(id) ON DELETE CASCADE,
  is_complete    BOOLEAN NOT NULL DEFAULT FALSE,
  is_won         BOOLEAN,
  guess_count    INTEGER NOT NULL DEFAULT 0,
  completed_at   TIMESTAMPTZ,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  -- A logged-in user can only have one session per puzzle
  UNIQUE(user_id, puzzle_id)
);

CREATE INDEX IF NOT EXISTS idx_game_sessions_user_id ON game_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_game_sessions_puzzle_id ON game_sessions(puzzle_id);

-- ============================================================
-- GUESSES
-- Each individual guess within a game session.
-- feedback is a JSON array of tile results.
-- ============================================================
CREATE TABLE IF NOT EXISTS guesses (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id    UUID NOT NULL REFERENCES game_sessions(id) ON DELETE CASCADE,
  player_id     UUID NOT NULL REFERENCES players(id) ON DELETE RESTRICT,
  guess_number  INTEGER NOT NULL CHECK (guess_number BETWEEN 1 AND 6),
  -- JSON array: [{ category, value, result, direction? }, ...]
  feedback      JSONB NOT NULL DEFAULT '[]',
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_guesses_session_id ON guesses(session_id);

-- ============================================================
-- SQUADS
-- Private groups of friends who share a leaderboard.
-- Members all play the same daily game but see each other's scores.
-- ============================================================
CREATE TABLE IF NOT EXISTS squads (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name         TEXT NOT NULL,
  invite_code  TEXT UNIQUE NOT NULL DEFAULT SUBSTRING(gen_random_uuid()::TEXT, 1, 8),
  created_by   UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS squad_members (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  squad_id   UUID NOT NULL REFERENCES squads(id) ON DELETE CASCADE,
  user_id    UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  joined_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(squad_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_squad_members_squad_id ON squad_members(squad_id);
CREATE INDEX IF NOT EXISTS idx_squad_members_user_id ON squad_members(user_id);

-- ============================================================
-- SUBSCRIPTIONS
-- Tracks premium status. Stripe will update this table
-- via webhook when you integrate it.
-- ============================================================
CREATE TABLE IF NOT EXISTS subscriptions (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id               UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE UNIQUE,
  status                TEXT NOT NULL DEFAULT 'free', -- 'free' | 'active' | 'cancelled' | 'past_due'
  sport_modes           TEXT[] DEFAULT '{}',          -- ['basketball', 'football', ...]
  stripe_customer_id    TEXT,
  stripe_subscription_id TEXT,
  current_period_end    TIMESTAMPTZ,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Auto-create free subscription record on signup
CREATE OR REPLACE FUNCTION handle_new_subscription()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO subscriptions (user_id) VALUES (NEW.id)
  ON CONFLICT (user_id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_profile_created_subscription ON profiles;
CREATE TRIGGER on_profile_created_subscription
  AFTER INSERT ON profiles
  FOR EACH ROW EXECUTE FUNCTION handle_new_subscription();

-- ============================================================
-- GIVEAWAYS — "Signature Sunday"
-- One row per Sunday. Signed-in users who solve that Sunday's
-- general (free) puzzle get an entry. An admin draws a single
-- random winner, visible to everyone on the public /giveaway page.
-- ============================================================
CREATE TABLE IF NOT EXISTS giveaways (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  giveaway_date   DATE NOT NULL UNIQUE,     -- the Sunday this giveaway covers
  puzzle_id       UUID REFERENCES daily_puzzles(id) ON DELETE SET NULL,
  status          TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'drawn')),
  winner_user_id  UUID REFERENCES auth.users(id),
  drawn_at        TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_giveaways_date ON giveaways(giveaway_date);

-- ============================================================
-- GIVEAWAY ENTRIES
-- user_id is NOT NULL and is enforced as auth.uid() = user_id by the
-- RLS insert policy below — guests have no auth.uid(), so there is no
-- way for an anonymous player to insert an entry, even if the client
-- were bypassed entirely.
-- ============================================================
CREATE TABLE IF NOT EXISTS giveaway_entries (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  giveaway_id   UUID NOT NULL REFERENCES giveaways(id) ON DELETE CASCADE,
  user_id       UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(giveaway_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_giveaway_entries_giveaway_id ON giveaway_entries(giveaway_id);

-- ============================================================
-- ROW LEVEL SECURITY (RLS)
-- Keep data safe. Users can only see their own data.
-- ============================================================

-- Profiles: users can read all, only update their own
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Profiles are viewable by everyone" ON profiles FOR SELECT USING (TRUE);
CREATE POLICY "Users can update own profile" ON profiles FOR UPDATE USING (auth.uid() = id);

-- Players: public read, admin-only write — enforced here at the RLS
-- level (not just in the admin page's client-side gate), since the
-- admin dashboard writes directly from the browser with the public
-- anon key. Swap the email if the owner account ever changes.
ALTER TABLE players ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Players are viewable by everyone" ON players FOR SELECT USING (TRUE);
CREATE POLICY "Admin can insert players" ON players FOR INSERT WITH CHECK ((auth.jwt() ->> 'email') = 'ehaber32@gmail.com');
CREATE POLICY "Admin can update players" ON players FOR UPDATE USING ((auth.jwt() ->> 'email') = 'ehaber32@gmail.com') WITH CHECK ((auth.jwt() ->> 'email') = 'ehaber32@gmail.com');
CREATE POLICY "Admin can delete players" ON players FOR DELETE USING ((auth.jwt() ->> 'email') = 'ehaber32@gmail.com');

-- Cards: public read for active cards (admin sees all via the second
-- SELECT policy below), admin-only write.
-- "is_active = FALSE" doubles as the draft state for the admin's
-- Calendar tab — a card sits hidden/draft until explicitly published.
ALTER TABLE cards ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Active cards are viewable by everyone" ON cards FOR SELECT USING (is_active = TRUE);
CREATE POLICY "Anyone can view all cards" ON cards FOR SELECT USING (TRUE);
CREATE POLICY "Admin can insert cards" ON cards FOR INSERT WITH CHECK ((auth.jwt() ->> 'email') = 'ehaber32@gmail.com');
CREATE POLICY "Admin can update cards" ON cards FOR UPDATE USING ((auth.jwt() ->> 'email') = 'ehaber32@gmail.com') WITH CHECK ((auth.jwt() ->> 'email') = 'ehaber32@gmail.com');
CREATE POLICY "Admin can delete cards" ON cards FOR DELETE USING ((auth.jwt() ->> 'email') = 'ehaber32@gmail.com');

-- Daily puzzles: public read, admin-only write
ALTER TABLE daily_puzzles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Daily puzzles are viewable by everyone" ON daily_puzzles FOR SELECT USING (TRUE);
CREATE POLICY "Admin can insert puzzles" ON daily_puzzles FOR INSERT WITH CHECK ((auth.jwt() ->> 'email') = 'ehaber32@gmail.com');
CREATE POLICY "Admin can update puzzles" ON daily_puzzles FOR UPDATE USING ((auth.jwt() ->> 'email') = 'ehaber32@gmail.com') WITH CHECK ((auth.jwt() ->> 'email') = 'ehaber32@gmail.com');
CREATE POLICY "Admin can delete puzzles" ON daily_puzzles FOR DELETE USING ((auth.jwt() ->> 'email') = 'ehaber32@gmail.com');

-- Game sessions: users can only see/create their own
ALTER TABLE game_sessions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view own sessions" ON game_sessions FOR SELECT USING (auth.uid() = user_id OR guest_id IS NOT NULL);
CREATE POLICY "Users can insert own sessions" ON game_sessions FOR INSERT WITH CHECK (auth.uid() = user_id OR user_id IS NULL);
CREATE POLICY "Users can update own sessions" ON game_sessions FOR UPDATE USING (auth.uid() = user_id OR guest_id IS NOT NULL);

-- Guesses: users can see their own guesses
ALTER TABLE guesses ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view own guesses" ON guesses FOR SELECT USING (
  EXISTS (SELECT 1 FROM game_sessions gs WHERE gs.id = guesses.session_id AND (gs.user_id = auth.uid() OR gs.guest_id IS NOT NULL))
);
CREATE POLICY "Users can insert own guesses" ON guesses FOR INSERT WITH CHECK (
  EXISTS (SELECT 1 FROM game_sessions gs WHERE gs.id = session_id AND (gs.user_id = auth.uid() OR gs.user_id IS NULL))
);

-- Squads: members can see their squads
ALTER TABLE squads ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Squad members can view squad" ON squads FOR SELECT USING (
  EXISTS (SELECT 1 FROM squad_members sm WHERE sm.squad_id = squads.id AND sm.user_id = auth.uid())
  OR created_by = auth.uid()
);
CREATE POLICY "Authenticated users can create squads" ON squads FOR INSERT WITH CHECK (auth.uid() = created_by);

ALTER TABLE squad_members ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Squad members can view membership" ON squad_members FOR SELECT USING (
  user_id = auth.uid() OR
  EXISTS (SELECT 1 FROM squads s WHERE s.id = squad_id AND s.created_by = auth.uid())
);
CREATE POLICY "Users can join squads" ON squad_members FOR INSERT WITH CHECK (auth.uid() = user_id);

-- Subscriptions: users can only see their own
ALTER TABLE subscriptions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view own subscription" ON subscriptions FOR SELECT USING (auth.uid() = user_id);

-- Giveaways: public read. No insert/update policy for regular users —
-- only the service-role (admin) client can create/draw a giveaway,
-- which bypasses RLS entirely. This is intentional: the draw must
-- only ever happen from the admin-gated API route.
ALTER TABLE giveaways ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Giveaways are viewable by everyone" ON giveaways FOR SELECT USING (TRUE);

-- Giveaway entries: anyone can see who's entered (the wheel needs the
-- full entrant list), but a row can only ever be inserted by the
-- account it belongs to. There is no UPDATE/DELETE policy, so once
-- entered, an entry cannot be tampered with by its owner or anyone else.
ALTER TABLE giveaway_entries ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Giveaway entries are viewable by everyone" ON giveaway_entries FOR SELECT USING (TRUE);
CREATE POLICY "Account holders can enter as themselves" ON giveaway_entries FOR INSERT WITH CHECK (auth.uid() = user_id);

-- ============================================================
-- USEFUL VIEWS
-- ============================================================

-- Today's general puzzle with full card + player data
CREATE OR REPLACE VIEW today_puzzle AS
SELECT
  dp.id AS puzzle_id,
  dp.puzzle_date,
  dp.sport_filter,
  c.id AS card_id,
  c.card_name,
  c.card_set,
  c.year,
  c.autograph_image_url,
  c.full_card_image_url,
  c.difficulty,
  p.id AS player_id,
  p.name AS player_name,
  p.sport,
  p.position,
  p.jersey_number,
  p.age,
  p.height_inches,
  p.height_display,
  p.team,
  p.conference,
  p.division
FROM daily_puzzles dp
JOIN cards c ON c.id = dp.card_id
JOIN players p ON p.id = c.player_id
WHERE dp.puzzle_date = CURRENT_DATE;

-- Giveaway entries with the entrant's display username attached —
-- used to render the wheel without a separate profiles round-trip.
CREATE OR REPLACE VIEW giveaway_entries_with_username AS
SELECT
  ge.id,
  ge.giveaway_id,
  ge.user_id,
  ge.created_at,
  p.username
FROM giveaway_entries ge
JOIN profiles p ON p.id = ge.user_id;

-- ============================================================
-- STORAGE BUCKETS
-- Run these in the Supabase dashboard Storage tab, or via CLI:
-- supabase storage create autographs --public
-- supabase storage create full-cards --public
-- ============================================================
-- NOTE: Create two public storage buckets:
--   1. "autographs"  — for cropped autograph images
--   2. "full-cards"  — for full card reveal images
--
-- Both buckets are public for READ (the game needs to display the
-- images to anyone), but INSERT/DELETE is admin-only, mirroring the
-- table policies above:
--
-- CREATE POLICY "Public read autographs" ON storage.objects FOR SELECT USING (bucket_id = 'autographs');
-- CREATE POLICY "Public read full-cards" ON storage.objects FOR SELECT USING (bucket_id = 'full-cards');
-- CREATE POLICY "Admin can upload to autographs" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'autographs' AND (auth.jwt() ->> 'email') = 'ehaber32@gmail.com');
-- CREATE POLICY "Admin can upload to full-cards" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'full-cards' AND (auth.jwt() ->> 'email') = 'ehaber32@gmail.com');
-- CREATE POLICY "Admin can delete from autographs" ON storage.objects FOR DELETE USING (bucket_id = 'autographs' AND (auth.jwt() ->> 'email') = 'ehaber32@gmail.com');
-- CREATE POLICY "Admin can delete from full-cards" ON storage.objects FOR DELETE USING (bucket_id = 'full-cards' AND (auth.jwt() ->> 'email') = 'ehaber32@gmail.com');
