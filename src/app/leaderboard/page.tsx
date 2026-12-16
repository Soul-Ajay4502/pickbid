import { getTopBids } from '@/lib/store';
import { buildPageMetadata } from '@/lib/seo';
import { JsonLd, webPageSchema, breadcrumbSchema } from '@/lib/jsonLd';
import BidBoard, { type BidBoardEntry } from '@/components/broadcast/BidBoard';
import type { TopBid } from '@/lib/types';
import { cleanPlayerName, formatINR } from '@/lib/utils';

// The board reflects sales as they happen and the database isn't reachable
// at build time — render per-request.
export const dynamic = 'force-dynamic';

const PAGE_PATH = '/leaderboard';
const PAGE_TITLE = 'Global Leaderboard';
const PAGE_DESCRIPTION =
  'The top 20 buys across every cricket league on Pickbid, ranked by share of ' +
  "the team's purse so leagues of any budget compare fairly — updated live.";

export const metadata = buildPageMetadata({
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  path: PAGE_PATH,
});

/**
 * Share of the team's purse. One decimal keeps the ranking legible when buys
 * land within a fraction of a point of each other.
 */
function pct(share: number): string {
  const p = share * 100;
  return p > 0 && p < 0.1 ? '<0.1%' : `${p.toFixed(1)}%`;
}

function toEntry(bid: TopBid): BidBoardEntry {
  // The board ranks a player's best buy only; the tag says there were others
  const buys = [bid, ...bid.otherBuys];
  return {
    id: bid.playerId,
    name: cleanPlayerName(bid.playerName),
    photo: bid.photo,
    isIcon: bid.isIcon,
    teamName: bid.teamName,
    teamColor: bid.teamColor,
    leagueName: bid.leagueName,
    href: `/leagues/${bid.leagueId}/leaderboard`,
    figure: pct(bid.purseShare),
    detail: `${formatINR(bid.soldPrice)} of ${formatINR(bid.teamBudget)}`,
    fill: bid.purseShare,
    tag: buys.length > 1 ? {
      label: `${buys.length} leagues`,
      detail: `Big buys in ${buys.length} leagues:\n`
        + buys.map(b => `${b.leagueName}: ${pct(b.purseShare)} (${formatINR(b.soldPrice)})`).join('\n'),
    } : undefined,
  };
}

export default async function GlobalLeaderboardPage() {
  let bids: TopBid[] = [];
  try {
    bids = await getTopBids(20);
  } catch {
    // Database hiccup — render the empty state rather than a 500.
  }
  return (
    <>
      <JsonLd
        data={[
          webPageSchema({
            path: PAGE_PATH,
            name: PAGE_TITLE,
            description: PAGE_DESCRIPTION,
          }),
          breadcrumbSchema([
            { name: 'Home', path: '/' },
            { name: PAGE_TITLE, path: PAGE_PATH },
          ]),
        ]}
      />
      <BidBoard
        description="The biggest buys across every league, ranked by how much of the team’s purse each one took, so small and large budgets compare fairly. Each player appears once, at their best."
        entries={bids.map(toEntry)}
        emptyText="No winning bids yet. The leaderboard fills up as players are sold in auctions."
      />
    </>
  );
}
