'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { useRouter, useParams } from 'next/navigation';
import { toast } from 'sonner';
import { ArrowLeft, Plus, Trash2, Trophy, Minus, Radio, ChevronRight } from 'lucide-react';
import { formatMatchDay } from '@/lib/fixtures';
import { calcStandings, formatNrr } from '@/lib/standings';
import FixturePosterDialog, { type PosterSourceMatch } from '@/components/fixtures/FixturePosterDialog';
import FixtureGeneratorPanel from './FixtureGeneratorPanel';
import ConfirmDialog from '@/components/ui/confirm-dialog';
import { MATCH_STAGE_LABEL, MATCH_STAGE_SHORT } from '@/lib/tournament';
import { MATCH_STAGES, type LeagueWithPlayers, type Match, type MatchStage } from '@/lib/types';

const isPlayed = (m: Match) => !!(m.team1Score || m.team2Score || m.winnerTeamId);

/** Being scored ball by ball right now — between innings included. */
const isLive = (m: Match) => m.scoring?.phase === 'live' || m.scoring?.phase === 'break';

/**
 * Soonest first: by date with undated last, then in the order they were added —
 * which for a generated list is round order (see `createMatches`).
 */
function byFixtureOrder(a: Match, b: Match): number {
  if (a.matchDate !== b.matchDate) {
    if (!a.matchDate) return 1;
    if (!b.matchDate) return -1;
    return a.matchDate < b.matchDate ? -1 : 1;
  }
  return a.createdAt.localeCompare(b.createdAt);
}

/**
 * Saved matches carry no round number, so for the poster regroup upcoming
 * fixtures the way they'll be played: a new round at each new date, or when a
 * team would otherwise appear twice in one.
 */
function posterRounds(fixtures: Match[]): PosterSourceMatch[] {
  let round = 0;
  let date: string | null = null;
  let busy = new Set<string>();
  return fixtures.map((m) => {
    if (round === 0 || m.matchDate !== date || busy.has(m.team1Id) || busy.has(m.team2Id)) {
      round++;
      busy = new Set();
      date = m.matchDate;
    }
    busy.add(m.team1Id);
    busy.add(m.team2Id);
    return { teamAId: m.team1Id, teamBId: m.team2Id, round, date: m.matchDate };
  });
}

export default function MatchesPage() {
  const router = useRouter();
  const { id } = useParams<{ id: string }>();
  const [data, setData] = useState<LeagueWithPlayers | null>(null);
  const [matches, setMatches] = useState<Match[]>([]);
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [matchToDelete, setMatchToDelete] = useState<Match | null>(null);
  const [form, setForm] = useState({ team1Id: '', team2Id: '', team1Score: '', team2Score: '', winnerTeamId: '', matchDate: '', stage: '' });
  const [stageSaving, setStageSaving] = useState<string | null>(null);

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

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!form.team1Id || !form.team2Id || form.team1Id === form.team2Id) {
      toast.error('Select two different teams');
      return;
    }
    setAdding(true);
    try {
      const res = await fetch(`/api/leagues/${id}/matches`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          team1Id: form.team1Id,
          team2Id: form.team2Id,
          team1Score: form.team1Score || null,
          team2Score: form.team2Score || null,
          winnerTeamId: form.winnerTeamId || null,
          matchDate: form.matchDate || null,
          stage: form.stage || null,
        }),
      });
      if (!res.ok) throw new Error();
      const match: Match = await res.json();
      setMatches(prev => [match, ...prev]);
      setForm({ team1Id: '', team2Id: '', team1Score: '', team2Score: '', winnerTeamId: '', matchDate: '', stage: '' });
      toast.success('Match added');
    } catch { toast.error('Failed to add match'); }
    finally { setAdding(false); }
  }

  /** Semi-final, final… A decided final crowns the champion on the Tournament Hub; staged matches leave the table. */
  async function handleStage(match: Match, stage: string) {
    setStageSaving(match.id);
    try {
      const res = await fetch(`/api/leagues/${id}/matches`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ matchId: match.id, stage: stage || null }),
      });
      if (!res.ok) throw new Error();
      const updated: Match = await res.json();
      setMatches(prev => prev.map(m => m.id === match.id ? { ...m, stage: updated.stage } : m));
      toast.success(stage ? `Marked as ${MATCH_STAGE_LABEL[stage as MatchStage]}` : 'Moved back to the league stage');
    } catch { toast.error('Failed to update the match'); }
    finally { setStageSaving(null); }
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
      setMatchToDelete(null);
      toast.success('Match removed');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to delete match');
    }
  }

  if (loading || !data) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-10">
        <div className="space-y-3">{[1,2,3].map(n=><div key={n} className="h-14 rounded-xl bg-muted shimmer"/>)}</div>
      </div>
    );
  }

  const teams = data.teams ?? [];
  const standings = calcStandings(teams, matches);
  const showNrr = standings.some(s => s.nrr !== null);
  const teamById = Object.fromEntries(teams.map(t => [t.id, t]));
  const isCreator = data.canManage;
  const live = matches.filter(isLive).sort(byFixtureOrder);
  const fixtures = matches.filter(m => !isPlayed(m) && !isLive(m)).sort(byFixtureOrder);
  const results = matches.filter(m => isPlayed(m) && !isLive(m)).sort(byFixtureOrder).reverse();

  const renderMatch = (m: Match, mi: number) => {
    const t1 = teamById[m.team1Id], t2 = teamById[m.team2Id];
    if (!t1 || !t2) return null;
    const scoring = m.scoring;
    const liveNow = isLive(m);
    // A live match has no score on the row yet — show the one being bowled
    const liveScore = (teamId: string) =>
      scoring?.live?.battingTeamId === teamId ? `${scoring.live.score} (${scoring.live.overs})` : null;
    return (
      <div key={m.id} className="card-premium p-4 flex items-center gap-4 animate-fade-in-up" style={{ animationDelay: `${Math.min(mi, 8) * 0.04}s` }}>
        <Link href={`/leagues/${id}/matches/${m.id}`} className="flex-1 min-w-0 flex items-center gap-3" title="Open the match centre">
          <div className="text-center flex-1 min-w-0">
            <div className="flex items-center justify-center gap-2 mb-1 min-w-0">
              <div className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: t1.colorHex }}/>
              <span className={`font-semibold text-sm truncate ${m.winnerTeamId===t1.id?'text-foreground':'text-muted-foreground'}`}>{t1.name}</span>
              {m.winnerTeamId===t1.id&&<Trophy className="w-3.5 h-3.5 text-amber-500"/>}
            </div>
            {(liveScore(t1.id) ?? m.team1Score) && <p className={`text-xs font-mono ${liveScore(t1.id) ? 'text-primary font-semibold' : 'text-muted-foreground'}`}>{liveScore(t1.id) ?? m.team1Score}</p>}
          </div>
          <div className="text-xs text-muted-foreground font-bold"><Minus className="w-3 h-3"/></div>
          <div className="text-center flex-1 min-w-0">
            <div className="flex items-center justify-center gap-2 mb-1 min-w-0">
              {m.winnerTeamId===t2.id&&<Trophy className="w-3.5 h-3.5 text-amber-500 shrink-0"/>}
              <div className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: t2.colorHex }}/>
              <span className={`font-semibold text-sm truncate ${m.winnerTeamId===t2.id?'text-foreground':'text-muted-foreground'}`}>{t2.name}</span>
            </div>
            {(liveScore(t2.id) ?? m.team2Score) && <p className={`text-xs font-mono ${liveScore(t2.id) ? 'text-primary font-semibold' : 'text-muted-foreground'}`}>{liveScore(t2.id) ?? m.team2Score}</p>}
          </div>
        </Link>
        {/* Stacked, so the badges and the Score button never share a line and
            squeeze the team names on a phone */}
        <div className="shrink-0 flex flex-col items-end gap-1 text-right">
          {isCreator ? (
            // Short labels and a fixed width: this column must stay narrow, or
            // the team names beside it truncate on a phone
            <select value={m.stage ?? ''} disabled={stageSaving === m.id} onChange={e => handleStage(m, e.target.value)}
              aria-label={`Stage of ${t1.name} vs ${t2.name}`}
              title={m.stage ? MATCH_STAGE_LABEL[m.stage] : 'League stage — tag knockout matches; the final’s winner is crowned champion on the Tournament Hub'}
              className={`h-6 w-16 rounded-md border bg-transparent px-0.5 text-[10px] font-bold uppercase ${m.stage === 'final' ? 'border-amber-500/50 text-amber-600 dark:text-amber-400' : m.stage ? 'border-primary/40 text-primary' : 'border-border text-muted-foreground'}`}>
              <option value="">League</option>
              {MATCH_STAGES.map(s => <option key={s} value={s}>{MATCH_STAGE_SHORT[s]}</option>)}
            </select>
          ) : m.stage ? (
            <p className={`text-[10px] font-bold uppercase tracking-wide ${m.stage === 'final' ? 'text-amber-600 dark:text-amber-400' : 'text-primary'}`}>{MATCH_STAGE_LABEL[m.stage]}</p>
          ) : null}
          {m.matchDate && <p className="text-xs text-muted-foreground">{formatMatchDay(m.matchDate)}</p>}
          {liveNow && (
            <p className="inline-flex items-center gap-1 rounded-full bg-red-600 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-white">
              <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />Live
            </p>
          )}
          {!liveNow && !m.winnerTeamId && !m.team1Score && <p className="text-xs text-amber-500">Upcoming</p>}
          {!liveNow && !m.winnerTeamId && (m.team1Score || m.team2Score) && <p className="text-xs text-muted-foreground">{scoring?.result?.kind === 'tie' ? 'Tied' : 'No result'}</p>}
          {scoring && !liveNow && scoring.phase === 'completed' && <p className="text-[10px] text-muted-foreground">Ball by ball</p>}
          {isCreator && !isPlayed(m) && (
            <Link href={`/leagues/${id}/matches/${m.id}/score`}
              className="inline-flex items-center gap-1 rounded-lg border border-primary/40 px-2 py-1 text-xs font-semibold text-primary hover:bg-primary/10">
              <Radio className="w-3 h-3" />{scoring ? 'Continue' : 'Score'}
            </Link>
          )}
        </div>
        {!isCreator && <ChevronRight className="w-4 h-4 text-muted-foreground shrink-0" />}
        {isCreator && (
          <button onClick={() => setMatchToDelete(m)} title="Delete match" aria-label={`Delete match: ${t1.name} vs ${t2.name}`}
            className="w-7 h-7 flex items-center justify-center rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors shrink-0">
            <Trash2 className="w-3.5 h-3.5"/>
          </button>
        )}
      </div>
    );
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 animate-fade-in-up">
      <div className="mb-7">
        <button onClick={() => router.push(`/leagues/${id}`)}
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors mb-5 group">
          <ArrowLeft className="w-4 h-4 group-hover:-translate-x-0.5 transition-transform"/>Back to League
        </button>
        <h1 className="text-2xl font-black text-gradient-green tracking-tight">Matches & Standings</h1>
        <p className="text-muted-foreground text-sm mt-1">{data.name}</p>
      </div>

      {teams.length === 0 && (
        <div className="rounded-2xl border border-amber-500/20 bg-amber-500/5 p-4 mb-8 text-sm text-amber-600 dark:text-amber-400">
          Set up teams first to track match results.{' '}
          <button onClick={() => router.push(`/leagues/${id}/teams`)} className="underline underline-offset-2">Create teams →</button>
        </div>
      )}

      {/* Points Table */}
      {standings.length > 0 && (
        <div className="rounded-2xl border border-border bg-card overflow-hidden mb-8 animate-fade-in-up" style={{ animationDelay: '0.05s' }}>
          <div className="px-5 py-4 border-b border-border bg-muted/40 flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-linear-to-br from-amber-500/20 to-yellow-600/20 border border-amber-500/20 flex items-center justify-center">
              <Trophy className="w-4 h-4 text-amber-500" />
            </div>
            <div>
              <p className="text-sm font-semibold">Points Table</p>
              <p className="text-xs text-muted-foreground">Win 2 pts · Tie / no result 1 pt{showNrr ? ' · NRR from ball-by-ball scored matches' : ''}{matches.some(m => m.stage) ? ' · Knockout matches not counted' : ''}</p>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border">
                  <th className="px-4 py-3 text-center text-xs font-semibold text-muted-foreground uppercase tracking-wide w-10">#</th>
                  <th className="px-2 py-3 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide">Team</th>
                  <th className="px-1.5 sm:px-3 py-3 text-center text-xs font-semibold text-muted-foreground uppercase tracking-wide">P</th>
                  <th className="px-1.5 sm:px-3 py-3 text-center text-xs font-semibold text-muted-foreground uppercase tracking-wide">W</th>
                  <th className="px-1.5 sm:px-3 py-3 text-center text-xs font-semibold text-muted-foreground uppercase tracking-wide">L</th>
                  <th className="px-1.5 sm:px-3 py-3 text-center text-xs font-semibold text-muted-foreground uppercase tracking-wide">T</th>
                  {showNrr && <th className="px-1.5 sm:px-3 py-3 text-center text-xs font-semibold text-muted-foreground uppercase tracking-wide">NRR</th>}
                  <th className="px-1.5 sm:px-3 py-3 text-center text-xs font-semibold text-muted-foreground uppercase tracking-wide">Pts</th>
                </tr>
              </thead>
              <tbody>
                {standings.map((s, i) => {
                  const isLeader = i === 0 && s.played > 0;
                  return (
                    <tr key={s.team.id} className={`border-b border-border/50 transition-colors hover:bg-muted/40 ${isLeader ? 'bg-primary/5' : ''}`}>
                      <td className={`px-4 py-3 text-center tabular-nums text-xs font-bold ${isLeader ? 'text-amber-500' : 'text-muted-foreground/60'}`}>
                        {i + 1}
                      </td>
                      <td className="px-2 py-3 font-medium">
                        <div className="flex items-center gap-2.5">
                          <div className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: s.team.colorHex, boxShadow: `0 0 8px ${s.team.colorHex}70` }}/>
                          {s.team.name}
                          {isLeader && <Trophy className="w-3.5 h-3.5 text-amber-500 shrink-0"/>}
                        </div>
                      </td>
                      <td className="px-1.5 sm:px-3 py-3 text-center tabular-nums text-muted-foreground">{s.played}</td>
                      <td className="px-1.5 sm:px-3 py-3 text-center tabular-nums text-green-600 dark:text-green-400 font-semibold">{s.won}</td>
                      <td className="px-1.5 sm:px-3 py-3 text-center tabular-nums text-muted-foreground">{s.lost}</td>
                      <td className="px-1.5 sm:px-3 py-3 text-center tabular-nums text-muted-foreground">{s.tied}</td>
                      {showNrr && <td className="px-1.5 sm:px-3 py-3 text-center tabular-nums text-xs text-muted-foreground">{formatNrr(s.nrr)}</td>}
                      <td className="px-1.5 sm:px-3 py-3 text-center tabular-nums font-bold text-foreground">{s.points}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Match list — fixtures still to play soonest first, then results newest first */}
      {matches.length === 0 && (
        <p className="text-muted-foreground text-sm text-center py-6 mb-8">
          No matches yet.{isCreator && teams.length >= 2 && ' Generate a full fixture list below, or add matches one at a time.'}
        </p>
      )}
      {live.length > 0 && (
        <div className="space-y-2.5 mb-8">
          <div className="section-label mb-3">Live now</div>
          {live.map(renderMatch)}
        </div>
      )}
      {fixtures.length > 0 && (
        <div className="space-y-2.5 mb-8">
          <div className="flex items-center justify-between gap-3 mb-3">
            <div className="section-label">Fixtures</div>
            <FixturePosterDialog
              teams={teams.map(t => ({ id: t.id, name: t.name, color: t.colorHex }))}
              matches={posterRounds(fixtures)}
              defaultTitle={data.name}
              defaultSubtitle={data.conductedBy ? `Conducted by ${data.conductedBy}` : ''}
            />
          </div>
          {fixtures.map(renderMatch)}
        </div>
      )}
      {results.length > 0 && (
        <div className="space-y-2.5 mb-8">
          <div className="section-label mb-3">Results</div>
          {results.map(renderMatch)}
        </div>
      )}

      {/* Fixture generator (creator only) */}
      {isCreator && teams.length >= 2 && (
        <FixtureGeneratorPanel
          leagueId={id}
          leagueName={data.name}
          conductedBy={data.conductedBy}
          teams={teams}
          existingMatches={matches.length}
          onCreated={(created) => setMatches(prev => [...prev, ...created])}
        />
      )}

      {/* Add match form (creator only) */}
      {isCreator && teams.length >= 2 && (
        <div className="rounded-2xl border border-border bg-card overflow-hidden animate-fade-in-up" style={{ animationDelay: '0.12s' }}>
          <div className="px-5 py-4 border-b border-border bg-muted/40 flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-linear-to-br from-green-500/20 to-emerald-600/20 border border-green-500/20 flex items-center justify-center">
              <Plus className="w-4 h-4 text-green-600 dark:text-green-400"/>
            </div>
            <div>
              <p className="text-sm font-semibold">Add Match</p>
              <p className="text-xs text-muted-foreground">Record a result or schedule an upcoming game</p>
            </div>
          </div>
          <form onSubmit={handleAdd} className="p-5 space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Team 1</label>
                <select value={form.team1Id} onChange={e=>setForm(f=>({...f,team1Id:e.target.value}))} required
                  className="w-full h-10 px-3 rounded-xl border border-border bg-input text-sm focus:outline-none focus:ring-2 focus:ring-primary/30">
                  <option value="">Select team</option>
                  {teams.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Team 2</label>
                <select value={form.team2Id} onChange={e=>setForm(f=>({...f,team2Id:e.target.value}))} required
                  className="w-full h-10 px-3 rounded-xl border border-border bg-input text-sm focus:outline-none focus:ring-2 focus:ring-primary/30">
                  <option value="">Select team</option>
                  {teams.filter(t=>t.id!==form.team1Id).map(t=><option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Score 1</label>
                <input value={form.team1Score} onChange={e=>setForm(f=>({...f,team1Score:e.target.value}))} placeholder="185/6 (20)" className="w-full h-10 px-3 rounded-xl border border-border bg-input text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"/>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Score 2</label>
                <input value={form.team2Score} onChange={e=>setForm(f=>({...f,team2Score:e.target.value}))} placeholder="172/8 (20)" className="w-full h-10 px-3 rounded-xl border border-border bg-input text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"/>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Winner</label>
                <select value={form.winnerTeamId} onChange={e=>setForm(f=>({...f,winnerTeamId:e.target.value}))}
                  className="w-full h-10 px-3 rounded-xl border border-border bg-input text-sm focus:outline-none focus:ring-2 focus:ring-primary/30">
                  <option value="">No result / upcoming</option>
                  {[form.team1Id,form.team2Id].filter(Boolean).map(tid=>{
                    const t=teams.find(x=>x.id===tid);
                    return t?<option key={tid} value={tid}>{t.name}</option>:null;
                  })}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Date</label>
                <input type="date" value={form.matchDate} onChange={e=>setForm(f=>({...f,matchDate:e.target.value}))} className="w-full h-10 px-3 rounded-xl border border-border bg-input text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"/>
              </div>
              <div className="space-y-1.5 col-span-2">
                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Stage</label>
                <select value={form.stage} onChange={e=>setForm(f=>({...f,stage:e.target.value}))}
                  className="w-full h-10 px-3 rounded-xl border border-border bg-input text-sm focus:outline-none focus:ring-2 focus:ring-primary/30">
                  <option value="">League stage (points table)</option>
                  {MATCH_STAGES.map(s=><option key={s} value={s}>{MATCH_STAGE_LABEL[s]}</option>)}
                </select>
                {form.stage === 'final' && <p className="text-xs text-amber-600 dark:text-amber-400">The winner of the final is crowned champion on your Tournament Hub.</p>}
              </div>
            </div>
            <button type="submit" disabled={adding} className="btn-premium w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl font-semibold text-sm">
              <Plus className="w-4 h-4"/>Add Match
            </button>
          </form>
        </div>
      )}
      <ConfirmDialog
        open={matchToDelete !== null}
        title="Delete this match?"
        description={matchToDelete
          ? `${teamById[matchToDelete.team1Id]?.name ?? 'Team 1'} vs ${teamById[matchToDelete.team2Id]?.name ?? 'Team 2'} will be deleted, including its scorecard, ball-by-ball history and player statistics. Standings and awards will be recalculated. This cannot be undone.`
          : undefined}
        confirmLabel="Delete match"
        pendingLabel="Deleting…"
        onConfirm={() => { if (matchToDelete) return handleDelete(matchToDelete.id); }}
        onClose={() => setMatchToDelete(null)}
      />
    </div>
  );
}
