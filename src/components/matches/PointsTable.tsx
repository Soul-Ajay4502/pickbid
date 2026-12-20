import { ChevronRight, Trophy } from 'lucide-react';
import { FormChips, TeamCrest } from '@/components/tournament/HubUi';
import { formatNrr, type Standing } from '@/lib/standings';
import { fixtureOrder } from '@/lib/tournament';
import { cn } from '@/lib/utils';
import type { Match } from '@/lib/types';
import { isLive, isPlayed } from './MatchCard';

type Result = 'W' | 'L' | 'T';

/**
 * Each team's last five finished results, oldest first, knockouts included —
 * form is how a side is playing, not what the table counts. A match without a
 * winner reads as T, as on the Tournament Hub.
 */
function formByTeam(matches: readonly Match[]): Map<string, Result[]> {
  const form = new Map<string, Result[]>();
  for (const m of matches.filter((x) => isPlayed(x) && !isLive(x)).sort(fixtureOrder)) {
    for (const teamId of [m.team1Id, m.team2Id]) {
      const r: Result = !m.winnerTeamId ? 'T' : m.winnerTeamId === teamId ? 'W' : 'L';
      form.set(teamId, [...(form.get(teamId) ?? []), r].slice(-5));
    }
  }
  return form;
}

/**
 * The points table from `calcStandings`, in the hub's broadcast dress: a gold
 * place for the leader, each row washed in its team's colour, and the last
 * five results under the name. With `onSelectTeam`, a row opens that team's
 * matches.
 */
export default function PointsTable({ standings, matches, onSelectTeam }: {
  standings: Standing[];
  matches: readonly Match[];
  onSelectTeam?: (teamId: string) => void;
}) {
  const showNrr = standings.some((s) => s.nrr !== null);
  const form = formByTeam(matches);
  const anyPlayed = standings.some((s) => s.played > 0);
  const th = 'px-1.5 py-2.5 text-center text-[11px] font-bold uppercase tracking-wider';
  const td = 'px-1.5 py-2.5 text-center tabular-nums';
  return (
    <section aria-labelledby="points-table-heading" className="overflow-hidden rounded-2xl border border-border bg-card">
      {/* The tab above already names it on screen */}
      <h2 id="points-table-heading" className="sr-only">Points table</h2>
      <div className="overflow-x-auto">
        <table className="w-full min-w-80 text-sm">
          <thead className="bg-(--tm-night) text-white dark:bg-white/6">
            <tr>
              <th scope="col" className={cn(th, 'w-10 pl-3')}>#</th>
              <th scope="col" className={cn(th, 'text-left')}>Team</th>
              <th scope="col" className={th} title="Played">P</th>
              <th scope="col" className={th} title="Won">W</th>
              <th scope="col" className={th} title="Lost">L</th>
              <th scope="col" className={th} title="Tied / no result">T</th>
              {showNrr && <th scope="col" className={th} title="Net run rate">NRR</th>}
              <th scope="col" className={cn(th, 'pr-3')} title="Points">Pts</th>
              <th scope="col" className={cn(th, 'hidden pr-4 text-left sm:table-cell')}>Last 5</th>
            </tr>
          </thead>
          <tbody>
            {standings.map((s, i) => {
              const leader = i === 0 && anyPlayed;
              const color = s.team.colorHex;
              return (
                <tr key={s.team.id} className={cn('border-b border-border/50 last:border-0', onSelectTeam && 'cursor-pointer transition-colors hover:bg-muted/40')}
                  // The name's button is the accessible way in; the row just widens the target
                  onClick={onSelectTeam && (() => onSelectTeam(s.team.id))}
                  style={{ background: `linear-gradient(to right, color-mix(in srgb, ${color} ${leader ? 16 : 6}%, transparent), transparent 55%)` }}>
                  <td className={cn(td, 'pl-3')} style={{ boxShadow: `inset 3px 0 0 ${color}` }}>
                    <span className={cn('tm-display inline-flex size-6 items-center justify-center rounded-md text-sm',
                      leader ? 'bg-(--tm-gold) text-(--tm-gold-ink)' : 'text-muted-foreground')}>
                      {i + 1}
                    </span>
                  </td>
                  <th scope="row" className="px-1.5 py-2.5 text-left font-semibold">
                    <div className="flex min-w-0 items-center gap-2">
                      <TeamCrest name={s.team.name} color={color} logoUrl={s.team.logoUrl} size={26} className="rounded-md" />
                      <div className="min-w-0">
                        <p className="flex items-center gap-1 font-bold leading-tight">
                          {onSelectTeam ? (
                            <button type="button" onClick={(e) => { e.stopPropagation(); onSelectTeam(s.team.id); }}
                              aria-label={`${s.team.name} — show matches`}
                              className="wrap-anywhere cursor-pointer text-left hover:underline focus-visible:underline">
                              {s.team.name}
                            </button>
                          ) : <span className="wrap-anywhere">{s.team.name}</span>}
                          {leader && <Trophy className="size-3.5 shrink-0 text-amber-500" aria-label="Top of the table" />}
                          {onSelectTeam && <ChevronRight aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />}
                        </p>
                        {(form.get(s.team.id)?.length ?? 0) > 0 && (
                          <div className="mt-1 origin-left scale-90 sm:hidden" aria-label={`Last results: ${form.get(s.team.id)!.join(' ')}`}>
                            <FormChips form={form.get(s.team.id)!} />
                          </div>
                        )}
                      </div>
                    </div>
                  </th>
                  <td className={cn(td, 'text-muted-foreground')}>{s.played}</td>
                  <td className={cn(td, 'font-semibold text-emerald-600 dark:text-emerald-400')}>{s.won}</td>
                  <td className={cn(td, 'text-muted-foreground')}>{s.lost}</td>
                  <td className={cn(td, 'text-muted-foreground')}>{s.tied}</td>
                  {showNrr && <td className={cn(td, 'text-xs text-muted-foreground')}>{formatNrr(s.nrr)}</td>}
                  <td className={cn(td, 'pr-3')}><span className="tm-display text-xl">{s.points}</span></td>
                  <td className="hidden py-2.5 pr-4 sm:table-cell">{(form.get(s.team.id)?.length ?? 0) > 0 ? <FormChips form={form.get(s.team.id)!} /> : <span className="text-muted-foreground">—</span>}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="border-t border-border bg-muted/30 px-4 py-2.5 text-xs text-muted-foreground">
        {onSelectTeam ? 'Tap a team for its matches · ' : ''}Win 2 pts · Tie / no result 1 pt{showNrr ? ' · NRR from ball-by-ball scored matches' : ''}
        {matches.some((m) => m.stage) ? ' · Knockout matches not counted' : ''}
      </p>
    </section>
  );
}
