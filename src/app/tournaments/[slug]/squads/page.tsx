import Link from 'next/link';
import { Users } from 'lucide-react';
import { formatINR } from '@/lib/utils';
import { tournamentPath, tournamentTitle } from '@/lib/tournament';
import {
  hubMetadata,
  loadTournamentStats,
  requireTournament,
  tournamentPageMetadata,
} from '@/lib/tournamentHub';
import { ContentSection, EmptyState, HubPageHeader, PlayerAvatar, SquadRow, TeamCrest } from '@/components/tournament/HubUi';

type Params = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Params) {
  const { slug } = await params;
  return tournamentPageMetadata(slug, 'squads', (hub) => {
    const name = tournamentTitle(hub.league);
    return hubMetadata(hub, {
      title: `${name} Squads`,
      description: `Every ${name} squad — players, roles${hub.league.soldPlayers.length > 0 ? ' and auction prices' : ''} for all ${hub.teams.length} teams.`,
      segments: ['squads'],
      empty: !hub.teams.some((t) => t.players.length > 0),
    });
  });
}

export default async function SquadsPage({ params }: Params) {
  const { slug: param } = await params;
  const hub = await requireTournament(param, 'squads');
  const { league } = hub;
  const slug = league.slug;
  const name = tournamentTitle(league);
  const stats = hub.matches.some((m) => m.scoring) ? await loadTournamentStats(league.id) : null;
  const runs = new Map((stats?.stats.batting ?? []).filter((r) => r.innings > 0).map((r) => [r.id, r.runs]));
  const wkts = new Map((stats?.stats.bowling ?? []).filter((r) => r.balls > 0).map((r) => [r.id, r.wickets]));
  const statLine = (id: string) => [
    runs.has(id) ? `${runs.get(id)} runs` : '',
    wkts.has(id) ? `${wkts.get(id)} wkts` : '',
  ].filter(Boolean).join(' · ') || null;
  const teamLinks = hub.sections.includes('teams');
  const anyPlayers = hub.teams.some((t) => t.players.length > 0);

  return (
    <>
      <HubPageHeader eyebrow={name} title="Squads" description={anyPlayers ? 'Every team, every player — with what they went for at the auction.' : undefined}>
        {hub.teams.length > 1 && anyPlayers && (
          <nav aria-label="Jump to a team" className="mt-4 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
            {hub.teams.map((t) => (
              <a key={t.id} href={`#${t.slug}`} className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-xs font-semibold hover:border-primary/40">
                <span className="h-2 w-2 rounded-full" style={{ background: t.colorHex }} />{t.name}
              </a>
            ))}
          </nav>
        )}
      </HubPageHeader>

      {!anyPlayers ? (
        <EmptyState icon={Users} title={hub.teams.length === 0 ? 'Teams will appear here once they are added.' : 'Squads are built at the auction.'}>
          {hub.teams.length > 0 ? 'Every team’s players will be listed here as soon as they are bought.' : null}
        </EmptyState>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {hub.teams.map((team) => (
            <section key={team.id} id={team.slug} aria-labelledby={`${team.slug}-name`} className="scroll-mt-32 overflow-hidden rounded-2xl border border-border bg-card">
              <header className="flex items-center gap-3 border-b border-border px-4 py-3.5"
                style={{
                  background: `linear-gradient(to right, color-mix(in srgb, ${team.colorHex} 22%, transparent), transparent 70%)`,
                  boxShadow: `inset 4px 0 0 ${team.colorHex}`,
                }}>
                <TeamCrest name={team.name} color={team.colorHex} logoUrl={team.logoUrl} size={44} />
                <div className="min-w-0 flex-1">
                  <h2 id={`${team.slug}-name`} className="tm-display truncate text-2xl uppercase">
                    {teamLinks ? <Link href={tournamentPath(slug, 'teams', team.slug)} className="hover:text-primary">{team.name}</Link> : team.name}
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    {team.players.length} {team.players.length === 1 ? 'player' : 'players'}
                    {team.spent > 0 ? ` · ${formatINR(team.spent)} spent` : ''}
                  </p>
                </div>
              </header>
              {team.players.length > 0 ? (
                <ul className="divide-y divide-border/60 px-4">
                  {team.players.map((p) => (
                    <SquadRow key={p.id} name={p.name} photo={p.photo} role={p.role} price={p.soldPrice} isIcon={p.isIcon} preAssignedRole={p.preAssignedRole} extra={statLine(p.id)} />
                  ))}
                </ul>
              ) : (
                <p className="px-4 py-6 text-center text-sm text-muted-foreground">No players bought yet.</p>
              )}
              {team.officials.length > 0 && (
                <p className="border-t border-border px-4 py-3 text-xs text-muted-foreground">
                  {team.officials.map((o, i) => (
                    <span key={o.id}>{i > 0 ? ' · ' : ''}{o.role ? `${o.role}: ` : ''}<span className="font-semibold text-foreground">{o.name}</span></span>
                  ))}
                </p>
              )}
            </section>
          ))}
        </div>
      )}

      {league.availablePlayers.length > 0 && (
        <ContentSection id="pool" title={`Player pool · ${league.availablePlayers.length} yet to be auctioned`} className="mt-10">
          <ul className="grid gap-x-6 gap-y-1 rounded-2xl border border-border bg-card p-4 sm:grid-cols-2 lg:grid-cols-3">
            {league.availablePlayers.map((p) => (
              <li key={p.id} className="flex items-center gap-2.5 py-1.5">
                <PlayerAvatar name={p.name} photo={p.photo} size={30} />
                <span className="min-w-0 truncate text-sm"><span className="font-semibold">{p.name}</span><span className="text-muted-foreground"> · {p.role}</span></span>
              </li>
            ))}
          </ul>
        </ContentSection>
      )}
    </>
  );
}
