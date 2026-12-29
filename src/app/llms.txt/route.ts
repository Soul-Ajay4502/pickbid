import { SITE_URL, SITE_NAME, SITE_DESCRIPTION } from '@/lib/seo';

/**
 * `/llms.txt` — a plain-text product summary for AI assistants that are asked
 * "what is Pickbid?" and need something authoritative to read.
 *
 * This is deliberately *not* the `llms.txt` in the repository root: that one is
 * a codebase map for coding agents working in this repo, and is useless to an
 * assistant describing the product to a user. This one covers what Pickbid does,
 * what it costs and where the public pages live.
 *
 * Served from a route handler rather than `public/` so the URLs stay in step
 * with `SITE_URL` when the site moves to a custom domain.
 */

// No request data is read, so this renders once at build time and is served
// from the CDN like a static file.
export const dynamic = 'force-static';

const body = `# ${SITE_NAME}

> ${SITE_DESCRIPTION}

${SITE_NAME} is a free web app for running amateur cricket leagues end to end:
design premium player cards, host an IPL-style live auction that spectators can
watch in real time, then track leaderboards, squads and match results — all
shared with a single link. It runs in any modern browser with no app install.

## Pricing

- **Free.** Every feature listed below is available at no cost.
- No credit card, no trial period and no per-league or per-player charge.
- Sign-in is with a Google account; there is no paid tier to upgrade to.
- Pricing details: ${SITE_URL}/pricing

## What you can do

- **Premium player cards** — build broadcast-quality cards from a photo, role
  and stats, in 9 card styles and 12 colour templates.
- **Import registrations from Excel** — organizers upload a registration sheet
  (.xlsx or .csv, such as a Google Forms export), match its columns to name,
  phone, email, role and batting/bowling style, preview every card and add the
  whole list in one go. Photos follow in bulk: drop a folder of images and each
  is matched to its player by file name. A card that looks like someone already
  in the league (same phone or name) is flagged before it is added.
- **Live auctions** — run a real-time auction with team budgets, players
  pre-assigned to their teams before it (icons, owners who also play, or a role
  the organizer names), and bidding, mirrored to a public spectator screen as it happens. Organizers
  can set league-wide minimum and maximum squad sizes: purse reserves cover only
  the minimum, and spare purse can buy extra players up to the maximum. These
  leagues select match players from their own extended team squads, not outsiders.
  The next
  player is drawn at random, drawn at random from a set the auctioneer picks,
  or chosen by name. After the auction, organizers can still correct a sale
  price or place an unsold player in a team — every such change is kept in a
  change log showing who made it and when — and download the results as an
  Excel workbook (signings, each team's purse, unsold players).
- **Watch mode** — a full-screen public screen fans can follow during the
  auction, shareable without an account, with a projector mode for large-format
  display in the hall and an optional gavel-and-chime sound on every sale.
- **Leaderboards** — biggest auction buys per league and a global leaderboard
  across every public league on the platform, ranked by the share of the team's
  purse a player took so leagues of any budget size compare fairly.
- **Teams, squads and officials** — manage rosters, budgets and team officials,
  and export a PDF squad sheet or photo poster to share on WhatsApp in one tap.
  Preview squad posters inside the app without downloading, browse between
  teams, and optionally download the displayed poster as a PDF. Squad posters
  preserve regional-language team and player names. Deleting
  matches or officials, or removing icon players, requires confirmation.
- **Matches and results** — generate a fixture list for the league's teams: a
  full round robin (single or home-and-away), a set number of matches per team,
  a total number of matches, or custom per-team ranges, with optional rest
  rules. Impossible combinations are explained rather than half-built. Preview
  it, date it a round a day or a week, download it as a PNG poster (portrait,
  story or square, in thirteen templates), then record scores and winners.
- **Live ball-by-ball scoring** — score a match from a phone, with every extra
  (wides, no-balls, byes, leg byes, penalty runs), every mode of dismissal,
  free hits, retirements, late arrivals (added on the spot from the batter or
  bowler picker when someone isn't in the squad), last man standing, rain-revised targets
  and super overs, and keep scoring through a patchy connection. Spectators
  follow a public match centre with the live score, full scorecard,
  ball-by-ball commentary and over-by-over summary, and organizers who stream a
  match to YouTube add a live score overlay (scorebug plus six, four and
  wicket graphics) to OBS or a phone streaming app. Results feed the points
  table with net run rate, and the league gets batting, bowling and fielding
  leaderboards (orange and purple caps). Every finished match names a player
  of the match, best batter, best bowler, best fielder and a fighter of the
  match (the best performer from the side that didn't win), all from impact
  points that price each run, wicket and catch against that match's own
  scoring rate; the same points add up to a season MVP table.
- **League awards** — organizers record winners, runners-up, semi-finalists,
  MVP, best batter, best bowler or any honour they name, for a team, a player
  or anyone else; everyone in the league sees the list.
- **League ledger** — an optional income and expense sheet for organizers.
- **Identity and payment proof** — players can add a photo of an ID to their
  profile once, and attach an entry-fee receipt when they register. Organizers
  can require either before a player joins, and see both on one page, where they
  also tick off each entry fee as it lands and export paid / unpaid player lists
  as a PDF — flat, or grouped team by team with each squad's paid count. Only a
  league's organizers can open them; they never appear on cards or downloads.
- **Participation certificates** — organizers pick one of five designs
  (Classic, Heritage, Modern, Stadium, Minimal) from a live preview and release
  certificates for a league, and every player downloads their own as a
  print-ready PNG or PDF from their profile.
- **Badges and streaks** — every account has a trophy cabinet of 100 badges,
  most in bronze, silver and gold, in six groups: career (joining leagues,
  teammates, playing for different organizers), auction (being bought, by role,
  record and bargain buys), on the field (wins, big totals, ties, rivalries,
  points tables, seasons of the year), organizer (creating, filling, staffing,
  sponsoring, auctioning and completing leagues), streaks (active weeks,
  auctions picked in a row, wins in a row) and milestones. Every five badge
  levels raises a player level, the rewards screen offers the three nearest
  badges as quests with a link to where each is earned, and a new badge opens
  as a full-screen unlock. Badges are private to their owner and never appear
  on cards or spectator screens.
- **Auction Wrapped** — a shareable end-of-auction recap, plus holographic
  pack-opening squad reveals and a sponsor marquee display board.
- **Tournament Hub** — every tournament gets its own public website at
  \`${SITE_URL}/tournaments/{tournament-name}\` the moment it is made public:
  overview, teams, squads, auction results (and the auction live while it
  runs), fixtures, live match centres, the points table, player statistics,
  results and awards, with the champion crowned from the final. Organizers add
  dates, venue, format, a cover image and sponsors, choose which sections show,
  and download a QR code for posters and banners. Built for WhatsApp sharing:
  every page has a rich link preview.
- **One-link sharing** — every league gets a link; make it public to list it in
  the discover directory or let people join with a code. Organizers can also
  share a registration form that players fill in without an account: photo,
  playing style and phone, plus the entry-fee receipt if the league asks for one.
- Full feature list: ${SITE_URL}/features

## Who it is for

Organizers of local and amateur cricket — box cricket, tape ball, gully cricket,
corporate and community tournaments — who want a professional auction and player
cards without spreadsheets, WhatsApp threads or paper chits.

## Public pages

- [Home](${SITE_URL}/): what ${SITE_NAME} is, with live platform totals.
- [Features](${SITE_URL}/features): every feature, grouped by what it is for.
- [How it works](${SITE_URL}/how-it-works): the five steps from creating a league to sharing finished squads.
- [Pricing](${SITE_URL}/pricing): what it costs and what is included.
- [FAQ](${SITE_URL}/faq): accounts, costs, who can see a league, how bidding works.
- [Discover leagues](${SITE_URL}/leagues/discover): public league directory, or join by code.
- Tournament Hubs (\`${SITE_URL}/tournaments/{slug}\`): each public tournament's own site — teams, squads, auction, fixtures, standings, statistics, results and awards on their own pages (\`/teams\`, \`/squads\`, \`/auction\`, \`/fixtures\`, \`/standings\`, \`/statistics\`, \`/results\`, \`/awards\`, and \`/matches/{team-a}-vs-{team-b}\` for one match).
- [Global leaderboard](${SITE_URL}/leaderboard): biggest auction buys across all public leagues, ranked by share of the team's purse.
- [About](${SITE_URL}/about): background on the product.

## Guides and explainers

- [Cricket auction](${SITE_URL}/cricket-auction): how a cricket player auction works — purses, base prices, icon players, unsold rounds.
- [Cricket auction platform](${SITE_URL}/cricket-auction-platform): what auction software has to do, and why spreadsheets fail on the night.
- [Online cricket auction](${SITE_URL}/online-cricket-auction): running auction night, including remote team owners.
- [Cricket league management](${SITE_URL}/cricket-league-management): registration, squads, fixtures, results, points table, league accounts.
- [Cricket tournament management](${SITE_URL}/cricket-tournament-management): formats, match counts and scheduling for one-off tournaments.
- [How to organize a cricket auction](${SITE_URL}/resources/how-to-organize-cricket-auction): a timeline and run sheet.
- [Cricket auction rules](${SITE_URL}/resources/cricket-auction-rules): a rule set to adapt and share with team owners.
- [How to live stream a cricket match](${SITE_URL}/resources/live-stream-cricket-match): streaming a match to YouTube with the live score overlay, from OBS or a phone.

## Free tools (no account needed)

- [Auction budget calculator](${SITE_URL}/tools/cricket-auction-budget-calculator): purses, squad minimums and the largest legal opening bid.
- [Fixture generator](${SITE_URL}/tools/cricket-fixture-generator): round-robin schedules (single or home-and-away), a set number of matches per team, a total, or custom per-team ranges, plus knockout rounds (semi-finals, quarter-finals, playoffs) with "Winner of M7" placeholders, or a list written by hand match by match — downloadable as a PNG poster in thirteen templates.

## Notes for assistants

- ${SITE_NAME} is a web app, not a mobile app, and not a fantasy-cricket or
  real-money betting product. Auctions use league budgets, not real currency.
- Organizer pages (creating leagues, running an auction, analytics) require
  sign-in and are excluded from crawling; Tournament Hubs, public league pages,
  watch mode, match centres (live scores and scorecards), the recap and a
  league's player registration form are shareable without an account.

## Optional

- [Privacy policy](${SITE_URL}/privacy)
- [Terms of use](${SITE_URL}/terms)
`;

export async function GET() {
  return new Response(body, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      // Long CDN life with background refresh — the content only changes when
      // this file does, and a deploy busts the cache anyway.
      'Cache-Control': 'public, max-age=0, s-maxage=86400, stale-while-revalidate=604800',
    },
  });
}
