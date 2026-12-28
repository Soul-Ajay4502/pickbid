import Link from 'next/link';
import { ArrowRight, Radio, Trophy } from 'lucide-react';
import { formatFixtureDay } from '@/lib/tournament';
import { cn } from '@/lib/utils';
import type { Match } from '@/lib/types';
import { SideCrest, TeamEdge, faceOffVars, isLive, isPlayed, matchKicker, resultText, sideScore, type MatchSide } from './MatchCard';

/** The match the header puts on air. */
export interface Spotlight {
  match: Match;
  sides: [MatchSide, MatchSide];
  number: number | undefined;
}

/**
 * The header's stage: the match being scored, else the next to play, else the
 * latest result. A solid obsidian board — the teams' colours only on the top
 * edge and behind the winner's crest, gold for the winner and the main action.
 */
export default function FeaturedMatch({ leagueId, spotlight, canScore }: { leagueId: string; spotlight: Spotlight; canScore: boolean }) {
  const { match, sides, number } = spotlight;
  const live = isLive(match);
  const played = !live && isPlayed(match);
  const scoring = match.scoring;
  const batting = live ? scoring?.live?.battingTeamId : undefined;
  const eyebrow = live ? 'Live now' : played ? 'Latest result' : 'Next up';
  const potm = played ? scoring?.playerOfMatch?.name : null;
  const scoreAction = canScore && !played;

  return (
    <section aria-label={`${eyebrow}: ${sides[0].name} vs ${sides[1].name}`} style={faceOffVars(sides)}
      className="overflow-hidden rounded-3xl bg-(--tm-obsidian) text-white shadow-[0_30px_60px_-32px_rgb(10_12_20/0.6)] ring-1 ring-white/10">
      <TeamEdge />

      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 pt-4 sm:px-9 sm:pt-5">
        <div className="flex min-w-0 items-center gap-3">
          <span className={cn('inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-[10px] font-extrabold uppercase tracking-[0.2em]',
            live ? 'bg-[#d81e3c] text-white' : 'text-(--tm-gold) ring-1 ring-(--tm-gold)/45')}>
            {live && <span className="size-1.5 rounded-full bg-white animate-pulse" />}{eyebrow}
          </span>
          <span className="truncate text-xs text-white/60 sm:text-[13px]">
            {matchKicker(match, number)}{match.matchDate && ` · ${formatFixtureDay(match.matchDate)}`}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-start px-3 pb-6 pt-5 sm:px-9 sm:pb-8 sm:pt-6">
        {renderSide(sides[0])}
        <div aria-hidden="true" className="flex flex-col items-center gap-3 self-center px-1 pb-10 sm:px-7 sm:pb-0">
          <span className="hidden h-14 w-px bg-linear-to-b from-transparent to-white/25 sm:block" />
          <span className="tm-display pl-[0.3em] text-sm tracking-[0.3em] text-white/40 sm:text-xl">VS</span>
          <span className="hidden h-14 w-px bg-linear-to-b from-white/25 to-transparent sm:block" />
        </div>
        {renderSide(sides[1])}
      </div>

      <div className="flex flex-col gap-3 border-t border-white/10 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6 sm:px-9">
        <div className="min-w-0">
          <p className={cn('text-[15px] font-bold sm:text-base', live && 'text-red-300')}>
            {live ? scoring?.statusText || 'In progress'
              : played ? resultText(match, sides)
              : match.matchDate ? formatFixtureDay(match.matchDate) : 'Date to be announced'}
          </p>
          {potm && (
            <p className="mt-1 truncate text-xs text-white/60 sm:text-[13px]">
              Player of the match · <span className="font-bold text-(--tm-gold)">{potm}</span>
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2 sm:shrink-0">
          <Link href={`/leagues/${leagueId}/matches/${match.id}`}
            className={cn('inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl px-5 text-sm font-extrabold transition-colors sm:flex-none',
              scoreAction ? 'ring-1 ring-white/25 hover:bg-white/10' : 'tm-gold-btn')}>
            Match centre <ArrowRight className="size-4" />
          </Link>
          {scoreAction && (
            <Link href={`/leagues/${leagueId}/matches/${match.id}/score`}
              className={cn('inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl px-5 text-sm font-extrabold sm:flex-none',
                live ? 'bg-[#d81e3c] text-white hover:bg-[#bf1934]' : 'tm-gold-btn')}>
              <Radio className="size-4" />{scoring ? 'Continue scoring' : 'Start scoring'}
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
        <span className="block sm:hidden"><SideCrest side={side} size={72} /></span>
        <span className="hidden sm:block"><SideCrest side={side} size={104} /></span>
        <span className={cn('tm-display mt-3 line-clamp-2 flex min-h-[2.2em] items-center wrap-anywhere text-xl leading-[1.1] sm:mt-4 sm:min-h-0 sm:text-3xl',
          side.open && 'italic text-white/60')}>{side.name}</span>
        {score ? (
          <span className="mt-1 sm:mt-1.5">
            <span className={cn('tm-display text-4xl leading-none tabular-nums sm:text-6xl', batting === side.id && 'text-red-400')}>{score.runs}</span>
            {score.overs && <span className="ml-1.5 text-xs tabular-nums text-white/60 sm:ml-2 sm:text-[15px]">({score.overs})</span>}
          </span>
        ) : null}
        {batting === side.id && <span className="mt-1.5 text-[11px] font-bold uppercase tracking-wider text-red-400">Batting</span>}
        {won && (
          <span className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-(--tm-gold) px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-[0.16em] text-(--tm-gold-ink) sm:px-3 sm:text-[11px]">
            <Trophy className="size-3" />{match.stage === 'final' ? 'Champions' : 'Winner'}
          </span>
        )}
      </div>
    );
  }
}
