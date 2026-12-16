'use client';

import { useCallback, useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import BidBoard from '@/components/broadcast/BidBoard';
import Stat from '@/components/broadcast/Stat';
import { useLeagueRevision } from '@/components/league/LeagueChrome';
import type { LeagueWithPlayers } from '@/lib/types';
import { cleanPlayerName, formatINR } from '@/lib/utils';

/** Most bids shown on the board (the top three on the stage and the strips under them). */
const MAX_RANKS = 20;

export default function LeaderboardPage() {
  const router = useRouter();
  const { id } = useParams<{ id: string }>();
  const [data, setData] = useState<LeagueWithPlayers | null>(null);

  const fetchLeague = useCallback(async () => {
    const res = await fetch(`/api/leagues/${id}`);
    if (!res.ok) { router.push('/'); return; }
    const json: LeagueWithPlayers = await res.json();
    // Leaderboard is open on public leagues; private ones stay creator-only
    if (!json.canManage && !json.isPublic) { router.push(`/leagues/${id}`); return; }
    setData(json);
  }, [id, router]);

  // The sidebar can reset the auction under this page, so reload when it says it has
  const leagueRevision = useLeagueRevision();
  useEffect(() => {
    void (async () => { await fetchLeague(); })();
  }, [fetchLeague, leagueRevision]);

  if (!data) {
    return (
      <div role="status" aria-label="Loading leaderboard">
        <div className="h-160 bg-muted shimmer" />
        <div className="mx-auto grid max-w-7xl gap-2 px-4 py-8 sm:px-6 xl:grid-cols-2 xl:gap-x-4">
          {[1, 2, 3, 4].map(n => <div key={n} className="h-18 rounded-lg bg-muted shimmer" />)}
        </div>
      </div>
    );
  }

  const teamById = new Map(data.teams.map(t => [t.id, t]));
  // With the roster hidden the viewer holds only a few cards, and ranking those
  // would crown the wrong player
  const sold = (data.rosterHidden ? [] : data.players)
    .filter(p => p.teamId && (p.soldPrice ?? 0) > 0)
    .sort((a, b) => (b.soldPrice ?? 0) - (a.soldPrice ?? 0));
  const total = sold.reduce((sum, p) => sum + (p.soldPrice ?? 0), 0);
  const topPrice = sold[0]?.soldPrice ?? 0;

  return (
    <BidBoard
      description={`${data.name}, highest winning bids of the auction.`}
      backHref={`/leagues/${id}`}
      emptyText={data.rosterHidden
        ? 'The organizer has hidden the full roster, so the leaderboard isn’t shown.'
        : 'No winning bids yet. The leaderboard fills up as players are sold in the auction.'}
      stats={sold.length > 0 && (
        <>
          <Stat label="Highest bid" value={formatINR(topPrice)} />
          <Stat label="Average winning bid" value={formatINR(total / sold.length)} />
          <div className="max-md:col-span-2">
            <Stat label="Players bought" value={sold.length} of={`for ${formatINR(total)}`} />
          </div>
        </>
      )}
      entries={sold.slice(0, MAX_RANKS).map(p => {
        const team = teamById.get(p.teamId!);
        return {
          id: p.id,
          name: cleanPlayerName(p.name),
          photo: p.photo,
          isIcon: p.isIcon,
          teamName: team?.name ?? 'Unknown team',
          teamColor: team?.colorHex ?? '#64748b',
          href: `/leagues/${id}/teams/${p.teamId}`,
          figure: formatINR(p.soldPrice ?? 0),
          fill: (p.soldPrice ?? 0) / topPrice,
        };
      })}
    />
  );
}
