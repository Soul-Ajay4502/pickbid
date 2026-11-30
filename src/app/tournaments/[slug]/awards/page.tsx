import Link from 'next/link';
import { Award, Crown } from 'lucide-react';
import { tournamentTitle } from '@/lib/tournament';
import {
  hubMetadata,
  loadTournamentStats,
  playersById,
  requireTournament,
  tournamentPageMetadata,
} from '@/lib/tournamentHub';
import type { HubTeam } from '@/lib/types';
import { ContentSection, EmptyState, HubPageHeader, LeaderList, TeamDot, matchHref, matchKicker } from '@/components/tournament/HubUi';
import { AwardTile, ChampionBanner } from '@/components/tournament/HubBlocks';

type Params = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Params) {
  const { slug } = await params;
  return tournamentPageMetadata(slug, 'awards', (hub) => {
    const name = tournamentTitle(hub.league);
    return hubMetadata(hub, {
      title: `${name} Awards`,
      description: hub.champion
        ? `${hub.champion.name} won ${name}${hub.runnerUp ? `, beating ${hub.runnerUp.name} in the final` : ''}. Player of the tournament, best batter, best bowler and every player of the match.`
        : `${name} awards — champions, player of the tournament, best batter, best bowler and players of the match.`,
      segments: ['awards'],
    });
  });
}

/**
 * Champions come only from a decided final. Individual awards come from the
 * scorecards: until the final is played they are labelled as the race they
 * are, not as awards — the leader on day two is not the player of the
 * tournament.
 */
export default async function AwardsPage({ params }: Params) {
  const { slug } = await params;
  const hub = await requireTournament(slug, 'awards');
  const { league } = hub;
  const name = tournamentTitle(league);
  const { stats, matchAwards } = await loadTournamentStats(league.id);
  const players = playersById(league);
  const team = (id: string): HubTeam | undefined => hub.teams.find((t) => t.id === id);
  const photo = (id: string) => players.get(id)?.photo ?? null;
  const done = hub.status === 'completed';

  const mvp = stats.mvp[0];
  const bat = [...stats.batting].filter((r) => r.runs > 0).sort((a, b) => b.runs - a.runs || a.balls - b.balls)[0];
  const bowl = [...stats.bowling].filter((r) => r.wickets > 0).sort((a, b) => b.wickets - a.wickets || a.runs - b.runs)[0];
  const field = [...stats.fielding].filter((r) => r.dismissals > 0).sort((a, b) => b.dismissals - a.dismissals)[0];
  const potm = hub.matches
    .filter((m) => m.status === 'completed')
    .map((m) => {
      const award = matchAwards[m.id]?.playerOfMatch;
      const named = award ?? (m.scoring?.playerOfMatch ? { ...m.scoring.playerOfMatch, teamId: '', detail: '' } : null);
      return named ? { match: m, award: named } : null;
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);
  const anything = hub.final || mvp || bat || bowl || potm.length > 0;

  return (
    <>
      <HubPageHeader eyebrow={name} title={done ? 'Champions & awards' : 'Awards race'}
        description={done ? undefined : 'Individual awards are decided when the tournament ends — here is who leads the race today.'} />

      {!anything ? (
        <EmptyState icon={Award} title="Awards will appear as the tournament is played.">
          The champions are crowned at the final; player awards come from matches scored ball by ball.
        </EmptyState>
      ) : (
        <>
          {hub.final ? <ChampionBanner hub={hub} /> : null}

          {(mvp || bat || bowl || field) && (
            <ContentSection id="individual" title={done ? 'Tournament awards' : 'Leading the race'} className="mt-8">
              <div className="grid gap-3 sm:grid-cols-2">
                {mvp ? <AwardTile highlight title={done ? 'Player of the tournament' : 'MVP race leader'} name={mvp.name} photo={photo(mvp.id)} team={team(mvp.teamId)} detail={`${mvp.points} impact pts · ${mvp.matches} ${mvp.matches === 1 ? 'match' : 'matches'}`} /> : null}
                {bat ? <AwardTile title={done ? 'Best batter' : 'Leading run scorer'} name={bat.name} photo={photo(bat.id)} team={team(bat.teamId)} detail={`${bat.runs} runs · SR ${bat.strikeRate ?? '—'}`} /> : null}
                {bowl ? <AwardTile title={done ? 'Best bowler' : 'Leading wicket taker'} name={bowl.name} photo={photo(bowl.id)} team={team(bowl.teamId)} detail={`${bowl.wickets} wickets · econ ${bowl.economy ?? '—'}`} /> : null}
                {field ? <AwardTile title={done ? 'Best fielder' : 'Most dismissals'} name={field.name} photo={photo(field.id)} team={team(field.teamId)} detail={`${field.dismissals} dismissals`} /> : null}
              </div>
            </ContentSection>
          )}

          {stats.mvp.length > 1 && (
            <ContentSection id="mvp" title="MVP table">
              <LeaderList title="Most valuable players" icon={Crown} unit="pts" rows={stats.mvp.slice(0, 10).map((r) => ({
                id: r.id, name: r.name, photo: photo(r.id), teamName: team(r.teamId)?.name, teamColor: team(r.teamId)?.colorHex,
                value: String(r.points), detail: `bat ${r.batting} · bowl ${r.bowling} · field ${r.fielding}`,
              }))} />
            </ContentSection>
          )}

          {potm.length > 0 && (
            <ContentSection id="potm" title="Player of the match">
              <ol className="divide-y divide-border/60 rounded-2xl border border-border bg-card">
                {potm.map(({ match, award }) => {
                  const t = award.teamId ? team(award.teamId) : undefined;
                  const visible = hub.sections.includes('results') || hub.sections.includes('fixtures');
                  const body = (
                    <>
                      <span className="w-full text-[10px] font-black uppercase tracking-[0.12em] text-muted-foreground sm:w-44 sm:shrink-0">
                        {matchKicker(match)}
                        <span className="block font-semibold normal-case tracking-normal">{match.team1Name} v {match.team2Name}</span>
                      </span>
                      <span className="flex min-w-0 flex-1 items-center gap-2">
                        {t ? <TeamDot color={t.colorHex} /> : null}
                        <span className="truncate font-bold">{award.name}</span>
                      </span>
                      {award.detail ? <span className="text-xs text-muted-foreground">{award.detail}</span> : null}
                    </>
                  );
                  return (
                    <li key={match.id}>
                      {visible ? (
                        <Link href={matchHref(league.slug, match)} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 text-sm hover:bg-muted/40">{body}</Link>
                      ) : (
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 text-sm">{body}</div>
                      )}
                    </li>
                  );
                })}
              </ol>
            </ContentSection>
          )}
        </>
      )}
    </>
  );
}
