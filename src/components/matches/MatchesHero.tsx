import type { CSSProperties, ReactNode } from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { ScoreStrip, teamVars, type ScoreItem } from '@/components/tournament/HubUi';
import type { Standing } from '@/lib/standings';
import FeaturedMatch, { type Spotlight } from './FeaturedMatch';

/** The header: the title and actions, the match that matters now on a floodlit stage, and the season in numbers. */
export default function MatchesHero({ leagueId, leagueName, teamCount, played, toPlay, liveCount, knockouts, leader, spotlight, canScore, actions }: {
  leagueId: string;
  leagueName: string;
  teamCount: number;
  played: number;
  toPlay: number;
  liveCount: number;
  knockouts: number;
  /** Top of the table, once anyone has played. */
  leader: Standing | null;
  spotlight: Spotlight | null;
  canScore: boolean;
  actions: ReactNode;
}) {
  const total = played + toPlay + liveCount;
  const items: ScoreItem[] = total === 0 ? [] : [
    { label: 'Played', value: played, of: `of ${total}` },
    liveCount > 0
      ? { label: 'Live now', value: liveCount, of: `${toPlay} more to play` }
      : { label: 'Still to play', value: toPlay, of: toPlay === 0 ? 'all done' : undefined },
    ...(knockouts > 0 ? [{ label: 'Knockouts', value: knockouts, of: knockouts === 1 ? 'match' : 'matches' }] : []),
    ...(leader ? [{
      label: 'Top of the table',
      value: <span className="block max-w-full truncate" title={leader.team.name}>{leader.team.name}</span>,
      of: `${leader.points} pts`,
    }] : []),
  ];

  return (
    <header className="tm-header" style={{ ...teamVars(leader?.team.colorHex), '--tm-wash': 'var(--team)' } as CSSProperties}>
      <div className="mx-auto max-w-7xl px-4 pb-4 pt-6 sm:px-6">
        <Link href={`/leagues/${leagueId}`}
          className="group inline-flex items-center gap-1.5 text-sm font-medium transition-opacity hover:opacity-75">
          <ArrowLeft className="size-4 transition-transform group-hover:-translate-x-0.5" /> Back to League
        </Link>
        <div className="mt-5 flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <div className="min-w-0">
            <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-muted-foreground">
              <span aria-hidden="true" className="h-3.5 w-1.5 -skew-x-12 bg-primary" />
              {leagueName}{teamCount > 0 && ` · ${teamCount} team${teamCount === 1 ? '' : 's'}`}
            </p>
            <h1 className="tm-display mt-2 text-6xl sm:text-7xl">Matches</h1>
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
        {spotlight && (
          <div className="mt-6">
            <FeaturedMatch leagueId={leagueId} spotlight={spotlight} canScore={canScore} />
          </div>
        )}
        <ScoreStrip label="Season summary" items={items} className="mt-4" />
      </div>
    </header>
  );
}
