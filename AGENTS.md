<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Pickbid

Cricket auction & league management app: organizers create a league, players add
their own cards, the organizer runs a live auction that spectators follow from a
public link, and results feed a leaderboard. Next.js 16 (App Router) + React 19 +
TypeScript, Postgres (Neon) via Sequelize, deployed on Vercel.

[README.md](README.md) covers setup, env vars and the data model.
[llms.txt](llms.txt) is the file-by-file codebase map — read it before hunting
for where something lives.

## Commands

```bash
npm run dev            # dev server
npm run build          # production build — the only real typecheck (tsc has noEmit)
npm run lint           # eslint
npm test               # auction rules + PDF text + fixture + scoring tests (node:test, compiled by tsc)
npm run db:migrate     # apply sequelize migrations
npm run db:status      # show migration state
```

Unit tests cover auction rules, PDF text fitting, fixtures and scoring (`npm test`); verify
everything else with `npm run build` plus the dev server.

## Next.js 16 specifics that bite

- **`middleware.ts` is now `proxy.ts`** — the file is [src/proxy.ts](src/proxy.ts)
  and exports `proxy()`, not `middleware()`.
- **Route params are Promises.** Every handler and page takes
  `{ params }: { params: Promise<{ id: string }> }` and must `await params`.
  Match the existing signature; don't destructure `params.id` directly.
- **Sequelize/`pg` are external packages** (`serverExternalPackages` in
  [next.config.ts](next.config.ts)) because Sequelize's dialect loader uses
  dynamic `require()`. Never import `@/lib/store`, `@/lib/models` or `@/lib/db`
  from a client component or from `proxy.ts`.

## Architecture rules

**All database access goes through [src/lib/store.ts](src/lib/store.ts).** Route
handlers import named functions from it and never touch `models.ts` directly —
the sole exception is the one-off admin import at
[src/app/api/migrate/route.ts](src/app/api/migrate/route.ts). `store.ts` also
owns the row→domain-type mappers (`toLeague`, `toPlayer`, …) so API responses
never leak raw Sequelize rows.

**Authorization has three distinct tiers** — pick the right one:

| Tier | Helper | Used for |
| --- | --- | --- |
| Creator only | `requireLeagueCreator` ([leagueAuth.ts](src/lib/leagueAuth.ts)) | Deleting the league, managing co-organizers |
| Creator or co-organizer | `requireLeagueManager` | All other management endpoints |
| League member | `isLeagueMember` ([store.ts](src/lib/store.ts)) | Ledger reads |

Manager status is re-checked on *every* request so revoking a co-organizer takes
effect immediately.

**The platform owner is a fourth tier that sits above the other three.**
`requireAdmin` ([adminAuth.ts](src/lib/adminAuth.ts)) gates `/admin` and
`api/admin/*`, and it has nothing to do with Auth.js: the owner is not a row in
`users`, there is no admin flag, migration or seed, and a normal Google session
never satisfies it. The single credential pair lives in `ADMIN_EMAIL` /
`ADMIN_PASSWORD`, and a successful login mints a signed HMAC cookie that is the
only thing the admin APIs trust.

The owner session also satisfies `requireLeagueManager`, so the owner can open
any league's management pages and see them in full — `resolve()` in
`leagueAuth.ts` reports `userId` as that league's `creatorId` plus
`isPlatformAdmin: true`. It deliberately does **not** satisfy
`requireLeagueCreator`: deleting a league or reassigning co-organizers stays with
the real creator, and the console has its own delete at
`api/admin/leagues/[id]`. When you add a management endpoint, gate it on
`requireLeagueManager` and the owner is handled for free; when you add a *read*
path that checks `canManageLeague` inline, `await isAdmin()` alongside it (see
the league and ledger GETs) or the owner sees the stranger's view.

The console installs as its **own PWA** beside the main app: `/admin` pages
link `/admin.webmanifest` (manifest `id` and scope `/admin`) and the gold
`/admin-icon` in place of the site's manifest and icons
([consoleApp.ts](src/lib/consoleApp.ts)). Both files live *outside* `/admin/`
on purpose — the proxy bounces every cookieless `/admin/*` request to the
login page, and browsers fetch manifests without cookies — so don't move them
under it.

Never reuse an admin store function (`getAdminOverview`, `getAdminLeagues`,
`getAdminUsers`, `getAdminActivity`, `getAdminUserActivity`) in a user-facing route: they cross every
league boundary and return creator emails, contact numbers and private leagues
platform-wide.

The console never loads a whole table. `api/admin/overview` is aggregates only;
the league, user and activity lists are paginated **in SQL** by
`api/admin/{leagues,users,activity}` (`?page&size&q&filter&sort`, `export=1`
for CSV), and each page's rollups are grouped over that page's ids alone.
Filters and sorts are whitelisted names (`ADMIN_*_FILTERS` / `_SORTS` in
[types.ts](src/lib/types.ts)) mapped to fixed SQL fragments in `store.ts`; add
a new one in both places, and never interpolate request text into those
queries — search reaches them only as the bound `:q`.

**Player and upload APIs are deliberately anonymous.** Players create cards with
a per-card `creatorToken`, so anyone holding a join link can add a card without
signing in. Do not add session gating to
[api/leagues/[id]/players](src/app/api/leagues/[id]/players/route.ts) or
[api/upload](src/app/api/upload/route.ts). Both are limited per IP instead
(`withinRateLimit`, [rateLimit.ts](src/lib/rateLimit.ts); an IPv6 caller counts
as its /64), and anonymous registration is also capped per league; organizers
adding cards are exempt from both.

**A `creatorToken` never leaves the browser that made it.** It is the only
thing an anonymous card holder needs to edit or delete a card, and rosters go to
everyone in the league and the `/watch` crowd. So `toPlayer` maps only its
SHA-256, `creatorTokenHash` (`cardTokenHash` in store.ts), and a browser
recognises its own cards by hashing the tokens it kept (`hashCardToken` in
utils.ts). Never put the raw token on `Player` or any response, or in a URL —
the card GET and DELETE take it as an `X-Card-Token` header, since URLs land in
request logs. The POST requires 32+ characters (clients send a random UUID),
because the hash is public and a short token could be guessed from it. The player PUT
re-checks a card holder's fields with `playerFieldsError`
([playerFields.ts](src/lib/playerFields.ts)), the same rules the POST applies.

**A card can't be created without a photo.** The players POST refuses an empty
`photo` for everyone — a player joining and an organizer adding on someone's
behalf alike; unlike the ID and receipt requirements there is no on-behalf-of
exemption. `PlayerForm`'s `requirePhoto` (set only by the registration form)
says so before the upload, and the one-tap Join and *Add from Accounts* check
the profile photo they would copy. The spreadsheet import is the deliberate
exception — a sheet can't carry photos, and it has its own endpoint. Editing a
card is not held to it either.

**A card's auction result is the organizers' to write, even though the card is
not.** The player PUT answers to the anonymous `creatorToken` for a card's own
details, but `teamId`, `soldPrice`, `isUnsold`, `isIcon` and `preAssignedRole` are
dropped unless the caller can manage the league — add any new auction field to
`AUCTION_FIELDS` in that handler. `isIcon` marks every *pre-assigned* player
(on a team before the auction), and `preAssignedRole` only labels one: null for
an icon, `OWNER_ROLE` for an owner who also plays, or a custom role the
organizer typed (24 characters at most). The PUT normalizes it with
`normalizePreAssignedRole`, refuses it on a player who isn't pre-assigned and
clears it with `isIcon`; every pool and reset rule reads `isIcon` alone, so
never test the role in one — show it through `preAssignedLabel` (utils.ts).
The same PUT serves the live sale and the
post-auction corrections on the team page, so both go through
`assignPlayerToTeam`'s squad-size and purse checks; it WhatsApps the player only
when their team actually changes, so a price correction never re-announces a sale.

**The reserve-per-slot rule has one formula and the server is its authority.**
A team must keep the base price back for slots needed to reach its minimum:
`maxBid = balance − max(0, minPlayers − squadSize − 1) × basePrice`. That
arithmetic lives only in `auctionLimits`
([auctionRules.ts](src/lib/auctionRules.ts)) — the auction screen, the `/watch`
broadcast, the team page's dialogs and `assignPlayerToTeam` all call it, so a
"Max" on screen is always the limit the server enforces; never re-derive it
inline. The base price is `leagues.basePrice` (null = rule off), set in the
auction lobby — not localStorage, which made each device compute its own
limit. Two allowances are deliberate: a card with no price (a pre-assigned
icon) is exempt, and lowering the price of a player already in the squad always
passes, so a team that is already short can be corrected. The base-price
*floor* is enforced only for `source: 'auction'`; the team page keeps its free
signings.

`leagues.minSquadSize` / `maxSquadSize` are league-wide, set under *Manage →
Squad Limits* (`11 ≤ minimum ≤ maximum ≤ 100`). Both null preserves each
legacy team's exact `maxPlayers`. `getTeams` maps effective `minPlayers` and
`maxPlayers`; callers must not read the raw team's maximum as the shared rule.
Settings cannot lower maximum below a roster's current size. Signings hold a
shared league lock before the team's update lock; settings take the league's
update lock, so concurrent sales cannot cross a new maximum.
After minimum is reached, remaining purse buys extras until maximum.

New match setups in these leagues carry a server-stamped `setup.squadOnly`.
The setup and late-arrival APIs validate every new selection against that team's
cards via `teamSquadPlayer`; no guests or borrowed cards. Existing scorecards
keep their policy and event history. Match lineups remain independent of auction
sizes (the scoring engine's 2–25 limit); selecting a bench member changes no
auction result.

**Every write to an auction result is logged, and the log is append-only.**
The player PUT and the reset route add a row to `auction_changes` whenever a
card's team, price or unsold flag actually changes — in `after()`, inside a
try/catch, so a sale can never fail or slow down because of its log line. The
client says where the write came from with `source` (`auction`, `correction`,
`setup`); send it from any new screen that writes these fields. Rows keep the
player, team and organizer *names* as they were, not ids to join, so the log
stays readable after any of them is deleted. Never update or delete a row, and
never serve the log outside `requireLeagueManager` — it names who did what.

**What an account does is logged in `user_activity`; that it was here is
`user_active_days`.** The first is an append-only line per action, the second one
row per account per India-time day, and DAU/WAU/MAU count only the second —
most active people just look around, which logs nothing. A new write endpoint
logs itself once it has succeeded, through
[activityLog.ts](src/lib/activityLog.ts): `logLeagueActivity(access, …)` with the
auth gate's result, which skips the owner console (it reports the league's
*creator* as `userId`, who did nothing), or `logActivity(userId, …)`, which
ignores anonymous callers. Both run in `after()` and swallow their own failure.
Actions are the keys of `ACTIVITY_ACTIONS` ([activity.ts](src/lib/activity.ts));
they are stored, so never rename one. Don't log a high-frequency write line by
line — each ball scored only calls `trackVisit`. Only the owner console reads the
log today, but it is built for a "my activity" screen over the same rows (index
on `user_id, id`), so never put anything in a row its own user may not see.
Visits ride on the rewards check-in, so `/watch` crowds aren't counted.
`auction_changes` stays the authority on what happened to a card.

**A likely duplicate card is held back, not refused.** The players POST answers
409 with `duplicate: 'phone' | 'name'` when the new card matches one already in
the league, and creates it only when the request is repeated with
`confirmDuplicate: true`. It is a warning to confirm because namesakes and
shared family phones are real. Any new caller of that POST must handle the 409
— see the registration form's confirm dialog. The existing card's name is given
to organizers only on a phone match.

**Player documents are organizer-only, and the two live in different places.**
The *identity proof* is on the user (`users.idProofType` / `users.idProofUrl`):
uploaded once from `/profile`, reused by every league they join. The *entry-fee
receipt* is on the card (`players.paymentProofUrl`), because a fee is paid to
one specific league and proves nothing about another. Both surface on one
screen, [leagues/[id]/identity](src/app/leagues/[id]/identity/page.tsx), backed
by an endpoint gated on `requireLeagueManager` and marked `private, no-store`.
There is deliberately no member-readable variant — unlike the ledger, nothing
here is ever shared with players or spectators. **Never put `idProofUrl` or
`paymentProofUrl` on a player card, poster, PDF or any spectator surface**;
`PlayerCard` renders on the public `/watch` screen, so anything added to it is
world-readable.

**An account can opt out of organizers' account search.**
`users.profilePublic` (default true, the switch on `/profile`, saved by
`PATCH api/profile`) is filtered in `searchUserCandidatesForLeague`, the one
query behind *Add from Accounts* and the Add Player picker — so a new account
search for players must read it too. It hides the account from *search* only:
joining a league yourself, and an organizer typing the email into the Add
Player form, still work.

**Deleting an account deletes the leagues it created, but not its cards in
other leagues.** `deleteAccount` (store.ts) leans on the `users` foreign keys:
leagues, co-organizer seats, badges and activity cascade; cards and ledger edits
elsewhere fall back to `SET NULL`, because they are those leagues' records. Its
support and updates conversations are deleted explicitly, or the platform's
membership would keep them in the owner's inbox. A new table pointing at
`users` must choose between those on purpose, and any image it holds goes into
`deleteAccount`'s cleanup list. Sessions are JWTs, so a device that is still
signed in keeps a deleted id until it signs out.

**An account's ID proof reaches a league only through a card its owner
registered.** Organizers can link a card to any account (by email, the sheet
import, *Add from Accounts*), so linking alone must not show them that
account's government ID. `players.idProofShared` is set by the players POST
only when the card's account is the signed-in caller, and
`getLeagueDocuments` reads `users.idProofUrl` for those cards alone. A clone
copies the flag, which is safe because cloning is organizer-only.

`paymentProofUrl` rides on `Player`, so every handler returning players to a
non-manager must blank it exactly like `contactNumber`. Use
`stripOrganizerFields` ([utils.ts](src/lib/utils.ts)) rather than spreading the
nulls by hand — it is what keeps the four call sites (the players GET, the
single-player GET, `getLeagueView` and the live-auction broadcast) from drifting
apart when a fifth private field appears.

**The signed-in league page is server-rendered with its data.**
[leagues/[id]/page.tsx](src/app/leagues/[id]/page.tsx) builds the workspace
payload with `getLeagueView` ([leagueView.ts](src/lib/leagueView.ts)) and hands
it to `LeagueWorkspace`, so the cards are in the HTML instead of arriving after
hydration and a second round trip. The league GET calls the same function for
the page's later reloads — it is the one place the workspace's visibility rules
(roster trimming, organizer-only fields, co-organizer emails) live, so change
them there and both paths follow. Anything only the browser knows (card tokens
in localStorage) must wait until after hydration, or the server and client HTML
disagree.

`leagues.idProofRequired` and `leagues.paymentProofRequired` are both opt-in and
default to false, so leagues predating the feature are unaffected. When either
is on, *self-registration* through
[api/leagues/[id]/players](src/app/api/leagues/[id]/players/route.ts) is held to
it — the one sanctioned exception to the anonymous-player rule below, and only
for leagues whose organizer asked for it. Organizers adding cards on someone's
behalf are deliberately *not* held to either; the register shows the gaps so
they can chase them. A clone inherits both requirements but never the receipts:
a new season has its own fee.

An organizer *joining as a player* is neither case, and the POST can't tell
that request from an on-behalf-of one — so the registration form is the gate.
`/leagues/[id]/players/new` reads its mode from `?self=1`, not from
`canManage`: with the flag (where the league page's **Join League** button
sends everyone) it prefills from the visitor's profile and holds them to both
requirements whoever they are; without it, it is the organizer's blank
add-someone-else form, exempt exactly like the API. Don't collapse those two
modes back onto `canManage` — organizers play in their own leagues, so "can
manage this league" is a different question from "whose card is this".

The third way in is the no-account form at
[leagues/[id]/register](src/app/leagues/[id]/register/page.tsx), public in
`proxy.ts` and offered only in the organizers' share menu. It posts as an
anonymous player, so it carries the entry-fee receipt when the league asks for
one — but it can never satisfy an identity-proof requirement, which lives on an
account, so for those leagues the page shows a sign-in screen pointing at
`players/new?self=1` instead of the form. The page is a server component that
reads only the league's own scalars; don't hand it the league GET's roster.

**`contactNumber` is organizer-only.** The players GET handler strips it for
everyone who can't manage the league — the platform owner included in "can
manage", since the owner console is an organizer-grade view. Any new endpoint
returning players must do the same.

**League awards are organizer-written and league-readable.** `league_awards`
holds honours with a free-text title (Winners, MVP, anything). Writes go
through `requireLeagueManager`; the GET is open on a public league and
members-only on a private one, and the sidebar offers the link on the same
rule. An award may link a team or a card of *this* league (the store checks)
but always stores `recipientName` too — the links are `SET NULL` on delete,
and the honour must still name its winner after that. They are hand-written,
unlike the derived match awards and MVP table in `scoring/awards.ts`; don't
compute one from the other. A clone doesn't copy them — a new season has its
own.

**Ledger visibility is membership-based, not `isPublic`-based.** Organizers read
and write drafts, league members read once published, everyone else gets 403 —
even on a public league. A league with no ledger answers `200 { exists: false }`,
not 404.

**Participation certificates are gated on one league timestamp.**
`leagues.certificatesReleasedAt` is null until an organizer hits *Release
Certificates*; only then can players download theirs from `/profile`. That same
stamp is the issue date printed on the certificate, so it goes through
`setCertificatesReleased` rather than `updateLeague` (which deliberately can't
write it). The certificate PNG is **not** public like `/wrapped/poster` — it
names an individual, so serve it only to that player or a league manager, and
404 anything unreleased.

The design is `leagues.certificateStyle` ([certificateStyles.ts](src/lib/certificateStyles.ts)),
chosen beside a live render in the sidebar's *Certificates* dialog and read at
render time, so changing it after release redraws every download but keeps the
issue date. `classic` is the original artwork — keep it unchanged, since
leagues released before styles existed are on it. A new design is an entry
there plus a renderer in `certificate.tsx`; ids are stored, so never rename one.
Every design prints on light paper.

**The live auction board is edge-cached on purpose.** Every spectator on
`/watch` polls `api/leagues/[id]/auction/live` on a 1s beat, so origin load
would otherwise scale linearly with the crowd — one function invocation and one
Neon query per viewer per poll. The GET therefore answers with
`CDN-Cache-Control: s-maxage=1` while telling browsers `max-age=0,
must-revalidate`; the edge collapses a whole hall into roughly one origin read
per second. Don't put `no-store` back on it, don't add `stale-while-revalidate`
(it answers with a stale board past the freshness window and the refreshed one
only lands a beat later — seconds of visible lag on a pick, a sold stamp or an
unsold call), and don't add `cache: 'no-store'` to the client fetch — that mode
makes the browser send `Cache-Control: no-cache`, which can bypass the very
cache this depends on. Anything genuinely per-caller (`can-manage`) stays
`private, no-store`.

**`DATABASE_URL` is Neon's *pooled* endpoint; migrations use
`DATABASE_URL_UNPOOLED`.** Direct endpoints cap out near 110 connections and
every warm serverless instance holds up to `pool.max` of them
([db.ts](src/lib/db.ts)), which a busy auction can reach. `config/database.js`
deliberately prefers the direct URL, because sequelize-cli runs DDL in
transactions that transaction-mode pooling handles badly.

**Functions run in `sin1`, pinned in [vercel.json](vercel.json), because Neon
is in `ap-southeast-1`.** They used to run in Vercel's `iad1` default, which put
Washington DC between visitors in India and a database in Singapore: every
query wave cost ~230ms of Pacific round-trip, and `/leaderboard` answered a cold
request in 4.97s. Co-locating compute with the database makes each wave ~2ms.
Don't remove the pin, and if the Neon project ever moves region, move this with
it — compute belongs next to the database, because a page makes several
sequential query waves but only one trip to the visitor. `bom1` is nearer our
users and looks tempting; it isn't, for the same reason.

**League navigation lives in the sidebar, not on the league page.**
[LeagueChrome](src/components/league/LeagueChrome.tsx) renders
[LeagueSidebar](src/components/league/LeagueSidebar.tsx) from the league layout,
so one mount serves every `/leagues/[id]/*` screen and survives navigation
between them. Add a new league screen by adding a link there — not another
button to the league page's header, which is now only exports and the join
code. The rail keeps links and *actions* apart on purpose: destinations are
`<Link>`s highlighted by `aria-current="page"`, while everything that mutates
the league (template, visibility, certificates, player access, clone, reset,
delete) sits in the collapsed *Manage* group. Gate new items on the same tier
the endpoint enforces, so the rail never offers a button the API answers 403 to.

It draws from `api/leagues/[id]/nav`, **not** `api/leagues/[id]` — the rail is
on every screen and the full payload carries the whole roster, which the page in
the content column is already fetching for itself. Keep that endpoint scalar:
anything needing the players (`playerCount`, `hasAuctionData`) is counted in
SQL. When you add a rail item that depends on new league state, extend
`LeagueNavSummary` rather than reaching for the league GET.

Because the rail's actions edit the league the page is rendering, it publishes
`useLeagueRevision()`. A page that would show stale state after a settings
change puts that number in its fetch effect's dependencies — see
[LeagueWorkspace](src/app/leagues/[id]/LeagueWorkspace.tsx).

On desktop the chrome is an *inset* layout: the rail sits flat on the
`--sidebar` tint and the page is a rounded panel beside it, sized to the
viewport. **That panel is the scroller, not the window** — from `lg` up
`window.scrollY` stays 0 and `window.scrollTo` does nothing on a league
screen. Scroll and measure through `useLeagueScroller()`, which returns the
panel on desktop and the document under `lg`, and listen for its `scroll`
events on `document` with `capture: true`, since an element's don't bubble.
A `position: sticky` offset inside a league screen is measured from the
panel's top edge, so it no longer needs to clear the nav bar.

`isImmersiveLeaguePath` ([leagueChrome.ts](src/lib/leagueChrome.ts)) is the one
list of screens that run with no chrome — auction, watch, wrapped, sponsors,
squad reveal, the ball-by-ball scorer and the live-stream overlay. `NavBar` and `LeagueChrome` both read it so they can't disagree,
and `LeagueChrome` returns early on a match: that is what keeps the rail's fetch
off `/watch`, which a whole hall loads at once. `isStandaloneLeaguePath` is
the smaller list of screens that keep `NavBar` but drop the rail, for visitors
who aren't in the league yet — today only the public registration form.

**The auction, watch and live-stream overlay screens never show ads.** The
root layout loads AdSense on every page, so `AD_FREE_PATH`
([adFree.ts](src/lib/adFree.ts)) is the one list of exceptions. An inline
`<head>` script pauses ad requests on a hard load while the loader is still
downloading (React hoists async scripts, so it can't sit ahead of the tag), and
`AdFreeGuard` does the same on client-side navigation and marks `<html>` so
globals.css hides any Auto ad the previous page left behind. A screen joins the
list there; never add a per-page `pauseAdRequests` script, since a page
reached by `<Link>` never runs it.

**Chat is one model for every kind of conversation.** `conversations.kind` is
`support` (a user and the platform owner — the help desk), `updates` (one-way,
from *Pickbid* to one user), `direct` or `group` (neither shipped yet); all
share `conversation_members` and `messages`, the store functions in the "Chat" section of `store.ts`, and the components in
[src/components/chat/](src/components/chat/ChatThread.tsx). Adding direct or
group chats is a create flow plus UI, not a new system — don't fork a second
message table or thread component. A member is a user (`user_id`) or the
platform (`is_platform`, no user row); the owner answers as *Pickbid Support*.

**Anything Pickbid itself sends goes to the `updates` thread, never `support`.**
A user has one of each, opened on first use. Support is the owner's inbox of
questions, so a notice there would bury them. `sendPickbidNotice` sends one
(the player PUT uses it when a card linked to an account joins a team at a
price, in `after()` so it can't fail the sale) and `sendBroadcast` sends one
to every account, set-based in one transaction and idempotent on the
browser's key, which is also the `broadcasts` row id. Users can't post to
`updates` (`'readonly'` → 403); the owner reads them under Support's *Pickbid*
filter.

**Every message is markdown**, rendered by `ChatMarkdown` with no raw HTML and
no inline images (they'd load from any address a sender chose). Any
user-written name put into a message Pickbid sends must go through
`escapeMarkdown` ([chatMarkdown.ts](src/lib/chatMarkdown.ts)), or a team name
could post a link in Pickbid's voice. Inbox previews use `markdownPreview`.
The sold notice also stores `messages.card`, a snapshot of the sale drawn by
`SoldCard` instead of the text. Only the server writes `card`: never accept it
from a request, or a user could send a fake sale.

Every chat store function takes a `ChatViewer` and checks membership itself,
so a route can't forget to: not being in a conversation reads as missing (404).
The platform is a member of **support** and **updates** conversations only, and
the store refuses it any other kind — the owner console must never read a chat between
users. Keep `api/chat/*` (Auth.js session) and `api/admin/chat/*`
(`requireAdmin`) separate so a browser holding both sessions can't speak as the
wrong side.

`messages.id` (a bigserial) is the cursor: polls ask for ids above the last
seen, and receipts are the highest id each member has read
(`last_read_id`) or received (`last_delivered_id`). `sendChatMessage` locks
the conversation row before inserting so ids within a conversation commit in
order — keep that lock, or a poll can skip a message that commits late. Sends
are idempotent on `(conversation_id, client_id)`. When matching the viewer in
SQL, use `viewerMemberSql`/`viewerSentSql`: the platform's rows have a NULL
`user_id`, and a bare `NOT (user_id = :id)` silently drops them.

The transport is polling, because Vercel functions can't hold a socket: the
open thread every 3s (8s once quiet), the inbox every 10s, the nav badge every
45s — all only while the tab is visible. Chat endpoints are per-viewer, so they
stay `private, no-store`, never edge-cached like the auction board. Swapping in
a realtime service later means changing `useChatThread` alone. The nav badge
rides on `NavBar`, so it stays off the immersive screens like the check-in.

**Badges are derived lazily, never awarded from write paths.**
`evaluateRewards` ([rewards.ts](src/lib/rewards.ts)) recomputes a user's
metrics in one query on their own requests — the nav's throttled check-in and
the `/rewards` page — and inserts every qualifying tier with `ON CONFLICT DO
NOTHING`. The rows `RETURNING` hands back are the just-unlocked set: that is
what makes a celebration fire exactly once, even across tabs, so don't replace
it with a read-then-insert. Don't add award calls to the sale, match or card
handlers either; the next check-in counts them, and the auction's hot path
stays untouched. A new badge on an existing metric is one entry in
[badges.ts](src/lib/badges.ts) and needs no migration. A new SQL metric is a
key on `StoredRewardMetrics`, the same key in `STORED_METRICS` (the compiler
holds those two together) and a column aliased to exactly that name in
`getRewardMetrics`; keep it starting from this user's cards or leagues so the
query stays per-user. `milestone` badges count other badges, so
`evaluateRewards` awards them in a second pass — never give one a metric from
the SQL. Badge ids are
persisted, so never rename or reuse one, and never delete `user_badges` rows —
earned stays earned. Rewards are private to their owner: like the documents
above, they never go on `PlayerCard` or any spectator surface.

The check-in rides on `NavBar`, so it inherits the nav's absence from the
immersive screens — keep it off `/watch`. `/rewards` writes while it renders,
which is safe only because its `loading.tsx` stops a `<Link>` prefetch at the
loading boundary; don't remove that file.

**Fixtures are generated by one engine, and never trusted unvalidated.**
[src/lib/fixtures/](src/lib/fixtures/index.ts) resolves every format (full
round robin, matches per team, total matches, custom per-team ranges) to exact
per-team match counts, proves impossible configs impossible *before* searching,
and only ever returns a fixture that passes `validateFixture`. Keep generation
(who plays whom, in what order) and scheduling (`scheduleFixtures`, dates) as
separate steps. The matches screen generates in the browser so the preview is
exact, and [api/leagues/[id]/matches/generate](src/app/api/leagues/[id]/matches/generate/route.ts)
saves *that* list after re-running `validateFixture` against the league's
current teams — it doesn't regenerate, so what an organizer previewed is what
gets stored. A new format is a new way of setting targets in `plan.ts`, not a
new generator. The folder uses relative imports only (no `@/`), because
`npm test` compiles it with plain `tsc`; keep it free of React and server code.

**An undecided knockout side is a *slot*, stored where its team id would be.**
`@winner:{matchId}`, `@loser:{matchId}` and `@rank:{n}` in `matches.team1Id` /
`team2Id` ([fixtures/slots.ts](src/lib/fixtures/slots.ts)) are what "Winner of
M7" and "1st place" are made of. `getMatches` and `getMatch` resolve them on
every read through [bracket.ts](src/lib/bracket.ts), so an undone result undoes
the bracket; never write a resolved team back when a result lands. The row gets
real ids only when scoring is set up (`saveScorecard`) or an organizer names the
teams (`setMatchTeams`). Table places resolve only once every league match is
played, and never between teams level on everything. A side may therefore not be
a team: name it with `openSlotLabel`, number it with `matchNumbers`, and don't
offer scoring while `hasOpenSlot`. Knockout rounds themselves come from
`buildKnockout` ([fixtures/knockout.ts](src/lib/fixtures/knockout.ts)): one
config, one bracket, so the save endpoint takes the config and rebuilds it. A
fixture written by hand ([fixtures/manual.ts](src/lib/fixtures/manual.ts)) is the
exception: it is posted as `manual` and checked by `manualFixtureError`.

**Live scoring is an event log that every screen replays — never a stored
score.** [src/lib/scoring/](src/lib/scoring/index.ts) is a pure engine (relative
imports, no React or server code, tested by `npm test`) whose
`replay(setup, events)` is the only thing that produces a score, a scorecard,
who is on strike, who may bowl, or a result. `match_scorecards` stores the
`setup` (rules, playing squads, toss) and the ordered `events`; undo is
dropping the last event, and correcting an earlier ball replaces that one event
— under a fresh id, because the sync diffs logs by id — and replays the rest. A new law or local rule is a change to the engine plus
a test, never a special case in a screen.

Writes go through
[api/leagues/[id]/matches/[matchId]/score](src/app/api/leagues/[id]/matches/[matchId]/score/route.ts).
The POST takes `{ baseVersion, keep, append }`, replays the *whole* resulting
log and stores it only if every event is legal and the row is still at
`baseVersion` — so two scorers can't silently overwrite each other. Never store
a score a client computed; derive it. The setup (PUT) can change only while the
log is empty; mid-match changes are events (`add_player`, `revise`). The
console ([useScorecardSync](src/components/scoring/useScorecardSync.ts)) is
local-first: each tap is replayed and drawn at once, queued in localStorage
while offline, and synced as a diff. A 409 whose log is a prefix of ours is our
own lost reply (rebase); anything else means another device scored, and its log
wins.

`summary` and `player_lines` on the row are caches derived on every save, so
match lists, NRR and `/stats` read a few hundred bytes per match instead of
replaying logs — write them nowhere else. The match row's scores and
`winnerTeamId` are written in the same transaction **only once the match
completes**, and cleared if an undo un-completes it: `calcStandings` counts any
match with a score as played, so a live score must never reach the row.
Scorecard stats are separate from the self-reported `players.stats*` career
numbers on a card — don't overwrite those from scorecards.

**Match awards and the league MVP table are derived, never stored, and have one
formula.** [awards.ts](src/lib/scoring/awards.ts) prices everything a player
does in *impact points* — runs of that match: batting is runs plus half the
runs above the match's scoring rate, bowling is wickets (each a sixth of a full
innings at that rate) plus runs saved, fielding is a share of a wicket, and
each discipline floors at zero. `matchAwards` names the player of the match,
best batter, bowler and fielder, and the *fighter* — the top total from the
side that didn't win — and `aggregateMvp` adds the same points up for
`/stats`. Both are pure functions of the cached `player_lines` and `summary`,
which is why there is no awards column and no backfill: don't add one, and
don't let the result weight the points. The winner only chooses among them:
`autoPlayerOfMatch` gives the award to the best-placed winning-side player in
the top `POTM_WINNER_RANKS` (else the top total from either side), exact ties
go to the winning side, and it decides which side the fighter comes from. The
scorer's `potm` event still
overrides the player of the match by hand. Change a weight in `awards.ts` and
the explainer on the stats page together.

The score GET is public and edge-cached exactly like the auction board
(`CDN-Cache-Control: s-maxage=1`, no `stale-while-revalidate`), because a
ground full of phones polls it; the match centre polls with the default cache
mode. The scorer's console is the one caller that fetches it with
`cache: 'no-store'`, on purpose — it has to build on the newest version.
Scorecards carry names and card ids only; keep anything organizer-only out of
`setup`.

**The Tournament Hub is a presentation layer over `PublicLeagueView`, never
a second copy of the data.** Every league has a unique `leagues.slug`, set
from its name on create and clone (`uniqueLeagueSlug`, retried on a unique
clash) and editable on the organizer's hub screen; `/tournaments/{slug}/*`
renders that league's public site. Pages load through `loadTournament` →
`getPublicLeagueViewBySlug`, which returns null for a private league exactly
as for an unknown slug — visibility is the league's own `isPublic`, with no
hub-specific permission. The derivations (match numbers and slugs, team
slugs, table positions, `TournamentStatus`, the champion) are pure functions
in [tournament.ts](src/lib/tournament.ts) with tests; change them there.
Team and match slugs are derived in creation order, so they never need a
column. The champion comes **only** from a decided match whose `stage` is
`final` — never inferred from the points table — and staged (knockout)
matches are left out of `calcStandings` everywhere.

The hub pages are ISR (`revalidate = 30`, empty `generateStaticParams` in
the `[slug]` layout), which only works because nothing under `/tournaments`
reads the session, cookies or headers — keep it that way; anything per-viewer
belongs in a client island fetching its own `private, no-store` endpoint. The
live parts (`LiveAuctionPanel`, the embedded `MatchCentreView`) poll the same
edge-cached feeds as `/watch` and the match centre, with the default fetch
cache mode. Write handlers that change what a hub shows call `revalidateHub`
(the hub, league and matches routes do) — pass the old slug too when it
changes, so the old address stops answering at once. Share links and the QR
always use `tournamentUrl(slug)` (the canonical host), never
`window.location`. Public `/leagues/[id]` pages canonicalise to the hub, and
the sitemap lists hub overviews instead of league URLs.

**Publicly shareable routes must be whitelisted in `isPublicPath`** in
[src/proxy.ts](src/proxy.ts). (`/tournaments/*` is simply outside the proxy's
matcher, so it needs no entry.) `/watch`, `/wrapped`, `/wrapped/poster`,
`/sponsors`, `/register` (the no-account registration form), match centres
(`/leagues/[id]/matches/[matchId]`, not its `/score` console), their live-stream
overlays (`…/overlay`) and the OG image
routes are public today. The proxy is
defence-in-depth for navigation only — real enforcement lives in the API
handlers via `auth()`.

## Code quality bar

Every change is held to five standards:

- **Robust**: handle edge cases, failure paths and concurrency. Validate at
  the boundary and never leave a half-written state.
- **Maintainable**: one source of truth per rule (`auctionLimits`,
  `stripOrganizerFields`, `getLeagueView`). Extend it instead of re-deriving
  it inline.
- **Readable code**: clear names and a straightforward flow, in the style of
  the surrounding code. Comments say *why*, not *what*.
- **Surgical edits**: change only what the task needs. No drive-by
  refactors, reformatting or unrelated renames, so the diff stays small
  enough to review.
- **Elite expertise**: choose the right abstraction, use the framework's
  current APIs (see the Next.js 16 notes above), and make tradeoffs on
  purpose.

When these pull against each other, prefer the smallest change that is
still robust.

## Conventions

- API handlers wrap their body in `try/catch`, `console.error` the failure, and
  return `NextResponse.json({ error: '…' }, { status })`. Validate and clamp
  every field from the request body inline before it reaches `store.ts` — see
  the players POST handler for the pattern.
- Path alias is `@/*` → `src/*`.
- Pages default to server components; interactive league screens opt in with
  `'use client'`.
- Metadata, OG images, sitemap and robots all read from
  [src/lib/seo.ts](src/lib/seo.ts) — change site-wide SEO there, not per page.
- **Two different `llms.txt` files.** Root [llms.txt](llms.txt) is the codebase
  map for agents. [src/app/llms.txt/route.ts](src/app/llms.txt/route.ts) serves
  the product-facing `/llms.txt`. Keep both current when features change.

## Images and downloads

Downloads that must look identical across devices are **server-rendered**: the
Auction Wrapped poster is a PNG produced by
[wrapped/poster/route.ts](src/app/leagues/[id]/wrapped/poster/route.ts). Don't
reach for `html2canvas` there — client rasterisation picks up the device's font
fallbacks and breaks the layout on mobile. `html2canvas-pro` is used only in
[DownloadPDFButton.tsx](src/components/DownloadPDFButton.tsx) for card PDFs.

The fixture poster follows the same rule:
[api/fixtures/poster](src/app/api/fixtures/poster/route.ts) renders one page of
a fixture as a PNG in one of the templates in
[fixtures/poster.ts](src/lib/fixtures/poster.ts), always with the PICKBID
watermark. It is anonymous (the public fixture tool has no session) and reads no
database — it draws only what the body carries, so it must never grow a lookup
that would let it render a private league. Pagination lives in `poster.ts`, not
the renderer, so the dialog knows the page count without rendering: change a
row or header height in `POSTER_LAYOUT`, never in the JSX alone. Fonts come from
Google Fonts as TrueType at render time, cached per instance, with the bundled
face as the fallback if that fetch fails.

**A card's style and its colours are separate settings.** `leagues.cardStyle` picks
the layout ([cardStyles.ts](src/lib/cardStyles.ts)) and `templateId` the colours;
every style must work with every template. A new style is an entry there plus a
face in [player-card/faces.tsx](src/components/player-card/faces.tsx), and every
`<PlayerCard>` showing a league's card passes both. Faces are rasterised by
html2canvas for the PDF, so use inline styles only, draw the photo with
`CardPhoto` (`object-position` is ignored there), and check the exported PDF, not
just the screen. Style ids are stored, so never rename one.

Player cards animate on entry. Keep `cardDropIn` off the element carrying
`transform: scale(...)` — stacking both transforms causes a WebKit-only shift on
mobile.

Don't fade in anything that can be a page's largest paint. Chrome doesn't count
an element towards LCP while its opacity is 0, so `animate-fade-in-up` on a
headline or the first row of cards delays LCP until the fade starts. Use
`animate-rise-in` (transform only) for server-rendered, above-the-fold content,
and keep the fade for small or below-the-fold elements.

**Never render a Cloudinary URL raw — size it with `cloudinaryImage`**
([utils.ts](src/lib/utils.ts)). Uploads are stored untouched, so `player.photo`
is whatever came off the phone: an 8MB original, shipped once per card. The
helper asks Cloudinary for the rendered size in WebP/AVIF instead, and returns
anything already transformed unchanged. It also sizes Google avatars, which is
what `player.photo` holds when a player never uploads one: Auth.js stores them
as `…=s96-c`, a 96px square, so the helper rewrites that suffix to the rendered
size. Any other URL passes through. Pass *device* pixels — `PlayerCard` asks for twice its CSS size
because `DownloadPDFButton` rasterises it at `scale: 2`, and requesting less
makes the exported PDF soft.

Cards rendered for a PDF live in a container parked off-screen, so **never put
`loading="lazy"` on an image inside `PlayerCard`** — a lazy image there never
loads and rasterises into a blank card.

**The server fetches stored images only through `fetchImageDataUri`**
([remoteImage.ts](src/lib/remoteImage.ts)). Image URLs are written by anonymous
card holders, so a renderer that fetched them raw could be pointed at any
address. The helper accepts only `isTrustedImageUrl` hosts
([imageUrl.ts](src/lib/imageUrl.ts): our Cloudinary and Google avatars, the
same pair as `next.config.ts`), refuses redirects, and caps time and bytes.
A new image field is validated with `isTrustedImageUrl` where it is written,
too — on the server it accepts only our own Cloudinary cloud, since
`res.cloudinary.com` serves every account. And add the column to the in-use
query in `cleanupImages` (store.ts): an anonymous card holder can point their
photo at any of our URLs and then replace it, so an image column that query
misses is one whose images a stranger can delete.

## Database changes

Schema changes are Sequelize migrations in [migrations/](migrations/), named
`YYYYMMDD00000N-description.js`, applied with `npm run db:migrate`. Never edit a
migration that has already run — add a new one. Update the model in
[src/lib/models.ts](src/lib/models.ts), the domain type in
[src/lib/types.ts](src/lib/types.ts), and the mapper in `store.ts` together;
missing any one of the three silently drops the field from API responses.

**Every model's `init` sets `modelName` to its class name — a new model must
too.** Without it Sequelize names the model after the class, which the
production minifier renames to a single letter, and association accessors are
built from that name. `UserModel` minified to `s` made `singularize('s')` an
empty string, so `belongsTo(UserModel)` installed accessors called plain `get`
and `set` over `Model.prototype`'s, and league inserts recursed until the stack
overflowed — in production only, since dev doesn't minify. The
`assertNoShadowedMethods` call at the end of `models.ts` throws at load time if
it happens again; add any new model to its list.

## Git and deploys

- **Conventional Commits** — releases and [CHANGELOG.md](CHANGELOG.md) are
  automated by release-please
  ([.github/workflows/release-please.yml](.github/workflows/release-please.yml)).
- Production is deployed **from the working tree via the Vercel CLI**, not from
  git. Merging to `main` does not deploy, and environment-variable changes need
  a redeploy to take effect. Production domain: `www.pickbid.online`; the old
  `pickbid.vercel.app` stays attached as a redirect, since shared links, QR
  codes and downloaded posters still point at it. That redirect and the bare
  `pickbid.online` one must stay **permanent (308)** — a 307 made Google keep
  the vercel.app URL as canonical. A domain set to "Redirect" in the Vercel
  dashboard never reaches the deployment, so its status code is set there;
  the host rules in [vercel.json](vercel.json) back it up. Never print a domain as a
  literal — use `SITE_URL` / `SITE_HOST` from [seo.ts](src/lib/seo.ts), which
  production resolves from `NEXT_PUBLIC_SITE_URL`.

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
