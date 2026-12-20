'use client';

import type { CSSProperties } from 'react';
import Link from 'next/link';
import { Flag, MoreHorizontal, Radio, Share2, Trash2, Trophy, Users } from 'lucide-react';
import ActionMenu, { type MenuAction } from '@/components/teams/ActionMenu';
import { TeamCrest } from '@/components/tournament/HubUi';
import { hasOpenSlot } from '@/lib/bracket';
import { MATCH_STAGE_LABEL, formatFixtureDay, matchNumberLabel } from '@/lib/tournament';
import { cn } from '@/lib/utils';
import type { Match } from '@/lib/types';

/** A side as the screen shows it: its team, or "Winner of M7" while it's undecided. */
export interface MatchSide {
  id: string;
  name: string;
  color: string;
  logoUrl?: string;
  /** An undecided knockout place, not a team yet. */
  open: boolean;
}

export const isPlayed = (m: Match) => !!(m.team1Score || m.team2Score || m.winnerTeamId);

/** Being scored ball by ball right now — between innings included. */
export const isLive = (m: Match) => m.scoring?.phase === 'live' || m.scoring?.phase === 'break';

/**
 * The score a side shows: the innings being bowled while live (with its
 * overs), else the row's result. A hand-entered "185/6 (20)" is split the
 * same way, so its overs sit small beside the runs.
 */
export function sideScore(m: Match, teamId: string): { runs: string; overs?: string } | null {
  const scoring = m.scoring;
  if (isLive(m) && scoring) {
    if (scoring.live?.battingTeamId === teamId) return { runs: scoring.live.score, overs: scoring.live.overs };
    const inn = scoring.innings.find((i) => i.teamId === teamId && !i.superOver);
    return inn ? { runs: `${inn.runs}/${inn.wickets}` } : null;
  }
  const score = teamId === m.team1Id ? m.team1Score : m.team2Score;
  if (!score) return null;
  const parts = /^(.*?)\s*\(([^()]+)\)$/.exec(score.trim());
  return parts && parts[1] ? { runs: parts[1], overs: parts[2] } : { runs: score };
}

/** One line for a finished match: the scorer's result, or the winner the organizers entered. */
export function resultText(m: Match, sides: readonly MatchSide[]): string {
  if (m.scoring?.phase === 'completed' && m.scoring.resultText) return m.scoring.resultText;
  if (m.winnerTeamId) return `${sides.find((s) => s.id === m.winnerTeamId)?.name ?? 'Winner'} won`;
  return m.scoring?.result?.kind === 'tie' ? 'Match tied' : 'No result';
}

/** "Match 07 · Final" */
export function matchKicker(m: Match, number: number | undefined): string {
  return [number ? matchNumberLabel(number) : null, m.stage ? MATCH_STAGE_LABEL[m.stage] : null].filter(Boolean).join(' · ') || 'Match';
}

/** The two team colours a face-off is lit in, left and right. */
export function faceOffVars(sides: readonly [MatchSide, MatchSide]): CSSProperties {
  return { '--a': sides[0].color, '--b': sides[1].color } as CSSProperties;
}

export function SideCrest({ side, size }: { side: MatchSide; size: number }) {
  if (side.open) {
    return (
      <span aria-hidden="true" style={{ width: size, height: size, fontSize: size * 0.4 }}
        className="tm-display inline-flex shrink-0 items-center justify-center rounded-2xl border-2 border-dashed border-white/30 text-white/50">?</span>
    );
  }
  return <TeamCrest name={side.name} color={side.color} logoUrl={side.logoUrl} size={size} className="rounded-2xl ring-1 ring-white/20" />;
}

/** The organizer's actions for one match. */
export interface MatchManage {
  onChangeStage: () => void;
  onChooseTeams: () => void;
  onDelete: () => void;
}

/**
 * One match as a broadcast face-off: each side lit in its colour from its own
 * edge, crests facing each other across a VS. Always on the night stage, in
 * either theme, like the hub's posters. The match centre link is stretched
 * over the card; the menu and scoring button sit above it on `z-10`.
 */
export default function MatchCard({ leagueId, match, number, sides, manage, onShare }: {
  leagueId: string;
  match: Match;
  number: number | undefined;
  sides: [MatchSide, MatchSide];
  /** Present only for organizers. */
  manage?: MatchManage;
  /** Opens the share sheet for a finished match; offered to everyone. */
  onShare?: () => void;
}) {
  const live = isLive(match);
  const played = !live && isPlayed(match);
  const undecided = hasOpenSlot(match);
  const isFinal = match.stage === 'final';
  const scoring = match.scoring;
  const batting = live ? scoring?.live?.battingTeamId : undefined;
  const title = `${sides[0].name} vs ${sides[1].name}`;
  const potm = played ? scoring?.playerOfMatch?.name : null;
  const canScore = manage && !played && !undecided;

  const organizer: MenuAction[][] = manage ? [
    [
      { label: 'Change stage', hint: match.stage ? MATCH_STAGE_LABEL[match.stage] : 'League stage', Icon: Flag, onSelect: manage.onChangeStage },
      ...(!played && match.stage && !scoring
        ? [{ label: undecided ? 'Set teams' : 'Change teams', Icon: Users, onSelect: manage.onChooseTeams }]
        : []),
    ],
    [{ label: 'Delete match', hint: 'Removes its scorecard and stats', Icon: Trash2, onSelect: manage.onDelete, destructive: true }],
  ] : [];
  const actions: MenuAction[][] = played && onShare
    ? [[{ label: 'Share result', Icon: Share2, onSelect: onShare }], ...organizer]
    : organizer;

  return (
    <article
      style={faceOffVars(sides)}
      className={cn(
        'group relative isolate flex flex-col overflow-hidden rounded-2xl bg-(--tm-night) text-white ring-1 ring-white/10',
        'transition-[transform,box-shadow] duration-300 hover:-translate-y-0.5',
        'hover:shadow-[-18px_22px_50px_-30px_var(--a),18px_22px_50px_-30px_var(--b)]',
        live && 'ring-2 ring-[#d81e3c]/70',
        isFinal && !live && 'ring-2 ring-(--tm-gold)/70',
      )}
    >
      {/* Each side's colour thrown in from its own edge, a slash of light between */}
      <div aria-hidden="true" className="absolute inset-0 -z-10"
        style={{
          background: `
            radial-gradient(70% 120% at 0% 50%, color-mix(in srgb, var(--a) 55%, transparent), transparent 70%),
            radial-gradient(70% 120% at 100% 50%, color-mix(in srgb, var(--b) 55%, transparent), transparent 70%)`,
        }} />
      <div aria-hidden="true" className="absolute inset-y-0 left-1/2 -z-10 w-px -skew-x-12 bg-linear-to-b from-transparent via-white/25 to-transparent" />

      <div className="flex items-stretch justify-between gap-2">
        <span className={cn(
          'tm-strap-tag tm-display flex items-center py-1.5 pl-3.5 pr-7 text-sm uppercase',
          isFinal ? 'bg-(--tm-gold) text-(--tm-gold-ink)' : live ? 'bg-[#d81e3c] text-white' : 'bg-white text-(--tm-night)',
        )}>
          {matchKicker(match, number)}
        </span>
        <span className="flex items-center gap-1 pr-1.5">
          {live ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#d81e3c] px-2 py-0.5 text-[10px] font-black uppercase tracking-wider">
              <span className="size-1.5 rounded-full bg-white animate-pulse" />Live
            </span>
          ) : (
            <span className="pr-2 text-[10px] font-bold uppercase tracking-wider text-white/60">{played ? 'Result' : 'Upcoming'}</span>
          )}
          {actions.length > 0 && (
            <ActionMenu label={`Actions for ${title}`} groups={actions}
              trigger={<MoreHorizontal className="size-4.5" />}
              triggerClassName="relative z-10 flex size-8 cursor-pointer items-center justify-center rounded-lg text-white/70 transition-colors hover:bg-white/10 hover:text-white data-popup-open:bg-white/10" />
          )}
        </span>
      </div>

      <Link href={`/leagues/${leagueId}/matches/${match.id}`} aria-label={`Open the match centre: ${title}`}
        className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-start gap-2 px-3 pb-4 pt-3 after:absolute after:inset-0 after:content-[''] sm:px-4">
        {renderSide(sides[0])}
        <span className="self-center pt-1">
          <span className={cn('tm-display block -skew-x-12 rounded-md px-2 py-0.5 text-lg italic',
            played ? 'text-white/40' : 'bg-white/10 text-(--tm-gold) ring-1 ring-white/15')}>VS</span>
        </span>
        {renderSide(sides[1])}
      </Link>

      <div className="mt-auto flex min-h-12 items-center gap-3 border-t border-white/10 bg-black/35 px-4 py-2 text-xs backdrop-blur-sm">
        <div className="min-w-0 flex-1">
          {live ? (
            <p className="font-semibold text-red-300">{scoring?.statusText || 'In progress'}</p>
          ) : played ? (
            <p className="font-semibold">{resultText(match, sides)}</p>
          ) : (
            <p className="text-white/70">
              {match.matchDate ? formatFixtureDay(match.matchDate) : 'Date to be announced'}
              {undecided && <span className="text-white/50"> · teams decided by results</span>}
            </p>
          )}
          {potm && (
            <p className="mt-0.5 truncate text-white/70">
              <span className="mr-1 rounded bg-(--tm-gold) px-1 py-px text-[9px] font-black uppercase tracking-wider text-(--tm-gold-ink)">POTM</span>
              <span className="font-semibold text-white">{potm}</span>
            </p>
          )}
        </div>
        {canScore && (
          <Link href={`/leagues/${leagueId}/matches/${match.id}/score`}
            className={cn('relative z-10 inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-3 text-xs font-bold transition-colors',
              live ? 'bg-[#d81e3c] text-white hover:bg-[#bf1934]' : 'bg-white text-(--tm-night) hover:bg-white/85')}>
            <Radio className="size-3.5" />{scoring ? 'Continue' : 'Score'}
          </Link>
        )}
      </div>
    </article>
  );

  function renderSide(side: MatchSide) {
    const won = played && match.winnerTeamId === side.id;
    const lost = played && !!match.winnerTeamId && !won;
    const score = sideScore(match, side.id);
    return (
      <div className={cn('flex min-w-0 flex-col items-center text-center', lost && 'opacity-55')}>
        <div className="relative">
          <SideCrest side={side} size={52} />
          {won && (
            <span className="absolute -right-2 -top-2 flex size-6 items-center justify-center rounded-full bg-(--tm-gold) text-(--tm-gold-ink) shadow-lg" aria-label="Winner">
              <Trophy className="size-3.5" />
            </span>
          )}
        </div>
        <span className={cn('mt-2 line-clamp-2 wrap-anywhere text-sm leading-tight', side.open ? 'italic text-white/60' : 'font-bold')}>
          {side.name}
        </span>
        {score && (
          <span className="mt-1.5">
            <span className={cn('tm-display text-3xl tabular-nums', batting === side.id && 'text-red-400')}>{score.runs}</span>
            {score.overs && <span className="ml-1 text-xs tabular-nums text-white/60">({score.overs})</span>}
          </span>
        )}
        {batting === side.id && <span className="mt-0.5 text-[10px] font-bold uppercase tracking-wider text-red-400">Batting</span>}
      </div>
    );
  }
}
