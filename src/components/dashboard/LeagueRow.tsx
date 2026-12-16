import { ChevronDown } from 'lucide-react';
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

/** One league in the list. Selecting it opens its panel: beside the list on a desktop, under the row on a phone. */
export default function LeagueRow({ item, selected, inline, onSelect }: {
  item: DashboardLeague;
  selected: boolean;
  /** The panel opens under this row, so it can be closed again. */
  inline: boolean;
  onSelect: (row: HTMLButtonElement) => void;
}) {
  const { league, overview } = item;
  return (
    <button
      type="button"
      onClick={(e) => onSelect(e.currentTarget)}
      {...(inline ? { 'aria-expanded': selected } : { 'aria-pressed': selected })}
      className={cn(
        'flex w-full scroll-mt-20 items-center gap-3 rounded-2xl p-2.5 text-left transition-colors lg:p-2',
        selected ? 'bg-foreground/[0.07]' : 'hover:bg-foreground/[0.04]',
      )}
    >
      <LeagueMark league={league} className="size-12 rounded-xl text-base lg:size-10" />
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
      {inline && (
        <ChevronDown className={cn('size-4 shrink-0 text-muted-foreground transition-transform', selected && 'rotate-180')} aria-hidden="true" />
      )}
    </button>
  );
}
