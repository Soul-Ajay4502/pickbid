import { CalendarDays } from 'lucide-react';
import { formatFixtureDay, tournamentTitle } from '@/lib/tournament';
import { hubMetadata, loadTournamentStats, requireTournament, tournamentPageMetadata } from '@/lib/tournamentHub';
import type { HubMatch } from '@/lib/types';
import { ContentSection, EmptyState, HubPageHeader, MatchCard } from '@/components/tournament/HubUi';

type Params = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Params) {
  const { slug } = await params;
  return tournamentPageMetadata(slug, 'fixtures', (hub) => {
    const name = tournamentTitle(hub.league);
    return hubMetadata(hub, {
      title: `${name} Fixtures`,
      description: hub.matches.length > 0
        ? `The full ${name} schedule — ${hub.matches.length} matches with dates${hub.league.venue ? `, at ${hub.league.venue}` : ''}, live scores and results.`
        : `The ${name} match schedule, live scores and results.`,
      segments: ['fixtures'],
      empty: hub.matches.length === 0,
    });
  });
}

/** Matches grouped by day in fixture order, undated ones last. */
function byDay(matches: readonly HubMatch[]): { key: string; label: string; matches: HubMatch[] }[] {
  const groups: { key: string; label: string; matches: HubMatch[] }[] = [];
  for (const m of matches) {
    const key = m.matchDate ?? 'tba';
    let group = groups.find((g) => g.key === key);
    if (!group) {
      group = { key, label: m.matchDate ? formatFixtureDay(m.matchDate) : 'Date to be announced', matches: [] };
      groups.push(group);
    }
    group.matches.push(m);
  }
  return groups;
}

export default async function FixturesPage({ params }: Params) {
  const { slug } = await params;
  const hub = await requireTournament(slug, 'fixtures');
  const { league } = hub;
  const name = tournamentTitle(league);
  const stats = hub.matches.some((m) => m.status === 'completed' && m.scoring) ? await loadTournamentStats(league.id) : null;
  const live = hub.matches.filter((m) => m.status === 'live');
  const rest = hub.matches.filter((m) => m.status !== 'live');
  const upcomingCount = hub.matches.filter((m) => m.status === 'upcoming').length;

  return (
    <>
      <HubPageHeader
        eyebrow={name}
        title="Fixtures"
        description={hub.matches.length > 0
          ? `${hub.matches.length} ${hub.matches.length === 1 ? 'match' : 'matches'}${upcomingCount > 0 && upcomingCount < hub.matches.length ? ` · ${upcomingCount} still to play` : ''}${league.venue ? ` · ${league.venue}` : ''}`
          : undefined}
      />
      {hub.matches.length === 0 ? (
        <EmptyState icon={CalendarDays} title="Fixtures haven't been published yet.">
          The schedule will appear here as soon as the organizers add it.
        </EmptyState>
      ) : (
        <div className="space-y-8">
          {live.length > 0 && (
            <ContentSection id="live" title="Live now">
              <div className="grid gap-3 md:grid-cols-2">
                {live.map((m) => <MatchCard key={m.id} slug={league.slug} match={m} venue={league.venue} />)}
              </div>
            </ContentSection>
          )}
          {byDay(rest).map((g) => (
            <ContentSection key={g.key} id={`day-${g.key}`} title={g.label}>
              <div className="grid gap-3 md:grid-cols-2">
                {g.matches.map((m) => (
                  <MatchCard key={m.id} slug={league.slug} match={m} venue={league.venue}
                    potm={stats?.matchAwards[m.id]?.playerOfMatch?.name ?? m.scoring?.playerOfMatch?.name ?? null} />
                ))}
              </div>
            </ContentSection>
          ))}
        </div>
      )}
    </>
  );
}
