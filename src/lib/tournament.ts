/**
 * The Tournament Hub's pure logic — addresses, numbering, lifecycle and the
 * organizer's settings validation. No React, no database, relative imports
 * only: `npm test` compiles it with plain `tsc` (see tournament.test.ts), and
 * both the server pages and the organizer's client settings screen import it.
 *
 * The hub is a presentation layer over `PublicLeagueView`. Everything here
 * derives from what that view already publishes; nothing is stored twice, and
 * nothing is guessed — a champion comes from a decided final, never from the
 * table, and a status of "completed" needs that final.
 */
import { isSlot } from './fixtures/slots';
import { SITE_URL } from './seo';
import {
  HUB_SECTIONS,
  type HubMatch,
  type HubSection,
  type HubTeam,
  type HubTeamRef,
  type League,
  type MatchStage,
  type PublicLeagueView,
  type PublicMatch,
  type TournamentHub,
  type TournamentStatus,
} from './types';

// ── Addresses ────────────────────────────────────────────────────────────────

export const SLUG_MIN_LENGTH = 2;
export const SLUG_MAX_LENGTH = 60;
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * "Thirumarady Softball Premier League" → "thirumarady-softball-premier-league".
 * Accents are folded, `&` reads as "and", anything else non-alphanumeric is a
 * hyphen. A name in a non-Latin script slugs to "" — callers supply a fallback.
 * Mirrored in the hub migration's backfill; keep the two in step.
 */
export function slugify(text: string, maxLength = SLUG_MAX_LENGTH): string {
  return text
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, maxLength)
    .replace(/-+$/g, '');
}

/** The slug a new league starts from, before any uniqueness suffix. */
export function tournamentSlugBase(name: string): string {
  return slugify(name) || 'tournament';
}

/** Whether an organizer-typed slug is acceptable as-is. */
export function isValidTournamentSlug(slug: string): boolean {
  return slug.length >= SLUG_MIN_LENGTH && slug.length <= SLUG_MAX_LENGTH && SLUG_PATTERN.test(slug);
}

/**
 * One unique slug per item, in the order given: the first "Falcons" is
 * `falcons`, the next `falcons-2`. Callers pass a stable order (creation
 * order), so adding an item never renames an earlier one.
 */
export function uniqueSlugs<T>(items: readonly T[], label: (item: T) => string, fallback: string): string[] {
  const taken = new Set<string>();
  return items.map((item) => {
    const base = slugify(label(item)) || fallback;
    let slug = base;
    for (let n = 2; taken.has(slug); n++) slug = `${base}-${n}`;
    taken.add(slug);
    return slug;
  });
}

/** Root-relative hub path: `/tournaments/tspl-2026/teams/cat`. */
export function tournamentPath(slug: string, ...segments: string[]): string {
  return ['/tournaments', slug, ...segments].join('/');
}

/** The absolute address people share — always the canonical host. */
export function tournamentUrl(slug: string, ...segments: string[]): string {
  return `${SITE_URL}${tournamentPath(slug, ...segments)}`;
}

// ── Labels ───────────────────────────────────────────────────────────────────

export const HUB_SECTION_LABEL: Record<HubSection, string> = {
  teams: 'Teams',
  squads: 'Squads',
  auction: 'Auction',
  fixtures: 'Fixtures',
  standings: 'Standings',
  statistics: 'Statistics',
  results: 'Results',
  awards: 'Awards',
};

/** Sections still shown, in navigation order. Unknown stored keys are ignored. */
export function visibleSections(hidden: readonly string[] | null | undefined): HubSection[] {
  const off = new Set(hidden ?? []);
  return HUB_SECTIONS.filter((s) => !off.has(s));
}

export const MATCH_STAGE_LABEL: Record<MatchStage, string> = {
  qualifier: 'Qualifier',
  eliminator: 'Eliminator',
  'round-of-16': 'Round of 16',
  'quarter-final': 'Quarter-final',
  'semi-final': 'Semi-final',
  'third-place': 'Third-place play-off',
  final: 'Final',
};

/** For tight spots — the matches screen's per-row picker, where width costs team names. */
export const MATCH_STAGE_SHORT: Record<MatchStage, string> = {
  qualifier: 'Qual',
  eliminator: 'Elim',
  'round-of-16': 'R16',
  'quarter-final': 'QF',
  'semi-final': 'SF',
  'third-place': '3rd',
  final: 'Final',
};

export const TOURNAMENT_STATUS_LABEL: Record<TournamentStatus, string> = {
  upcoming: 'Upcoming',
  'auction-live': 'Auction live',
  'auction-in-progress': 'Auction in progress',
  'auction-completed': 'Auction completed',
  live: 'Tournament live',
  completed: 'Completed',
};

/**
 * The name the hub leads with: "TSPL Season 3" when a short name is set,
 * otherwise the full name — with the season appended unless the name already
 * says it ("TSPL 2026" + "2026" stays "TSPL 2026").
 */
export function tournamentTitle(t: { name: string; shortName: string | null; season: string | null }): string {
  const lead = t.shortName?.trim() || t.name.trim();
  const season = t.season?.trim();
  if (!season || lead.toLowerCase().includes(season.toLowerCase())) return lead;
  return `${lead} ${season}`;
}

// ── Dates ────────────────────────────────────────────────────────────────────
// Stored dates are calendar days (YYYY-MM-DD), so they are read and printed in
// UTC — no timezone can move "17 October" to the 16th. `auctionAt` is an
// instant, printed in India time because that is where the app's leagues play.

const DAY = /^\d{4}-\d{2}-\d{2}$/;

function calendarDay(date: string): Date | null {
  if (!DAY.test(date)) return null;
  const d = new Date(`${date}T00:00:00Z`);
  return Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== date ? null : d;
}

const fmt = (d: Date, opts: Intl.DateTimeFormatOptions) =>
  d.toLocaleDateString('en-GB', { ...opts, timeZone: 'UTC' });

/** "17–18 October 2026", "30 September – 2 October 2026", or null with no start. */
export function formatDateRange(start: string | null, end: string | null): string | null {
  const s = start ? calendarDay(start) : null;
  const e = end ? calendarDay(end) : null;
  if (!s) return e ? `Until ${fmt(e, { day: 'numeric', month: 'long', year: 'numeric' })}` : null;
  if (!e || e.getTime() === s.getTime()) return fmt(s, { day: 'numeric', month: 'long', year: 'numeric' });
  const sameYear = s.getUTCFullYear() === e.getUTCFullYear();
  if (sameYear && s.getUTCMonth() === e.getUTCMonth()) {
    return `${s.getUTCDate()}–${fmt(e, { day: 'numeric', month: 'long', year: 'numeric' })}`;
  }
  if (sameYear) {
    return `${fmt(s, { day: 'numeric', month: 'long' })} – ${fmt(e, { day: 'numeric', month: 'long', year: 'numeric' })}`;
  }
  return `${fmt(s, { day: 'numeric', month: 'long', year: 'numeric' })} – ${fmt(e, { day: 'numeric', month: 'long', year: 'numeric' })}`;
}

/** "Fri, 17 Oct" — a fixture's day. */
export function formatFixtureDay(date: string): string {
  const d = calendarDay(date);
  return d ? fmt(d, { weekday: 'short', day: 'numeric', month: 'short' }) : date;
}

/** "Sat, 17 Oct 2026, 7:00 pm IST" — the auction's start. */
export function formatAuctionTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const text = d.toLocaleString('en-GB', {
    weekday: 'short', day: 'numeric', month: 'short', year: 'numeric',
    hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Kolkata',
  });
  return `${text} IST`;
}

// ── Matches ──────────────────────────────────────────────────────────────────

/** Where a match stands. A live match has no score on its row until it ends. */
export function matchState(m: Pick<PublicMatch, 'played' | 'scoring'>): HubMatch['status'] {
  if (m.scoring?.phase === 'live' || m.scoring?.phase === 'break') return 'live';
  return m.played ? 'completed' : 'upcoming';
}

type Dated = Pick<PublicMatch, 'id' | 'matchDate' | 'createdAt'>;

/** Soonest first, undated last, then the order added (round order for a generated list). */
export function fixtureOrder(a: Dated, b: Dated): number {
  if (a.matchDate !== b.matchDate) {
    if (!a.matchDate) return 1;
    if (!b.matchDate) return -1;
    return a.matchDate < b.matchDate ? -1 : 1;
  }
  return a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id);
}

/** "MATCH 07" */
export function matchNumberLabel(n: number): string {
  return `Match ${String(n).padStart(2, '0')}`;
}

/** One line for a finished match: the scorer's result, or the winner the organizers entered. */
export function resultLine(m: PublicMatch): string {
  if (m.scoring?.phase === 'completed' && m.scoring.resultText) return m.scoring.resultText;
  if (m.winnerTeamName) return `${m.winnerTeamName} won`;
  return m.team1Score || m.team2Score ? 'No result' : '';
}

// ── Lifecycle ────────────────────────────────────────────────────────────────

/** Whether the league is still taking cards: not closed, and with slots left. */
export function isRegistrationOpen(
  view: Pick<PublicLeagueView, 'registrationClosed' | 'totalPlayers' | 'registeredPlayers'>,
): boolean {
  return !view.registrationClosed && view.registeredPlayers < view.totalPlayers;
}

/**
 * The tournament's status, most decisive fact first: a decided final ends it;
 * an auction on air right now outranks everything before that; a started match
 * means the tournament is under way, but only while registration is still open
 * with slots left — a season with no final would otherwise read as live forever
 * once its last match is played; otherwise the auction's record decides between
 * "upcoming" and an auction that has happened.
 */
export function deriveTournamentStatus(
  // Only how many were sold matters, so a caller holding a count needn't load the cards
  view: Pick<PublicLeagueView, 'liveAuction' | 'auctionStatus' | 'registrationClosed' | 'totalPlayers' | 'registeredPlayers'>
    & { soldPlayers: { readonly length: number } },
  matches: readonly Pick<HubMatch, 'status'>[],
  finalPlayed: boolean,
): TournamentStatus {
  if (finalPlayed) return 'completed';
  if (view.liveAuction) return 'auction-live';
  if (isRegistrationOpen(view) && matches.some((m) => m.status !== 'upcoming')) return 'live';
  if (view.soldPlayers.length > 0) {
    return view.auctionStatus === 'complete' ? 'auction-completed' : 'auction-in-progress';
  }
  return 'upcoming';
}

/** Adds addresses, numbering, table positions and lifecycle to a public league view. */
export function buildTournamentHub(view: PublicLeagueView): TournamentHub {
  const teamSlugs = uniqueSlugs(view.teams, (t) => t.name, 'team');
  const anyPlayed = view.standings.some((s) => s.played > 0);
  const position = new Map(view.standings.map((s, i) => [s.teamId, i + 1]));
  const standingOf = new Map(view.standings.map((s) => [s.teamId, s]));
  const teams: HubTeam[] = view.teams.map((team, i) => {
    const row = standingOf.get(team.id);
    return {
      ...team,
      slug: teamSlugs[i],
      standing: anyPlayed && row ? { ...row, position: position.get(team.id)! } : null,
    };
  });
  const teamSlug = new Map(teams.map((t) => [t.id, t.slug]));

  // Slugs follow creation order, so rescheduling a match never renames it;
  // numbers follow the fixture order people read.
  const byCreation = [...view.matches].sort(
    (a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id),
  );
  const matchSlugs = uniqueSlugs(
    byCreation,
    (m) => `${teamSlug.get(m.team1Id) ?? m.team1Name} vs ${teamSlug.get(m.team2Id) ?? m.team2Name}`,
    'match',
  );
  const knockouts = byCreation.filter((m) => m.stage);
  const stageSlugs = uniqueSlugs(knockouts, (m) => m.stage!, 'match');
  const stageSlugOf = new Map(knockouts.map((m, i) => [m.id, stageSlugs[i]]));
  const slugOf = new Map(byCreation.map((m, i) => {
    const undecided = isSlot(m.team1Id) || isSlot(m.team2Id);
    return [m.id, (undecided && stageSlugOf.get(m.id)) || matchSlugs[i]];
  }));
  const matches: HubMatch[] = [...view.matches].sort(fixtureOrder).map((m, i) => ({
    ...m,
    slug: slugOf.get(m.id)!,
    stageSlug: stageSlugOf.get(m.id) ?? null,
    number: i + 1,
    status: matchState(m),
  }));

  const finals = matches.filter((m) => m.stage === 'final' && m.status === 'completed');
  const final = finals.length > 0 ? finals[finals.length - 1] : null;
  const ref = (teamId: string): HubTeamRef | null => {
    const team = teams.find((t) => t.id === teamId);
    return team ? { teamId: team.id, name: team.name, colorHex: team.colorHex, slug: team.slug } : null;
  };
  const champion = final?.winnerTeamId ? ref(final.winnerTeamId) : null;
  const runnerUp = final?.winnerTeamId
    ? ref(final.winnerTeamId === final.team1Id ? final.team2Id : final.team1Id)
    : null;

  return {
    league: view,
    teams,
    matches,
    status: deriveTournamentStatus(view, matches, final !== null),
    sections: visibleSections(view.hubHiddenSections),
    final,
    champion,
    runnerUp,
  };
}

// ── Organizer settings ───────────────────────────────────────────────────────

/** The hub fields an organizer can write through `PATCH /api/leagues/[id]/hub`. */
export type HubPatch = Partial<Pick<League,
  | 'slug' | 'shortName' | 'season' | 'description' | 'venue' | 'startDate' | 'endDate'
  | 'auctionAt' | 'overs' | 'ballType' | 'coverUrl' | 'logoUrl' | 'hubHiddenSections'>>;

export const HUB_TEXT_LIMITS = {
  shortName: 24,
  season: 40,
  description: 1000,
  venue: 120,
  ballType: 30,
} as const;

const CLOUDINARY_PREFIX = 'https://res.cloudinary.com/';

/**
 * Validates and normalises a settings body field by field. Only keys present
 * in the body are returned, so a partial save leaves the rest alone. `current`
 * is the league as stored, so the date order can be checked against whichever
 * end the body doesn't change.
 */
export function parseHubSettings(
  body: Record<string, unknown>,
  current: Pick<League, 'startDate' | 'endDate'>,
): { ok: true; patch: HubPatch } | { ok: false; error: string } {
  const patch: HubPatch = {};
  const has = (key: string) => Object.prototype.hasOwnProperty.call(body, key);

  if (has('slug')) {
    const slug = typeof body.slug === 'string' ? body.slug.trim().toLowerCase() : '';
    if (!isValidTournamentSlug(slug)) {
      return {
        ok: false,
        error: `The address must be ${SLUG_MIN_LENGTH}–${SLUG_MAX_LENGTH} lowercase letters, numbers or single hyphens`,
      };
    }
    patch.slug = slug;
  }

  for (const key of Object.keys(HUB_TEXT_LIMITS) as (keyof typeof HUB_TEXT_LIMITS)[]) {
    if (!has(key)) continue;
    const value = body[key];
    if (value !== null && typeof value !== 'string') return { ok: false, error: `${key} must be text` };
    const text = (value ?? '').replace(/\r\n/g, '\n').trim();
    if (text.length > HUB_TEXT_LIMITS[key]) {
      return { ok: false, error: `${key} can be at most ${HUB_TEXT_LIMITS[key]} characters` };
    }
    patch[key] = text || null;
  }

  for (const key of ['startDate', 'endDate'] as const) {
    if (!has(key)) continue;
    const value = body[key];
    if (value === null || value === '') { patch[key] = null; continue; }
    if (typeof value !== 'string' || !calendarDay(value)) return { ok: false, error: `${key} must be a date (YYYY-MM-DD)` };
    patch[key] = value;
  }
  const start = patch.startDate !== undefined ? patch.startDate : current.startDate;
  const end = patch.endDate !== undefined ? patch.endDate : current.endDate;
  if (start && end && end < start) return { ok: false, error: 'The end date cannot be before the start date' };

  if (has('auctionAt')) {
    const value = body.auctionAt;
    if (value === null || value === '') {
      patch.auctionAt = null;
    } else {
      const d = typeof value === 'string' ? new Date(value) : null;
      if (!d || Number.isNaN(d.getTime())) return { ok: false, error: 'auctionAt must be a date and time' };
      patch.auctionAt = d.toISOString();
    }
  }

  if (has('overs')) {
    const value = body.overs;
    if (value === null || value === '') {
      patch.overs = null;
    } else {
      const overs = Number(value);
      if (!Number.isInteger(overs) || overs < 1 || overs > 100) return { ok: false, error: 'Overs must be a whole number from 1 to 100' };
      patch.overs = overs;
    }
  }

  for (const key of ['coverUrl', 'logoUrl'] as const) {
    if (!has(key)) continue;
    const value = body[key];
    if (value === null || value === '') {
      // The logo column is NOT NULL, with '' meaning "no logo"
      if (key === 'logoUrl') patch.logoUrl = '';
      else patch.coverUrl = null;
      continue;
    }
    if (typeof value !== 'string' || !value.startsWith(CLOUDINARY_PREFIX) || value.length > 1000) {
      return { ok: false, error: `${key} must be an uploaded image` };
    }
    patch[key] = value;
  }

  if (has('hubHiddenSections')) {
    const value = body.hubHiddenSections;
    if (value !== null && !Array.isArray(value)) return { ok: false, error: 'hubHiddenSections must be a list' };
    const list = (value ?? []) as unknown[];
    if (!list.every((s) => typeof s === 'string' && (HUB_SECTIONS as readonly string[]).includes(s))) {
      return { ok: false, error: 'Unknown hub section' };
    }
    patch.hubHiddenSections = HUB_SECTIONS.filter((s) => list.includes(s));
  }

  return { ok: true, patch };
}
