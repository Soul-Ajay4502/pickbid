import { ShieldCheck } from 'lucide-react';
import { tournamentTitle } from '@/lib/tournament';
import { hubMetadata, requireTournament, tournamentPageMetadata } from '@/lib/tournamentHub';
import { EmptyState, HubPageHeader } from '@/components/tournament/HubUi';
import { TeamsGrid } from '@/components/tournament/HubBlocks';

type Params = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Params) {
  const { slug } = await params;
  return tournamentPageMetadata(slug, 'teams', (hub) => {
    const name = tournamentTitle(hub.league);
    return hubMetadata(hub, {
      title: `${name} Teams`,
      description: `${hub.teams.length > 0 ? `All ${hub.teams.length}` : 'The'} teams in ${name} — squads, owners, auction spending and points.`,
      segments: ['teams'],
      empty: hub.teams.length === 0,
    });
  });
}

export default async function TeamsPage({ params }: Params) {
  const { slug } = await params;
  const hub = await requireTournament(slug, 'teams');
  const name = tournamentTitle(hub.league);
  return (
    <>
      <HubPageHeader
        eyebrow={name}
        title="Teams"
        description={hub.teams.length > 0 ? `${hub.teams.length} ${hub.teams.length === 1 ? 'team' : 'teams'} competing for the ${name} title.` : undefined}
      />
      {hub.teams.length > 0 ? (
        <TeamsGrid hub={hub} />
      ) : (
        <EmptyState icon={ShieldCheck} title="Teams will appear here once they are added." />
      )}
    </>
  );
}
