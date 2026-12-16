import { notFound, redirect } from 'next/navigation';
import { CalendarDays, Flame, Target, Users } from 'lucide-react';
import PlayerCard from '@/components/PlayerCard';
import { formatINR } from '@/lib/utils';
import { formatNrr } from '@/lib/standings';
import { tournamentPath, tournamentTitle } from '@/lib/tournament';
import {
  hubMetadata,
  loadTournamentStats,
  requireTournament,
  tournamentPageMetadata,
} from '@/lib/tournamentHub';
import type { HubTeam, Player, PublicPlayer, TournamentHub } from '@/lib/types';
import { ContentSection, EmptyState, LeaderList, MatchCard, TeamCrest, type LeaderRow } from '@/components/tournament/HubUi';

type Params = { params: Promise<{ slug: string; teamSlug: string }> };

export async function generateStaticParams(): Promise<{ teamSlug: string }[]> {
  return [];
}

function findTeam(hub: TournamentHub, param: string): HubTeam | undefined {
  return hub.teams.find((t) => t.slug === param.toLowerCase());
}

export async function generateMetadata({ params }: Params) {
  const { slug, teamSlug } = await params;
  return tournamentPageMetadata(slug, 'teams', (hub) => {
    const team = findTeam(hub, teamSlug);
    if (!team) return { robots: { index: false, follow: false } };
    const name = tournamentTitle(hub.league);
    return hubMetadata(hub, {
      title: `${team.name} — ${name} squad`,
      description: `${team.name} at ${name}: the full squad${team.spent > 0 ? ', auction prices' : ''}${team.standing ? ', results and points' : ''}.`,
      segments: ['teams', team.slug],
    });
  });
}

/** `PlayerCard` takes the internal card shape; build it from the public one, with nothing private to fill. */
function toCard(p: PublicPlayer, team: HubTeam, leagueId: string): Player {
  return {
    id: p.id,
    leagueId,
    name: p.name,
    photo: p.photo,
    battingType: p.battingType,
    bowlingType: p.bowlingType,
    role: p.role,
    isWicketKeeper: p.isWicketKeeper,
    creatorTokenHash: '',
    createdAt: p.createdAt,
    teamId: team.id,
    soldPrice: p.soldPrice,
    isIcon: p.isIcon,
    iconOfTeam: p.isIcon ? { id: team.id, name: team.name, colorHex: team.colorHex } : null,
    statsMatches: p.statsMatches,
    statsRuns: p.statsRuns,
    statsWickets: p.statsWickets,
    statsAverage: p.statsAverage,
    statsSR: p.statsSR,
  };
}

// `PlayerCard`'s own size, duplicated rather than imported: a constant from a
// client module arrives in a server component as a reference, not a number.
const CARD_W = 340;
const CARD_H = 481;

export default async function TeamPage({ params }: Params) {
  const { slug, teamSlug } = await params;
  const hub = await requireTournament(slug, 'teams');
  const team = findTeam(hub, teamSlug);
  if (!team) {
    // A team id still finds its page — e.g. a link made before slugs existed
    const byId = hub.teams.find((t) => t.id === teamSlug);
    if (byId) redirect(tournamentPath(hub.league.slug, 'teams', byId.slug));
    notFound();
  }
  const { league } = hub;
  const name = tournamentTitle(league);
  const stats = hub.matches.some((m) => m.scoring) ? await loadTournamentStats(league.id) : null;
  const batting = new Map((stats?.stats.batting ?? []).map((r) => [r.id, r]));
  const bowling = new Map((stats?.stats.bowling ?? []).map((r) => [r.id, r]));
  const matches = hub.matches.filter((m) => m.team1Id === team.id || m.team2Id === team.id);
  const showMatches = hub.sections.includes('fixtures') || hub.sections.includes('results');
  const s = team.standing;

  const teamRows = (rows: LeaderRow[]) => rows.slice(0, 3);
  const photoOf = new Map(team.players.map((p) => [p.id, p.photo]));
  const runs = teamRows([...batting.values()].filter((r) => r.teamId === team.id && r.runs > 0)
    .sort((a, b) => b.runs - a.runs)
    .map((r) => ({ id: r.id, name: r.name, photo: photoOf.get(r.id), value: String(r.runs), detail: `${r.innings} inns · HS ${r.highest}${r.highestNotOut ? '*' : ''}` })));
  const wkts = teamRows([...bowling.values()].filter((r) => r.teamId === team.id && r.wickets > 0)
    .sort((a, b) => b.wickets - a.wickets || a.runs - b.runs)
    .map((r) => ({ id: r.id, name: r.name, photo: photoOf.get(r.id), value: String(r.wickets), detail: r.best ? `Best ${r.best.wickets}/${r.best.runs}` : undefined })));

  return (
    <>
      <header className="relative mt-4 overflow-hidden rounded-3xl border border-border bg-card px-5 py-6 sm:mt-6 sm:px-8 sm:py-8 animate-rise-in">
        <div className="absolute inset-0 opacity-25" style={{ background: `radial-gradient(circle at 0% 0%, ${team.colorHex}, transparent 55%)` }} />
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center">
          <TeamCrest name={team.name} color={team.colorHex} size={76} className="rounded-2xl" />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-primary">{name}</p>
            <h1 className="mt-1 text-3xl font-black tracking-tight sm:text-4xl wrap-break-word">{team.name}</h1>
            {team.officials.length > 0 && (
              <p className="mt-2 text-sm text-muted-foreground">
                {team.officials.map((o, i) => (
                  <span key={o.id}>{i > 0 ? ' · ' : ''}{o.role ? `${o.role}: ` : ''}<span className="font-semibold text-foreground">{o.name}</span></span>
                ))}
              </p>
            )}
          </div>
        </div>
        <dl className="relative mt-6 grid grid-cols-3 gap-2 sm:grid-cols-6">
          {[
            ['Players', String(team.players.length)],
            ...(team.spent > 0 ? [['Spent', formatINR(team.spent)]] : []),
            ...(team.spent > 0 && team.budget > 0 ? [['Purse left', formatINR(Math.max(0, team.budget - team.spent))]] : []),
            ...(s ? [['Position', `#${s.position}`], ['W–L', `${s.won}–${s.lost}${s.tied ? `–${s.tied}` : ''}`], ['Points', String(s.points)]] : []),
            ...(s && s.nrr !== null ? [['NRR', formatNrr(s.nrr)]] : []),
          ].map(([label, value]) => (
            <div key={label} className="rounded-xl border border-border/70 bg-background/60 px-3 py-2">
              <dt className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">{label}</dt>
              <dd className="text-base font-black tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
      </header>

      <ContentSection id="squad" title="Squad" className="mt-8">
        {team.players.length > 0 ? (
          <ul className="grid grid-cols-2 justify-items-center gap-x-3 gap-y-5 [--card:0.44] min-[400px]:[--card:0.5] sm:grid-cols-3 sm:[--card:0.53] lg:grid-cols-4 lg:[--card:0.7]">
            {team.players.map((p) => {
              const bat = batting.get(p.id);
              const bowl = bowling.get(p.id);
              const line = [
                bat && bat.innings > 0 ? `${bat.runs} runs` : '',
                bowl && bowl.balls > 0 ? `${bowl.wickets} wkts` : '',
              ].filter(Boolean).join(' · ');
              return (
                <li key={p.id} className="flex flex-col items-center">
                  <div style={{ width: `calc(${CARD_W}px * var(--card))`, height: `calc(${CARD_H}px * var(--card))` }}>
                    <div style={{ width: CARD_W, height: CARD_H, transform: 'scale(var(--card))', transformOrigin: 'top left' }}>
                      <PlayerCard player={toCard(p, team, league.id)} templateId={league.templateId} cardStyle={league.cardStyle} leagueName={league.name} conductedBy={league.conductedBy} logoUrl={league.logoUrl} />
                    </div>
                  </div>
                  <p className="mt-2 text-center text-xs">
                    {p.soldPrice ? <span className="font-black tabular-nums text-primary">{formatINR(p.soldPrice)}</span>
                      : p.isIcon ? <span className="font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">Icon player</span> : null}
                    {line ? <span className="block text-muted-foreground">{line}</span> : null}
                  </p>
                </li>
              );
            })}
          </ul>
        ) : (
          <EmptyState icon={Users} title="No players yet">The squad fills up at the auction.</EmptyState>
        )}
      </ContentSection>

      {(runs.length > 0 || wkts.length > 0) && (
        <ContentSection id="team-stats" title="Team leaders">
          <div className="grid gap-3 md:grid-cols-2">
            <LeaderList title="Most runs" icon={Flame} rows={runs} />
            <LeaderList title="Most wickets" icon={Target} rows={wkts} />
          </div>
        </ContentSection>
      )}

      {showMatches && (
        <ContentSection id="matches" title="Matches">
          {matches.length > 0 ? (
            <div className="grid gap-3 md:grid-cols-2">
              {matches.map((m) => <MatchCard key={m.id} slug={league.slug} match={m} venue={league.venue} />)}
            </div>
          ) : (
            <EmptyState icon={CalendarDays} title="Fixtures haven't been published yet." />
          )}
        </ContentSection>
      )}
    </>
  );
}
