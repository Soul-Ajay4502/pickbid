'use client';

import { useState } from 'react';
import { Star, RadioTower, ArrowUpRight } from 'lucide-react';
import type { AdminOverview, AdminSplitKey } from '@/lib/types';
import {
  Panel, StatTile, MetricList, BarList, GrowthFacet, Segmented, Eyebrow, Pill, Avatar,
  num, inr, pct,
} from './ui';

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

/** Aggregates only: every number here is computed in SQL, never from a full list. */
export default function OverviewTab({ overview }: { overview: AdminOverview }) {
  const t = overview.totals;
  const [range, setRange] = useState<'30' | '90'>('30');
  const trend = range === '30' ? overview.trend.slice(-30) : overview.trend;

  // Purse use only means something where an auction actually ran — most
  // leagues keep a default purse they never spend.
  const money = { purse: t.auctionedPurse, spent: t.auctionValue };
  const { live, topLeagues, topOrganizers } = overview;
  const splits = SPLITS.filter(({ key }) => {
    const list = overview.splits[key];
    return list.length > 1 || (list.length === 1 && list[0].label !== 'Not set');
  });

  return (
    <div className="space-y-6">
      {live.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-(--lp-ball)/25 bg-card px-4 py-3 shadow-(--lp-shadow)">
          <Pill tone="live">Live now</Pill>
          {live.map((l) => (
            <a
              key={l.id} href={`/leagues/${l.id}/${l.live ? 'watch' : 'matches'}`} target="_blank" rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1 text-xs hover:bg-foreground/5"
            >
              <RadioTower className="h-3 w-3 text-muted-foreground" />
              <span className="font-medium">{l.name}</span>
              <span className="text-muted-foreground">
                {l.live ? `auction · round ${l.live.round} · ${l.live.sold}/${l.live.total} sold` : `${l.liveMatches} match${l.liveMatches === 1 ? '' : 'es'} being scored`}
              </span>
            </a>
          ))}
        </div>
      )}

      {/* The one hero figure, then the supporting tiles */}
      <div className="grid gap-3 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,2fr)]">
        <div className="relative overflow-hidden rounded-2xl border border-border bg-[#15211a] p-6 text-[#efe9db] shadow-(--lp-shadow) dark:bg-card">
          <div aria-hidden className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full border border-[#d1ad5a]/20" />
          <div aria-hidden className="pointer-events-none absolute -right-6 -top-6 h-36 w-36 rounded-full border border-[#d1ad5a]/15" />
          <Eyebrow className="text-[#d1ad5a]">Money moved at auction</Eyebrow>
          <p className="mt-4 text-5xl font-semibold tracking-tight sm:text-6xl">{inr(t.auctionValue)}</p>
          <p className="mt-3 text-sm text-[#efe9db]/70">
            {num(t.playersSold)} players sold across {num(t.auctionsRun)} auctions
          </p>
          <dl className="mt-6 grid grid-cols-3 gap-3 border-t border-[#efe9db]/12 pt-4 text-sm">
            <div><dt className="text-[11px] text-[#efe9db]/55">Average sale</dt><dd className="mt-0.5 font-semibold">{t.playersSold ? inr(t.auctionValue / t.playersSold) : '—'}</dd></div>
            <div><dt className="text-[11px] text-[#efe9db]/55">Highest sale</dt><dd className="mt-0.5 font-semibold">{inr(t.topSale)}</dd></div>
            <div><dt className="text-[11px] text-[#efe9db]/55">Purse used</dt><dd className="mt-0.5 font-semibold">{pct(money.spent, money.purse, 1)}</dd></div>
          </dl>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <StatTile label="Leagues" value={num(t.leagues)} sub={`+${t.leagues7d} this week · +${t.leagues30d} in 30 days`} />
          <StatTile label="Accounts" value={num(t.users)} sub={`${num(t.active30d)} signed in within 30 days`} />
          <StatTile label="Player cards" value={num(t.players)} sub={`+${t.players7d} this week · +${t.players30d} in 30 days`} />
          <StatTile label="Teams" value={num(t.teams)} sub={t.leagues ? `${(t.teams / t.leagues).toFixed(1)} per league on average` : undefined} />
          <StatTile label="Matches" value={num(t.matches)} sub={`${num(t.matchesPlayed)} played · ${num(t.scorecards)} scored live`} />
          <StatTile label="Organizers" value={num(t.organizers)} sub={`+${num(t.coOrganizers)} co-organizer seats`} />
        </div>
      </div>

      {/* The statement: every count the database can give, grouped */}
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        <Panel eyebrow="Leagues" title="Setup & status">
          <MetricList rows={[
            { label: 'Public', value: t.publicLeagues, of: t.leagues },
            { label: 'Private', value: t.leagues - t.publicLeagues, of: t.leagues },
            { label: 'Registration open', value: t.registrationOpen, of: t.leagues },
            { label: 'Certificates released', value: t.certificatesReleased, of: t.leagues },
            { label: 'ID proof required', value: t.idProofLeagues, of: t.leagues },
            { label: 'Fee receipt required', value: t.receiptLeagues, of: t.leagues },
            { label: 'Base price set', value: t.basePriceLeagues, of: t.leagues },
            { label: 'Squad limits set', value: t.squadLimitLeagues, of: t.leagues },
            { label: 'Auctions scheduled ahead', value: t.upcomingAuctions },
          ]} />
        </Panel>

        <Panel eyebrow="Player cards" title="Registration & auction">
          <MetricList rows={[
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
          ]} />
        </Panel>

        <Panel eyebrow="Accounts" title="People">
          <MetricList rows={[
            { label: 'Profile complete', value: t.profilesComplete, of: t.users },
            { label: 'ID proof on file', value: t.idProofsOnFile, of: t.users },
            { label: 'Phone on file', value: t.phonesOnFile, of: t.users },
            { label: 'Signed in this week', value: t.active7d, of: t.users },
            { label: 'Signed in within 30 days', value: t.active30d, of: t.users },
            { label: 'Earned a badge', value: t.badgeHolders, of: t.users },
            { label: 'Weekly streak alive', value: t.activeStreaks, of: t.users },
          ]} />
        </Panel>

        <Panel eyebrow="Auction" title="Money & the log">
          <MetricList rows={[
            { label: 'Purse in auctioned leagues', value: inr(money.purse, true) },
            { label: 'Spent at auction', value: inr(money.spent) },
            { label: 'Purse across all teams', value: inr(t.totalPurse, true), hint: 'incl. unused' },
            { label: 'Auction log entries', value: t.changes },
            { label: 'Sales this week', value: t.sales7d },
            { label: 'Sales in 30 days', value: t.sales30d },
          ]} />
        </Panel>

        <Panel eyebrow="Matches" title="Fixtures & scoring">
          <MetricList rows={[
            { label: 'Played', value: t.matchesPlayed, of: t.matches },
            { label: 'Upcoming (dated)', value: t.matchesUpcoming, of: t.matches },
            { label: 'Knockout fixtures', value: t.knockouts, of: t.matches },
            { label: 'Scored ball by ball', value: t.scorecards, of: t.matches },
            { label: 'Scorecards completed', value: t.scorecardsCompleted, of: t.scorecards },
            { label: 'Being scored now', value: t.scorecardsLive },
          ]} />
        </Panel>

        <Panel eyebrow="Community" title="Around the leagues">
          <MetricList rows={[
            { label: 'Co-organizer seats', value: t.coOrganizers },
            { label: 'Team officials', value: t.officials },
            { label: 'Sponsors', value: t.sponsors },
            { label: 'Ledgers written', value: t.ledgers, hint: `${t.ledgersPublished} published` },
            { label: 'Badge tiers awarded', value: t.badgeTiers },
            { label: 'Longest weekly streak', value: `${t.longestStreak} wk` },
          ]} />
        </Panel>
      </div>

      <Panel
        eyebrow="Growth" title="New activity per day"
        action={<Segmented value={range} onChange={setRange} options={[{ value: '30', label: '30 days' }, { value: '90', label: '90 days' }]} />}
      >
        <div className="grid gap-6 lg:grid-cols-3">
          <GrowthFacet title="Leagues created" points={trend} values={trend.map((p) => p.leagues)} unit="leagues" />
          <GrowthFacet title="Player cards added" points={trend} values={trend.map((p) => p.players)} unit="cards" />
          <GrowthFacet title="Live-auction sales" points={trend} values={trend.map((p) => p.sales)} unit="sales" />
        </div>
      </Panel>

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        {splits.map(({ key, title }) => (
          <Panel key={key} eyebrow="Distribution" title={title}>
            <BarList items={overview.splits[key]} fold={key !== 'badge'} />
          </Panel>
        ))}
      </div>

      <div className="grid gap-3 lg:grid-cols-3">
        <Panel eyebrow="Leaderboard" title="Biggest buys" className="lg:col-span-1">
          {overview.topBids.length === 0 ? (
            <p className="text-sm text-muted-foreground">No completed sales yet.</p>
          ) : (
            <ol className="space-y-2.5">
              {overview.topBids.map((b, i) => (
                <li key={b.playerId} className="flex items-center gap-3 text-sm">
                  <span className="w-4 text-right text-xs tabular-nums text-muted-foreground">{i + 1}</span>
                  <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: b.teamColor }} />
                  <span className="min-w-0 flex-1 truncate">
                    {b.playerName}
                    {b.isIcon && <Star className="ml-1 inline h-3 w-3 fill-(--lp-gold) text-(--lp-gold)" />}
                    <span className="block truncate text-xs text-muted-foreground">{b.teamName} · {b.leagueName}</span>
                  </span>
                  <span className="shrink-0 text-right leading-tight">
                    <span className="block font-semibold tabular-nums">{inr(b.soldPrice)}</span>
                    <span className="block text-[11px] tabular-nums text-muted-foreground">{(b.purseShare * 100).toFixed(1)}% of purse</span>
                  </span>
                </li>
              ))}
            </ol>
          )}
        </Panel>

        <Panel eyebrow="Leaderboard" title="Richest auctions">
          <ol className="space-y-2.5">
            {topLeagues.map((l, i) => (
              <li key={l.id} className="flex items-center gap-3 text-sm">
                <span className="w-4 text-right text-xs tabular-nums text-muted-foreground">{i + 1}</span>
                <Avatar src={l.logoUrl} name={l.name} size={28} />
                <a href={`/leagues/${l.id}`} target="_blank" rel="noopener noreferrer" className="min-w-0 flex-1 truncate hover:underline">
                  {l.name}
                  <span className="block truncate text-xs text-muted-foreground">{l.soldCount} sold · {l.teamCount} teams</span>
                </a>
                <span className="shrink-0 text-right leading-tight">
                  <span className="block font-semibold tabular-nums">{inr(l.auctionValue, true)}</span>
                  <span className="block text-[11px] tabular-nums text-muted-foreground">{pct(l.auctionValue, l.totalPurse, 1)} of purse</span>
                </span>
              </li>
            ))}
            {topLeagues.length === 0 && <p className="text-sm text-muted-foreground">No auctions yet.</p>}
          </ol>
        </Panel>

        <Panel eyebrow="Leaderboard" title="Most active organizers">
          <ol className="space-y-2.5">
            {topOrganizers.map((u, i) => (
              <li key={u.id} className="flex items-center gap-3 text-sm">
                <span className="w-4 text-right text-xs tabular-nums text-muted-foreground">{i + 1}</span>
                <Avatar src={u.photo} name={u.name || u.email} size={28} />
                <span className="min-w-0 flex-1 truncate">
                  {u.name || u.email}
                  <span className="block truncate text-xs text-muted-foreground">{u.email}</span>
                </span>
                <span className="shrink-0 text-right leading-tight">
                  <span className="block font-semibold tabular-nums">{u.leaguesCreated}</span>
                  <span className="block text-[11px] text-muted-foreground">league{u.leaguesCreated === 1 ? '' : 's'}</span>
                </span>
              </li>
            ))}
          </ol>
          <a href="#users" className="mt-4 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
            Every account is in the Users tab <ArrowUpRight className="h-3 w-3" />
          </a>
        </Panel>
      </div>
    </div>
  );
}
