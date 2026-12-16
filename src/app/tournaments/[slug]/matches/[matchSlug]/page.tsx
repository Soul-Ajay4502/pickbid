import { notFound, redirect } from 'next/navigation';
import { MapPin } from 'lucide-react';
import { getMatchCentre } from '@/lib/store';
import { tournamentPath, tournamentTitle } from '@/lib/tournament';
import { hubMetadata, requireTournament, tournamentPageMetadata } from '@/lib/tournamentHub';
import type { HubMatch, TournamentHub } from '@/lib/types';
import MatchCentreView from '@/components/scoring/MatchCentreView';
import { matchKicker } from '@/components/tournament/HubUi';

type Params = { params: Promise<{ slug: string; matchSlug: string }> };

export async function generateStaticParams(): Promise<{ matchSlug: string }[]> {
  return [];
}

/** Match pages belong to Fixtures and Results; with both switched off there are none. */
function matchesVisible(hub: TournamentHub): boolean {
  return hub.sections.includes('fixtures') || hub.sections.includes('results');
}

function findMatch(hub: TournamentHub, param: string): HubMatch | undefined {
  return hub.matches.find((m) => m.slug === param.toLowerCase());
}

function headline(m: HubMatch): string {
  if (m.status === 'live') return m.scoring?.statusText || 'Live now';
  if (m.status === 'completed') return m.scoring?.resultText || (m.winnerTeamName ? `${m.winnerTeamName} won` : 'Result');
  return m.matchDate ? `Fixture on ${m.matchDate}` : 'Fixture';
}

export async function generateMetadata({ params }: Params) {
  const { slug, matchSlug } = await params;
  return tournamentPageMetadata(slug, null, (hub) => {
    const match = matchesVisible(hub) ? findMatch(hub, matchSlug) : undefined;
    if (!match) return { robots: { index: false, follow: false } };
    const name = tournamentTitle(hub.league);
    const title = `${match.team1Name} vs ${match.team2Name} — ${match.status === 'live' ? 'Live score' : match.status === 'completed' ? 'Scorecard' : 'Preview'} · ${name}`;
    return hubMetadata(hub, {
      title,
      description: `${matchKicker(match)} of ${name}: ${match.team1Name} vs ${match.team2Name}. ${headline(match)}.`,
      segments: ['matches', match.slug],
    });
  });
}

/**
 * One match inside the hub: the same live match centre as
 * `/leagues/[id]/matches/[matchId]` — server-rendered with the score in it,
 * then polling the edge-cached score feed while the match is on — framed by
 * the tournament's navigation instead of the league's.
 */
export default async function TournamentMatchPage({ params }: Params) {
  const { slug, matchSlug } = await params;
  const hub = await requireTournament(slug);
  if (!matchesVisible(hub)) notFound();
  const match = findMatch(hub, matchSlug);
  if (!match) {
    const other = hub.matches.find((m) => m.id === matchSlug || m.stageSlug === matchSlug.toLowerCase());
    if (other) redirect(tournamentPath(hub.league.slug, 'matches', other.slug));
    notFound();
  }
  const centre = await getMatchCentre(hub.league.id, match.id);
  if (!centre) notFound();
  // Back to where this match is listed: Results once it's played, else Fixtures
  const back = match.status === 'completed' && hub.sections.includes('results') ? 'results'
    : hub.sections.includes('fixtures') ? 'fixtures' : 'results';

  return (
    <>
      <p className="mx-auto -mb-2 mt-6 flex max-w-3xl flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-black uppercase tracking-[0.14em] text-muted-foreground">
        <span className={match.stage === 'final' ? 'text-amber-600 dark:text-amber-400' : 'text-primary'}>{matchKicker(match)}</span>
        {hub.league.venue ? <span className="inline-flex items-center gap-1 normal-case tracking-normal font-semibold"><MapPin className="h-3.5 w-3.5" />{hub.league.venue}</span> : null}
      </p>
      <h1 className="sr-only">{match.team1Name} vs {match.team2Name} — {tournamentTitle(hub.league)}</h1>
      <MatchCentreView
        leagueId={hub.league.id}
        initial={centre}
        embedded
        back={{ href: tournamentPath(hub.league.slug, back), label: back === 'results' ? 'All results' : 'All fixtures' }}
      />
    </>
  );
}
