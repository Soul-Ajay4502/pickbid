'use client';

import { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { ChevronDown, Search } from 'lucide-react';
import { cn } from '@/lib/utils';
import { LeagueCover, LeagueMark } from './LeagueArt';
import LeagueFocus from './LeagueFocus';
import LeagueSearchSheet from './LeagueSearchSheet';
import StatusTag from './StatusTag';
import { leagueHeadline, onNowLeagues, type DashboardLeague, type LeagueRole } from './leagueStage';

type RoleFilter = 'all' | LeagueRole;
const ROLE_TABS: { id: RoleFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'creator', label: 'Created' },
  { id: 'player', label: 'Joined' },
  { id: 'co-organizer', label: 'Co-org' },
];

/** Rows the list shows before "Show more" — a screen's worth on a phone. */
const PAGE = 8;

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * My Leagues on a phone. A swipeable carousel holds only the leagues that need
 * attention now (`onNowLeagues`), the panel under it acts on the one in view,
 * and everything else sits in a compact list below, with finished seasons
 * folded away — so the screen stays the same size at 3 leagues or 40. Picking
 * a league from the list or the search sheet brings it to the front of the
 * carousel instead of leaving the page.
 */
export default function MobileLeagues({ items, now }: { items: DashboardLeague[]; now: number }) {
  const onNow = useMemo(() => onNowLeagues(items), [items]);
  // A league picked from the list or the sheet that isn't on the carousel already
  const [pinnedId, setPinnedId] = useState<string | null>(null);
  const pinned = onNow.some((i) => i.league.id === pinnedId) ? undefined : items.find((i) => i.league.id === pinnedId);
  const cast = pinned ? [pinned, ...onNow] : onNow;

  const [active, setActive] = useState(0);
  const current = cast[Math.min(active, cast.length - 1)];
  const stageRef = useRef<HTMLElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);

  const [filter, setFilter] = useState<RoleFilter>('all');
  const [shown, setShown] = useState(PAGE);
  const [finishedOpen, setFinishedOpen] = useState(false);
  const [searching, setSearching] = useState(false);

  const running = items.filter((i) => i.overview.status !== 'completed');
  const finished = items.filter((i) => i.overview.status === 'completed');
  // With everything already on the carousel a list would only repeat it
  const hasMore = items.length > cast.length;
  const roleCount = (id: RoleFilter) => (id === 'all' ? running.length : running.filter((i) => i.role === id).length);
  const listed = filter === 'all' ? running : running.filter((i) => i.role === filter);

  /** Distance between two posters' left edges, which is what one swipe moves. */
  function step(track: HTMLDivElement) {
    const [first, second] = track.children as unknown as HTMLElement[];
    return second ? second.offsetLeft - first.offsetLeft : track.clientWidth;
  }

  function goTo(index: number) {
    const track = trackRef.current;
    if (track) track.scrollTo({ left: index * step(track), behavior: reducedMotion() ? 'auto' : 'smooth' });
  }

  function onTrackScroll(e: React.UIEvent<HTMLDivElement>) {
    const track = e.currentTarget;
    setActive(Math.max(0, Math.min(cast.length - 1, Math.round(track.scrollLeft / step(track)))));
  }

  function show(id: string) {
    const index = cast.findIndex((i) => i.league.id === id);
    if (index < 0) {
      setPinnedId(id);
      setActive(0);
    }
    // After the pinned poster has rendered at the front
    requestAnimationFrame(() => {
      stageRef.current?.scrollIntoView({ block: 'start', behavior: reducedMotion() ? 'auto' : 'smooth' });
      goTo(Math.max(0, index));
    });
  }

  const row = (item: DashboardLeague) => (
    <li key={item.league.id}>
      <button
        type="button"
        onClick={() => show(item.league.id)}
        className="flex w-full items-center gap-3 border-b border-border/60 py-2.5 text-left"
      >
        <LeagueMark league={item.league} className="size-10 rounded-xl text-base" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold text-foreground">{item.league.name}</span>
          <span className="mt-0.5 block truncate text-xs text-muted-foreground">{leagueHeadline(item)}</span>
        </span>
        <StatusTag status={item.overview.status} />
      </button>
    </li>
  );

  return (
    <div>
      <section ref={stageRef} aria-label="Leagues on now" className="scroll-mt-20">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-(family-name:--font-display) text-sm font-bold uppercase tracking-[0.14em] text-muted-foreground">
            On now
          </h2>
          <div className="flex items-center gap-3">
            {cast.length > 1 && (
              <span className="font-(family-name:--font-display) text-sm font-bold tabular-nums tracking-wide" aria-hidden="true">
                {active + 1}<span className="text-muted-foreground"> / {cast.length}</span>
              </span>
            )}
            {hasMore && (
              <button
                type="button"
                onClick={() => setSearching(true)}
                aria-label="Find a league"
                className="grid size-10 place-items-center rounded-xl border border-border text-muted-foreground transition-colors hover:text-foreground"
              >
                <Search className="size-4" />
              </button>
            )}
          </div>
        </div>

        {/* Posters side by side, the next one peeking in. Native scroll snap, so a
            swipe feels like the phone's own and needs no gesture code. */}
        <div
          ref={trackRef}
          onScroll={onTrackScroll}
          className="-mx-4 mt-3 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 sm:-mx-6 sm:scroll-px-6 sm:px-6 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {cast.map((item, i) => {
            const isActive = i === active;
            const live = item.overview.status === 'auction-live';
            const poster = (
              <>
                <span className="absolute inset-0 -z-10" aria-hidden="true">
                  <LeagueCover league={item.league} width={640} />
                  <span className="absolute inset-0 bg-linear-to-t from-black/90 via-black/30 to-black/10" />
                </span>
                <StatusTag status={item.overview.status} className="absolute left-4 top-4" />
                <LeagueMark league={item.league} className="mt-14 size-24 rounded-3xl text-4xl shadow-[0_20px_50px_-12px_rgb(0_0_0/0.7)]" />
                <span className="mt-auto block w-full">
                  <span className="tm-display line-clamp-2 block text-[28px] uppercase">{item.league.name}</span>
                  <span className="mt-1.5 block truncate text-xs text-white/75">by {item.league.conductedBy}</span>
                  <span className={cn('mt-3 block font-(family-name:--font-display) text-[15px] font-bold uppercase tracking-[0.06em]', live ? 'text-red-300' : 'text-green-300')}>
                    {leagueHeadline(item)}
                  </span>
                </span>
              </>
            );
            const frame = cn(
              'relative isolate flex h-[22rem] w-[78vw] max-w-80 shrink-0 snap-start flex-col items-center overflow-hidden rounded-[1.25rem] border p-5 text-center text-white transition-[filter] duration-300',
              live ? 'border-red-500/50' : 'border-white/10',
              !isActive && 'brightness-50',
            );
            // The poster in view opens its league; a peeking one slides into view first
            return isActive ? (
              <Link key={item.league.id} href={`/leagues/${item.league.id}`} className={frame} aria-label={`Open ${item.league.name}`}>
                {poster}
              </Link>
            ) : (
              <button key={item.league.id} type="button" onClick={() => goTo(i)} className={frame} aria-label={`Show ${item.league.name}`}>
                {poster}
              </button>
            );
          })}
        </div>

        {cast.length > 1 && (
          <div className="mt-3.5 flex justify-center gap-1.5">
            {cast.map((item, i) => (
              <button
                key={item.league.id}
                type="button"
                onClick={() => goTo(i)}
                aria-label={`Show ${item.league.name}`}
                aria-current={i === active || undefined}
                // A 24px hit area around a 5px segment
                className="group grid h-6 place-items-center px-0.5"
              >
                <span
                  className={cn(
                    'block h-1.25 w-6 -skew-x-24 transition-colors',
                    i === active ? (item.overview.status === 'auction-live' ? 'bg-red-500' : 'bg-primary') : 'bg-foreground/20 group-hover:bg-foreground/35',
                  )}
                />
              </button>
            ))}
          </div>
        )}

        {current && (
          <div className="mt-3">
            <LeagueFocus key={current.league.id} item={current} now={now} cover={false} />
          </div>
        )}
      </section>

      {hasMore && running.length > 0 && (
        <section aria-label="All leagues" className="mt-9">
          <h2 className="tm-display text-[22px] uppercase">
            All leagues <span className="text-muted-foreground">{running.length}</span>
          </h2>
          <div role="group" aria-label="Filter by your role" className="mt-2 flex gap-1 overflow-x-auto border-b border-border [scrollbar-width:none]">
            {ROLE_TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => { setFilter(t.id); setShown(PAGE); }}
                aria-pressed={filter === t.id}
                className={cn(
                  'nav-tab relative inline-flex h-11 shrink-0 items-center gap-1.5 px-2.5 font-(family-name:--font-display) text-[13px] font-semibold uppercase tracking-[0.08em]',
                  filter === t.id ? 'text-foreground' : 'text-muted-foreground',
                )}
              >
                {t.label}
                <span className="tabular-nums text-muted-foreground">{roleCount(t.id)}</span>
              </button>
            ))}
          </div>
          {listed.length > 0 ? (
            <ul>{listed.slice(0, shown).map(row)}</ul>
          ) : (
            <p className="py-8 text-center text-sm text-muted-foreground">No leagues here yet.</p>
          )}
          {listed.length > shown && (
            <button
              type="button"
              onClick={() => setShown((n) => n + PAGE)}
              className="mt-3 h-11 w-full rounded-xl border border-border text-sm font-semibold transition-colors hover:border-foreground/25"
            >
              Show {Math.min(PAGE, listed.length - shown)} more
            </button>
          )}
        </section>
      )}

      {/* Finished seasons stay out of the way until asked for */}
      {hasMore && finished.length > 0 && (
        <section aria-label="Finished seasons" className="mt-4">
          <button
            type="button"
            onClick={() => setFinishedOpen((o) => !o)}
            aria-expanded={finishedOpen}
            className="flex w-full items-center gap-3 rounded-xl border border-border bg-card p-3 text-left"
          >
            <span className="tm-display grid size-10 shrink-0 place-items-center rounded-xl bg-amber-500/15 text-base text-amber-700 dark:text-amber-300">
              {finished.length}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold">Finished seasons</span>
              <span className="mt-0.5 block text-xs text-muted-foreground">Champions, wrapped posters and certificates</span>
            </span>
            <ChevronDown className={cn('size-4 shrink-0 text-muted-foreground transition-transform', finishedOpen && 'rotate-180')} aria-hidden="true" />
          </button>
          {finishedOpen && <ul className="mt-1">{finished.map(row)}</ul>}
        </section>
      )}

      <LeagueSearchSheet items={items} open={searching} onClose={() => setSearching(false)} onPick={show} />
    </div>
  );
}
