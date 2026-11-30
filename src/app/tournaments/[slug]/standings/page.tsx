import { ListOrdered } from 'lucide-react';
import { tournamentTitle } from '@/lib/tournament';
import { hubMetadata, requireTournament, tournamentPageMetadata } from '@/lib/tournamentHub';
import { EmptyState, HubPageHeader, StandingsTable } from '@/components/tournament/HubUi';
import { ChampionBanner } from '@/components/tournament/HubBlocks';

type Params = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Params) {
  const { slug } = await params;
  return tournamentPageMetadata(slug, 'standings', (hub) => {
    const name = tournamentTitle(hub.league);
    const leader = hub.teams.find((t) => t.standing?.position === 1);
    return hubMetadata(hub, {
      title: `${name} Points Table`,
      description: leader?.standing
        ? `${name} standings — ${leader.name} lead with ${leader.standing.points} points from ${leader.standing.played} matches. Wins, losses, points and net run rate for every team.`
        : `${name} standings — wins, losses, points and net run rate for every team.`,
      segments: ['standings'],
      empty: !hub.teams.some((t) => t.standing),
    });
  });
}

export default async function StandingsPage({ params }: Params) {
  const { slug } = await params;
  const hub = await requireTournament(slug, 'standings');
  const { league } = hub;
  const name = tournamentTitle(league);
  const hasTable = hub.teams.some((t) => t.standing);
  const hasNrr = hub.teams.some((t) => t.standing?.nrr !== null && t.standing?.nrr !== undefined);
  const knockouts = hub.matches.some((m) => m.stage);

  return (
    <>
      <HubPageHeader eyebrow={name} title="Points table" />
      {hub.final ? <div className="mb-6"><ChampionBanner hub={hub} /></div> : null}
      {hasTable ? (
        <>
          <StandingsTable slug={league.slug} teams={hub.teams} matches={hub.matches} caption={`${league.name} points table`} />
          <div className="mt-4 rounded-2xl border border-border bg-card/60 p-4 text-xs leading-relaxed text-muted-foreground">
            <p className="font-semibold text-foreground">How the table works</p>
            <p className="mt-1">
              A win earns 2 points and a tie or no result 1 point each. Teams level on points are separated by
              {hasNrr ? ' net run rate, then by wins. Net run rate counts matches scored ball by ball, with a side bowled out charged its full overs.' : ' net run rate (from matches scored ball by ball), then by wins.'}
              {knockouts ? ' Knockout matches — semi-finals, the final and the like — are not part of the table.' : ''}
            </p>
            <p className="mt-2">P played · W won · L lost · T tied or no result · NRR net run rate · Pts points{' '}<span className="hidden sm:inline">· Form: last five results, latest on the right</span></p>
          </div>
        </>
      ) : (
        <EmptyState icon={ListOrdered} title="The table fills in once results come in.">
          {hub.teams.length > 0 ? `${hub.teams.length} teams are set. Standings appear after the first match is played.` : 'Teams will appear here once they are added.'}
        </EmptyState>
      )}
    </>
  );
}
