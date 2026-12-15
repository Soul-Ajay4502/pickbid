'use client';

import { motion, useReducedMotion } from 'motion/react';
import { Plus } from 'lucide-react';
import { AwardPortrait, awardRecipient, awardSubline, awardToneStyle } from '@/components/league/AwardCard';
import { AwardManageMenu, AwardShareButton } from '@/components/league/AwardActions';
import type { AwardArrangement } from '@/lib/awardTheme';
import type { RecipientKind } from '@/components/league/AwardEditorDialog';
import { cn } from '@/lib/utils';
import type { LeagueAward } from '@/lib/types';

type Place = 1 | 2 | 3;

// Literal classes per step, so Tailwind sees them. Heights rise to the champion.
const STEPS: Record<Place, { height: string; metal: string; label: string; preset: string; delay: number }> = {
  1: { height: 'h-32 sm:h-44', metal: 'from-yellow-200 via-amber-400 to-amber-700', label: 'Champion', preset: 'Winners', delay: 0.35 },
  2: { height: 'h-24 sm:h-32', metal: 'from-white via-slate-300 to-slate-500', label: 'Runner-up', preset: 'Runners-up', delay: 0.1 },
  3: { height: 'h-16 sm:h-24', metal: 'from-orange-200 via-orange-500 to-amber-900', label: 'Third place', preset: 'Semi-finalist', delay: 0.2 },
};

interface PodiumProps {
  podium: AwardArrangement<LeagueAward>['podium'];
  leagueId: string;
  leagueName: string;
  canManage: boolean;
  onEdit: (award: LeagueAward) => void;
  onDelete: (award: LeagueAward) => void;
  onAdd: (preset: { title: string; kind: RecipientKind }) => void;
  /** Play the entrance (first load only). */
  reveal: boolean;
  highlightId: string | null;
}

/** One finisher standing on a step: portrait, title, name and their controls. */
function Finisher({ award, place, compact, props }: {
  award: LeagueAward; place: Place; compact: boolean; props: PodiumProps;
}) {
  const tone = awardToneStyle(award.title);
  const name = awardRecipient(award);
  const sub = awardSubline(award);
  const size = compact ? 56 : place === 1 ? 96 : 72;
  return (
    <motion.div
      id={`award-${award.id}`}
      layoutId={award.id}
      className="relative flex flex-col items-center text-center gap-1.5 sm:gap-2 min-w-0 w-full scroll-mt-24"
      initial={props.reveal ? { y: -28, scale: 0.85 } : false}
      animate={{ y: 0, scale: 1 }}
      transition={{ type: 'spring', bounce: 0.45, visualDuration: 0.6, delay: props.reveal ? STEPS[place].delay + 0.35 : 0 }}
    >
      {props.highlightId === award.id && (
        <motion.span aria-hidden className="absolute -inset-2 rounded-3xl ring-4 ring-primary pointer-events-none"
          initial={{ opacity: 0 }} animate={{ opacity: [0, 1, 0.35, 1, 0] }} transition={{ duration: 2.6, delay: 0.9 }} />
      )}
      <AwardPortrait award={award} tone={tone} size={size} />
      <span className={cn('mt-1 max-w-full truncate rounded-full px-2 py-0.5 text-[9px] sm:text-[10px] font-black uppercase tracking-[0.08em] ring-1', tone.chip)}>
        {award.title}
      </span>
      <p className={cn('font-black leading-tight max-w-full line-clamp-2 break-words',
        place === 1 && !compact ? 'text-base sm:text-2xl' : 'text-sm sm:text-lg',
        !name && 'text-muted-foreground font-bold')}>
        {name || 'To be announced'}
      </p>
      {sub?.text && sub.text !== 'Team award' && (
        <span className="hidden sm:inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground max-w-full">
          {sub.color && <span className="w-2 h-2 rounded-full shrink-0" style={{ background: sub.color }} />}
          <span className="truncate">{sub.text}</span>
        </span>
      )}
      {award.details && !compact && (
        <p className="hidden sm:block text-xs text-muted-foreground line-clamp-2 max-w-[16rem]">{award.details}</p>
      )}
      <div className="flex items-center gap-1 mt-0.5">
        <AwardShareButton award={award} leagueId={props.leagueId} leagueName={props.leagueName} />
        {props.canManage && (
          <AwardManageMenu award={award} onEdit={() => props.onEdit(award)} onDelete={() => props.onDelete(award)} />
        )}
      </div>
    </motion.div>
  );
}

/** An empty place: organizers get a one-tap way to fill it; everyone else sees a quiet gap. */
function EmptyPlace({ place, props }: { place: Place; props: PodiumProps }) {
  if (!props.canManage) {
    return <p className="text-xs text-muted-foreground/70 font-semibold pb-2">{STEPS[place].label}</p>;
  }
  return (
    <motion.button type="button" whileHover={{ y: -2 }} whileTap={{ scale: 0.95 }}
      onClick={() => props.onAdd({ title: STEPS[place].preset, kind: 'team' })}
      className="mb-2 flex flex-col items-center gap-1.5 rounded-2xl border-2 border-dashed border-border px-3 py-3 text-xs font-semibold text-muted-foreground hover:text-primary hover:border-primary/50 transition-colors">
      <span className="w-10 h-10 rounded-full bg-muted flex items-center justify-center"><Plus className="w-4 h-4" /></span>
      Add {STEPS[place].label.toLowerCase()}
    </motion.button>
  );
}

function Column({ place, awards, props }: { place: Place; awards: LeagueAward[]; props: PodiumProps }) {
  const step = STEPS[place];
  return (
    <div className={cn('flex flex-col items-center justify-end min-w-0', place === 1 && 'z-10')}>
      <div className="flex flex-col items-center gap-4 w-full pb-3">
        {awards.length === 0
          ? <EmptyPlace place={place} props={props} />
          : awards.map((a) => <Finisher key={a.id} award={a} place={place} compact={awards.length > 1} props={props} />)}
      </div>
      {/* The step rises from the floor; transform only, so it stays on the compositor */}
      <motion.div
        className={cn('relative w-full rounded-t-2xl bg-linear-to-b shadow-lg overflow-hidden origin-bottom', step.height, step.metal)}
        initial={props.reveal ? { scaleY: 0 } : false}
        animate={{ scaleY: 1 }}
        transition={{ type: 'spring', bounce: 0.2, visualDuration: 0.7, delay: props.reveal ? step.delay : 0 }}
      >
        <div aria-hidden className="absolute inset-x-0 top-0 h-1/2 bg-linear-to-b from-white/45 to-transparent" />
        <div aria-hidden className="absolute inset-y-0 left-0 w-1/3 bg-linear-to-r from-white/25 to-transparent" />
        <span className="absolute inset-0 flex items-start justify-center pt-2 sm:pt-4 text-4xl sm:text-6xl font-black text-white/90 drop-shadow-md">
          {place}
        </span>
      </motion.div>
    </div>
  );
}

/**
 * The honours board's centrepiece: champion, runner-up and third places on
 * a real podium (2 · 1 · 3), the champion lit by slowly turning rays.
 */
export default function AwardPodium(props: PodiumProps) {
  const reduceMotion = useReducedMotion();
  const { podium } = props;
  return (
    <div className="relative">
      {/* Light rays behind the champion */}
      <div aria-hidden className="absolute left-1/2 top-0 -translate-x-1/2 -translate-y-10 w-[26rem] h-[26rem] max-w-full pointer-events-none
        [mask-image:radial-gradient(circle,black_20%,transparent_65%)]">
        <motion.div className="w-full h-full opacity-50 dark:opacity-35"
          style={{ background: 'repeating-conic-gradient(from 0deg, rgb(251 191 36 / 0.55) 0deg 7deg, transparent 7deg 22deg)' }}
          initial={{ transform: 'rotate(0deg)' }}
          animate={reduceMotion ? undefined : { transform: 'rotate(360deg)' }}
          transition={{ duration: 60, ease: 'linear', repeat: Infinity }} />
      </div>
      <div className="relative grid grid-cols-3 items-end gap-2 sm:gap-5 max-w-3xl mx-auto px-1">
        <Column place={2} awards={podium.second ? [podium.second] : []} props={props} />
        <Column place={1} awards={podium.first ? [podium.first] : []} props={props} />
        <Column place={3} awards={podium.third} props={props} />
      </div>
      <div aria-hidden className="h-2 max-w-3xl mx-auto rounded-b-xl bg-linear-to-b from-foreground/10 to-transparent" />
    </div>
  );
}
