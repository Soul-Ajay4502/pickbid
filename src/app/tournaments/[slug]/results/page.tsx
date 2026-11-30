import { Trophy } from 'lucide-react';
import { tournamentTitle } from '@/lib/tournament';
import { hubMetadata, loadTournamentStats, requireTournament, tournamentPageMetadata } from '@/lib/tournamentHub';
import { EmptyState, HubPageHeader, MatchCard } from '@/components/tournament/HubUi';
import { ChampionBanner } from '@/components/tournament/HubBlocks';

type Params = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Params) {
  const { slug } = await params;
  return tournamentPageMetadata(slug, 'results', (hub) => {
    const name = tournamentTitle(hub.league);
    const played = hub.matches.filter((m) => m.status === 'completed').length;
    return hubMetadata(hub, {
      title: `${name} Results`,
      description: played > 0
        ? `Every ${name} result so far — ${played} ${played === 1 ? 'match' : 'matches'} with scores, winners and players of the match.`
        : `${name} match results, scores and players of the match.`,
      segments: ['results'],
      empty: played === 0,
    });
  });
}

/**
 * The tournament's history, match by match in the order they were played —
 * Match 01 first, the final last. Each links to its scorecard.
 */
export default async function ResultsPage({ params }: Params) {
  const { slug } = await params;
  const hub = await requireTournament(slug, 'results');
  const { league } = hub;
  const name = tournamentTitle(league);
  const results = hub.matches.filter((m) => m.status === 'completed');
  const stats = results.some((m) => m.scoring) ? await loadTournamentStats(league.id) : null;

  return (
    <>
      <HubPageHeader
        eyebrow={name}
        title="Results"
        description={results.length > 0 ? `${results.length} ${results.length === 1 ? 'match' : 'matches'} played, in order.` : undefined}
      />
      {hub.final ? <div className="mb-6"><ChampionBanner hub={hub} /></div> : null}
      {results.length > 0 ? (
        <ol className="grid gap-3 md:grid-cols-2">
          {results.map((m) => (
            <li key={m.id}>
              <MatchCard slug={league.slug} match={m}
                potm={stats?.matchAwards[m.id]?.playerOfMatch?.name ?? m.scoring?.playerOfMatch?.name ?? null} />
            </li>
          ))}
        </ol>
      ) : (
        <EmptyState icon={Trophy} title="Results will appear once matches are completed." />
      )}
    </>
  );
}
