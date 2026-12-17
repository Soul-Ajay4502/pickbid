import Link from 'next/link';
import { ArrowRight, Radio, Trophy } from 'lucide-react';
import { formatFixtureDay } from '@/lib/tournament';
import { cn } from '@/lib/utils';
import type { Match } from '@/lib/types';
import { SideCrest, faceOffVars, isLive, isPlayed, matchKicker, resultText, sideScore, type MatchSide } from './MatchCard';

/** The match the header puts on air. */
export interface Spotlight {
  match: Match;
  sides: [MatchSide, MatchSide];
  number: number | undefined;
}

/**
 * The header's stage: the match being scored, else the next to play, else the
 * latest result — both sides lit in their colours under the floodlights,
 * crests facing off across a gold VS.
 */
export default function FeaturedMatch({ leagueId, spotlight, canScore }: { leagueId: string; spotlight: Spotlight; canScore: boolean }) {
  const { match, sides, number } = spotlight;
  const live = isLive(match);
  const played = !live && isPlayed(match);
  const scoring = match.scoring;
  const batting = live ? scoring?.live?.battingTeamId : undefined;
  const eyebrow = live ? 'Live now' : played ? 'Latest result' : 'Next up';

  return (
    <section aria-label={`${eyebrow}: ${sides[0].name} vs ${sides[1].name}`} style={faceOffVars(sides)}
      className="relative isolate overflow-hidden rounded-3xl bg-(--tm-night) text-white shadow-[0_40px_80px_-40px_rgb(0_0_0/0.6)] ring-1 ring-white/10">
      <div aria-hidden="true" className="absolute inset-0 -z-10"
        style={{
          background: `
            radial-gradient(55% 90% at 8% 100%, color-mix(in srgb, var(--a) 80%, transparent), transparent 70%),
            radial-gradient(55% 90% at 92% 100%, color-mix(in srgb, var(--b) 80%, transparent), transparent 70%),
            conic-gradient(from 160deg at 22% -10%, transparent, color-mix(in srgb, var(--a) 45%, transparent) 12deg, transparent 26deg),
            conic-gradient(from 174deg at 78% -10%, transparent, color-mix(in srgb, var(--b) 45%, transparent) 12deg, transparent 26deg)`,
        }} />
      <div aria-hidden="true" className="absolute inset-y-0 left-1/2 -z-10 w-0.5 -skew-x-12 bg-linear-to-b from-transparent via-white/35 to-transparent" />

      <div className="flex flex-wrap items-center justify-center gap-2 pt-5 sm:pt-6">
        <span className={cn('tm-strap-tag inline-flex items-center gap-1.5 py-1 pl-3 pr-6 text-[11px] font-black uppercase tracking-wider',
          live ? 'bg-[#d81e3c]' : played ? 'bg-white/15' : 'bg-(--tm-gold) text-(--tm-gold-ink)')}>
          {live && <span className="size-1.5 rounded-full bg-white animate-pulse" />}{eyebrow}
        </span>
        <span className="tm-display text-sm uppercase text-white/75">{matchKicker(match, number)}</span>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 px-4 pb-4 pt-5 sm:gap-8 sm:px-10 sm:pt-6">
        {renderSide(sides[0])}
        <div className="flex flex-col items-center">
          <span className="tm-display -skew-x-12 text-4xl italic text-(--tm-gold) drop-shadow-[0_0_24px_rgb(255_201_77/0.45)] sm:text-6xl">VS</span>
        </div>
        {renderSide(sides[1])}
      </div>

      <div className="flex flex-col items-center gap-3 border-t border-white/10 bg-black/30 px-4 py-4 text-center backdrop-blur-sm sm:flex-row sm:justify-between sm:px-6 sm:text-left">
        <p className={cn('text-sm font-semibold', live && 'text-red-300')}>
          {live ? scoring?.statusText || 'In progress'
            : played ? resultText(match, sides)
            : match.matchDate ? formatFixtureDay(match.matchDate) : 'Date to be announced'}
        </p>
        <div className="flex flex-wrap justify-center gap-2">
          <Link href={`/leagues/${leagueId}/matches/${match.id}`}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg px-4 text-[13px] font-semibold ring-1 ring-white/25 transition-colors hover:bg-white/10">
            Match centre <ArrowRight className="size-3.5" />
          </Link>
          {canScore && !played && (
            <Link href={`/leagues/${leagueId}/matches/${match.id}/score`}
              className={cn('inline-flex h-9 items-center gap-1.5 rounded-lg px-4 text-[13px] font-bold',
                live ? 'bg-[#d81e3c] text-white hover:bg-[#bf1934]' : 'tm-gold-btn')}>
              <Radio className="size-3.5" />{scoring ? 'Continue scoring' : 'Start scoring'}
            </Link>
          )}
        </div>
      </div>
    </section>
  );

  function renderSide(side: MatchSide) {
    const won = played && match.winnerTeamId === side.id;
    const lost = played && !!match.winnerTeamId && !won;
    const score = sideScore(match, side.id);
    return (
      <div className={cn('flex min-w-0 flex-col items-center text-center', lost && 'opacity-55')}>
        <div className="relative">
          <span className="block sm:hidden"><SideCrest side={side} size={64} /></span>
          <span className="hidden sm:block"><SideCrest side={side} size={104} /></span>
          {won && (
            <span className="absolute -right-2 -top-2 flex size-8 items-center justify-center rounded-full bg-(--tm-gold) text-(--tm-gold-ink) shadow-lg" aria-label="Winner">
              <Trophy className="size-4" />
            </span>
          )}
        </div>
        <span className={cn('tm-display mt-3 line-clamp-2 wrap-anywhere text-xl sm:text-3xl', side.open && 'italic text-white/60')}>{side.name}</span>
        {score ? (
          <span className="mt-2">
            <span className={cn('tm-display text-4xl tabular-nums sm:text-5xl', batting === side.id && 'text-red-400')}>{score.runs}</span>
            {score.overs && <span className="ml-1.5 text-sm tabular-nums text-white/60">({score.overs})</span>}
          </span>
        ) : null}
        {batting === side.id && <span className="mt-1 text-[11px] font-bold uppercase tracking-wider text-red-400">Batting</span>}
      </div>
    );
  }
}
