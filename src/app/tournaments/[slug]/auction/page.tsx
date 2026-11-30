import { Gavel, IndianRupee, TrendingUp, UserX, Users } from 'lucide-react';
import { formatINR } from '@/lib/utils';
import { formatAuctionTime, tournamentTitle } from '@/lib/tournament';
import { hubMetadata, requireTournament, tournamentPageMetadata } from '@/lib/tournamentHub';
import {
  ContentSection,
  EmptyState,
  HubPageHeader,
  LeaderList,
  MetricTile,
  PlayerAvatar,
  StatusBadge,
  TeamDot,
} from '@/components/tournament/HubUi';
import { TeamSpending, topBuyRows } from '@/components/tournament/HubBlocks';
import Countdown from '@/components/tournament/Countdown';
import LiveAuctionPanel from '@/components/tournament/LiveAuctionPanel';

type Params = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Params) {
  const { slug } = await params;
  return tournamentPageMetadata(slug, 'auction', (hub) => {
    const name = tournamentTitle(hub.league);
    const { soldPlayers, totalSpend } = hub.league;
    const top = soldPlayers[0];
    const description = soldPlayers.length > 0
      ? `${name} auction results: ${soldPlayers.length} players sold for ${formatINR(totalSpend)}.${top ? ` Highest buy: ${top.name} for ${formatINR(top.soldPrice ?? 0)}.` : ''}`
      : `The ${name} player auction — follow it live and see every team's buys.`;
    return hubMetadata(hub, { title: `${name} Auction`, description, segments: ['auction'], empty: soldPlayers.length === 0 && !hub.league.liveAuction });
  });
}

export default async function AuctionPage({ params }: Params) {
  const { slug } = await params;
  const hub = await requireTournament(slug, 'auction');
  const { league } = hub;
  const name = tournamentTitle(league);
  const { soldPlayers, unsoldPlayers, availablePlayers, totalSpend } = league;
  const teamById = new Map(hub.teams.map((t) => [t.id, t]));
  const top = soldPlayers[0];
  const average = soldPlayers.length > 0 ? Math.round(totalSpend / soldPlayers.length) : 0;
  const auctionStatus = hub.status === 'auction-live' ? 'auction-live'
    : league.auctionStatus === 'complete' ? 'auction-completed'
    : league.auctionStatus === 'in-progress' ? 'auction-in-progress' : 'upcoming';

  return (
    <>
      <HubPageHeader eyebrow={name} title="Auction">
        <div className="mt-3"><StatusBadge status={auctionStatus} /></div>
      </HubPageHeader>

      <LiveAuctionPanel leagueId={league.id} watchHref={`/leagues/${league.id}/watch`} />

      {soldPlayers.length === 0 && !league.liveAuction ? (
        <div className="mt-4 space-y-4">
          <EmptyState icon={Gavel} title="The auction hasn't started yet. Stay tuned.">
            {league.auctionAt ? `Scheduled for ${formatAuctionTime(league.auctionAt)}.` : 'When it starts, you can follow every bid live right here.'}
          </EmptyState>
          {league.auctionAt && (
            <div className="flex justify-center">
              <Countdown target={league.auctionAt} fallback={formatAuctionTime(league.auctionAt)} doneLabel="The auction is about to begin" />
            </div>
          )}
        </div>
      ) : (
        <>
          <section aria-label="Auction in numbers" className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <MetricTile label="Players sold" value={String(soldPlayers.length)} icon={Users} />
            <MetricTile label="Unsold" value={String(unsoldPlayers.length)} icon={UserX} />
            <MetricTile label="Total value" value={formatINR(totalSpend)} icon={IndianRupee} hint={average > 0 ? `Average ${formatINR(average)}` : undefined} />
            {top ? <MetricTile label="Highest buy" value={formatINR(top.soldPrice ?? 0)} icon={TrendingUp} hint={`${top.name}${top.teamId && teamById.get(top.teamId) ? ` → ${teamById.get(top.teamId)!.name}` : ''}`} /> : null}
          </section>

          {soldPlayers.length > 0 && (
            <ContentSection id="highlights" title="Highlights" className="mt-8">
              <div className="grid gap-3 md:grid-cols-2">
                <LeaderList title="Highest bids" icon={Gavel} rows={topBuyRows(hub, 10)} />
                <TeamSpending hub={hub} />
              </div>
            </ContentSection>
          )}

          {soldPlayers.length > 0 && (
            <ContentSection id="sold" title={`Sold players · ${soldPlayers.length}`}>
              <div className="overflow-x-auto rounded-2xl border border-border bg-card">
                <table className="w-full min-w-120 text-sm">
                  <caption className="sr-only">{name} sold players, highest price first</caption>
                  <thead className="border-b border-border bg-muted/40 text-[11px] uppercase tracking-wide text-muted-foreground">
                    <tr>
                      <th scope="col" className="w-10 px-3 py-2.5 text-center font-semibold">#</th>
                      <th scope="col" className="px-3 py-2.5 text-left font-semibold">Player</th>
                      <th scope="col" className="px-3 py-2.5 text-left font-semibold">Team</th>
                      <th scope="col" className="px-4 py-2.5 text-right font-semibold">Price</th>
                    </tr>
                  </thead>
                  <tbody>
                    {soldPlayers.map((p, i) => {
                      const team = p.teamId ? teamById.get(p.teamId) : undefined;
                      return (
                        <tr key={p.id} className="border-b border-border/50 last:border-0">
                          <td className="px-3 py-2 text-center text-xs font-bold tabular-nums text-muted-foreground">{i + 1}</td>
                          <th scope="row" className="px-3 py-2 text-left font-normal">
                            <span className="flex min-w-0 items-center gap-2.5">
                              <PlayerAvatar name={p.name} photo={p.photo} size={30} />
                              <span className="min-w-0">
                                <span className="block truncate font-semibold">{p.name}</span>
                                <span className="block truncate text-xs text-muted-foreground">{p.role}</span>
                              </span>
                            </span>
                          </th>
                          <td className="px-3 py-2">
                            {team ? <span className="flex min-w-0 items-center gap-2"><TeamDot color={team.colorHex} /><span className="truncate">{team.name}</span></span> : '—'}
                          </td>
                          <td className="px-4 py-2 text-right font-black tabular-nums text-primary">{formatINR(p.soldPrice ?? 0)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </ContentSection>
          )}

          {unsoldPlayers.length > 0 && (
            <ContentSection id="unsold" title={`Unsold · ${unsoldPlayers.length}`}>
              <ul className="grid gap-x-6 gap-y-1 rounded-2xl border border-border bg-card p-4 sm:grid-cols-2 lg:grid-cols-3">
                {unsoldPlayers.map((p) => (
                  <li key={p.id} className="flex items-center gap-2.5 py-1.5">
                    <PlayerAvatar name={p.name} photo={p.photo} size={30} />
                    <span className="min-w-0 truncate text-sm"><span className="font-semibold">{p.name}</span><span className="text-muted-foreground"> · {p.role}</span></span>
                  </li>
                ))}
              </ul>
            </ContentSection>
          )}

          {availablePlayers.length > 0 && (
            <ContentSection id="pool" title={`Yet to be auctioned · ${availablePlayers.length}`}>
              <ul className="grid gap-x-6 gap-y-1 rounded-2xl border border-border bg-card p-4 sm:grid-cols-2 lg:grid-cols-3">
                {availablePlayers.map((p) => (
                  <li key={p.id} className="flex items-center gap-2.5 py-1.5">
                    <PlayerAvatar name={p.name} photo={p.photo} size={30} />
                    <span className="min-w-0 truncate text-sm"><span className="font-semibold">{p.name}</span><span className="text-muted-foreground"> · {p.role}</span></span>
                  </li>
                ))}
              </ul>
            </ContentSection>
          )}
        </>
      )}
    </>
  );
}
