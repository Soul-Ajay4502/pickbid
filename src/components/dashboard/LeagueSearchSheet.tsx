'use client';

import { useEffect, useRef, useState } from 'react';
import { ChevronRight, Search, X } from 'lucide-react';
import { TOURNAMENT_STATUS_LABEL } from '@/lib/tournament';
import type { TournamentStatus } from '@/lib/types';
import { LeagueMark } from './LeagueArt';
import { leagueHeadline, type DashboardLeague } from './leagueStage';

// Results grouped by stage, the ones that want attention first
const GROUP_ORDER: TournamentStatus[] = ['auction-live', 'auction-in-progress', 'live', 'auction-completed', 'upcoming', 'completed'];

/** Whether a league answers a search, on the same fields as the desktop list's box. */
export function matchesLeague({ league }: DashboardLeague, needle: string): boolean {
  return [league.name, league.conductedBy, league.venue, league.season].some((t) => t?.toLowerCase().includes(needle));
}

/**
 * The phone's "jump to a league" sheet: finds any league by name, finished
 * ones included, and hands the pick back. A native modal `<dialog>`, so focus
 * stays inside, Escape closes it and the page behind is inert.
 */
export default function LeagueSearchSheet({ items, open, onClose, onPick }: {
  items: DashboardLeague[];
  open: boolean;
  onClose: () => void;
  onPick: (id: string) => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      inputRef.current?.focus();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  const needle = query.trim().toLowerCase();
  const found = needle ? items.filter((i) => matchesLeague(i, needle)) : items;
  const groups = GROUP_ORDER
    .map((status) => ({ status, leagues: found.filter((i) => i.overview.status === status) }))
    .filter((g) => g.leagues.length > 0);

  return (
    <dialog
      ref={dialogRef}
      aria-label="Find a league"
      // Escape and the close button both end here, so the parent's state follows
      onClose={() => { setQuery(''); onClose(); }}
      // A tap on the backdrop lands on the dialog element itself
      onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }}
      className="fixed inset-x-0 bottom-0 top-auto m-0 flex max-h-[85dvh] w-full max-w-none flex-col rounded-t-3xl border-t border-border bg-popover p-0 text-foreground shadow-2xl backdrop:bg-black/60 backdrop:backdrop-blur-sm open:animate-fade-in-up [&:not([open])]:hidden"
    >
      <div className="shrink-0 px-4 pt-2.5">
        <div className="mx-auto h-1 w-10 rounded-full bg-foreground/20" aria-hidden="true" />
        <div className="mt-3 flex items-center justify-between gap-3">
          <h2 className="tm-display text-[26px] uppercase">Jump to a league</h2>
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            aria-label="Close"
            className="grid size-10 place-items-center rounded-full bg-foreground/8 text-muted-foreground transition-colors hover:text-foreground"
          >
            <X className="size-4" />
          </button>
        </div>
        <div className="relative mt-3">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          {/* 16px, or iOS zooms the page on focus */}
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`Search ${items.length} leagues`}
            aria-label="Search your leagues"
            className="h-12 w-full rounded-xl border border-border bg-card pl-10 pr-20 text-base focus:outline-none focus:ring-2 focus:ring-primary/30"
          />
          {needle && (
            <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-xs tabular-nums text-muted-foreground" aria-live="polite">
              {found.length} of {items.length}
            </span>
          )}
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-2">
        {groups.length === 0 && (
          <p className="py-12 text-center text-sm text-muted-foreground">No leagues match “{query.trim()}”.</p>
        )}
        {groups.map((g) => (
          <section key={g.status} aria-label={TOURNAMENT_STATUS_LABEL[g.status]} className="mt-4">
            <h3 className="font-(family-name:--font-display) text-xs font-bold uppercase tracking-[0.16em] text-muted-foreground">
              {TOURNAMENT_STATUS_LABEL[g.status]} · {g.leagues.length}
            </h3>
            <ul className="mt-1">
              {g.leagues.map((item) => (
                <li key={item.league.id}>
                  <button
                    type="button"
                    onClick={() => { onPick(item.league.id); dialogRef.current?.close(); }}
                    className="flex w-full items-center gap-3 border-b border-border/60 py-2.5 text-left"
                  >
                    <LeagueMark league={item.league} className="size-10 rounded-xl text-base" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15px] font-semibold">{item.league.name}</span>
                      <span className="mt-0.5 block truncate text-xs text-muted-foreground">{leagueHeadline(item)}</span>
                    </span>
                    <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </dialog>
  );
}
