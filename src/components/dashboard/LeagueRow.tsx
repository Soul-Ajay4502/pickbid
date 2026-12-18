import { TOURNAMENT_STATUS_LABEL } from '@/lib/tournament';
import type { TournamentStatus } from '@/lib/types';
import { cn } from '@/lib/utils';
import { LeagueMark } from './LeagueArt';
import type { DashboardLeague } from './leagueStage';

const STATUS_DOT: Record<TournamentStatus, string> = {
  upcoming: 'bg-sky-500',
  'auction-live': 'bg-red-500 animate-pulse motion-reduce:animate-none',
  'auction-in-progress': 'bg-amber-500',
  'auction-completed': 'bg-violet-500',
  live: 'bg-emerald-500',
  completed: 'bg-amber-500',
};

/** One league in the desktop list. Selecting it opens its panel beside the list; phones have `MobileLeagues`. */
export default function LeagueRow({ item, selected, onSelect }: {
  item: DashboardLeague;
  selected: boolean;
  onSelect: () => void;
}) {
  const { league, overview } = item;
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={cn(
        'flex w-full items-center gap-3 rounded-2xl p-2 text-left transition-colors',
        selected ? 'bg-foreground/[0.07]' : 'hover:bg-foreground/[0.04]',
      )}
    >
      <LeagueMark league={league} className="size-10 rounded-xl text-base" />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold text-foreground">{league.name}</span>
        <span className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground">
          <span className={cn('size-1.5 shrink-0 rounded-full', STATUS_DOT[overview.status])} aria-hidden="true" />
          <span className="truncate">{TOURNAMENT_STATUS_LABEL[overview.status]}</span>
          {overview.status === 'upcoming' && (
            <span className="ml-auto shrink-0 pr-1 tabular-nums">{overview.registered}/{league.totalPlayers} slots</span>
          )}
        </span>
      </span>
    </button>
  );
}
