/**
 * Server-side loaders and metadata for the Tournament Hub (`/tournaments/*`).
 *
 * Every hub page goes through `loadTournament`, which reads the league through
 * `getPublicLeagueViewBySlug` — the same sanitized path the public league page
 * uses — so the hub can never publish more than that view does, and a private
 * league answers 404 exactly like a slug that doesn't exist. Both loaders are
 * wrapped in React's `cache`, so the layout, `generateMetadata` and the page
 * share one set of queries per render; the pages themselves are ISR-cached
 * (see the `[slug]` layout), so a WhatsApp group opening the link at once
 * costs one render, not one per phone.
 */
import { cache } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { getLeague, getLeagueScoredLines, getPublicLeagueViewBySlug } from './store';
import { aggregateLeagueStats, matchAwards, type MatchAwards } from './scoring';
import { buildTournamentHub, formatDateRange, tournamentPath, tournamentTitle } from './tournament';
import { SITE_NAME } from './seo';
import type { HubSection, PublicLeagueView, PublicPlayer, TournamentHub, TournamentStats } from './types';

export const loadTournament = cache(async (slug: string): Promise<TournamentHub | null> => {
  const view = await getPublicLeagueViewBySlug(slug.toLowerCase());
  return view ? buildTournamentHub(view) : null;
});

/**
 * The hub for a page, or the 404 page: for a missing or private tournament,
 * and for a section its organizers switched off.
 */
export async function requireTournament(slug: string, section?: HubSection): Promise<TournamentHub> {
  const hub = await loadTournament(slug);
  if (!hub || (section && !hub.sections.includes(section))) notFound();
  return hub;
}

/** `generateMetadata` for a hub page: nothing indexable when the page would 404. */
export async function tournamentPageMetadata(
  slug: string,
  section: HubSection | null,
  build: (hub: TournamentHub) => Metadata,
): Promise<Metadata> {
  const hub = await loadTournament(slug);
  if (!hub || (section && !hub.sections.includes(section))) return { robots: { index: false, follow: false } };
  return build(hub);
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * `/tournaments/{league id}` → the league's real hub address. Gives every
 * league a permanent link that survives an organizer renaming the slug. Only
 * for public leagues: a private one stays indistinguishable from a typo.
 */
export async function hubAddressForLeagueId(param: string): Promise<string | null> {
  if (!UUID.test(param)) return null;
  const league = await getLeague(param).catch(() => null);
  return league?.isPublic ? tournamentPath(league.slug) : null;
}

/**
 * Drops a tournament's cached hub pages so an organizer's change shows on the
 * next visit rather than when the 30-second cache ages out. Called from route
 * handlers after writes that change what the hub *is* — visibility, address,
 * details, fixtures — and with the old slug too when the address moves, so the
 * old one stops answering at once. Best-effort: never fails the write.
 */
export function revalidateHub(...slugs: (string | null | undefined)[]): void {
  for (const slug of new Set(slugs.filter((s): s is string => !!s))) {
    try {
      revalidatePath(tournamentPath(slug), 'layout');
    } catch (error) {
      console.error('Error revalidating tournament hub:', error);
    }
  }
}

/** Scorecard-backed leaderboards and per-match awards. One light query. */
export const loadTournamentStats = cache(async (leagueId: string): Promise<TournamentStats> => {
  const scored = await getLeagueScoredLines(leagueId);
  const awards: Record<string, MatchAwards> = {};
  for (const m of scored) {
    if (!m.matchId || !m.summary) continue;
    const a = matchAwards(m.lines, m.summary);
    if (a) awards[m.matchId] = a;
  }
  return { stats: aggregateLeagueStats(scored), matchAwards: awards };
});

/** Every card in the league, by id — to put faces on stats rows and award cards. */
export function playersById(view: PublicLeagueView): Map<string, PublicPlayer> {
  const map = new Map<string, PublicPlayer>();
  for (const team of view.teams) for (const p of team.players) map.set(p.id, p);
  for (const p of [...view.soldPlayers, ...view.unsoldPlayers, ...view.availablePlayers]) map.set(p.id, p);
  return map;
}

/** Whether a section is switched on — pages 404 when it isn't. */
export function hasSection(hub: TournamentHub, section: HubSection): boolean {
  return hub.sections.includes(section);
}

/**
 * The facts a description can honestly add: team count, dates, venue. Never a
 * number that isn't on a row.
 */
export function tournamentFacts(hub: TournamentHub): string[] {
  const { league } = hub;
  const facts: string[] = [];
  if (hub.teams.length > 0) facts.push(`${hub.teams.length} ${hub.teams.length === 1 ? 'team' : 'teams'}`);
  if (league.overs) facts.push(`${league.overs} overs`);
  const dates = formatDateRange(league.startDate, league.endDate);
  if (dates) facts.push(dates);
  if (league.venue) facts.push(league.venue);
  return facts;
}

/**
 * Metadata for one hub page. Canonical, Open Graph and Twitter are stated in
 * full on every page: a page that declares its own `openGraph` drops the image
 * the `[slug]` segment's `opengraph-image` would otherwise lend it (see the
 * note on `DEFAULT_OG_IMAGE` in seo.ts), so the image is named explicitly.
 */
export function hubMetadata(
  hub: TournamentHub,
  {
    title,
    description,
    segments = [],
    empty = false,
  }: {
    title: string;
    description: string;
    segments?: string[];
    /** Nothing on the page yet (no fixtures, no results…): keep it out of the index until there is. */
    empty?: boolean;
  },
): Metadata {
  const slug = hub.league.slug;
  const path = tournamentPath(slug, ...segments);
  const name = tournamentTitle(hub.league);
  const alt = `${name} — on ${SITE_NAME}`;
  const fullTitle = `${title} · ${SITE_NAME}`;
  return {
    title,
    description,
    alternates: { canonical: path },
    ...(empty ? { robots: { index: false, follow: true } } : {}),
    openGraph: {
      type: 'website',
      siteName: SITE_NAME,
      title: fullTitle,
      description,
      url: path,
      locale: 'en_US',
      images: [{ url: tournamentPath(slug, 'opengraph-image'), width: 1200, height: 630, alt }],
    },
    twitter: {
      card: 'summary_large_image',
      title: fullTitle,
      description,
      images: [{ url: tournamentPath(slug, 'twitter-image'), width: 1200, height: 630, alt }],
    },
  };
}

/** "Follow TSPL Season 3 on Pickbid — …" — the overview's description. */
export function overviewDescription(hub: TournamentHub): string {
  const name = tournamentTitle(hub.league);
  const has = (s: HubSection) => hub.sections.includes(s);
  const parts = [
    has('teams') || has('squads') ? 'teams, squads' : '',
    has('auction') ? 'auction results' : '',
    has('fixtures') ? 'fixtures' : '',
    has('results') ? 'live scores and results' : '',
    has('standings') ? 'standings' : '',
    has('statistics') ? 'player statistics' : '',
  ].filter(Boolean);
  const list = parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}` : parts[0] ?? 'the official tournament page';
  const facts = tournamentFacts(hub);
  return `Follow ${name} on ${SITE_NAME} — ${list}.${facts.length ? ` ${facts.join(' · ')}.` : ''}`;
}
