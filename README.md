# Autographverse

A daily autograph guessing game for sports card collectors. Each day, users are shown a cropped autograph from a real trading card and must identify the player using Wordle-style feedback across sport, position, team, age, height, and more.

---

## What It Does

- Daily puzzle: one autograph per day, 6 guesses
- Wordle-style feedback tiles with ↑/↓ arrows for numeric categories
- Full card reveal on win or loss
- Guest play (no account needed) with localStorage stats
- Accounts: email/password signup, streak and history saved to Supabase
- Admin dashboard: add cards, upload images, schedule daily puzzles, auto-populate player stats from TheSportsDB
- Squads: private leaderboards for friend groups (Premium)
- Sport-specific modes coming with Stripe integration

---

## Tech Stack

| Layer | Tool |
|-------|------|
| Framework | Next.js 15 (App Router) |
| Language | TypeScript |
| Styling | Tailwind CSS |
| Database & Auth | Supabase |
| Image Storage | Supabase Storage |
| Payments | Stripe (placeholder) |
| Player data API | TheSportsDB (free) |

---

## Quick Start

### 1. Clone and install

```bash
git clone <your-repo-url>
cd autographverse
npm install
```

### 2. Set up environment variables

```bash
cp .env.example .env.local
```

Fill in `.env.local`:

```
NEXT_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
ADMIN_EMAILS=youremail@example.com,jackemail@example.com
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

### 3. Set up Supabase

1. Go to [supabase.com](https://supabase.com) → New Project
2. Copy your **Project URL** and **anon key** from Settings → API
3. Go to **SQL Editor** → paste the entire contents of `supabase/schema.sql` → Run
4. Go to **Storage** → Create two **public** buckets:
   - `autographs` — for cropped autograph images
   - `full-cards` — for full card reveal images
5. In **Authentication** → Settings:
   - Enable Email provider
   - Set Site URL to `http://localhost:3000` (dev) or your domain (prod)

### 4. Run locally

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

---

## Admin Setup

Your admin emails are controlled by the `ADMIN_EMAILS` env variable (comma-separated).

1. Sign up at `/auth/signup` using one of those emails
2. Navigate to `/admin`
3. Use the **Add Card** tab to add your first card:
   - Type the player name → stats auto-populate from TheSportsDB
   - Upload the cropped autograph screenshot
   - Upload the full card screenshot (optional, shown on game over)
   - Set difficulty (1–5), card set, year
4. Use the **Schedule** tab to assign a card to today's date
5. Go to `/play` to test the game

---

## Required Environment Variables

| Variable | Description |
|----------|-------------|
| `NEXT_PUBLIC_SUPABASE_URL` | Your Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anonymous/public key |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase service role key (server only) |
| `ADMIN_EMAILS` | Comma-separated emails with admin access |
| `NEXT_PUBLIC_APP_URL` | Your app's base URL |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | Stripe public key (placeholder for now) |
| `STRIPE_SECRET_KEY` | Stripe secret key (placeholder for now) |

---

## Project Structure

```
src/
├── app/
│   ├── page.tsx              # Home page
│   ├── play/page.tsx         # Daily game
│   ├── stats/page.tsx        # User stats
│   ├── upgrade/page.tsx      # Premium page
│   ├── admin/page.tsx        # Admin dashboard
│   ├── auth/
│   │   ├── login/page.tsx
│   │   └── signup/page.tsx
│   ├── squad/
│   │   ├── create/page.tsx
│   │   └── [id]/page.tsx
│   └── api/
│       ├── daily-puzzle/     # GET today's puzzle
│       ├── guess/            # POST a guess
│       └── player-lookup/    # GET player search
├── components/
│   ├── game/                 # AutographDisplay, GuessInput, GuessRow, ResultModal
│   └── layout/               # Header, Footer
├── lib/
│   ├── supabase/             # client.ts, server.ts
│   ├── game/compareGuess.ts  # Core comparison logic
│   └── api/sportsdb.ts       # TheSportsDB integration
└── types/index.ts            # All TypeScript types
```

---

## How the Game Works (Technical)

1. `/api/daily-puzzle` returns today's puzzle ID and autograph image URL — **not the player identity**
2. User searches for a player via `/api/player-lookup` (searches local DB + TheSportsDB)
3. User submits a guess to `/api/guess` — the server looks up both players and runs `compareGuess()`, returning tile feedback
4. The correct player's identity is never sent to the client until the game ends
5. Stats are saved to `localStorage` for guests, and to Supabase `game_sessions` + `guesses` for logged-in users

---

## Connecting Stripe (When Ready)

1. Create a Stripe account at [stripe.com](https://stripe.com)
2. Add your keys to `.env.local`
3. Create a Product in Stripe dashboard → $4.99/month
4. Replace the placeholder button in `/upgrade/page.tsx` with a real Stripe checkout
5. Set up a webhook to update the `subscriptions` table when payment succeeds/fails
6. Add a check in the sport-mode pages: `if (!user.is_premium) redirect('/upgrade')`

---

## Supabase Storage Setup

In the Supabase dashboard → Storage → Policies, make sure both buckets allow public reads:

```sql
-- Allow public read on autographs bucket
CREATE POLICY "Public read autographs" ON storage.objects
  FOR SELECT USING (bucket_id = 'autographs');

-- Allow authenticated admin uploads
CREATE POLICY "Admin upload autographs" ON storage.objects
  FOR INSERT WITH CHECK (auth.role() = 'authenticated' AND bucket_id = 'autographs');
```

---

## Future Feature Ideas

- **Yellow/partial tiles** — e.g. same conference but different division
- **Pokémon/TCG mode** — guess the set or artist from a card artwork crop
- **Weekly recap** — email digest of your week's performance
- **Difficulty modes** — Easy shows sport, Hard shows nothing extra
- **Card of the Year** — end-of-year awards bracket
- **Player of the Day hints** — unlock a hint after 3 wrong guesses (costs a premium token)
- **Native mobile app** — React Native reusing the game logic
- **API for 3rd-party integrations** — let Discord bots run the game in servers
- **AI autograph recognition** — automatically crop signatures from full card images
- **Public leaderboards** — daily/weekly top players by guess efficiency

---

## FAQ

**Q: Can I use card images from eBay / Goldin / Instagram?**  
A: For a non-commercial fan game, displaying transformative crops for educational/entertainment purposes is generally considered fair use. When you add monetization, consult a lawyer and consider reaching out to card manufacturers for a licensing arrangement.

**Q: Why do some player stats need manual editing after TheSportsDB auto-fill?**  
A: TheSportsDB has good coverage but sometimes has outdated teams or missing conference/division data. The admin form lets you review and correct before saving.

**Q: How do I add players who aren't on TheSportsDB?**  
A: Fill in the admin form manually — the TheSportsDB lookup is just a convenience. All fields can be typed in directly.
