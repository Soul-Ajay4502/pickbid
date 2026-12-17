'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useParams } from 'next/navigation';
import type { LucideIcon } from 'lucide-react';
import {
  ArrowLeft, BarChart2, Crown, EyeOff, Percent, Star, Target, TrendingUp, Activity,
} from 'lucide-react';
import type { LeagueWithPlayers, Player, Match } from '@/lib/types';
import { calcStandings, formatNrr } from '@/lib/standings';
import { cleanPlayerName, cloudinaryImage, cn, formatINR } from '@/lib/utils';
import { useLeagueRevision } from '@/components/league/LeagueChrome';

const ROLES = ['Batter', 'Bowler', 'All-Rounder', 'Wicket-Keeper Batter'] as const;
const ROLE_SHORT: Record<string, string> = {
  'Batter': 'BAT', 'Bowler': 'BOWL', 'All-Rounder': 'AR', 'Wicket-Keeper Batter': 'WK',
};
const FALLBACK_COLOR = '#64748b';

/*
 * Auction-status hues: the dataviz reference palette's first three slots, the
 * only three that clear the CVD and normal-vision floors as all pairs in both
 * modes. Each segment is also named with its count in the legend, which is the
 * relief the light-mode orange needs (under 3:1 on white).
 */
const STATUS = {
  icon: { label: 'Icons', cls: 'bg-[#f47230] dark:bg-[#e76624]' },
  sold: { label: 'Sold', cls: 'bg-[#00b894] dark:bg-[#00a888]' },
  unsold: { label: 'Unsold', cls: 'bg-[#257de0] dark:bg-[#338ced]' },
  pending: { label: 'Yet to auction', cls: 'bg-muted-foreground/25' },
} as const;
const HAND = {
  right: 'bg-[#00b894] dark:bg-[#00a888]',
  left: 'bg-[#257de0] dark:bg-[#338ced]',
} as const;

/* ── Analytics computation ──────────────────────────────────────────────── */
interface TeamMeta { linked: boolean; name: string; color: string; budget: number | null; maxPlayers: number | null; minPlayers: number | null; }
interface TeamStat {
  key: string; meta: TeamMeta; count: number; bought: number; spent: number;
  remaining: number | null; utilization: number | null; avg: number;
  maxBuy: Player | null; icons: number; roleCounts: Record<string, number>;
}
interface Leader { player: Player; value: number; }

function roleBreakdown(list: Player[]): Record<string, number> {
  const r: Record<string, number> = Object.fromEntries(ROLES.map(role => [role, 0]));
  list.forEach(p => { if (r[p.role] != null) r[p.role]++; });
  return r;
}

function leaderboard(players: Player[], key: 'statsRuns' | 'statsWickets' | 'statsAverage' | 'statsSR'): Leader[] {
  return players
    .filter(p => p[key] != null)
    .map(p => ({ player: p, value: Number(p[key]) }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 5);
}

function computeAnalytics(data: LeagueWithPlayers, matches: Match[]) {
  const players = data.players;
  const teams = data.teams ?? [];
  const teamById = new Map(teams.map(t => [t.id, t]));

  // Sold with a real winning bid — a pre-assigned icon has a team but no price
  const withPrice = players.filter(p => p.teamId && (p.soldPrice ?? 0) > 0);
  const prices = withPrice.map(p => p.soldPrice!).sort((a, b) => a - b);
  const totalSpend = prices.reduce((s, n) => s + n, 0);
  const highest = prices.at(-1) ?? 0;
  const lowest = prices[0] ?? 0;
  const avg = prices.length ? totalSpend / prices.length : 0;
  const mid = Math.floor(prices.length / 2);
  const median = !prices.length ? 0 : prices.length % 2 ? prices[mid] : (prices[mid - 1] + prices[mid]) / 2;

  const icons = players.filter(p => p.isIcon && p.teamId);
  // Every other card on a team: auction buys and the team page's free signings
  const signed = players.filter(p => p.teamId && !p.isIcon);
  const unsold = players.filter(p => p.isUnsold && !p.teamId);
  const pending = players.length - icons.length - signed.length - unsold.length;
  const totalBudget = teams.reduce((s, t) => s + t.budget, 0);

  const byPriceDesc = [...withPrice].sort((a, b) => b.soldPrice! - a.soldPrice!);

  // Every real team, plus ad-hoc team names typed in the auction (a teamId
  // that doesn't match a Team row) so their spend isn't lost.
  const realIds = new Set(teams.map(t => t.id));
  const adHocIds = [...new Set(players.map(p => p.teamId).filter((t): t is string => !!t && !realIds.has(t)))];
  const teamMeta: Record<string, TeamMeta> = {};
  [...teams.map(t => t.id), ...adHocIds].forEach(k => {
    const t = teamById.get(k);
    teamMeta[k] = {
      linked: !!t, name: t?.name ?? k, color: t?.colorHex ?? FALLBACK_COLOR,
      budget: t?.budget ?? null, maxPlayers: t?.maxPlayers ?? null, minPlayers: t?.minPlayers ?? null,
    };
  });

  const teamStats: TeamStat[] = Object.entries(teamMeta).map(([key, meta]) => {
    const squad = players.filter(p => p.teamId === key);
    const spent = squad.reduce((s, p) => s + (p.soldPrice ?? 0), 0);
    const bought = squad.filter(p => (p.soldPrice ?? 0) > 0).length;
    const maxBuy = squad.reduce<Player | null>((mx, p) => ((p.soldPrice ?? 0) > (mx?.soldPrice ?? 0) ? p : mx), null);
    return {
      key, meta, count: squad.length, bought, spent,
      remaining: meta.budget != null ? meta.budget - spent : null,
      utilization: meta.budget ? (spent / meta.budget) * 100 : null,
      avg: bought ? spent / bought : 0, maxBuy, icons: squad.filter(p => p.isIcon).length,
      roleCounts: roleBreakdown(squad),
    };
  });

  // Price histogram: equal bins across the range actually bid
  const BINS = 8;
  const span = highest - lowest;
  const bins = prices.length
    ? Array.from({ length: span > 0 ? BINS : 1 }, (_, i) => ({
      lo: lowest + (span / BINS) * i, hi: span > 0 ? lowest + (span / BINS) * (i + 1) : highest, count: 0,
    }))
    : [];
  prices.forEach(p => {
    const i = span > 0 ? Math.min(BINS - 1, Math.floor(((p - lowest) / span) * BINS)) : 0;
    bins[i].count++;
  });

  const bowlDist: Record<string, number> = {};
  players.forEach(p => { if (p.bowlingType && p.bowlingType !== 'N/A') bowlDist[p.bowlingType] = (bowlDist[p.bowlingType] ?? 0) + 1; });

  // Shared with the matches screen and the hub, so the tables always agree
  const standings = calcStandings(teams, matches);
  const played = matches.filter(m => m.winnerTeamId || m.team1Score || m.team2Score).length;

  return {
    counts: {
      total: players.length, sold: withPrice.length, signed: signed.length, icons: icons.length,
      unsold: unsold.length, pending, onTeam: players.filter(p => p.teamId).length,
    },
    money: { totalSpend, totalBudget, highest, lowest, avg, median },
    top5: byPriceDesc.slice(0, 5),
    bargains: byPriceDesc.slice(-5).reverse(),
    teamMeta, teamStats, bins,
    roleDist: roleBreakdown(players),
    hands: {
      right: players.filter(p => p.battingType === 'Right-Hand Bat').length,
      left: players.filter(p => p.battingType === 'Left-Hand Bat').length,
    },
    wkCount: players.filter(p => p.isWicketKeeper).length,
    bowlDist,
    leaders: {
      any: players.some(p => p.statsRuns != null || p.statsWickets != null || p.statsAverage != null || p.statsSR != null),
      runs: leaderboard(players, 'statsRuns'),
      wickets: leaderboard(players, 'statsWickets'),
      average: leaderboard(players, 'statsAverage'),
      strikeRate: leaderboard(players, 'statsSR'),
    },
    matches: { played, total: matches.length, standings },
  };
}

type Analytics = ReturnType<typeof computeAnalytics>;
type Tab = 'auction' | 'teams' | 'players' | 'standings';
type TeamSort = 'spent' | 'remaining' | 'squad';

/* ── UI primitives ──────────────────────────────────────────────────────── */
function Card({ title, subtitle, action, children, className }: {
  title: string; subtitle?: string; action?: React.ReactNode; children: React.ReactNode; className?: string;
}) {
  return (
    <section className={cn('rounded-2xl border border-border bg-card p-5', className)}>
      <header className="flex items-start justify-between gap-3 mb-4">
        <div className="min-w-0">
          <h2 className="text-sm font-bold">{title}</h2>
          {subtitle && <p className="text-xs text-muted-foreground mt-0.5">{subtitle}</p>}
        </div>
        {action}
      </header>
      {children}
    </section>
  );
}

/** Hover/focus tooltip for a chart mark; the mark's parent carries `group relative`. */
function Tip({ children }: { children: React.ReactNode }) {
  return (
    <span role="tooltip"
      className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-2 z-10 whitespace-nowrap rounded-lg border border-border bg-popover text-popover-foreground px-2.5 py-1.5 text-xs shadow-lg opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
      {children}
    </span>
  );
}

function Metric({ label, value, sub }: { label: string; value: string | number; sub?: string }) {
  return (
    <div className="min-w-0">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="text-xl font-black tabular-nums leading-tight mt-1 truncate">{value}</p>
      {sub && <p className="text-xs text-muted-foreground truncate">{sub}</p>}
    </div>
  );
}

/** A thin horizontal meter; the colour is the entity's (a team) or the primary hue. */
function Meter({ value, max, color, className }: { value: number; max: number; color?: string; className?: string }) {
  const pct = max > 0 && value > 0 ? Math.min(100, Math.max(2, (value / max) * 100)) : 0;
  return (
    <div className={cn('h-2 rounded-full bg-muted overflow-hidden', className)}>
      <div className={cn('h-full rounded-full transition-[width] duration-500', !color && 'bg-primary')}
        style={{ width: `${pct}%`, background: color }} />
    </div>
  );
}

function BarRow({ label, value, max, right }: { label: React.ReactNode; value: number; max: number; right: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-3 text-sm">
        <span className="truncate">{label}</span>
        <span className="tabular-nums font-semibold shrink-0">{right}</span>
      </div>
      <Meter value={value} max={max} />
    </div>
  );
}

function TeamDot({ color }: { color: string }) {
  return <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: color }} />;
}

function Avatar({ player, color, size }: { player: Player; color: string; size: number }) {
  const initials = cleanPlayerName(player.name).split(/\s+/).filter(Boolean).map(w => w[0]).slice(0, 2).join('').toUpperCase() || '?';
  return (
    <span className="relative rounded-full overflow-hidden shrink-0 flex items-center justify-center font-black text-white/90"
      style={{ width: size, height: size, background: color, fontSize: size * 0.36 }}>
      {initials}
      {player.photo && (
        <span className="absolute inset-0 bg-cover bg-top"
          style={{ backgroundImage: `url(${cloudinaryImage(player.photo, { w: size * 2, h: size * 2 })})` }} />
      )}
    </span>
  );
}

function Segmented<T extends string>({ value, onChange, options, label, size = 'md' }: {
  value: T; onChange: (v: T) => void; options: { id: T; label: string }[]; label: string; size?: 'sm' | 'md';
}) {
  return (
    <nav className="flex gap-1 rounded-xl border border-border bg-card p-1" aria-label={label}>
      {options.map(o => (
        <button key={o.id} type="button" onClick={() => onChange(o.id)} aria-current={value === o.id ? 'page' : undefined}
          className={cn('flex-1 rounded-lg font-semibold transition-colors whitespace-nowrap',
            size === 'sm' ? 'h-7 px-2.5 text-xs' : 'h-9 px-3 text-sm',
            value === o.id ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground hover:bg-muted')}>
          {o.label}
        </button>
      ))}
    </nav>
  );
}

/* ── Sections ───────────────────────────────────────────────────────────── */
function Overview({ a }: { a: Analytics }) {
  const { counts, money } = a;
  const segments = [
    { key: 'icon', n: counts.icons },
    { key: 'sold', n: counts.signed },
    { key: 'unsold', n: counts.unsold },
    { key: 'pending', n: counts.pending },
  ] as const;
  const used = money.totalBudget > 0 ? Math.round((money.totalSpend / money.totalBudget) * 100) : null;

  return (
    <section className="rounded-3xl border border-border bg-card p-5 sm:p-6 grid lg:grid-cols-2 gap-6 lg:gap-10 animate-rise-in">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Total auction spend</p>
        <p className="text-4xl sm:text-5xl font-black tabular-nums tracking-tight mt-1">{formatINR(money.totalSpend)}</p>
        {money.totalBudget > 0 ? (
          <>
            <p className="text-sm text-muted-foreground mt-1">
              of {formatINR(money.totalBudget)} combined purse · <span className="font-semibold text-foreground">{used}%</span> used
            </p>
            <Meter value={money.totalSpend} max={money.totalBudget} className="mt-3" />
          </>
        ) : (
          <p className="text-sm text-muted-foreground mt-1">across {counts.sold} winning bid{counts.sold === 1 ? '' : 's'}</p>
        )}
        <div className="grid grid-cols-3 gap-4 mt-6 pt-5 border-t border-border/60">
          <Metric label="Highest" value={formatINR(money.highest)} />
          <Metric label="Average" value={formatINR(money.avg)} />
          <Metric label="Median" value={formatINR(money.median)} />
        </div>
      </div>

      <div className="max-lg:pt-5 max-lg:border-t max-lg:border-border/60">
        <div className="flex items-baseline justify-between gap-3">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Auction progress</p>
          <p className="text-xs text-muted-foreground tabular-nums">{counts.onTeam} of {counts.total} on a team</p>
        </div>
        <div className="flex h-4 gap-0.5 mt-3" role="img"
          aria-label={segments.map(s => `${STATUS[s.key].label} ${s.n}`).join(', ')}>
          {segments.filter(s => s.n > 0).map(s => (
            <div key={s.key} tabIndex={0} className={cn('group relative h-full first:rounded-l-md last:rounded-r-md outline-none', STATUS[s.key].cls)}
              style={{ flexGrow: s.n, flexBasis: 0, minWidth: 4 }}>
              <Tip>{STATUS[s.key].label}: <b className="tabular-nums">{s.n}</b> ({Math.round((s.n / counts.total) * 100)}%)</Tip>
            </div>
          ))}
        </div>
        <ul className="grid grid-cols-2 gap-x-6 gap-y-3 mt-5">
          {segments.map(s => (
            <li key={s.key} className="flex items-center gap-2.5 text-sm">
              <span className={cn('w-2.5 h-2.5 rounded-sm shrink-0', STATUS[s.key].cls)} />
              <span className="text-muted-foreground flex-1 truncate">{STATUS[s.key].label}</span>
              <span className="font-bold tabular-nums">{s.n}</span>
            </li>
          ))}
        </ul>
        <div className="grid grid-cols-2 gap-4 mt-6 pt-5 border-t border-border/60">
          <Metric label="Players" value={counts.total} />
          <Metric label="Teams" value={a.teamStats.length} />
        </div>
      </div>
    </section>
  );
}

function BidList({ items, meta, leagueId }: { items: Player[]; meta: Record<string, { name: string; color: string }>; leagueId: string }) {
  return (
    <ol className="divide-y divide-border/60">
      {items.map((p, i) => {
        const m = p.teamId ? meta[p.teamId] : undefined;
        return (
          <li key={p.id} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
            <span className="w-4 text-center text-xs font-bold tabular-nums text-muted-foreground">{i + 1}</span>
            <Avatar player={p} color={m?.color ?? FALLBACK_COLOR} size={32} />
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-sm truncate flex items-center gap-1.5">
                {cleanPlayerName(p.name)}
                {p.isIcon && <Star className="w-3 h-3 text-amber-500 fill-amber-500 shrink-0" aria-label="Icon player" />}
              </p>
              <p className="text-xs text-muted-foreground truncate">
                {m && p.teamId ? <Link href={`/leagues/${leagueId}/teams/${p.teamId}`} className="hover:underline">{m.name}</Link> : '—'}
                <span className="opacity-50"> · </span>{ROLE_SHORT[p.role] ?? p.role}
              </p>
            </div>
            <span className="text-sm font-bold tabular-nums shrink-0">{formatINR(p.soldPrice ?? 0)}</span>
          </li>
        );
      })}
    </ol>
  );
}

function AuctionTab({ a, leagueId }: { a: Analytics; leagueId: string }) {
  const [list, setList] = useState<'top' | 'bargains'>('top');
  const record = a.top5[0];
  if (!record) {
    return <EmptyPanel text="No winning bids yet. The record buy, top bids and price spread appear as players are sold." />;
  }
  const recordTeam = record.teamId ? a.teamMeta[record.teamId] : undefined;
  const { money } = a;
  const maxBin = Math.max(1, ...a.bins.map(b => b.count));
  const span = money.highest - money.lowest;
  const medianAt = span > 0 ? ((money.median - money.lowest) / span) * 100 : null;
  // Bargains only say something once there are more sales than the top list holds
  const showBargains = a.counts.sold > a.top5.length;

  return (
    <div className="space-y-4">
      <div className="grid md:grid-cols-5 gap-4">
        <section className="md:col-span-2 rounded-2xl border border-amber-500/40 bg-amber-500/5 p-5 flex flex-col">
          <p className="text-[11px] font-bold uppercase tracking-widest text-amber-700 dark:text-amber-300 flex items-center gap-1">
            <Crown className="w-3.5 h-3.5" />Record buy
          </p>
          <div className="flex items-center gap-4 mt-4">
            <Avatar player={record} color={recordTeam?.color ?? FALLBACK_COLOR} size={64} />
            <div className="min-w-0">
              <p className="text-lg font-black truncate">{cleanPlayerName(record.name)}</p>
              <p className="text-xs text-muted-foreground truncate flex items-center gap-1.5">
                {recordTeam && <TeamDot color={recordTeam.color} />}{recordTeam?.name ?? '—'} · {record.role}
              </p>
            </div>
          </div>
          <p className="text-3xl font-black tabular-nums mt-auto pt-5">{formatINR(record.soldPrice ?? 0)}</p>
          {money.avg > 0 && a.counts.sold > 1 && (
            <p className="text-xs text-muted-foreground">{(money.highest / money.avg).toFixed(1)}× the average winning bid</p>
          )}
        </section>

        <Card className="md:col-span-3" title={list === 'top' ? 'Top bids' : 'Bargain buys'}
          subtitle={list === 'top' ? 'Most expensive buys of the auction' : 'Lowest winning bids'}
          action={showBargains && (
            <Segmented size="sm" label="Bid list" value={list} onChange={setList}
              options={[{ id: 'top', label: 'Top' }, { id: 'bargains', label: 'Bargains' }]} />
          )}>
          <BidList items={list === 'top' || !showBargains ? a.top5 : a.bargains} meta={a.teamMeta} leagueId={leagueId} />
        </Card>
      </div>

      <Card title="Price spread"
        subtitle={`${a.counts.sold} winning bid${a.counts.sold === 1 ? '' : 's'} from ${formatINR(money.lowest)} to ${formatINR(money.highest)}${medianAt != null ? ` · dashed line marks the median, ${formatINR(money.median)}` : ''}`}>
        <div className="relative">
          <div className="flex items-end gap-0.5 h-40" role="img"
            aria-label={a.bins.map(b => `${formatINR(b.lo)} to ${formatINR(b.hi)}: ${b.count}`).join('; ')}>
            {a.bins.map((b, i) => (
              <div key={i} tabIndex={0} className="group relative flex-1 h-full flex flex-col justify-end outline-none">
                <Tip>
                  {formatINR(b.lo)} – {formatINR(b.hi)}<br />
                  <b className="tabular-nums">{b.count}</b> player{b.count === 1 ? '' : 's'} · {Math.round((b.count / a.counts.sold) * 100)}%
                </Tip>
                {b.count > 0 && <span className="text-xs font-semibold tabular-nums text-center mb-1">{b.count}</span>}
                <div className="w-full rounded-t bg-primary/85 group-hover:bg-primary transition-colors"
                  style={{ height: b.count ? `${Math.max(3, (b.count / maxBin) * 85)}%` : 0 }} />
              </div>
            ))}
          </div>
          {medianAt != null && (
            <div className="absolute top-0 bottom-0 border-l border-dashed border-foreground/50 pointer-events-none" style={{ left: `${medianAt}%` }} />
          )}
        </div>
        <div className="flex justify-between border-t border-border pt-1.5 text-[11px] tabular-nums text-muted-foreground">
          <span>{formatINR(money.lowest)}</span>
          {span > 0 && <span>{formatINR(money.highest)}</span>}
        </div>
      </Card>
    </div>
  );
}

function TeamsTab({ a, leagueId }: { a: Analytics; leagueId: string }) {
  const [sort, setSort] = useState<TeamSort>('spent');
  if (a.teamStats.length === 0) return <EmptyPanel text="No teams yet. Add teams to see each squad’s spend and make-up." />;

  const sorted = [...a.teamStats].sort((x, y) =>
    sort === 'remaining' ? (y.remaining ?? -Infinity) - (x.remaining ?? -Infinity)
      : sort === 'squad' ? y.count - x.count || y.spent - x.spent
        : y.spent - x.spent || y.count - x.count);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">{a.teamStats.length} team{a.teamStats.length === 1 ? '' : 's'}</p>
        <Segmented size="sm" label="Sort teams" value={sort} onChange={setSort}
          options={[{ id: 'spent', label: 'Spend' }, { id: 'remaining', label: 'Purse left' }, { id: 'squad', label: 'Squad' }]} />
      </div>
      <div className="grid sm:grid-cols-2 gap-4">
        {sorted.map(t => {
          const body = (
            <>
              <div className="h-1" style={{ background: t.meta.color }} />
              <div className="p-5">
                <div className="flex items-center gap-2">
                  <TeamDot color={t.meta.color} />
                  <h3 className="font-bold truncate flex-1">{t.meta.name}</h3>
                  {t.icons > 0 && (
                    <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-amber-600 dark:text-amber-400" title={`${t.icons} icon player${t.icons === 1 ? '' : 's'}`}>
                      <Star className="w-3 h-3 fill-current" />{t.icons}
                    </span>
                  )}
                </div>

                <div className="flex items-baseline justify-between gap-3 mt-4">
                  <p className="text-2xl font-black tabular-nums">{formatINR(t.spent)}</p>
                  {t.meta.budget != null && (
                    <p className="text-xs text-muted-foreground tabular-nums">of {formatINR(t.meta.budget)} · {Math.round(t.utilization ?? 0)}%</p>
                  )}
                </div>
                {t.meta.budget != null && <Meter value={t.spent} max={t.meta.budget} color={t.meta.color} className="mt-2" />}

                <dl className="grid grid-cols-3 gap-3 mt-4 text-sm">
                  <div>
                    <dt className="text-[11px] text-muted-foreground">Purse left</dt>
                    <dd className="font-semibold tabular-nums">{t.remaining != null ? formatINR(t.remaining) : '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-muted-foreground">Squad</dt>
                    <dd className="font-semibold tabular-nums">
                      {t.count}{t.meta.maxPlayers != null && <span className="text-muted-foreground font-normal">/{t.meta.maxPlayers}</span>}
                      {t.meta.minPlayers != null && t.count < t.meta.minPlayers && (
                        <span className="block text-[11px] font-normal text-muted-foreground">{t.meta.minPlayers - t.count} to minimum</span>
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-muted-foreground">Avg buy</dt>
                    <dd className="font-semibold tabular-nums">{t.bought ? formatINR(t.avg) : '—'}</dd>
                  </div>
                </dl>

                <div className="flex items-center justify-between gap-3 mt-4 pt-3 border-t border-border/60 text-xs">
                  <span className="text-muted-foreground truncate">
                    {t.maxBuy && (t.maxBuy.soldPrice ?? 0) > 0
                      ? <>Top buy <span className="font-semibold text-foreground">{cleanPlayerName(t.maxBuy.name)}</span> · {formatINR(t.maxBuy.soldPrice ?? 0)}</>
                      : 'No buys yet'}
                  </span>
                  <span className="flex gap-2 shrink-0 tabular-nums text-muted-foreground" title="Batters · Bowlers · All-rounders · Keepers">
                    {ROLES.map(r => <span key={r}>{ROLE_SHORT[r]} <b className="text-foreground">{t.roleCounts[r]}</b></span>)}
                  </span>
                </div>
              </div>
            </>
          );
          return t.meta.linked ? (
            <Link key={t.key} href={`/leagues/${leagueId}/teams/${t.key}`}
              className="rounded-2xl border border-border bg-card overflow-hidden hover:border-foreground/20 transition-colors">
              {body}
            </Link>
          ) : (
            <div key={t.key} className="rounded-2xl border border-border bg-card overflow-hidden">{body}</div>
          );
        })}
      </div>
    </div>
  );
}

function StatLeader({ icon: Icon, title, items }: { icon: LucideIcon; title: string; items: Leader[] }) {
  if (items.length === 0) return null;
  const max = items[0].value;
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground flex items-center gap-1.5 mb-3">
        <Icon className="w-3.5 h-3.5" />{title}
      </p>
      <div className="space-y-3">
        {items.map(l => (
          <BarRow key={l.player.id} label={cleanPlayerName(l.player.name)} value={l.value} max={max}
            right={l.value % 1 === 0 ? l.value : l.value.toFixed(1)} />
        ))}
      </div>
    </div>
  );
}

function PlayersTab({ a, leagueId }: { a: Analytics; leagueId: string }) {
  const maxRole = Math.max(1, ...ROLES.map(r => a.roleDist[r]));
  const bowling = Object.entries(a.bowlDist).sort((x, y) => y[1] - x[1]);
  const maxBowl = Math.max(1, ...bowling.map(([, n]) => n));
  const hands = a.hands.right + a.hands.left;

  return (
    <div className="space-y-4">
      <div className="grid md:grid-cols-2 gap-4">
        <Card title="Roles" subtitle={`${a.counts.total} players · ${a.wkCount} can keep wicket`}>
          <div className="space-y-3.5">
            {ROLES.map(r => <BarRow key={r} label={r} value={a.roleDist[r]} max={maxRole} right={a.roleDist[r]} />)}
          </div>
          {hands > 0 && (
            <div className="mt-6 pt-4 border-t border-border/60">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2.5">Batting hand</p>
              <div className="flex h-3 gap-0.5">
                {a.hands.right > 0 && <div className={cn('rounded-l-md last:rounded-r-md', HAND.right)} style={{ flexGrow: a.hands.right, flexBasis: 0 }} />}
                {a.hands.left > 0 && <div className={cn('rounded-r-md first:rounded-l-md', HAND.left)} style={{ flexGrow: a.hands.left, flexBasis: 0 }} />}
              </div>
              <div className="flex justify-between mt-2 text-sm">
                <span className="flex items-center gap-2"><span className={cn('w-2.5 h-2.5 rounded-sm', HAND.right)} />Right <b className="tabular-nums">{a.hands.right}</b></span>
                <span className="flex items-center gap-2"><span className={cn('w-2.5 h-2.5 rounded-sm', HAND.left)} />Left <b className="tabular-nums">{a.hands.left}</b></span>
              </div>
            </div>
          )}
        </Card>

        <Card title="Bowling types" subtitle="Across all players">
          {bowling.length === 0 ? (
            <p className="text-sm text-muted-foreground py-6 text-center">No bowling data on the cards.</p>
          ) : (
            <div className="space-y-3.5">
              {bowling.map(([type, n]) => <BarRow key={type} label={type} value={n} max={maxBowl} right={n} />)}
            </div>
          )}
        </Card>
      </div>

      {a.leaders.any && (
        <Card title="Career numbers" subtitle="As players entered them on their cards — not from scored matches"
          action={<Link href={`/leagues/${leagueId}/stats`} className="text-xs font-semibold text-primary hover:underline whitespace-nowrap">Match stats →</Link>}>
          <div className="grid sm:grid-cols-2 gap-x-8 gap-y-6">
            <StatLeader icon={TrendingUp} title="Most runs" items={a.leaders.runs} />
            <StatLeader icon={Target} title="Most wickets" items={a.leaders.wickets} />
            <StatLeader icon={Activity} title="Best average" items={a.leaders.average} />
            <StatLeader icon={Percent} title="Best strike rate" items={a.leaders.strikeRate} />
          </div>
        </Card>
      )}
    </div>
  );
}

function StandingsTab({ a, leagueId }: { a: Analytics; leagueId: string }) {
  const rows = a.matches.standings.filter(s => s.played > 0);
  return (
    <Card title="Points table" subtitle={`${a.matches.played} of ${a.matches.total} matches played · league stage`}
      action={<Link href={`/leagues/${leagueId}/matches`} className="text-xs font-semibold text-primary hover:underline whitespace-nowrap">All matches →</Link>}>
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground py-6 text-center">No results yet. The table fills in as matches finish.</p>
      ) : (
        <div className="overflow-x-auto -mx-5">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-[11px] uppercase tracking-wide text-muted-foreground">
                <th className="py-2 pl-5 pr-2 text-left font-semibold w-8">#</th>
                <th className="py-2 px-2 text-left font-semibold">Team</th>
                {['P', 'W', 'L', 'T/NR', 'NRR'].map(h => <th key={h} className="py-2 px-2 text-right font-semibold">{h}</th>)}
                <th className="py-2 pl-2 pr-5 text-right font-semibold">Pts</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((s, i) => (
                <tr key={s.team.id} className="border-b border-border/50 last:border-0">
                  <td className="py-2.5 pl-5 pr-2 tabular-nums text-muted-foreground">
                    {i === 0 ? <Crown className="w-3.5 h-3.5 text-amber-500" aria-label="Leader" /> : i + 1}
                  </td>
                  <td className="py-2.5 px-2">
                    <span className="flex items-center gap-2 font-semibold min-w-32"><TeamDot color={s.team.colorHex} /><span className="truncate">{s.team.name}</span></span>
                  </td>
                  <td className="py-2.5 px-2 text-right tabular-nums">{s.played}</td>
                  <td className="py-2.5 px-2 text-right tabular-nums">{s.won}</td>
                  <td className="py-2.5 px-2 text-right tabular-nums text-muted-foreground">{s.lost}</td>
                  <td className="py-2.5 px-2 text-right tabular-nums text-muted-foreground">{s.tied}</td>
                  <td className="py-2.5 px-2 text-right tabular-nums text-muted-foreground">{formatNrr(s.nrr)}</td>
                  <td className="py-2.5 pl-2 pr-5 text-right tabular-nums font-black">{s.points}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

function EmptyPanel({ text, icon: Icon = BarChart2 }: { text: string; icon?: LucideIcon }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-12 text-center text-muted-foreground">
      <Icon className="w-10 h-10 mx-auto mb-3 opacity-30" />
      <p className="text-sm max-w-sm mx-auto">{text}</p>
    </div>
  );
}

/* ── Page ───────────────────────────────────────────────────────────────── */
export default function AnalyticsPage() {
  const router = useRouter();
  const { id } = useParams<{ id: string }>();
  const revision = useLeagueRevision();
  const [data, setData] = useState<LeagueWithPlayers | null>(null);
  const [matches, setMatches] = useState<Match[]>([]);
  const [tab, setTab] = useState<Tab>('auction');

  useEffect(() => {
    let active = true;
    (async () => {
      const [lr, mr] = await Promise.all([fetch(`/api/leagues/${id}`), fetch(`/api/leagues/${id}/matches`)]);
      if (!active) return;
      if (!lr.ok) { router.push('/'); return; }
      const league: LeagueWithPlayers = await lr.json();
      // Open on public leagues; private ones stay with their organizers
      if (!league.canManage && !league.isPublic) { router.push(`/leagues/${id}`); return; }
      const list: Match[] = mr.ok ? await mr.json() : [];
      if (!active) return;
      setData(league);
      setMatches(list);
    })().catch(() => { /* leave the skeleton; the rail still works */ });
    return () => { active = false; };
  }, [id, router, revision]);

  const a: Analytics | null = useMemo(() => (data ? computeAnalytics(data, matches) : null), [data, matches]);

  if (!data || !a) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
        <div className="h-8 w-56 bg-muted rounded-lg mb-2 shimmer" />
        <div className="h-4 w-40 bg-muted rounded-lg mb-7 shimmer" />
        <div className="h-64 rounded-3xl bg-muted shimmer mb-6" />
        <div className="h-11 rounded-xl bg-muted shimmer mb-4" />
        <div className="grid md:grid-cols-2 gap-4">{[1, 2].map(n => <div key={n} className="h-56 rounded-2xl bg-muted shimmer" />)}</div>
      </div>
    );
  }

  // With the roster hidden the viewer holds only their own card and the icons,
  // so every auction figure would be computed from the wrong set
  const rosterHidden = data.rosterHidden ?? false;
  const tabs: { id: Tab; label: string }[] = [
    ...(rosterHidden ? [] : [
      { id: 'auction' as const, label: 'Auction' },
      { id: 'teams' as const, label: 'Teams' },
      { id: 'players' as const, label: 'Players' },
    ]),
    ...(a.matches.total > 0 ? [{ id: 'standings' as const, label: 'Standings' }] : []),
  ];
  const active = tabs.some(t => t.id === tab) ? tab : tabs[0]?.id;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
      <div className="mb-6 animate-rise-in">
        <Link href={`/leagues/${id}`}
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors mb-5 group">
          <ArrowLeft className="w-4 h-4 group-hover:-translate-x-0.5 transition-transform" />Back to League
        </Link>
        <h1 className="text-2xl sm:text-3xl font-black text-gradient-green tracking-tight flex items-center gap-2.5">
          <BarChart2 className="w-6 h-6 text-primary" />League Analytics
        </h1>
        <p className="text-muted-foreground text-sm mt-1">{data.name} · Conducted by {data.conductedBy}</p>
      </div>

      {rosterHidden && (
        <div className="mb-6">
          <EmptyPanel icon={EyeOff} text="The organizer has hidden the full roster, so auction, team and player analytics aren’t shown." />
        </div>
      )}

      {!rosterHidden && a.counts.total === 0 ? (
        <EmptyPanel text="No players yet. Analytics appear once players are added and the auction runs." />
      ) : (
        <>
          {!rosterHidden && <Overview a={a} />}
          {tabs.length > 0 && (
            <div className="mt-6 space-y-4">
              {tabs.length > 1 && <Segmented label="Analytics sections" value={active!} onChange={setTab} options={tabs} />}
              {active === 'auction' && <AuctionTab a={a} leagueId={id} />}
              {active === 'teams' && <TeamsTab a={a} leagueId={id} />}
              {active === 'players' && <PlayersTab a={a} leagueId={id} />}
              {active === 'standings' && <StandingsTab a={a} leagueId={id} />}
            </div>
          )}
        </>
      )}
    </div>
  );
}
