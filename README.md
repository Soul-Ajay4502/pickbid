# 🏏 Pickbid — Cricket Auction & League Management Platform

**Run cricket leagues like a pro.** Pickbid is a cricket auction and league management platform for organizing player auctions, teams, squads, fixtures, results and tournaments.

Pickbid is a full-stack [Next.js](https://nextjs.org) app for organisers of local and amateur cricket leagues. Create a league, build broadcast-quality player cards, run a live auction that spectators can follow from any browser, record match results, and export squad sheets — all without anyone needing to install an app.

> **Website:** https://www.pickbid.online

---

## Features

| Area | What it does |
| --- | --- |
| 🎴 **Player cards** | Upload a photo, add stats and ratings, and get gorgeous cards rendered from 12 colour templates. |
| 🔨 **Live auctions** | Put players under the hammer in a real-time bidding room. League-wide minimum/maximum squads reserve purse only for the minimum; extra players can be bought up to the maximum. |
| 📺 **Watch mode** | Broadcast a public link so fans mirror every bid and reveal live — no sign-in required. Optional gavel sound on every sale. |
| 🏆 **Leaderboard** | Standings that recompute the moment a match result lands. |
| 🏅 **Badges & streaks** | A private trophy cabinet of bronze, silver and gold badges for playing, getting bought, winning and organizing, plus a weekly streak. |
| 📊 **Analytics** | Squad spend, balance and value at a glance. |
| 👥 **Teams & officials** | Manage rosters, owners and non-playing team officials (coach, manager) with budget tracking. |
| 🗓️ **Matches** | Generate fixtures — full round robin, a set number of matches per team, a total, or custom per-team ranges — preview them, download them as a PNG poster in thirteen templates, then record scores and winners. |
| 🏏 **Live scoring** | Score a match ball by ball from a phone — extras, every mode of dismissal, free hits, retirements, late arrivals, rain revisions and super overs — and works offline. A public match centre shows the live score, scorecard, commentary and overs; the result lands on the points table with net run rate, and batting, bowling and fielding boards build themselves. |
| 📄 **Export & share** | One-tap PDF squad sheets, in-app previews of squad posters with regional-language names, and WhatsApp sharing for cards, results and links. Downloading a poster is optional. |
| 🌍 **Discover** | A public directory of leagues that opt in. |
| 🌓 **Polish** | Installable PWA, light/dark themes, Google sign-in, full SEO/OG image support. |

## Tech stack

- **Framework** — Next.js 16 (App Router, React 19, TypeScript)
- **Styling** — Tailwind CSS v4, `tw-animate-css`, shadcn/ui + Base UI primitives, Motion, Lucide icons
- **Auth** — NextAuth v5 (Auth.js) with Google as the sole provider
- **Database** — PostgreSQL ([Neon](https://neon.tech)) via **Sequelize**; `sequelize-cli` for migrations
- **Media** — Cloudinary for image upload/transforms
- **Messaging** — WhatsApp Cloud API for card/result broadcasts
- **PDF** — `jspdf` + `html2canvas-pro`
- **Hosting** — Vercel (Analytics + Speed Insights)

## Getting started

### Prerequisites

- Node.js 20+
- A PostgreSQL database (a free [Neon](https://neon.tech) project works well)
- Google OAuth credentials, and Cloudinary credentials for image upload

### Setup

```bash
# 1. Install dependencies
npm install

# 2. Create your environment file (see variables below)
cp .env.example .env.local   # then fill in the values

# 3. Start the dev server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | ✅ | Postgres connection string (SSL required). |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | ✅ | Google OAuth for sign-in. |
| `AUTH_SECRET` | ✅ | NextAuth session encryption secret. |
| `CLOUDINARY_CLOUD_NAME` / `CLOUDINARY_API_KEY` / `CLOUDINARY_API_SECRET` | ✅ | Image uploads and transforms. |
| `NEXT_PUBLIC_SITE_URL` | – | Canonical site URL — `https://www.pickbid.online` in production, and the fallback when unset. Never point it at the bare `pickbid.online` or a `vercel.app` host: both redirect, and a canonical that redirects is a mixed signal to Google. Inlined at build time, so changing it needs a redeploy. |
| `WHATSAPPAPIKEY` / `WHATSAPPAPIURL` / `FROM_NUMBER` | – | WhatsApp Cloud API broadcasts. |
| `WHATSAPP_TEMPLATE_NAME` / `WHATSAPP_TEMPLATE_LANG` | – | WhatsApp message template config. |
| `GOOGLE_SITE_VERIFICATION` | – | Google Search Console verification tag. |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | – | Credentials for the owner console at `/admin`. The account exists only in env — there is no admin row, flag or migration — so leaving these unset simply disables the console. Use a long random password: it is the only thing guarding platform-wide controls. |
| `MIGRATE_ADMIN_EMAIL` | – | Gate for the one-off Redis→Postgres import endpoint. |
| `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` | – | Source for the legacy Redis import only. |
| `RATE_LIMIT_REDIS_REST_URL` / `RATE_LIMIT_REDIS_REST_TOKEN` | – | Upstash Redis for the request limits on uploads, self-registration and admin login ([rateLimit.ts](src/lib/rateLimit.ts)). Unset, each server instance counts in memory, which only blunts a burst. |

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the development server. |
| `npm run build` | Production build. |
| `npm run start` | Serve the production build. |
| `npm run lint` | Run ESLint. |
| `npm test` | Auction-rule, PDF text-fitting, fixture and scoring engine unit tests (Node's built-in runner, compiled with `tsc`). |

On **Teams**, use **Preview Posters** to browse every team's poster, or the eye
button on a team to preview just that squad. The league's export menu also offers
**Preview Squad Posters**. Previewing never downloads a file; **Download PDF**
exports the displayed poster. Preview and PDF use the same approximately 300-DPI
image. Run [scripts/check-squad-preview.js](scripts/check-squad-preview.js) in the
browser console on a Teams screen for a preview/navigation/no-download check.

## Project structure

```
src/
├── app/                       # App Router — pages + API routes
│   ├── api/                   # Route handlers
│   │   ├── auth/[...nextauth] # NextAuth handlers
│   │   ├── leagues/           # League CRUD, players, teams, officials,
│   │   │                      #   matches, auction live/reset, clone, join, public
│   │   ├── profile/           # User profile
│   │   ├── upload/            # Cloudinary image upload
│   │   └── migrate/           # One-off Redis→Postgres import (admin-gated)
│   ├── leagues/[id]/          # Squad, auction, watch, leaderboard, analytics,
│   │                          #   matches, teams, players (new/edit), clone
│   ├── leagues/discover/      # Public league directory
│   ├── leagues/new/           # Create a league
│   ├── profile/               # Player profile page
│   └── (layout, manifest, sitemap, robots, OG/twitter images, icons)
├── components/                # PlayerCard, PlayerForm, NavBar, landing, ui/ (shadcn)
├── lib/                       # db, models, types, templates, store, seo,
│                              #   cloudinary, whatsapp, squadPdf, utils
└── types/                     # next-auth type augmentation
config/                        # Sequelize CLI database config
migrations/                    # Sequelize migrations
scripts/                       # favicon gen, redis import, migrate helpers
data/                          # Seed JSON (leagues, players)
```

## Data model

PostgreSQL tables (see [src/lib/models.ts](src/lib/models.ts)):

- **users** — Google-authenticated accounts and their default player profile.
- **leagues** — a tournament; owned by a creator, optionally public with a join code. Every league has a unique `slug`, its Tournament Hub address (`/tournaments/{slug}`), plus optional hub details — short name, season, description, venue, dates, auction time, overs, ball type, cover image and the hub sections organizers switched off.
- **teams** — squads within a league, each with a budget, colour and max size.
- **players** — cards within a league; carry batting/bowling type, role, stats, and auction state (team, sold price, icon/unsold flags).
- **team_officials** — non-playing members (coach, manager, owner).
- **matches** — fixtures with scores and a winner, and an optional `stage` (semi-final, final, …). Staged matches are knockouts: they stay out of the points table, and a decided final crowns the Tournament Hub's champion.
- **match_scorecards** — one per match scored ball by ball: the match setup (rules, playing squads, toss) and the ordered event log the scoring engine in [src/lib/scoring](src/lib/scoring/index.ts) replays into the score. A `version` column guards concurrent scorers; `summary` and `player_lines` are caches derived on every save for match lists, NRR and league stats.
- **auction_live** — one ephemeral JSON blob per league holding live auction state, written by the creator and polled by spectators.
- **league_ledgers** — optional markdown income & expense sheet, at most one per league. Organizers write it and publish it explicitly; see the visibility rule below.
- **user_badges** — one row per badge tier an account has earned (`user_id, badge_id, tier` is the primary key). Badge definitions live in code, in [src/lib/badges.ts](src/lib/badges.ts), not in a table.
- **user_streaks** — running totals for each streak kind per account (just `weekly` today), with the last 52 weeks packed into a bitmask.

Participation certificates need no table of their own: `leagues.certificates_released_at` is null until an organizer releases them, and the certificate itself is rendered on demand from the player's card.

### Badges and streaks

Badges are **derived, not event-sourced**. Nothing in the auction, match or card code awards them: when a signed-in user opens the app (a throttled `POST /api/rewards/check-in`) or their `/rewards` page, one query counts their cards, buys, wins and leagues, and every tier those numbers reach is inserted with `ON CONFLICT DO NOTHING`. The rows that come back from that insert are the ones to celebrate, so each unlock is shown exactly once, and accounts that predate the feature are backfilled on their first visit. Earned badges are never revoked. The weekly streak is a single upsert per visit; weeks run Monday to Sunday, India time.

### Certificate release

Players download a participation certificate from **their own profile**, but only after an organizer clicks **Release Certificates** on the league. That sets `certificates_released_at`, which doubles as the issue date printed on every certificate for that league; withdrawing clears it and the downloads disappear again. The PNG at `/leagues/[id]/certificate/[playerId]` is served only to the player whose card it is or to an organizer of that league — everyone else, and any unreleased league, gets a 404.

### Ledger visibility

The ledger (`/leagues/[id]/ledger`) is the one feature gated on league **membership** rather than `isPublic`: organizers read and write it including unpublished drafts, players with a card in the league read it only once published, and everyone else gets a 403 — even on a public league, since a league's accounts aren't spectator material. `isLeagueMember` in [src/lib/store.ts](src/lib/store.ts) is that check. A league with no ledger is the normal case, so the API answers "nothing here" with `200 exists:false` rather than a 404, identically whether or not a draft exists.

### Auth model

Sign-in is Google-only via NextAuth. **Player and upload APIs do not require a session** — anonymous players create cards using a per-card `creatorToken`, so anyone with a league's join link can add their own card. Don't add session gating to those routes.

### Minimum and extended squads

Organizers set **Manage → Squad Limits** once for the whole league: minimum
11 or more, maximum at least the minimum and at most 100. Existing leagues keep
their per-team exact sizes until this setting is saved. A clone inherits it.
The maximum cannot drop below any team's current player count.

For the next purchase, reserve `max(0, minimum − current squad − 1) × basePrice`.
After reaching the minimum, a team may spend its remaining purse on extra players
until the maximum. Auction purchases still meet the base-price floor; icons count
towards the squad and existing price-reduction/free-signing allowances remain.

New match setups in these leagues select available players only from their own
team's squad. Eleven are selected initially; organizers can change the lineup
before scoring, leaving other members on the bench. Playing-lineup sizes remain
under the scoring engine's existing 2–25 limits, independent of auction sizes.
Late arrivals must also belong to that team. No auction ownership or price is
changed. Existing scorecards retain their recorded roster policy and history.

Apply `npm run db:migrate` before running the updated app.

## Deployment

Deployed to **Vercel**. The production deploy is pushed from the working tree via the Vercel CLI (not auto-deployed from git), so environment-variable changes require a redeploy to take effect.

Releases are automated with [release-please](https://github.com/googleapis/release-please) (see [.github/workflows/release-please.yml](.github/workflows/release-please.yml)); use Conventional Commit messages.

---

## Note for AI agents

This project pins **Next.js 16**, which has breaking changes relative to older training data. Before writing code, read the relevant guide in `node_modules/next/dist/docs/` and heed deprecation notices. See [AGENTS.md](AGENTS.md) and [llms.txt](llms.txt).
