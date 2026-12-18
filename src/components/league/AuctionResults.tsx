'use client';

import type { CSSProperties } from 'react';
import Link from 'next/link';
import { ChevronRight, Images, Sparkles, Trophy, Users } from 'lucide-react';
import PosterPhoto from '@/components/broadcast/PosterPhoto';
import { inkOn } from '@/components/broadcast/inkOn';
import { initials } from '@/components/chat/format';
import { cloudinaryImage, cn, formatINR } from '@/lib/utils';
import type { Player, Team } from '@/lib/types';

/** One tile leads and four fill the square beside it. */
const TOP_BUYS = 5;

/**
 * The league overview once its auction is over: the biggest signings and the
 * final squads, in place of the card grid, which waits behind a button.
 * Render only for viewers who can see the whole roster.
 */
export default function AuctionResults({ leagueId, teams, players, canBrowse, onOpenPlayer, onShowCards }: {
  leagueId: string;
  teams: Team[];
  players: Player[];
  /** The Teams and Leaderboard screens are open to this viewer. */
  canBrowse: boolean;
  onOpenPlayer: (player: Player) => void;
  onShowCards: () => void;
}) {
  const teamById = new Map(teams.map(t => [t.id, t]));
  const signed = players.filter(p => p.teamId);
  const unsold = players.length - signed.length;
  const topBuys = signed
    .filter(p => (p.soldPrice ?? 0) > 0)
    .sort((a, b) => (b.soldPrice ?? 0) - (a.soldPrice ?? 0))
    .slice(0, TOP_BUYS);
  const featured = topBuys.length === TOP_BUYS;

  return (
    <div className="animate-rise-in">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="tm-display text-4xl sm:text-5xl">Auction complete</h2>
          <p className="mt-2 text-sm text-muted-foreground sm:text-base">
            {signed.length} players joined {teams.length} team{teams.length === 1 ? '' : 's'}
            {unsold > 0 && `, and ${unsold} went unsold`}.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {canBrowse && (
            <>
              <Link href={`/leagues/${leagueId}/teams`} className="toolbar-btn"><Users className="size-3.5" />View squads</Link>
              <Link href={`/leagues/${leagueId}/leaderboard`} className="toolbar-btn"><Trophy className="size-3.5" />Leaderboard</Link>
            </>
          )}
          <Link href={`/leagues/${leagueId}/wrapped`}
            className="tm-gold-btn inline-flex h-9 items-center gap-1.5 rounded-lg px-4 text-[13px] font-semibold">
            <Sparkles className="size-4" />Play Auction Wrapped
          </Link>
        </div>
      </div>

      {topBuys.length > 0 && (
        <section aria-label="Top buys" className="mb-10">
          <ul className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            {topBuys.map((p, i) => {
              const team = teamById.get(p.teamId!);
              const lead = featured && i === 0;
              const size = lead ? 1100 : 560;
              return (
                <li key={p.id} style={{ '--team': team?.colorHex ?? '#507dff' } as CSSProperties}
                  className={cn('min-w-0', lead && 'col-span-2 row-span-2')}>
                  <button type="button" onClick={() => onOpenPlayer(p)} title={`Open ${p.name}’s card`}
                    className="tm-team tm-poster grid aspect-square size-full cursor-pointer overflow-hidden rounded-2xl border border-border text-left text-white *:[grid-area:1/1] focus-visible:outline-3 focus-visible:outline-ring">
                    <PosterPhoto photo={p.photo} name={p.name} width={size} height={size}
                      initialsClassName={cn('pt-[14%]', lead ? 'text-[12rem]' : 'text-[5.5rem]')} />
                    <span aria-hidden="true" className="tm-poster-shade" />
                    <span className={cn('flex min-w-0 flex-col justify-end', lead ? 'p-4 sm:p-6' : 'p-3 sm:p-4')}>
                      {lead && (
                        <span className="tm-strap-tag mb-auto self-start bg-[#d81e3c] py-1.5 pl-3 pr-5 text-sm font-bold">Top buy</span>
                      )}
                      <span className={cn('tm-display wrap-anywhere', lead ? 'line-clamp-2 text-4xl sm:text-6xl' : 'line-clamp-1 text-xl sm:line-clamp-2 sm:text-2xl')}>{p.name}</span>
                      <span className={cn('mt-2 flex min-w-0 items-center justify-between gap-2', lead && 'sm:mt-3')}>
                        <span className={cn('min-w-0 truncate font-medium text-white/90', lead ? 'text-base sm:text-lg' : 'text-xs sm:text-sm')}>{team?.name}</span>
                        <span className={cn('tm-display shrink-0 rounded-md bg-(--tm-gold) tabular-nums text-(--tm-gold-ink)',
                          lead ? 'px-3 py-2 text-3xl sm:text-4xl' : 'px-2 py-1.5 text-base sm:text-lg')}>
                          {formatINR(p.soldPrice ?? 0)}
                        </span>
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section aria-labelledby="final-squads">
        <h2 id="final-squads" className="tm-display mb-4 text-2xl sm:text-3xl">Final squads</h2>
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {teams.map(team => {
            const squad = signed.filter(p => p.teamId === team.id);
            const spent = squad.reduce((sum, p) => sum + (p.soldPrice ?? 0), 0);
            const row = (
              <>
                <span aria-hidden="true"
                  className="tm-display flex w-20 shrink-0 items-center justify-center bg-(--team) pr-2 text-2xl text-(--team-ink) [clip-path:polygon(0_0,100%_0,calc(100%-0.75rem)_100%,0_100%)]">
                  {team.logoUrl ? (
                    <span className="flex size-11 items-center justify-center overflow-hidden rounded-lg bg-white">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={cloudinaryImage(team.logoUrl, { w: 88, h: 88, mode: 'fit' })} alt="" className="size-[84%] object-contain" />
                    </span>
                  ) : initials(team.name)}
                </span>
                <span className="min-w-0 flex-1 py-3 pl-3">
                  <span className="tm-display block truncate text-xl leading-tight" title={team.name}>{team.name}</span>
                  <span className="mt-1 block text-xs text-muted-foreground tabular-nums sm:text-sm">
                    {squad.length} player{squad.length === 1 ? '' : 's'}, {formatINR(spent)} spent
                  </span>
                </span>
                {canBrowse && <ChevronRight aria-hidden="true" className="mx-3 size-4 shrink-0 self-center text-muted-foreground" />}
              </>
            );
            const style = { '--team': team.colorHex, '--team-ink': inkOn(team.colorHex) } as CSSProperties;
            const look = 'flex min-w-0 overflow-hidden rounded-xl border border-border bg-card';
            return (
              <li key={team.id} className="min-w-0" style={style}>
                {canBrowse
                  ? <Link href={`/leagues/${leagueId}/teams/${team.id}`} className={`tm-team ${look}`}>{row}</Link>
                  : <div className={look}>{row}</div>}
              </li>
            );
          })}
        </ul>
      </section>

      <div className="mt-8 flex justify-center">
        <button type="button" onClick={onShowCards} className="toolbar-btn h-11! px-6! text-sm!">
          <Images className="size-4" />Show all {players.length} player cards
        </button>
      </div>
    </div>
  );
}
