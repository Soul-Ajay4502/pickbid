'use client';

import { useMemo } from 'react';
import { Award } from 'lucide-react';
import { displayBroadcast } from '@/components/broadcast/font';
import { initials } from '@/components/chat/format';
import {
  matchAwards, oversText, playerMatchLines, summarizeMatch,
  type MatchAward, type MatchState, type PlayerMatchLine,
} from '@/lib/scoring';
import { cn } from '@/lib/utils';
import { PlayerPhoto } from './PlayerPhotos';

const DISPLAY = 'font-(family-name:--font-display)';

/** The four awards under the player of the match, with their colour on the dark cards. */
const CARDS = [
  { key: 'bestBatter', label: 'Best batter', tone: 'text-orange-400', chip: 'text-orange-300' },
  { key: 'bestBowler', label: 'Best bowler', tone: 'text-violet-400', chip: 'text-violet-300' },
  { key: 'bestFielder', label: 'Best fielder', tone: 'text-sky-400', chip: 'text-sky-300' },
  { key: 'fighter', label: 'Fighter of the match', tone: 'text-rose-400', chip: 'text-rose-300' },
] as const;

/** One of the player of the match's three figures, its qualifier small and grey. */
function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="min-w-0 rounded-xl bg-[#121a2b] px-2.5 sm:px-3 py-2 sm:py-2.5">
      <div className="text-[10px] font-bold tracking-widest text-slate-400">{label}</div>
      <div className={cn(DISPLAY, 'truncate font-bold tabular-nums text-lg sm:text-[22px] leading-tight')}>
        {value}{note && <span className="text-xs sm:text-[13px] font-semibold text-slate-400"> {note}</span>}
      </div>
    </div>
  );
}

/** Catches, stumpings and run outs as one figure, with which kinds they were beside it. */
function fielding(line: PlayerMatchLine): { value: string; note?: string } {
  const kinds = [line.catches && 'ct', line.stumpings && 'st', line.runOuts && 'ro'].filter(Boolean).join(' + ');
  const total = line.catches + line.stumpings + line.runOuts;
  return total ? { value: String(total), note: kinds } : { value: '—' };
}

/** Initials on the team colour, where a card has no photo. */
function NoPhoto({ name, color, className }: { name: string; color: string; className?: string }) {
  return (
    <span aria-hidden="true" style={{ background: color }}
      className={cn(DISPLAY, 'grid place-items-center w-full font-extrabold text-white/90', className)}>
      {initials(name)}
    </span>
  );
}

function AwardCard({ label, tone, award, color }: {
  label: string; tone: string; award: MatchAward | null; color: (teamId: string) => string;
}) {
  if (!award) {
    return (
      <article className="min-w-0 rounded-[18px] bg-[#0a0f1a] p-3 text-white">
        <p className={cn('text-[10px] font-extrabold uppercase tracking-[0.08em]', tone)}>{label}</p>
        <p className="mt-1 text-sm text-slate-500">—</p>
      </article>
    );
  }
  return (
    <article className="min-w-0 rounded-[18px] overflow-hidden bg-[#0a0f1a] text-white">
      <div className="h-0.75" style={{ background: color(award.teamId) }} />
      {/* 3:4, the shape of a phone portrait, so the photo fills it uncropped */}
      <PlayerPhoto id={award.id} w={400} className="aspect-3/4 object-contain bg-[#0a0f1a]"
        fallback={<NoPhoto name={award.name} color={color(award.teamId)} className="aspect-3/4 text-4xl" />} />
      <div className="px-3 pt-2.5 pb-3 flex flex-col gap-1">
        <p className={cn('text-[10px] font-extrabold uppercase tracking-[0.08em] leading-tight', tone)}>{label}</p>
        <p className="font-bold text-[15px] truncate">{award.name}</p>
        <p className="flex items-baseline justify-between gap-1.5">
          <span className="truncate text-xs tabular-nums text-slate-400">{award.detail}</span>
          <span className={cn(DISPLAY, 'shrink-0 font-bold tabular-nums text-[17px] sm:text-lg')}>{award.points}</span>
        </p>
      </div>
    </article>
  );
}

/**
 * The awards of a finished match as trading cards: a photo-led card for the
 * player of the match — impact points in gold, a bat · bowl · field strip and
 * any other award they also took — then best batter, bowler, fielder and the
 * fighter from the beaten side as portrait cards edged in their team colour.
 * Photos are never cropped (see `PlayerPhoto`). Derived from the replayed state
 * like everything else on the scorecard; renders nothing until the match is over.
 */
export default function MatchAwards({ state, className }: { state: MatchState; className?: string }) {
  const derived = useMemo(() => {
    if (state.phase !== 'completed') return null;
    const lines = playerMatchLines(state);
    return { lines, awards: matchAwards(lines, summarizeMatch(state)) };
  }, [state]);
  const awards = derived?.awards;
  const potm = awards?.playerOfMatch;
  if (!derived || !awards || !potm) return null;
  const color = (teamId: string) => state.setup.sides.find((s) => s.teamId === teamId)?.color ?? '#64748b';
  const side = state.setup.sides.find((s) => s.teamId === potm.teamId);
  const line = derived.lines.find((l) => l.id === potm.id);
  const bpo = state.setup.rules.ballsPerOver;
  const alsoWon = CARDS.filter((c) => awards[c.key]?.id === potm.id);
  const honours = 1 + CARDS.filter((c) => awards[c.key]).length;
  const stats: { label: string; value: string; note?: string }[] = [
    { label: 'BAT', value: line?.batted ? `${line.runs}${line.out ? '' : '*'}` : '—', note: line?.batted ? `(${line.balls})` : undefined },
    { label: 'BOWL', value: line?.bowled ? `${line.wickets}/${line.runsConceded}` : '—', note: line?.bowled ? `(${oversText(line.ballsBowled, bpo)})` : undefined },
    { label: 'FIELD', ...(line ? fielding(line) : { value: '—' }) },
  ];

  return (
    <section aria-label="Match awards" className={cn(displayBroadcast.variable, 'flex flex-col gap-3 sm:gap-3.5', className)}>
      <div className="flex items-baseline justify-between gap-3 px-1">
        <h2 className={cn(DISPLAY, 'font-extrabold uppercase tracking-[0.04em] text-[22px] sm:text-2xl')}>Match awards</h2>
        <span className="text-xs text-muted-foreground">{honours} honours</span>
      </div>

      <article className="rounded-[22px] overflow-hidden bg-[#0a0f1a] text-white border-t-4 border-[#ffc94d] sm:grid sm:grid-cols-[280px_minmax(0,1fr)]">
        {/* The whole photo: inside a fixed band on a phone, at its own shape beside the details from sm */}
        <div className="flex items-center bg-[#0a0f1a]">
          <PlayerPhoto id={potm.id} w={560} className="h-80 object-contain sm:h-auto"
            fallback={<NoPhoto name={potm.name} color={color(potm.teamId)} className="self-stretch min-h-72 text-6xl" />} />
        </div>
        <div className="px-4 sm:px-7 pb-4 sm:py-6 flex flex-col gap-3 sm:gap-3.5 min-w-0">
          {/* Rides up over the photo's bottom edge on a phone */}
          <p className="-mt-3.5 sm:mt-0 relative self-start inline-flex items-center gap-1.5 rounded-full bg-[#ffc94d] px-3 py-1.5 text-[11px] font-extrabold uppercase tracking-[0.12em] text-[#221703]">
            <Award className="w-3.5 h-3.5" aria-hidden="true" />Player of the match
          </p>
          <div className="flex items-end justify-between gap-3">
            <div className="min-w-0">
              <h3 className={cn(DISPLAY, 'font-extrabold uppercase leading-[0.95] text-4xl sm:text-[52px] wrap-break-word')}>{potm.name}</h3>
              <p className="mt-1.5 sm:mt-2 flex items-center gap-1.5 min-w-0 text-xs sm:text-[13px] text-slate-300">
                <span className="w-2 h-2 rounded-full shrink-0" style={{ background: color(potm.teamId) }} />
                <span className="truncate">{side?.name ?? 'Team'}{potm.picked ? ' · chosen by the scorer' : ''}</span>
              </p>
            </div>
            <p className="shrink-0 text-right">
              <span className={cn(DISPLAY, 'block font-extrabold tabular-nums leading-[0.9] text-[44px] sm:text-[68px] text-[#ffc94d]')}>{potm.points}</span>
              <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Impact pts</span>
            </p>
          </div>
          <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
            {stats.map((s) => <Stat key={s.label} {...s} />)}
          </div>
          {alsoWon.length > 0 && (
            <p className="flex flex-wrap items-center gap-1.5 text-[11px] sm:text-xs text-slate-400">
              Also won
              {alsoWon.map((c) => (
                <span key={c.key} className={cn('rounded-full border border-slate-700 px-2.5 py-1 font-bold', c.chip)}>{c.label}</span>
              ))}
            </p>
          )}
        </div>
      </article>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
        {CARDS.map((c) => <AwardCard key={c.key} label={c.label} tone={c.tone} award={awards[c.key]} color={color} />)}
      </div>
      <p className="px-1 text-[11px] sm:text-xs leading-relaxed text-muted-foreground">
        Impact points price every run, wicket and catch against this match&apos;s own scoring rate, so batters, bowlers
        and fielders are judged on one scale. The fighter is the best performer from the side that didn&apos;t win.
      </p>
    </section>
  );
}
