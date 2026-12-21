'use client';

import { useState } from 'react';
import { RadioTower, ChevronRight, CheckCircle2 } from 'lucide-react';
import type { AdminOverview, AdminLeagueRow, AdminLeagueFilter } from '@/lib/types';
import { cn } from '@/lib/utils';
import { Panel, KpiTile, ActivityChart, Segmented, Pill, Avatar, weekOverWeek, num, inr, ago, dateTime, useAdminList } from './ui';
import { LeagueDrawer, StagePill, useOpenRow, type LeagueAction, type ListPreset } from './ListTabs';

type Series = 'leagues' | 'players' | 'sales';
const SERIES: { key: Series; label: string; unit: string }[] = [
  { key: 'leagues', label: 'Leagues', unit: 'leagues' },
  { key: 'players', label: 'Cards added', unit: 'cards' },
  { key: 'sales', label: 'Sales', unit: 'sales' },
];

/** The newest leagues on the dashboard; the Leagues section has the rest. */
const RECENT = 6;

/** Where a dashboard link sends the console: a section, optionally pre-filtered. */
export type Go = (tab: 'leagues' | 'users' | 'support', preset?: ListPreset) => void;

type Attention = { key: string; tone: 'red' | 'amber' | 'grey'; title: string; detail: string; onClick: () => void };
const DOT = { red: 'bg-(--lp-ball)', amber: 'bg-amber-500', grey: 'bg-muted-foreground/60' } as const;
const plural = (n: number, one: string, many = `${one}s`) => `${num(n)} ${n === 1 ? one : many}`;

/**
 * The dashboard: four headline figures, growth, what needs the owner now, and
 * the newest leagues. Everything deeper (health, leaderboards, distributions)
 * is in Reports. Aggregates come from the overview; the recent list and the
 * empty-league count from one page of the leagues endpoint.
 */
export default function OverviewTab({ overview, supportUnread, revision, busyId, onAction, go }: {
  overview: AdminOverview; supportUnread: number; revision: number;
  busyId: string; onAction: (league: AdminLeagueRow, action: LeagueAction) => void; go: Go;
}) {
  const t = overview.totals;
  const [range, setRange] = useState<'30' | '90'>('30');
  const [series, setSeries] = useState<Series>('players');
  const recent = useAdminList<AdminLeagueRow, AdminLeagueFilter>(
    '/api/admin/leagues', { q: '', filter: 'all', sort: 'newest', page: 1, size: RECENT }, revision,
  );
  const leagues = recent.data?.rows ?? [];
  const drawer = useOpenRow(leagues, recent.loading);

  const daily = (key: Series) => overview.trend.map((p) => p[key]);
  const trend = range === '30' ? overview.trend.slice(-30) : overview.trend;
  const shown = SERIES.find((s) => s.key === series)!;
  const { live } = overview;

  const empty = recent.data?.counts.empty ?? 0;
  const incomplete = t.users - t.profilesComplete;
  const attention: Attention[] = [
    supportUnread > 0 && { key: 'support', tone: 'red', title: 'Support inbox', detail: `${plural(supportUnread, 'unread conversation')} waiting for a reply`, onClick: () => go('support') },
    live.length > 0 && { key: 'live', tone: 'red', title: 'Live now', detail: `${plural(live.length, 'league')} running an auction or a match`, onClick: () => go('leagues', { filter: 'live' }) },
    empty > 0 && { key: 'empty', tone: 'amber', title: 'Leagues with no cards', detail: `${plural(empty, 'league')} created, but nobody has registered yet`, onClick: () => go('leagues', { filter: 'empty' }) },
    incomplete > 0 && { key: 'profiles', tone: 'grey', title: 'Profiles incomplete', detail: `${num(incomplete)} of ${plural(t.users, 'account')} haven’t finished their profile`, onClick: () => go('users', { filter: 'incomplete' }) },
  ].filter((a): a is Attention => Boolean(a));

  return (
    <div className="space-y-4 sm:space-y-5">
      {live.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-(--lp-ball)/25 bg-card px-4 py-3 shadow-(--lp-shadow)">
          <Pill tone="live">Live now</Pill>
          {live.map((l) => (
            <a
              key={l.id} href={`/leagues/${l.id}/${l.live ? 'watch' : 'matches'}`} target="_blank" rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1 text-xs hover:bg-foreground/5"
            >
              <RadioTower className="h-3 w-3 text-muted-foreground" />
              <span className="font-medium">{l.name}</span>
              <span className="text-muted-foreground">
                {l.live ? `auction · round ${l.live.round} · ${l.live.sold}/${l.live.total} sold` : `${plural(l.liveMatches, 'match', 'matches')} being scored`}
              </span>
            </a>
          ))}
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <KpiTile label="Leagues" value={num(t.leagues)} change={{ ...weekOverWeek(daily('leagues')), unit: 'new' }} sub={`${num(t.publicLeagues)} public`} />
        <KpiTile label="Accounts" value={num(t.users)} sub={`${num(t.active7d)} signed in this week`} />
        <KpiTile label="Player cards" value={num(t.players)} change={{ ...weekOverWeek(daily('players')), unit: 'added' }} sub={`${num(t.playersSold)} sold`} />
        <KpiTile label="Money at auction" value={inr(t.auctionValue, true)} change={{ ...weekOverWeek(daily('sales')), unit: 'sales' }} sub={`top ${inr(t.topSale)}`} />
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Panel
          title="Growth"
          action={<Segmented value={range} onChange={setRange} options={[{ value: '30', label: '30 days' }, { value: '90', label: '90 days' }]} />}
        >
          <div role="tablist" aria-label="Series" className="-mt-1 mb-5 flex gap-5 border-b border-border text-sm">
            {SERIES.map((s) => {
              const total = trend.reduce((sum, p) => sum + p[s.key], 0);
              const active = s.key === series;
              return (
                <button
                  key={s.key} role="tab" aria-selected={active} onClick={() => setSeries(s.key)}
                  className={cn(
                    '-mb-px border-b-2 pb-2.5 transition-colors',
                    active ? 'border-(--lp-accent) font-semibold text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground',
                  )}
                >
                  {s.label} <span className="ml-1 tabular-nums text-muted-foreground">{num(total)}</span>
                </button>
              );
            })}
          </div>
          <ActivityChart title={`${shown.label} per day`} points={trend} values={trend.map((p) => p[series])} unit={shown.unit} />
        </Panel>

        <Panel title="Needs attention">
          {attention.length === 0 ? (
            <p className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
              <CheckCircle2 className="h-4 w-4 text-(--lp-accent)" /> All clear. Nothing is waiting on you.
            </p>
          ) : (
            <ul className="-my-1 divide-y divide-border">
              {attention.map((a) => (
                <li key={a.key}>
                  <button onClick={a.onClick} className="group flex w-full items-start gap-3 py-3 text-left">
                    <span className={cn('mt-1.5 h-2 w-2 shrink-0 rounded-full', DOT[a.tone])} aria-hidden />
                    <span className="min-w-0 flex-1 text-sm">
                      <span className="block font-semibold">{a.title}</span>
                      <span className="block text-muted-foreground">{a.detail}</span>
                    </span>
                    <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-muted-foreground group-hover:text-foreground" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <section className="overflow-hidden rounded-xl border border-border bg-card shadow-(--lp-shadow)">
        <div className="flex items-center gap-3 px-5 py-4">
          <h3 className="flex-1 text-[15px] font-semibold">Recent leagues</h3>
          <button onClick={() => go('leagues')} className="text-sm font-medium text-(--lp-accent) hover:underline">
            View all {num(t.leagues)} →
          </button>
        </div>
        {recent.failed && leagues.length === 0 ? (
          <p className="border-t border-border px-5 py-8 text-center text-sm text-muted-foreground">Couldn’t load leagues. Try Refresh.</p>
        ) : !recent.data ? (
          <p className="animate-pulse border-t border-border px-5 py-8 text-center text-sm text-muted-foreground">Loading…</p>
        ) : (
          <>
            {/* A phone gets the rows as a list; a table's columns don't fit */}
            <ul className="divide-y divide-border border-t border-border md:hidden">
              {leagues.map((l) => (
                <li key={l.id}>
                  <button onClick={() => drawer.open(l)} className="flex w-full items-center gap-3 px-4 py-3 text-left active:bg-foreground/5">
                    <Avatar src={l.logoUrl} name={l.name} size={36} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">{l.name}</span>
                      <span className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
                        <StagePill league={l} />{num(l.playerCount)}/{num(l.totalPlayers)} cards
                      </span>
                    </span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                  </button>
                </li>
              ))}
            </ul>
            <table className="hidden w-full text-sm md:table">
              <thead className="border-y border-border bg-muted/60 text-xs text-muted-foreground">
                <tr>
                  <th className="px-5 py-2.5 text-left font-medium">League</th>
                  <th className="px-3 py-2.5 text-left font-medium">Organizer</th>
                  <th className="px-3 py-2.5 text-left font-medium">Stage</th>
                  <th className="px-3 py-2.5 text-right font-medium">Cards</th>
                  <th className="px-3 py-2.5 text-right font-medium">Teams</th>
                  <th className="px-3 py-2.5 text-right font-medium">Auction value</th>
                  <th className="px-3 py-2.5 text-left font-medium">Created</th>
                  <th className="w-10"><span className="sr-only">Details</span></th>
                </tr>
              </thead>
              <tbody>
                {leagues.map((l) => (
                  <tr
                    key={l.id} tabIndex={0} aria-label={`${l.name}: open details`}
                    onClick={() => drawer.open(l)}
                    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); drawer.open(l); } }}
                    className="cursor-pointer border-b border-border last:border-0 hover:bg-foreground/3 focus-visible:bg-foreground/4 focus-visible:outline-none"
                  >
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <Avatar src={l.logoUrl} name={l.name} size={30} />
                        <span className="truncate font-semibold">{l.name}{l.season && <span className="ml-1.5 text-xs font-normal text-muted-foreground">{l.season}</span>}</span>
                      </div>
                    </td>
                    <td className="max-w-48 truncate px-3 py-3 text-foreground/80">{l.creatorName || l.creatorEmail}</td>
                    <td className="px-3 py-3"><StagePill league={l} /></td>
                    <td className="px-3 py-3 text-right tabular-nums">{num(l.playerCount)}<span className="text-muted-foreground">/{num(l.totalPlayers)}</span></td>
                    <td className="px-3 py-3 text-right tabular-nums">{l.teamCount}</td>
                    <td className="px-3 py-3 text-right tabular-nums">{l.auctionValue > 0 ? inr(l.auctionValue) : <span className="text-muted-foreground">—</span>}</td>
                    <td className="whitespace-nowrap px-3 py-3 text-xs text-muted-foreground" title={dateTime(l.createdAt)}>{ago(l.createdAt)}</td>
                    <td className="pr-4"><ChevronRight className="h-4 w-4 text-muted-foreground" /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
      </section>

      {drawer.row && (
        <LeagueDrawer
          league={drawer.row} busy={busyId === drawer.row.id} onClose={drawer.close}
          onAction={(a) => {
            // A confirm dialog is its own modal; close the drawer before it opens
            if (a.kind !== 'patch') drawer.close();
            onAction(drawer.row!, a);
          }}
        />
      )}
    </div>
  );
}
