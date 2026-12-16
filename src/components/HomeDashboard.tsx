'use client';

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { Compass, Plus, RotateCw, Search, SearchX } from 'lucide-react';
import type { MyLeagues } from '@/lib/types';
import { cn } from '@/lib/utils';
import LeagueFocus from './dashboard/LeagueFocus';
import LeagueRow from './dashboard/LeagueRow';
import type { DashboardLeague, LeagueRole } from './dashboard/leagueStage';
import RewardsStrip from './rewards/RewardsStrip';

type RoleFilter = 'all' | LeagueRole;

const FILTERS: { id: RoleFilter; label: string; empty: string }[] = [
  { id: 'all', label: 'All', empty: '' },
  { id: 'creator', label: 'Created', empty: "You haven't created a league yet." },
  { id: 'player', label: 'Joined', empty: "You haven't joined anyone else's league yet." },
  { id: 'co-organizer', label: 'Co-organizing', empty: "You aren't co-organizing a league. Its creator can add you." },
];

// Wide enough for the list and the selected league side by side (Tailwind's `lg`)
const WIDE = '(min-width: 64rem)';
function subscribeWide(onChange: () => void) {
  const query = window.matchMedia(WIDE);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}
const isWide = () => window.matchMedia(WIDE).matches;
const isWideOnServer = () => false;

/** Below this many leagues the list fits on a screen, and a search box is clutter. */
const SEARCH_FROM = 7;

/** One list: live auctions first, then newest. */
function toItems({ created, coOrganizing, joined, overviews }: MyLeagues): DashboardLeague[] {
  const tag = (leagues: MyLeagues['created'], role: LeagueRole) =>
    leagues.flatMap((league) => {
      const overview = overviews[league.id];
      // Missing only if the league was deleted between the two queries
      return overview ? [{ league, overview, role }] : [];
    });
  return [...tag(created, 'creator'), ...tag(coOrganizing, 'co-organizer'), ...tag(joined, 'player')].sort(
    (a, b) =>
      Number(Boolean(b.overview.liveAuction)) - Number(Boolean(a.overview.liveAuction)) ||
      b.league.createdAt.localeCompare(a.league.createdAt),
  );
}

type LoadState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; items: DashboardLeague[]; loadedAt: number };

async function loadLeagues(): Promise<LoadState> {
  try {
    const res = await fetch('/api/leagues');
    if (!res.ok) return { status: 'error' };
    return { status: 'ready', items: toItems(await res.json()), loadedAt: Date.now() };
  } catch {
    return { status: 'error' };
  }
}

/** "You're organizing 7 leagues and playing in 2" */
function summary(items: DashboardLeague[]): string {
  const organizing = items.filter((i) => i.role !== 'player').length;
  const playing = items.length - organizing;
  const leagues = (n: number) => `${n} ${n === 1 ? 'league' : 'leagues'}`;
  if (organizing === 0) return `You're playing in ${leagues(playing)}`;
  return `You're organizing ${leagues(organizing)}${playing > 0 ? ` and playing in ${playing}` : ''}`;
}

function FocusSkeleton() {
  return (
    <div className="grid gap-6 lg:min-h-0 lg:flex-1 lg:grid-cols-[21rem_minmax(0,1fr)]" role="status" aria-label="Loading your leagues">
      <div className="space-y-1">
        {[1, 2, 3, 4].map((n) => (
          <div key={n} className="flex items-center gap-3 p-2.5">
            <div className="size-12 rounded-xl bg-muted" />
            <div className="flex-1 space-y-2">
              <div className="h-3.5 w-3/4 rounded-md bg-muted" />
              <div className="h-3 w-1/3 rounded-md bg-muted" />
            </div>
          </div>
        ))}
      </div>
      <div className="hidden max-h-[34rem] rounded-3xl border border-border bg-card shimmer lg:block" />
    </div>
  );
}

/** Signed-in dashboard — the server page only renders this when a session exists. */
export default function HomeDashboard() {
  const [load, setLoad] = useState<LoadState>({ status: 'loading' });
  const [filter, setFilter] = useState<RoleFilter>('all');
  const [query, setQuery] = useState('');
  // Undefined until a league is picked; null once a phone's open league is closed
  const [picked, setPicked] = useState<string | null>();
  const wide = useSyncExternalStore(subscribeWide, isWide, isWideOnServer);

  // Whether the list has leagues scrolled out of sight below. Watches a marker at
  // its end; on a phone the list isn't a scroller, so the marker is always in view.
  const [moreBelow, setMoreBelow] = useState(false);
  const watchListEnd = useCallback((end: HTMLLIElement | null) => {
    if (!end) return;
    const observer = new IntersectionObserver(([entry]) => setMoreBelow(!entry.isIntersecting), { root: end.parentElement });
    observer.observe(end);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    loadLeagues().then(setLoad);
  }, []);

  function retry() {
    setLoad({ status: 'loading' });
    loadLeagues().then(setLoad);
  }

  const items = useMemo(() => (load.status === 'ready' ? load.items : []), [load]);
  const filters = FILTERS.map((f) => ({
    ...f,
    count: f.id === 'all' ? items.length : items.filter((i) => i.role === f.id).length,
  }));
  const showSearch = items.length >= SEARCH_FROM;

  const needle = query.trim().toLowerCase();
  const visible = items.filter(({ league, role }) =>
    (filter === 'all' || role === filter) &&
    (!needle || [league.name, league.conductedBy, league.venue, league.season].some((t) => t?.toLowerCase().includes(needle))),
  );

  // Beside the list there is always a league open. Under it, on a phone, the list
  // comes first: nothing opens by itself except an auction that's live right now.
  const pickedItem = visible.find((i) => i.league.id === picked);
  const selected = wide
    ? pickedItem ?? visible[0]
    : picked === undefined ? visible.find((i) => i.overview.liveAuction) : pickedItem;

  function select(id: string, row: HTMLButtonElement) {
    const closing = !wide && selected?.league.id === id;
    setPicked(closing ? null : id);
    // Closing the league above moves this row; bring it back once that has rendered
    if (!wide && !closing) requestAnimationFrame(() => row.scrollIntoView({ block: 'start' }));
  }

  return (
    // On a desktop the page is exactly the window under the nav bar (4rem and its
    // border), so the list and the open league fit without scrolling the page
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:flex lg:h-[calc(100dvh-4rem-1px)] lg:min-h-[32rem] lg:flex-col lg:px-8 lg:py-6">
      <div className="mb-6 flex shrink-0 flex-wrap items-end lg:mb-4 lg:items-center justify-between gap-4 animate-rise-in">
        <div className="space-y-1">
          <h1 className="text-3xl font-black tracking-tight text-gradient-green">My Leagues</h1>
          <p className="text-sm text-muted-foreground">
            {items.length > 0 ? summary(items) : 'Leagues you create, help organize or join as a player'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          {/* Streak and badges — from the nav's check-in */}
          <RewardsStrip />
          <Link
            href="/leagues/discover"
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-border bg-card px-4 text-sm font-semibold text-foreground transition-colors hover:border-foreground/25"
          >
            <Compass className="size-4 text-muted-foreground" />
            Join with a code
          </Link>
          {/* From `md` up the nav bar carries New League */}
          <Link href="/leagues/new" className="btn-premium inline-flex h-10 items-center gap-1.5 rounded-xl px-4 text-sm font-semibold md:hidden">
            <Plus className="size-4" />
            New
          </Link>
        </div>
      </div>

      {load.status === 'loading' && <FocusSkeleton />}

      {load.status === 'error' && (
        <div role="alert" className="flex flex-col items-center gap-4 rounded-2xl border border-border bg-card px-6 py-16 text-center">
          <div className="space-y-1.5">
            <h2 className="text-lg font-bold text-foreground">Your leagues didn&apos;t load</h2>
            <p className="text-sm text-muted-foreground">Check your connection and try again.</p>
          </div>
          <button
            onClick={retry}
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-border px-4 text-sm font-semibold transition-colors hover:border-foreground/25"
          >
            <RotateCw className="size-4" />
            Try again
          </button>
        </div>
      )}

      {load.status === 'ready' && items.length === 0 && (
        <div className="flex flex-col items-center justify-center gap-7 py-24 animate-fade-in-up">
          <div className="grid size-20 select-none place-items-center rounded-3xl border border-green-500/20 bg-linear-to-br from-green-500/15 to-emerald-600/15 text-4xl">
            🏏
          </div>
          <div className="max-w-xs space-y-2.5 text-center">
            <h2 className="text-xl font-bold text-foreground">No leagues yet</h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Create your first cricket league, or join a friend&apos;s with the code they sent you.
            </p>
          </div>
          <Link href="/leagues/new" className="btn-premium inline-flex items-center gap-2 rounded-xl px-8 py-3 font-semibold">
            <Plus className="size-4" />
            Create your first league
          </Link>
        </div>
      )}

      {load.status === 'ready' && items.length > 0 && (
        <section aria-label="Leagues" className="lg:flex lg:min-h-0 lg:flex-1 lg:flex-col">
          <div className="mb-5 flex shrink-0 flex-col gap-3 lg:mb-4 sm:flex-row sm:items-center sm:justify-between">
            <div role="group" aria-label="Filter by your role" className="-mx-4 flex gap-1 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:px-0">
              {filters.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFilter(f.id)}
                  aria-pressed={filter === f.id}
                  className={cn(
                    'inline-flex h-10 shrink-0 items-center gap-2 rounded-xl px-3.5 text-sm font-semibold transition-colors',
                    filter === f.id ? 'bg-foreground text-background' : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                  )}
                >
                  {f.label}
                  <span className="text-xs tabular-nums opacity-70">{f.count}</span>
                </button>
              ))}
            </div>
            {showSearch && (
              <div className="relative sm:ml-auto sm:w-64">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                {/* 16px on phones, or iOS zooms the page on focus */}
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search your leagues"
                  aria-label="Search your leagues"
                  className="h-10 w-full rounded-xl border border-border bg-card pl-10 pr-3 text-base focus:outline-none focus:ring-2 focus:ring-primary/30 sm:text-sm"
                />
              </div>
            )}
          </div>

          {visible.length > 0 ? (
            <div className="grid items-start gap-6 lg:min-h-0 lg:flex-1 lg:grid-cols-[21rem_minmax(0,1fr)] lg:grid-rows-[minmax(0,1fr)]">
              <ul
                className={cn(
                  'min-w-0 space-y-1 lg:max-h-full lg:overflow-y-auto lg:[scrollbar-width:thin]',
                  moreBelow && 'lg:mask-b-from-[calc(100%-4rem)]',
                )}
              >
                {visible.map((item) => {
                  const open = item === selected;
                  return (
                    <li key={item.league.id}>
                      <LeagueRow item={item} selected={open} inline={!wide} onSelect={(row) => select(item.league.id, row)} />
                      {!wide && open && <div className="mb-4 mt-2"><LeagueFocus item={item} now={load.loadedAt} /></div>}
                    </li>
                  );
                })}
                <li ref={watchListEnd} aria-hidden="true" className="h-px" />
              </ul>
              {wide && selected && (
                <div className="flex max-h-full min-w-0">
                  <LeagueFocus key={selected.league.id} item={selected} now={load.loadedAt} />
                </div>
              )}
            </div>
          ) : (
            <div className="flex flex-col items-center gap-3 py-16 text-center text-sm text-muted-foreground">
              <SearchX className="size-8 opacity-40" />
              <p>{needle ? `No leagues match “${query.trim()}”${filter !== 'all' ? ' in this tab' : ''}.` : FILTERS.find((f) => f.id === filter)?.empty}</p>
              <button onClick={() => { setQuery(''); setFilter('all'); }} className="font-semibold text-primary hover:underline">
                Show all leagues
              </button>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
