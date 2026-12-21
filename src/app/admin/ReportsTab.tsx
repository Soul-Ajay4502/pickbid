'use client';

import { useState } from 'react';
import { Star, ArrowUpRight } from 'lucide-react';
import type { AdminOverview, AdminSplitKey, AdminTotals } from '@/lib/types';
import { Panel, MetricList, BarList, Segmented, Avatar, num, inr, pct, type MetricRow } from './ui';

/**
 * The deep read of the platform: every count the database gives, the
 * leaderboards and the distributions. Kept off the dashboard so that screen
 * answers "how are we doing and what needs me" at a glance; this one is for
 * when there's time to dig. Aggregates only, like the dashboard.
 */
const SPLITS: { key: AdminSplitKey; title: string }[] = [
  { key: 'role', title: 'Player roles' },
  { key: 'bowling', title: 'Bowling styles' },
  { key: 'batting', title: 'Batting hands' },
  { key: 'template', title: 'Card templates' },
  { key: 'badge', title: 'Most-held badges' },
  { key: 'idProof', title: 'ID documents on file' },
  { key: 'source', title: 'Auction log by screen' },
  { key: 'ball', title: 'Ball type' },
];

type Group = 'leagues' | 'cards' | 'accounts' | 'auction' | 'matches' | 'community';

/** The statement: every count the database gives, grouped for the health panel. */
function healthRows(t: AdminTotals): Record<Group, MetricRow[]> {
  return {
    leagues: [
      { label: 'Public', value: t.publicLeagues, of: t.leagues },
      { label: 'Private', value: t.leagues - t.publicLeagues, of: t.leagues },
      { label: 'Registration open', value: t.registrationOpen, of: t.leagues },
      { label: 'Certificates released', value: t.certificatesReleased, of: t.leagues },
      { label: 'ID proof required', value: t.idProofLeagues, of: t.leagues },
      { label: 'Fee receipt required', value: t.receiptLeagues, of: t.leagues },
      { label: 'Base price set', value: t.basePriceLeagues, of: t.leagues },
      { label: 'Squad limits set', value: t.squadLimitLeagues, of: t.leagues },
      { label: 'Auctions scheduled ahead', value: t.upcomingAuctions },
    ],
    cards: [
      { label: 'Linked to an account', value: t.linkedCards, of: t.players },
      { label: 'Anonymous', value: t.players - t.linkedCards, of: t.players, hint: 'join link only' },
      { label: 'Sold', value: t.playersSold, of: t.players },
      { label: 'Unsold', value: t.unsold, of: t.players },
      { label: 'Still in the pool', value: t.inPool, of: t.players },
      { label: 'Icon players', value: t.icons, of: t.players },
      { label: 'Wicketkeepers', value: t.wicketKeepers, of: t.players },
      { label: 'Fee receipt uploaded', value: t.receipts, of: t.players },
      { label: 'Fee marked received', value: t.feesReceived, of: t.players },
      { label: 'Career stats filled in', value: t.cardsWithStats, of: t.players },
    ],
    accounts: [
      { label: 'Profile complete', value: t.profilesComplete, of: t.users },
      { label: 'ID proof on file', value: t.idProofsOnFile, of: t.users },
      { label: 'Phone on file', value: t.phonesOnFile, of: t.users },
      { label: 'Signed in this week', value: t.active7d, of: t.users },
      { label: 'Signed in within 30 days', value: t.active30d, of: t.users },
      { label: 'Earned a badge', value: t.badgeHolders, of: t.users },
      { label: 'Weekly streak alive', value: t.activeStreaks, of: t.users },
    ],
    auction: [
      { label: 'Purse in auctioned leagues', value: inr(t.auctionedPurse, true) },
      { label: 'Spent at auction', value: inr(t.auctionValue) },
      { label: 'Purse across all teams', value: inr(t.totalPurse, true), hint: 'incl. unused' },
      { label: 'Auction log entries', value: t.changes },
      { label: 'Sales this week', value: t.sales7d },
      { label: 'Sales in 30 days', value: t.sales30d },
    ],
    matches: [
      { label: 'Played', value: t.matchesPlayed, of: t.matches },
      { label: 'Upcoming (dated)', value: t.matchesUpcoming, of: t.matches },
      { label: 'Knockout fixtures', value: t.knockouts, of: t.matches },
      { label: 'Scored ball by ball', value: t.scorecards, of: t.matches },
      { label: 'Scorecards completed', value: t.scorecardsCompleted, of: t.scorecards },
      { label: 'Being scored now', value: t.scorecardsLive },
    ],
    community: [
      { label: 'Co-organizer seats', value: t.coOrganizers },
      { label: 'Team officials', value: t.officials },
      { label: 'Sponsors', value: t.sponsors },
      { label: 'Ledgers written', value: t.ledgers, hint: `${t.ledgersPublished} published` },
      { label: 'Badge tiers awarded', value: t.badgeTiers },
      { label: 'Longest weekly streak', value: `${t.longestStreak} wk` },
    ],
  };
}

/** A ranked row shared by the three leaderboards. */
function RankRow({ rank, lead, title, sub, value, note }: {
  rank: number; lead: React.ReactNode; title: React.ReactNode; sub: string; value: string; note: string;
}) {
  return (
    <li className="flex items-center gap-3 py-2.5 text-sm first:pt-0 last:pb-0">
      <span className="w-4 text-right text-xs tabular-nums text-muted-foreground">{rank}</span>
      {lead}
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">{title}</span>
        <span className="block truncate text-xs text-muted-foreground">{sub}</span>
      </span>
      <span className="shrink-0 text-right leading-tight">
        <span className="block font-semibold tabular-nums">{value}</span>
        <span className="block text-[11px] tabular-nums text-muted-foreground">{note}</span>
      </span>
    </li>
  );
}

export default function ReportsTab({ overview }: { overview: AdminOverview }) {
  const t = overview.totals;
  const [group, setGroup] = useState<Group>('leagues');
  const [board, setBoard] = useState<'buys' | 'auctions' | 'organizers'>('buys');
  const { topLeagues, topOrganizers, topBids } = overview;
  const splits = SPLITS.filter(({ key }) => {
    const list = overview.splits[key];
    return list.length > 1 || (list.length === 1 && list[0].label !== 'Not set');
  });
  const rows = healthRows(t);
  const purseUsed = t.auctionedPurse ? Math.min(100, (t.auctionValue / t.auctionedPurse) * 100) : 0;

  return (
    <div className="space-y-6">
      <Panel title="Money at auction" eyebrow={`${num(t.playersSold)} players sold across ${num(t.auctionsRun)} auctions`}>
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
          <div>
            <p className="text-4xl font-semibold tracking-tight">{inr(t.auctionValue)}</p>
            <div className="mt-4 flex items-baseline justify-between text-xs text-muted-foreground">
              <span>Purse used in auctioned leagues</span>
              <span className="font-semibold text-foreground">{pct(t.auctionValue, t.auctionedPurse, 1)}</span>
            </div>
            <div className="mt-2 h-2 rounded-full bg-foreground/8" aria-hidden>
              <div className="h-full rounded-full bg-(--lp-accent)" style={{ width: `${purseUsed}%` }} />
            </div>
          </div>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-4 text-sm sm:grid-cols-3">
            {([
              ['Average sale', t.playersSold ? inr(t.auctionValue / t.playersSold) : '—'],
              ['Highest sale', inr(t.topSale)],
              ['Auctions run', num(t.auctionsRun)],
              ['Purse on offer', inr(t.auctionedPurse, true)],
              ['Sales this week', num(t.sales7d)],
              ['Sales in 30 days', num(t.sales30d)],
            ] as [string, string][]).map(([label, value]) => (
              <div key={label}>
                <dt className="text-xs text-muted-foreground">{label}</dt>
                <dd className="mt-0.5 text-base font-semibold tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </Panel>

      <div className="grid gap-4 xl:grid-cols-2">
        <Panel title="Platform health" eyebrow="Setup, registration and engagement, as shares of the whole">
          <Segmented
            className="mb-5 max-w-full overflow-x-auto" value={group} onChange={setGroup}
            options={[
              { value: 'leagues', label: 'Leagues' }, { value: 'cards', label: 'Cards' }, { value: 'accounts', label: 'Accounts' },
              { value: 'auction', label: 'Auction' }, { value: 'matches', label: 'Matches' }, { value: 'community', label: 'Community' },
            ]}
          />
          <MetricList rows={rows[group]} />
        </Panel>

        <Panel title="Leaderboards" eyebrow="Who leads the platform">
          <Segmented
            className="mb-5 max-w-full overflow-x-auto" value={board} onChange={setBoard}
            options={[{ value: 'buys', label: 'Biggest buys' }, { value: 'auctions', label: 'Richest auctions' }, { value: 'organizers', label: 'Top organizers' }]}
          />
          {board === 'buys' && (topBids.length === 0 ? <p className="text-sm text-muted-foreground">No completed sales yet.</p> : (
            <ol className="divide-y divide-border">
              {topBids.map((b, i) => (
                <RankRow
                  key={b.playerId} rank={i + 1}
                  lead={<span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: b.teamColor }} />}
                  title={<>{b.playerName}{b.isIcon && <Star className="ml-1 inline h-3 w-3 fill-amber-500 text-amber-500" />}</>}
                  sub={`${b.teamName} · ${b.leagueName}`}
                  value={inr(b.soldPrice)} note={`${(b.purseShare * 100).toFixed(1)}% of purse`}
                />
              ))}
            </ol>
          ))}
          {board === 'auctions' && (topLeagues.length === 0 ? <p className="text-sm text-muted-foreground">No auctions yet.</p> : (
            <ol className="divide-y divide-border">
              {topLeagues.map((l, i) => (
                <RankRow
                  key={l.id} rank={i + 1} lead={<Avatar src={l.logoUrl} name={l.name} size={30} />}
                  title={<a href={`/leagues/${l.id}`} target="_blank" rel="noopener noreferrer" className="hover:underline">{l.name}</a>}
                  sub={`${l.soldCount} sold · ${l.teamCount} teams`}
                  value={inr(l.auctionValue, true)} note={`${pct(l.auctionValue, l.totalPurse, 1)} of purse`}
                />
              ))}
            </ol>
          ))}
          {board === 'organizers' && (
            <>
              <ol className="divide-y divide-border">
                {topOrganizers.map((u, i) => (
                  <RankRow
                    key={u.id} rank={i + 1} lead={<Avatar src={u.photo} name={u.name || u.email} size={30} />}
                    title={u.name || u.email} sub={u.email}
                    value={num(u.leaguesCreated)} note={`league${u.leaguesCreated === 1 ? '' : 's'}`}
                  />
                ))}
              </ol>
              <a href="#users" className="mt-4 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
                Every account is in Users <ArrowUpRight className="h-3 w-3" />
              </a>
            </>
          )}
        </Panel>
      </div>

      <section>
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-[15px] font-semibold">Distributions</h2>
          <p className="text-xs text-muted-foreground">Across every card, account and league</p>
        </div>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {splits.map(({ key, title }) => (
            <Panel key={key} title={title}>
              <BarList items={overview.splits[key]} fold={key !== 'badge'} />
            </Panel>
          ))}
        </div>
      </section>
    </div>
  );
}
