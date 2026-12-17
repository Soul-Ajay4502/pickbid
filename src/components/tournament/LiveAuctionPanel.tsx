'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import Link from 'next/link';
import { Gavel, Maximize2 } from 'lucide-react';
import { cloudinaryImage, cn, formatINR } from '@/lib/utils';
import { inkOn } from '@/components/broadcast/inkOn';
import { LIVE_AUCTION_TTL_MS, type LiveAuctionState } from '@/lib/types';

/** On air: something other than the lobby or the finish screen, pushed in the last half hour. */
function onAir(state: LiveAuctionState | null): state is LiveAuctionState {
  if (!state || state.phase === 'done' || state.phase === 'lobby') return false;
  return !state.updatedAt || Date.now() - state.updatedAt < LIVE_AUCTION_TTL_MS;
}

/**
 * The live auction, inside the hub. It reads the same edge-cached board the
 * full-screen `/watch` view polls — so a hall of phones on the hub costs the
 * origin about one read a second, however many there are — and with the
 * default fetch cache mode for that reason (see the live route's notes).
 *
 * Polls every 2s while an auction is on air and every 15s otherwise, so the
 * auction page notices an auction starting without hammering an idle board.
 * Renders nothing until there is something live to show; the page's
 * server-rendered results stand on their own.
 */
export default function LiveAuctionPanel({ leagueId, watchHref }: { leagueId: string; watchHref: string }) {
  const [state, setState] = useState<LiveAuctionState | null>(null);
  const [finished, setFinished] = useState(false);
  const wasLive = useRef(false);

  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tick = async () => {
      let live = wasLive.current;
      if (document.visibilityState === 'visible') {
        try {
          const res = await fetch(`/api/leagues/${leagueId}/auction/live`);
          if (res.ok && active) {
            const { state: next } = (await res.json()) as { state: LiveAuctionState | null };
            live = onAir(next);
            if (wasLive.current && !live) setFinished(true);
            wasLive.current = live;
            setState(next);
          }
        } catch { /* keep the last board */ }
      }
      if (active) timer = setTimeout(tick, live ? 2000 : 15000);
    };
    void tick();
    return () => { active = false; clearTimeout(timer); };
  }, [leagueId]);

  if (!onAir(state)) {
    if (!finished) return null;
    return (
      <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/5 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300">
        The auction has just finished — the final squads and results on this page update within a minute.
      </div>
    );
  }

  const { phase, current, lastSold, progress, purses } = state;
  const pct = progress.total > 0 ? Math.round((progress.sold / progress.total) * 100) : 0;
  const topBuys = purses
    .flatMap((t) => t.players.map((p) => ({ ...p, team: t.name, color: t.color })))
    .sort((a, b) => b.price - a.price)
    .slice(0, 5);
  const onBlock = phase === 'sold' && lastSold ? lastSold.player : current;
  // The stage is lit in the colour of whoever just bought, else the broadcast blue
  const light = phase === 'sold' && lastSold && /^#[0-9a-f]{6}$/i.test(lastSold.teamColor) ? lastSold.teamColor : '#507dff';
  const stage = { '--team': light, '--team-ink': inkOn(light) } as CSSProperties;

  return (
    <section aria-label="Live auction" className="overflow-hidden rounded-3xl border border-[#d81e3c]/40 bg-card">
      {/* `dark` in both themes: the stage is always night */}
      <div style={stage} className="tm-stage dark relative isolate text-white transition-[background] duration-700">
      <div aria-hidden="true" className="tm-beams"><i /><i /><i /></div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-black/25 px-4 py-3">
        <span className="inline-flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-red-600 px-2.5 py-1 text-[11px] font-black uppercase tracking-wider text-white">
            <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse" />Live auction
          </span>
          {progress.round > 1 && <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Round {progress.round}</span>}
        </span>
        <Link href={watchHref} className="inline-flex items-center gap-1.5 text-xs font-semibold text-(--tm-gold) hover:underline underline-offset-2">
          <Maximize2 className="h-3.5 w-3.5" />Full-screen live view
        </Link>
      </div>

      <div className="grid gap-4 p-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] sm:p-5">
        <div className="flex items-center gap-4">
          {onBlock?.photo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={cloudinaryImage(onBlock.photo, { w: 192, h: 240 })} alt="" width={96} height={120}
              className="h-36 w-28 shrink-0 rounded-2xl object-cover bg-muted shadow-[0_0_60px_-12px_var(--team)] ring-1 ring-white/25" />
          ) : (
            <span className="flex h-36 w-28 shrink-0 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
              <Gavel className="h-8 w-8" />
            </span>
          )}
          <div className="min-w-0">
            {phase === 'showing' && onBlock && (
              <>
                <p className="text-[11px] font-black uppercase tracking-[0.14em] text-muted-foreground">Current player</p>
                <p className="tm-display mt-1.5 truncate text-3xl">{onBlock.name}</p>
                <p className="text-sm text-muted-foreground">{onBlock.role}</p>
              </>
            )}
            {phase === 'sold' && lastSold && (
              <>
                <p className="inline-flex rounded-md bg-emerald-500 px-2 py-0.5 text-[11px] font-black uppercase tracking-wider text-white">Sold</p>
                <p className="tm-display mt-1.5 truncate text-3xl">{lastSold.player.name}</p>
                <p className="flex items-center gap-1.5 text-sm">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: lastSold.teamColor }} />
                  <span className="font-semibold">{lastSold.teamName}</span>
                  <span className="tm-display rounded-sm bg-(--tm-gold) px-2 py-0.5 text-lg tabular-nums text-(--tm-gold-ink)">{formatINR(lastSold.price)}</span>
                </p>
              </>
            )}
            {phase === 'unsold' && current && (
              <>
                <p className="inline-flex rounded-md bg-muted px-2 py-0.5 text-[11px] font-black uppercase tracking-wider text-muted-foreground">Unsold</p>
                <p className="tm-display mt-1.5 truncate text-3xl">{current.name}</p>
                <p className="text-sm text-muted-foreground">{current.role}</p>
              </>
            )}
            {(phase === 'idle' || phase === 'picking') && (
              <>
                <p className="text-[11px] font-black uppercase tracking-[0.14em] text-muted-foreground">On the block</p>
                <p className="mt-1 text-lg font-bold">{phase === 'picking' ? 'Drawing the next player…' : 'Next player coming up'}</p>
              </>
            )}
          </div>
        </div>

        <div className="space-y-3">
          <div>
            <div className="flex items-baseline justify-between text-xs text-muted-foreground">
              <span><span className="text-base font-black tabular-nums text-foreground">{progress.sold}</span> of {progress.total} sold</span>
              <span>{progress.left} left{progress.unsold > 0 ? ` · ${progress.unsold} unsold` : ''}</span>
            </div>
            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full bg-linear-to-r from-green-500 to-emerald-500 transition-all duration-700" style={{ width: `${pct}%` }} />
            </div>
          </div>
          {topBuys.length > 0 && (
            <div>
              <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Biggest buys so far</p>
              <ul className="space-y-1">
                {topBuys.map((b, i) => (
                  <li key={`${b.name}-${i}`} className="flex items-center gap-2 text-sm">
                    <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: b.color }} />
                    <span className="min-w-0 flex-1 truncate font-semibold">{b.name}</span>
                    <span className="hidden truncate text-xs text-muted-foreground sm:inline">{b.team}</span>
                    <span className="shrink-0 font-bold tabular-nums text-primary">{formatINR(b.price)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>

      </div>

      {purses.length > 0 && (
        <div className="overflow-x-auto border-t border-border">
          <table className="w-full min-w-104 text-xs">
            <caption className="sr-only">Team purses</caption>
            <thead className="bg-muted/40 text-[10px] uppercase tracking-wide text-muted-foreground">
              <tr>
                <th scope="col" className="px-4 py-2 text-left font-semibold">Team</th>
                <th scope="col" className="px-2 py-2 text-right font-semibold">Players</th>
                <th scope="col" className="px-2 py-2 text-right font-semibold">Spent</th>
                <th scope="col" className="px-2 py-2 text-right font-semibold">Purse left</th>
                <th scope="col" className="px-4 py-2 text-right font-semibold">Max bid</th>
              </tr>
            </thead>
            <tbody>
              {purses.map((t) => {
                const full = t.maxPlayers != null && t.count >= t.maxPlayers;
                return (
                  <tr key={t.id} className="border-t border-border/50">
                    <th scope="row" className="px-4 py-2 text-left font-semibold">
                      <span className="flex items-center gap-2"><span className="h-2 w-2 shrink-0 rounded-full" style={{ background: t.color }} /><span className="truncate">{t.name}</span></span>
                    </th>
                    <td className={cn('px-2 py-2 text-right tabular-nums', full && 'font-bold text-emerald-600 dark:text-emerald-400')}>{t.count}{t.maxPlayers != null ? `/${t.maxPlayers}` : ''}</td>
                    <td className="px-2 py-2 text-right tabular-nums">{formatINR(t.spent)}</td>
                    <td className="px-2 py-2 text-right tabular-nums">{t.budget != null ? formatINR(t.budget - t.spent) : '—'}</td>
                    <td className="px-4 py-2 text-right tabular-nums font-semibold text-amber-600 dark:text-amber-400">{full ? '—' : t.maxBid != null ? formatINR(t.maxBid) : '—'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
