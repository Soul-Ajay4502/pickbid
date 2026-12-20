'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { useRouter, useParams } from 'next/navigation';
import { toast } from 'sonner';
import { CalendarCheck, CalendarRange, Plus, Shield } from 'lucide-react';
import { hasOpenSlot, matchNumbers, openSlotLabel } from '@/lib/bracket';
import { roundsInOrder } from '@/lib/fixtures';
import { calcStandings } from '@/lib/standings';
import FixturePosterDialog, { type PosterSourceMatch } from '@/components/fixtures/FixturePosterDialog';
import FixtureGeneratorPanel from './FixtureGeneratorPanel';
import KnockoutTeamsDialog from './KnockoutTeamsDialog';
import ConfirmDialog from '@/components/ui/confirm-dialog';
import { displayBroadcast } from '@/components/broadcast/font';
import { EmptyState, LivePill } from '@/components/tournament/HubUi';
import AddMatchDialog from '@/components/matches/AddMatchDialog';
import MatchCard, { isLive, isPlayed, resultText, type MatchSide } from '@/components/matches/MatchCard';
import ShareImageDialog from '@/components/share/ShareImageDialog';
import { matchShare, type ShareProps } from '@/components/share/shareSubjects';
import MatchesHero from '@/components/matches/MatchesHero';
import type { Spotlight } from '@/components/matches/FeaturedMatch';
import StageDialog from '@/components/matches/StageDialog';
import PointsTable from '@/components/matches/PointsTable';
import TeamScheduleDialog from '@/components/matches/TeamScheduleDialog';
import { MATCH_STAGE_LABEL, fixtureOrder, formatFixtureDay } from '@/lib/tournament';
import { cn } from '@/lib/utils';
import type { LeagueWithPlayers, Match, MatchStage } from '@/lib/types';
import '@/components/broadcast/broadcast.css';

type Tab = 'fixtures' | 'results' | 'table';

/**
 * Saved matches carry no round number, so for the poster regroup upcoming
 * fixtures the way they'll be played.
 */
function posterRounds(fixtures: Match[], numbers: Map<string, number>): PosterSourceMatch[] {
  const matches = fixtures.map((m) => ({
    teamAId: m.team1Id, teamBId: m.team2Id, date: m.matchDate, stage: m.stage, number: numbers.get(m.id),
  }));
  const rounds = roundsInOrder(matches);
  return matches.map((m, i) => ({ ...m, round: rounds[i] }));
}

/** Runs of matches on the same day, in the order given; undated ones share one group. */
function byDay(list: Match[]): { key: string; label: string; matches: Match[] }[] {
  const groups: { key: string; label: string; matches: Match[] }[] = [];
  for (const m of list) {
    const key = m.matchDate ?? 'tba';
    const last = groups[groups.length - 1];
    if (last?.key === key) last.matches.push(m);
    else groups.push({ key, label: m.matchDate ? formatFixtureDay(m.matchDate) : 'Date to be announced', matches: [m] });
  }
  return groups;
}

const SIDE_FALLBACK = '#64748b';

export default function MatchesPage() {
  const router = useRouter();
  const { id } = useParams<{ id: string }>();
  const [data, setData] = useState<LeagueWithPlayers | null>(null);
  const [matches, setMatches] = useState<Match[]>([]);
  const [loading, setLoading] = useState(true);
  const [matchToDelete, setMatchToDelete] = useState<Match | null>(null);
  const [choosingTeams, setChoosingTeams] = useState<Match | null>(null);
  const [adding, setAdding] = useState(false);
  const [staging, setStaging] = useState<Match | null>(null);
  // Null until the organizer touches it: then it opens itself only while there's nothing to show
  const [generatorOpen, setGeneratorOpen] = useState<boolean | null>(null);
  const [tab, setTab] = useState<Tab | null>(null);
  const [teamFilter, setTeamFilter] = useState('');
  const [scheduleTeamId, setScheduleTeamId] = useState<string | null>(null);
  const [sharing, setSharing] = useState<ShareProps | null>(null);

  const fetchAll = useCallback(async () => {
    const [lr, mr] = await Promise.all([
      fetch(`/api/leagues/${id}`),
      fetch(`/api/leagues/${id}/matches`),
    ]);
    if (!lr.ok) { router.push('/'); return; }
    const league: LeagueWithPlayers = await lr.json();
    const matchList: Match[] = mr.ok ? await mr.json() : [];
    setData(league);
    setMatches(matchList);
    setLoading(false);
  }, [id, router]);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  /**
   * Any change to the list can decide a knockout place, or undecide one, and the
   * server works those out, so re-read it. The caller has already shown its own
   * change; if this read fails, that stays on screen.
   */
  const refreshMatches = useCallback(async () => {
    const res = await fetch(`/api/leagues/${id}/matches`).catch(() => null);
    if (res?.ok) setMatches(await res.json());
  }, [id]);

  /** Semi-final, final… A decided final crowns the champion on the Tournament Hub; staged matches leave the table. */
  async function handleStage(match: Match, stage: MatchStage | null): Promise<boolean> {
    try {
      const res = await fetch(`/api/leagues/${id}/matches`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ matchId: match.id, stage }),
      });
      if (!res.ok) throw new Error();
      const updated: Match = await res.json();
      setMatches(prev => prev.map(m => m.id === match.id ? { ...m, stage: updated.stage } : m));
      void refreshMatches();
      toast.success(stage ? `Marked as ${MATCH_STAGE_LABEL[stage]}` : 'Moved back to the league stage');
      return true;
    } catch {
      toast.error('Failed to update the match');
      return false;
    }
  }

  async function handleDelete(matchId: string) {
    try {
      const res = await fetch(`/api/leagues/${id}/matches`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ matchId }),
      });
      if (!res.ok) {
        const body = await res.json();
        throw new Error(body.error || 'Failed to delete match');
      }
      setMatches(prev => prev.filter(m => m.id !== matchId));
      void refreshMatches();
      setMatchToDelete(null);
      toast.success('Match removed');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to delete match');
    }
  }

  function openGenerator() {
    setGeneratorOpen(true);
    // After the panel has rendered open, so the scroll lands on its contents
    requestAnimationFrame(() => document.getElementById('fixture-generator')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  }

  if (loading || !data) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <div className="h-16 w-56 rounded-xl bg-muted shimmer" />
        <div className="mt-6 h-24 rounded-xl bg-muted shimmer" />
        <div className="mt-8 grid gap-3 sm:grid-cols-2">{[1, 2, 3, 4].map(n => <div key={n} className="h-40 rounded-2xl bg-muted shimmer" />)}</div>
      </div>
    );
  }

  const teams = data.teams ?? [];
  const standings = calcStandings(teams, matches);
  const teamById = Object.fromEntries(teams.map(t => [t.id, t]));
  const canManage = data.canManage;
  const numbers = matchNumbers(matches);
  /** A side as shown: its team, or "Winner of M7" while it's undecided. */
  const sideOf = (teamId: string): MatchSide | null => {
    const team = teamById[teamId];
    if (team) return { id: team.id, name: team.name, color: team.colorHex || SIDE_FALLBACK, logoUrl: team.logoUrl, open: false };
    const label = openSlotLabel(teamId, numbers);
    return label ? { id: teamId, name: label, color: SIDE_FALLBACK, open: true } : null;
  };
  const sidesOf = (m: Match): [MatchSide, MatchSide] | null => {
    const t1 = sideOf(m.team1Id), t2 = sideOf(m.team2Id);
    return t1 && t2 ? [t1, t2] : null;
  };
  const live = matches.filter(isLive).sort(fixtureOrder);
  const fixtures = matches.filter(m => !isPlayed(m) && !isLive(m)).sort(fixtureOrder);
  const results = matches.filter(m => isPlayed(m) && !isLive(m)).sort(fixtureOrder).reverse();
  const leader = standings[0]?.played ? standings[0] : null;

  // On air: the match being scored, else the next to play, else the latest result
  const spotlightMatch = [live[0], fixtures.find(m => sidesOf(m)), results[0]].find(m => m && sidesOf(m));
  const spotlightSides = spotlightMatch ? sidesOf(spotlightMatch) : null;
  const spotlight: Spotlight | null = spotlightMatch && spotlightSides
    ? { match: spotlightMatch, sides: spotlightSides, number: numbers.get(spotlightMatch.id) }
    : null;
  // The header already shows the first live match
  const moreLive = live.filter(m => m.id !== spotlightMatch?.id);

  // Fixtures while any are left, else results — whichever the organizer most likely came for
  const activeTab: Tab = tab ?? (fixtures.length > 0 || results.length === 0 ? 'fixtures' : 'results');
  const involves = (m: Match) => !teamFilter || m.team1Id === teamFilter || m.team2Id === teamFilter;
  const listed = (activeTab === 'results' ? results : fixtures).filter(involves);
  const canBuild = canManage && teams.length >= 2;
  // -1 once the team is gone, e.g. deleted from another tab
  const scheduleIndex = standings.findIndex(s => s.team.id === scheduleTeamId);

  const renderCard = (m: Match) => {
    const sides = sidesOf(m);
    if (!sides) return null;
    return (
      <MatchCard key={m.id} leagueId={id} match={m} number={numbers.get(m.id)} sides={sides}
        manage={canManage ? {
          onChangeStage: () => setStaging(m),
          onChooseTeams: () => setChoosingTeams(m),
          onDelete: () => setMatchToDelete(m),
        } : undefined}
        onShare={() => setSharing(matchShare(id, data.name, m.id, `${sides[0].name} vs ${sides[1].name}`, resultText(m, sides),
          [m.team1Score, m.team2Score, m.winnerTeamId, m.scoring?.resultText].join('.')))} />
    );
  };

  const tabs: { key: Tab; label: string; count?: number }[] = [
    { key: 'fixtures', label: 'Fixtures', count: fixtures.length },
    { key: 'results', label: 'Results', count: results.length },
    { key: 'table', label: 'Points table' },
  ];

  return (
    <div className={`broadcast-scope ${displayBroadcast.variable}`}>
      <MatchesHero
        leagueId={id}
        leagueName={data.name}
        teamCount={teams.length}
        played={results.length}
        toPlay={fixtures.length}
        liveCount={live.length}
        knockouts={matches.filter(m => m.stage).length}
        leader={leader}
        spotlight={spotlight}
        canScore={canManage && !!spotlightMatch && !hasOpenSlot(spotlightMatch)}
        actions={canBuild && (
          <>
            {matches.length > 0 && (
              <button type="button" onClick={openGenerator} className="toolbar-btn">
                <CalendarRange className="size-3.5" />Create fixtures
              </button>
            )}
            {fixtures.length > 0 && (
              <FixturePosterDialog
                teams={teams.map(t => ({ id: t.id, name: t.name, color: t.colorHex }))}
                matches={posterRounds(fixtures, numbers)}
                matchNumber={(matchId) => numbers.get(matchId)}
                defaultTitle={data.name}
                defaultSubtitle={data.conductedBy ? `Conducted by ${data.conductedBy}` : ''}
              />
            )}
            <button type="button" onClick={() => setAdding(true)}
              className="tm-gold-btn inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg px-4 text-[13px] font-semibold">
              <Plus className="size-4" />Add match
            </button>
          </>
        )}
      />

      <div className="mx-auto max-w-7xl space-y-10 px-4 pb-12 pt-4 sm:px-6">
        {teams.length < 2 ? (
          <EmptyState icon={Shield} title={teams.length === 0 ? 'No teams yet' : 'One more team needed'}>
            <p>Matches are played between teams, so set up at least two first.</p>
            {canManage && (
              <Link href={`/leagues/${id}/teams`}
                className="tm-gold-btn mt-5 inline-flex h-10 items-center gap-1.5 rounded-lg px-5 text-sm font-semibold">
                <Plus className="size-4" />Set up teams
              </Link>
            )}
          </EmptyState>
        ) : matches.length === 0 ? (
          <EmptyState icon={CalendarCheck} title="No matches yet">
            {canManage
              ? <p>Generate a full fixture list below, or add matches one at a time.</p>
              : <p>The organizers haven’t scheduled any matches yet.</p>}
          </EmptyState>
        ) : (
          <>
            {moreLive.length > 0 && (
              <section aria-labelledby="live-heading">
                <h2 id="live-heading" className="tm-display mb-4 flex items-center gap-3 text-3xl">
                  Also on air <LivePill />
                </h2>
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{moreLive.map(renderCard)}</div>
              </section>
            )}

            <section aria-label={tabs.find(t => t.key === activeTab)!.label}>
              <div className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-3 border-b border-border">
                <div role="group" aria-label="Show" className="-mb-px flex gap-5 overflow-x-auto sm:gap-8">
                  {tabs.map(t => (
                    <button key={t.key} type="button" onClick={() => setTab(t.key)} aria-pressed={activeTab === t.key}
                      className={cn('tm-display flex shrink-0 cursor-pointer items-baseline gap-1.5 border-b-[3px] pb-2.5 text-xl transition-colors sm:text-2xl',
                        activeTab === t.key ? 'border-(--tm-gold) text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground')}>
                      {t.label}
                      {t.count !== undefined && <span className="font-sans text-xs font-semibold tabular-nums text-muted-foreground">{t.count}</span>}
                    </button>
                  ))}
                </div>
                {activeTab !== 'table' && (
                  <label className="mb-2.5 w-full min-w-0 sm:w-56">
                    <span className="sr-only">Show one team’s matches</span>
                    <select value={teamFilter} onChange={e => setTeamFilter(e.target.value)}
                      className="h-9 w-full cursor-pointer rounded-lg border border-border bg-card px-3 text-sm font-medium">
                      <option value="">All teams</option>
                      {[...teams].sort((a, b) => a.name.localeCompare(b.name)).map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                    </select>
                  </label>
                )}
              </div>

              {activeTab === 'table' ? (
                <PointsTable standings={standings} matches={matches} onSelectTeam={setScheduleTeamId} />
              ) : listed.length === 0 ? (
                <p className="rounded-2xl border border-dashed border-border px-6 py-12 text-center text-sm text-muted-foreground">
                  {teamFilter
                    ? `${teamById[teamFilter]?.name ?? 'This team'} has no ${activeTab === 'fixtures' ? 'fixtures left' : 'results yet'}.`
                    : activeTab === 'fixtures' ? 'Every match has been played.' : 'No results yet — they’ll appear here as matches finish.'}
                </p>
              ) : (
                <div className="space-y-8">
                  {byDay(listed).map((group, gi) => (
                    <div key={`${group.key}-${gi}`}>
                      <h3 className="mb-3 flex items-center gap-3">
                        <span className="tm-strap-tag tm-display bg-foreground py-1 pl-3 pr-6 text-sm uppercase text-background">{group.label}</span>
                        <span className="text-xs font-medium text-muted-foreground">{group.matches.length} {group.matches.length === 1 ? 'match' : 'matches'}</span>
                        <span aria-hidden="true" className="h-px flex-1 bg-border" />
                      </h3>
                      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{group.matches.map(renderCard)}</div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </>
        )}

        {canBuild && (
          <FixtureGeneratorPanel
            leagueId={id}
            leagueName={data.name}
            conductedBy={data.conductedBy}
            teams={teams}
            existingMatches={matches.length}
            openMatches={[...live, ...fixtures].map(m => ({ id: m.id, number: numbers.get(m.id)! }))}
            open={generatorOpen ?? matches.length === 0}
            onOpenChange={setGeneratorOpen}
            onCreated={(created) => { setMatches(prev => [...prev, ...created]); void refreshMatches(); }}
          />
        )}
      </div>

      {adding && (
        <AddMatchDialog leagueId={id} teams={teams}
          onAdded={(match) => { setMatches(prev => [match, ...prev]); setAdding(false); void refreshMatches(); }}
          onClose={() => setAdding(false)} />
      )}
      {scheduleIndex >= 0 && (() => {
        const playsIn = (m: Match) => m.team1Id === scheduleTeamId || m.team2Id === scheduleTeamId;
        return (
          <TeamScheduleDialog
            standing={standings[scheduleIndex]}
            position={scheduleIndex + 1}
            live={live.filter(playsIn)}
            results={results.filter(playsIn)}
            fixtures={fixtures.filter(playsIn)}
            renderCard={renderCard}
            onClose={() => setScheduleTeamId(null)}
          />
        );
      })()}
      {sharing && <ShareImageDialog {...sharing} onClose={() => setSharing(null)} />}
      {staging && (
        <StageDialog
          title={`${sideOf(staging.team1Id)?.name ?? 'Team 1'} vs ${sideOf(staging.team2Id)?.name ?? 'Team 2'}`}
          stage={staging.stage}
          onSave={(stage) => handleStage(staging, stage)}
          onClose={() => setStaging(null)}
        />
      )}
      <ConfirmDialog
        open={matchToDelete !== null}
        title="Delete this match?"
        description={matchToDelete
          ? `${sideOf(matchToDelete.team1Id)?.name ?? 'Team 1'} vs ${sideOf(matchToDelete.team2Id)?.name ?? 'Team 2'} will be deleted, including its scorecard, ball-by-ball history and player statistics. Standings and awards will be recalculated. This cannot be undone.`
          : undefined}
        confirmLabel="Delete match"
        pendingLabel="Deleting…"
        onConfirm={() => { if (matchToDelete) return handleDelete(matchToDelete.id); }}
        onClose={() => setMatchToDelete(null)}
      />
      {choosingTeams && (
        <KnockoutTeamsDialog
          leagueId={id}
          match={choosingTeams}
          teams={teams}
          sideName={(side) => sideOf(side)?.name ?? 'Unknown team'}
          onSaved={() => { setChoosingTeams(null); void refreshMatches(); }}
          onClose={() => setChoosingTeams(null)}
        />
      )}
    </div>
  );
}
