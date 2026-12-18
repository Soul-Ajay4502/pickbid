import { TOURNAMENT_STATUS_LABEL } from '@/lib/tournament';
import type { TournamentStatus } from '@/lib/types';
import { cn } from '@/lib/utils';

// Solid fills, so one tag reads on a poster's dark cover and on the page in either theme
const TONE: Record<TournamentStatus, string> = {
  upcoming: 'bg-sky-600 text-white',
  'auction-live': 'bg-red-600 text-white',
  'auction-in-progress': 'bg-amber-400 text-amber-950',
  'auction-completed': 'bg-violet-600 text-white',
  live: 'bg-emerald-600 text-white',
  completed: 'bg-zinc-600 text-white',
};

/** A league's stage as a slanted match-graphic tag. */
export default function StatusTag({ status, className }: { status: TournamentStatus; className?: string }) {
  return (
    <span
      className={cn(
        'tm-strap-tag inline-flex shrink-0 items-center gap-1.5 py-1 pl-2.5 pr-4 font-(family-name:--font-display) text-[10.5px] font-bold uppercase leading-none tracking-[0.12em]',
        TONE[status],
        className,
      )}
    >
      {status === 'auction-live' && <span className="size-1.5 rounded-full bg-white motion-safe:animate-pulse" aria-hidden="true" />}
      {TOURNAMENT_STATUS_LABEL[status]}
    </span>
  );
}
