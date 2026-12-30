import { getLeagueOverviews, getLeagueTopBuys, getPublicLeagues } from '@/lib/store';
import { SITE_NAME, buildPageMetadata } from '@/lib/seo';
import { JsonLd, webPageSchema, breadcrumbSchema, itemListSchema } from '@/lib/jsonLd';
import { getTemplate } from '@/lib/templates';
import { isRegistrationOpen } from '@/lib/tournament';
import type { League, LeagueOverview, LeagueTopBuy } from '@/lib/types';
import DiscoverClient, { type DiscoverLeague } from './DiscoverClient';

// Prerendered and regenerated every 5 minutes rather than rendered per-request.
// The list is identical for every visitor, and rendering it on demand meant each
// visit paid a cold serverless start plus a database round-trip — measured at
// ~4.4s from a cold edge. Five minutes is well inside how often a crawler or a
// visitor needs the directory to be accurate.
export const revalidate = 300;

const PAGE_PATH = '/leagues/discover';
const PAGE_TITLE = 'Discover Leagues';
const PAGE_DESCRIPTION =
  'Browse public cricket leagues or join one with a code — premium player ' +
  'cards, live auctions and leaderboards, all on Pickbid.';

export const metadata = buildPageMetadata({
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  path: PAGE_PATH,
});

/**
 * Only what a card draws, so the creator id and join code never reach the
 * page's payload. The stage is the Tournament Hub's, from the same overview
 * query as the My Leagues dashboard.
 */
function toDiscoverLeague(league: League, overview: LeagueOverview | undefined, topBuy: LeagueTopBuy | undefined): DiscoverLeague {
  const registered = overview?.registered ?? 0;
  return {
    id: league.id,
    name: league.name,
    conductedBy: league.conductedBy,
    logoUrl: league.logoUrl,
    accentRgb: getTemplate(league.templateId).accentRgb,
    status: overview?.status ?? 'upcoming',
    canJoin: isRegistrationOpen({ registrationClosed: league.registrationClosed, totalPlayers: league.totalPlayers, registeredPlayers: registered }),
    registered,
    teams: overview?.teams ?? 0,
    matches: overview?.matches ?? 0,
    champion: overview?.champion?.name ?? null,
    topBuy: topBuy ?? null,
  };
}

export default async function DiscoverPage() {
  let leagues: DiscoverLeague[] = [];
  try {
    const publicLeagues = await getPublicLeagues(50);
    const ids = publicLeagues.map((l) => l.id);
    const [overviews, topBuys] = await Promise.all([getLeagueOverviews(ids), getLeagueTopBuys(ids)]);
    leagues = publicLeagues.map((l) => toDiscoverLeague(l, overviews[l.id], topBuys[l.id]));
  } catch (err) {
    // Database hiccup — render the page shell; join-by-code still works.
    console.error('Discover: loading public leagues failed', err);
  }

  // Tell search engines this page is a list of the public leagues on the site.
  // League names are user-supplied, so this goes through the escaping serializer
  // in `JsonLd` rather than a raw JSON.stringify.
  const schemas = [
    webPageSchema({
      path: PAGE_PATH,
      name: PAGE_TITLE,
      description: PAGE_DESCRIPTION,
    }),
    breadcrumbSchema([
      { name: 'Home', path: '/' },
      { name: PAGE_TITLE, path: PAGE_PATH },
    ]),
    itemListSchema({
      name: `Public cricket leagues on ${SITE_NAME}`,
      items: leagues.map((league) => ({
        name: league.name,
        path: `/leagues/${league.id}`,
      })),
    }),
  ];

  return (
    <>
      <JsonLd data={schemas} />
      <DiscoverClient initialLeagues={leagues} />
    </>
  );
}
