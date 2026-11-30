import { BarChart3, Crown, Flame, Hand, Rocket, Shield, Sparkles, Target, Timer, TrendingUp, Zap } from 'lucide-react';
import { cn } from '@/lib/utils';
import { tournamentTitle } from '@/lib/tournament';
import {
  hubMetadata,
  loadTournamentStats,
  playersById,
  requireTournament,
  tournamentPageMetadata,
} from '@/lib/tournamentHub';
import type { HubTeam } from '@/lib/types';
import { ContentSection, EmptyState, HubPageHeader, LeaderList, TeamDot, type LeaderRow } from '@/components/tournament/HubUi';

type Params = { params: Promise<{ slug: string }> };

/** Qualifying marks, so one lucky ball can't top a rate table. */
const MIN_BALLS_FOR_STRIKE_RATE = 20;
const MIN_BALLS_FOR_ECONOMY = 12;
const MIN_INNINGS_FOR_AVERAGE = 3;
const TOP = 5;

export async function generateMetadata({ params }: Params) {
  const { slug } = await params;
  return tournamentPageMetadata(slug, 'statistics', (hub) => {
    const name = tournamentTitle(hub.league);
    return hubMetadata(hub, {
      title: `${name} Stats`,
      description: `${name} player statistics — top run scorers, wicket takers, MVP, strike rates, economy, sixes and catches from every scored match.`,
      segments: ['statistics'],
    });
  });
}

export default async function StatisticsPage({ params }: Params) {
  const { slug } = await params;
  const hub = await requireTournament(slug, 'statistics');
  const { league } = hub;
  const name = tournamentTitle(league);
  const { stats } = await loadTournamentStats(league.id);
  const players = playersById(league);
  const teamById = new Map<string, HubTeam>(hub.teams.map((t) => [t.id, t]));

  const row = (r: { id: string; name: string; teamId: string }, value: string, detail?: string): LeaderRow => {
    const team = teamById.get(r.teamId);
    return { id: r.id, name: r.name, photo: players.get(r.id)?.photo, teamName: team?.name, teamColor: team?.colorHex, value, detail };
  };

  const bat = stats.batting.filter((r) => r.innings > 0);
  const bowl = stats.bowling.filter((r) => r.balls > 0);
  const top = <T,>(list: T[], cmp: (a: T, b: T) => number, n = TOP) => [...list].sort(cmp).slice(0, n);

  const boards: { title: string; icon: typeof Flame; unit?: string; rows: LeaderRow[] }[] = [
    { title: 'Most runs', icon: Flame, rows: top(bat.filter((r) => r.runs > 0), (a, b) => b.runs - a.runs || a.balls - b.balls)
      .map((r) => row(r, String(r.runs), `${r.innings} inns · avg ${r.average ?? '—'}`)) },
    { title: 'Most wickets', icon: Target, rows: top(bowl.filter((r) => r.wickets > 0), (a, b) => b.wickets - a.wickets || a.runs - b.runs)
      .map((r) => row(r, String(r.wickets), `${r.overs} ov · econ ${r.economy ?? '—'}`)) },
    { title: 'MVP', icon: Crown, unit: 'pts', rows: stats.mvp.slice(0, TOP)
      .map((r) => row(r, String(r.points), `${r.matches} ${r.matches === 1 ? 'match' : 'matches'}${r.playerOfMatch ? ` · ${r.playerOfMatch}× POTM` : ''}`)) },
    { title: 'Highest score', icon: TrendingUp, rows: top(bat.filter((r) => r.highest > 0), (a, b) => b.highest - a.highest || Number(b.highestNotOut) - Number(a.highestNotOut))
      .map((r) => row(r, `${r.highest}${r.highestNotOut ? '*' : ''}`)) },
    { title: 'Best bowling', icon: Zap, rows: top(bowl.filter((r) => r.best && r.best.wickets > 0), (a, b) => b.best!.wickets - a.best!.wickets || a.best!.runs - b.best!.runs)
      .map((r) => row(r, `${r.best!.wickets}/${r.best!.runs}`)) },
    { title: 'Best strike rate', icon: Rocket, rows: top(bat.filter((r) => r.balls >= MIN_BALLS_FOR_STRIKE_RATE && r.strikeRate !== null), (a, b) => b.strikeRate! - a.strikeRate!)
      .map((r) => row(r, String(r.strikeRate), `${r.runs} off ${r.balls}`)) },
    { title: 'Best economy', icon: Timer, rows: top(bowl.filter((r) => r.balls >= MIN_BALLS_FOR_ECONOMY && r.economy !== null), (a, b) => a.economy! - b.economy!)
      .map((r) => row(r, String(r.economy), `${r.overs} ov · ${r.runs} runs`)) },
    { title: 'Most sixes', icon: Sparkles, rows: top(bat.filter((r) => r.sixes > 0), (a, b) => b.sixes - a.sixes || b.runs - a.runs)
      .map((r) => row(r, String(r.sixes))) },
    { title: 'Most fours', icon: BarChart3, rows: top(bat.filter((r) => r.fours > 0), (a, b) => b.fours - a.fours || b.runs - a.runs)
      .map((r) => row(r, String(r.fours))) },
    { title: 'Best average', icon: Shield, rows: top(bat.filter((r) => r.innings >= MIN_INNINGS_FOR_AVERAGE && r.average !== null), (a, b) => b.average! - a.average!)
      .map((r) => row(r, String(r.average), `${r.runs} runs · ${r.innings} inns`)) },
    { title: 'Most catches', icon: Hand, rows: top(stats.fielding.filter((r) => r.catches > 0), (a, b) => b.catches - a.catches || b.dismissals - a.dismissals)
      .map((r) => row(r, String(r.catches), r.dismissals > r.catches ? `${r.dismissals} dismissals` : undefined)) },
  ].filter((b) => b.rows.length > 0);

  const th = 'px-2.5 py-2.5 text-right text-[11px] font-semibold uppercase tracking-wide text-muted-foreground';
  const td = 'px-2.5 py-2 text-right tabular-nums';
  const fullBat = top(bat, (a, b) => b.runs - a.runs || a.balls - b.balls, 25);
  const fullBowl = top(bowl, (a, b) => b.wickets - a.wickets || a.runs - b.runs, 25);

  return (
    <>
      <HubPageHeader
        eyebrow={name}
        title="Statistics"
        description={stats.matches > 0 ? `From ${stats.matches} ${stats.matches === 1 ? 'match' : 'matches'} scored ball by ball.` : undefined}
      />
      {boards.length === 0 ? (
        <EmptyState icon={BarChart3} title="Statistics appear once matches are scored.">
          Runs, wickets, strike rates and the MVP race are built from matches scored ball by ball.
        </EmptyState>
      ) : (
        <>
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {boards.map((b) => <LeaderList key={b.title} title={b.title} icon={b.icon} unit={b.unit} rows={b.rows} />)}
          </div>
          <p className="mt-3 text-xs text-muted-foreground">
            Strike rate needs {MIN_BALLS_FOR_STRIKE_RATE} balls faced, economy {MIN_BALLS_FOR_ECONOMY} balls bowled, average {MIN_INNINGS_FOR_AVERAGE} innings.
            MVP adds up each player&apos;s impact points — runs, wickets and fielding valued against each match&apos;s own scoring rate.
          </p>

          {fullBat.length > 0 && (
            <ContentSection id="batting" title="Batting" className="mt-10">
              <div className="overflow-x-auto rounded-2xl border border-border bg-card">
                <table className="w-full min-w-136 text-sm">
                  <caption className="sr-only">{name} batting statistics</caption>
                  <thead className="border-b border-border bg-muted/40">
                    <tr>
                      <th scope="col" className={cn(th, 'text-left')}>Batter</th>
                      <th scope="col" className={th}>M</th><th scope="col" className={th}>Inns</th><th scope="col" className={th}>Runs</th>
                      <th scope="col" className={th}>HS</th><th scope="col" className={th}>Avg</th><th scope="col" className={th}>SR</th>
                      <th scope="col" className={th}>4s</th><th scope="col" className={th}>6s</th>
                    </tr>
                  </thead>
                  <tbody>
                    {fullBat.map((r) => (
                      <tr key={r.id} className="border-b border-border/50 last:border-0">
                        <th scope="row" className="px-2.5 py-2 text-left font-semibold">
                          <span className="flex min-w-0 items-center gap-2"><TeamDot color={teamById.get(r.teamId)?.colorHex ?? '#64748b'} /><span className="truncate">{r.name}</span></span>
                        </th>
                        <td className={td}>{r.matches}</td><td className={td}>{r.innings}</td><td className={cn(td, 'font-black')}>{r.runs}</td>
                        <td className={td}>{r.highest}{r.highestNotOut ? '*' : ''}</td><td className={td}>{r.average ?? '—'}</td><td className={td}>{r.strikeRate ?? '—'}</td>
                        <td className={td}>{r.fours}</td><td className={td}>{r.sixes}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </ContentSection>
          )}

          {fullBowl.length > 0 && (
            <ContentSection id="bowling" title="Bowling">
              <div className="overflow-x-auto rounded-2xl border border-border bg-card">
                <table className="w-full min-w-136 text-sm">
                  <caption className="sr-only">{name} bowling statistics</caption>
                  <thead className="border-b border-border bg-muted/40">
                    <tr>
                      <th scope="col" className={cn(th, 'text-left')}>Bowler</th>
                      <th scope="col" className={th}>M</th><th scope="col" className={th}>Overs</th><th scope="col" className={th}>Wkts</th>
                      <th scope="col" className={th}>Runs</th><th scope="col" className={th}>Best</th><th scope="col" className={th}>Econ</th>
                      <th scope="col" className={th}>Avg</th>
                    </tr>
                  </thead>
                  <tbody>
                    {fullBowl.map((r) => (
                      <tr key={r.id} className="border-b border-border/50 last:border-0">
                        <th scope="row" className="px-2.5 py-2 text-left font-semibold">
                          <span className="flex min-w-0 items-center gap-2"><TeamDot color={teamById.get(r.teamId)?.colorHex ?? '#64748b'} /><span className="truncate">{r.name}</span></span>
                        </th>
                        <td className={td}>{r.matches}</td><td className={td}>{r.overs}</td><td className={cn(td, 'font-black')}>{r.wickets}</td>
                        <td className={td}>{r.runs}</td><td className={td}>{r.best ? `${r.best.wickets}/${r.best.runs}` : '—'}</td>
                        <td className={td}>{r.economy ?? '—'}</td><td className={td}>{r.average ?? '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </ContentSection>
          )}
        </>
      )}
    </>
  );
}
