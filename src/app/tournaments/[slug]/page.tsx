import type { ReactNode } from 'react';
import Link from 'next/link';
import { CalendarClock, Gavel, IndianRupee, ShieldCheck, Swords, UserPlus, Users } from 'lucide-react';
import { formatINR } from '@/lib/utils';
import {
  formatAuctionTime,
  formatDateRange,
  tournamentPath,
  tournamentTitle,
  tournamentUrl,
} from '@/lib/tournament';
import {
  hubMetadata,
  loadTournamentStats,
  overviewDescription,
  playersById,
  requireTournament,
  tournamentPageMetadata,
} from '@/lib/tournamentHub';
import type { HubSection, TournamentHub, TournamentStatus } from '@/lib/types';
import { HubHero, type HeroAction } from '@/components/tournament/HubChrome';
import { ContentSection, EmptyState, MatchCard, MetricTile, StandingsTable } from '@/components/tournament/HubUi';
import {
  AboutTournament,
  AuctionHighlights,
  AwardTile,
  ChampionBanner,
  StatLeaders,
  TeamsGrid,
} from '@/components/tournament/HubBlocks';
import Countdown from '@/components/tournament/Countdown';
import LiveAuctionPanel from '@/components/tournament/LiveAuctionPanel';

type Params = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Params) {
  const { slug } = await params;
  return tournamentPageMetadata(slug, null, (hub) => {
    const name = tournamentTitle(hub.league);
    const title = name.toLowerCase().includes(hub.league.name.toLowerCase()) ? name : `${name} — ${hub.league.name}`;
    return hubMetadata(hub, { title, description: overviewDescription(hub) });
  });
}

/**
 * What the overview leads with at each point in the tournament's life. Blocks
 * a tournament has nothing for (or whose section is switched off) simply drop
 * out, so the order is a priority, not a promise.
 */
type Block =
  | 'countdown' | 'register' | 'liveAuction' | 'liveMatches' | 'champion' | 'awards'
  | 'auction' | 'fixtures' | 'results' | 'standings' | 'leaders' | 'teams' | 'about';

const PRIORITY: Record<TournamentStatus, Block[]> = {
  upcoming:              ['countdown', 'register', 'about', 'teams', 'fixtures'],
  'auction-live':        ['liveAuction', 'auction', 'teams', 'about'],
  'auction-in-progress': ['auction', 'teams', 'fixtures', 'about'],
  'auction-completed':   ['auction', 'teams', 'fixtures', 'about'],
  live:                  ['liveMatches', 'fixtures', 'standings', 'results', 'leaders', 'auction', 'about'],
  completed:             ['champion', 'awards', 'standings', 'results', 'leaders', 'auction', 'about'],
};

function heroActions(hub: TournamentHub): HeroAction[] {
  const slug = hub.league.slug;
  const on = (s: HubSection) => hub.sections.includes(s);
  const at = (...segments: string[]) => tournamentPath(slug, ...segments);
  const live = hub.matches.find((m) => m.status === 'live');
  const actions: (HeroAction | false | null | undefined)[] = (() => {
    switch (hub.status) {
      case 'upcoming':
        return [
          !hub.league.registrationClosed && { href: `/leagues/${hub.league.id}/register`, label: 'Register to play', primary: true },
          on('teams') && hub.teams.length > 0 && { href: at('teams'), label: 'Teams' },
          on('fixtures') && hub.matches.length > 0 && { href: at('fixtures'), label: 'Fixtures' },
        ];
      case 'auction-live':
        return [
          { href: on('auction') ? at('auction') : `/leagues/${hub.league.id}/watch`, label: 'Watch the live auction', primary: true },
          on('teams') && { href: at('teams'), label: 'Teams' },
        ];
      case 'auction-in-progress':
      case 'auction-completed':
        return [
          on('auction') && { href: at('auction'), label: 'Auction results', primary: true },
          on('squads') && { href: at('squads'), label: 'Squads' },
          on('fixtures') && hub.matches.length > 0 && { href: at('fixtures'), label: 'Fixtures' },
        ];
      case 'live':
        return [
          live && (on('fixtures') || on('results')) && { href: at('matches', live.slug), label: 'Watch live score', primary: true },
          on('fixtures') && { href: at('fixtures'), label: 'Fixtures', primary: !live },
          on('standings') && { href: at('standings'), label: 'Standings' },
        ];
      case 'completed':
        return [
          on('awards') && { href: at('awards'), label: 'Champions & awards', primary: true },
          on('results') && { href: at('results'), label: 'Results' },
          on('standings') && { href: at('standings'), label: 'Standings' },
        ];
    }
  })();
  return actions.filter((a): a is HeroAction => !!a).slice(0, 3);
}

export default async function TournamentOverview({ params }: Params) {
  const { slug: param } = await params;
  const hub = await requireTournament(param);
  const { league } = hub;
  const slug = league.slug;
  const on = (s: HubSection) => hub.sections.includes(s);
  const wantsStats = (hub.status === 'live' || hub.status === 'completed') && (on('statistics') || on('awards'));
  const stats = wantsStats ? await loadTournamentStats(league.id) : null;
  const players = playersById(league);

  const liveMatches = hub.matches.filter((m) => m.status === 'live');
  const upcoming = hub.matches.filter((m) => m.status === 'upcoming');
  const completed = hub.matches.filter((m) => m.status === 'completed');
  const potmName = (matchId: string) =>
    stats?.matchAwards[matchId]?.playerOfMatch?.name ?? hub.matches.find((m) => m.id === matchId)?.scoring?.playerOfMatch?.name ?? null;

  // The countdown (only ever shown while the tournament is upcoming) runs to
  // the auction when one is scheduled — nothing can be played before it —
  // else to the first day of play, midnight India time. Whether that moment
  // has passed is the browser's call: this page is cached, its clock isn't.
  const auctionAhead = league.auctionAt;
  const startAhead = !auctionAhead && league.startDate ? `${league.startDate}T00:00:00+05:30` : null;

  const blocks: Record<Block, ReactNode> = {
    countdown: auctionAhead || startAhead ? (
      <div className="rounded-2xl border border-border bg-card p-5 sm:flex sm:items-center sm:justify-between sm:gap-6">
        <div className="mb-4 sm:mb-0">
          <p className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-[0.14em] text-primary">
            <CalendarClock className="h-3.5 w-3.5" />{auctionAhead ? 'Player auction' : 'First ball'}
          </p>
          <p className="mt-1 text-lg font-black tracking-tight">
            {auctionAhead ? formatAuctionTime(auctionAhead) : formatDateRange(league.startDate, league.endDate)}
          </p>
        </div>
        <Countdown
          target={(auctionAhead ?? startAhead)!}
          fallback={auctionAhead ? formatAuctionTime(auctionAhead) : formatDateRange(league.startDate, null) ?? ''}
          doneLabel={auctionAhead ? 'The auction is about to begin' : 'The tournament is under way'}
        />
      </div>
    ) : null,

    register: !league.registrationClosed ? (
      <div className="flex flex-col gap-4 rounded-2xl border border-primary/25 bg-primary/5 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="font-black tracking-tight text-foreground">Player registration is open</p>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {league.registeredPlayers > 0
              ? `${league.registeredPlayers} ${league.registeredPlayers === 1 ? 'player has' : 'players have'} registered so far.`
              : 'Be the first to put your name in for the auction.'}
          </p>
        </div>
        <Link href={`/leagues/${league.id}/register`} className="btn-premium inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold">
          <UserPlus className="h-4 w-4" />Register to play
        </Link>
      </div>
    ) : null,

    liveAuction: (
      <div className="space-y-3">
        {league.liveAuction ? (
          <p className="text-sm text-muted-foreground">
            The auction is on right now — <span className="font-semibold text-foreground">{league.liveAuction.sold} of {league.liveAuction.total}</span> players sold so far.
          </p>
        ) : null}
        <LiveAuctionPanel leagueId={league.id} watchHref={`/leagues/${league.id}/watch`} />
      </div>
    ),

    liveMatches: liveMatches.length > 0 ? (
      <ContentSection id="live" title="Live now">
        <div className="grid gap-3 md:grid-cols-2">
          {liveMatches.map((m) => <MatchCard key={m.id} slug={slug} match={m} venue={league.venue} />)}
        </div>
      </ContentSection>
    ) : null,

    champion: hub.final ? <ChampionBanner hub={hub} /> : null,

    awards: on('awards') && stats && (stats.stats.mvp.length > 0 || stats.stats.batting.length > 0) ? (() => {
      const mvp = stats.stats.mvp[0];
      const bat = [...stats.stats.batting].sort((a, b) => b.runs - a.runs)[0];
      const bowl = [...stats.stats.bowling].sort((a, b) => b.wickets - a.wickets || a.runs - b.runs)[0];
      const team = (id: string) => hub.teams.find((t) => t.id === id);
      return (
        <ContentSection id="awards" title="Tournament awards" href={tournamentPath(slug, 'awards')} linkLabel="All awards">
          <div className="grid gap-3 md:grid-cols-3">
            {mvp ? <AwardTile highlight title="Player of the tournament" name={mvp.name} photo={players.get(mvp.id)?.photo} team={team(mvp.teamId)} detail={`${mvp.points} impact pts`} /> : null}
            {bat && bat.runs > 0 ? <AwardTile title="Best batter" name={bat.name} photo={players.get(bat.id)?.photo} team={team(bat.teamId)} detail={`${bat.runs} runs`} /> : null}
            {bowl && bowl.wickets > 0 ? <AwardTile title="Best bowler" name={bowl.name} photo={players.get(bowl.id)?.photo} team={team(bowl.teamId)} detail={`${bowl.wickets} wickets`} /> : null}
          </div>
        </ContentSection>
      );
    })() : null,

    auction: on('auction') && league.soldPlayers.length > 0 ? (
      <ContentSection id="auction" title={hub.status === 'auction-live' ? 'Auction so far' : 'Auction highlights'} href={tournamentPath(slug, 'auction')} linkLabel="Full auction">
        <AuctionHighlights hub={hub} />
      </ContentSection>
    ) : null,

    fixtures: on('fixtures') && upcoming.length > 0 ? (
      <ContentSection id="fixtures" title={hub.status === 'live' ? 'Coming up' : 'Fixtures'} href={tournamentPath(slug, 'fixtures')} linkLabel="All fixtures">
        <div className="grid gap-3 md:grid-cols-2">
          {upcoming.slice(0, 4).map((m) => <MatchCard key={m.id} slug={slug} match={m} venue={league.venue} />)}
        </div>
      </ContentSection>
    ) : null,

    results: on('results') && completed.length > 0 ? (
      <ContentSection id="results" title="Latest results" href={tournamentPath(slug, 'results')} linkLabel="All results">
        <div className="grid gap-3 md:grid-cols-2">
          {completed.slice(-4).reverse().map((m) => <MatchCard key={m.id} slug={slug} match={m} potm={potmName(m.id)} />)}
        </div>
      </ContentSection>
    ) : null,

    standings: on('standings') && hub.teams.some((t) => t.standing) ? (
      <ContentSection id="standings" title="Points table" href={tournamentPath(slug, 'standings')} linkLabel="Full table">
        <StandingsTable slug={slug} teams={hub.teams} matches={hub.matches} limit={hub.teams.length > 6 ? 4 : undefined} caption={`${league.name} points table`} />
      </ContentSection>
    ) : null,

    leaders: on('statistics') && stats ? (() => {
      const content = <StatLeaders hub={hub} stats={stats} players={players} />;
      return stats.stats.matches > 0 ? (
        <ContentSection id="leaders" title="Top performers" href={tournamentPath(slug, 'statistics')} linkLabel="All statistics">{content}</ContentSection>
      ) : null;
    })() : null,

    teams: hub.teams.length > 0 && (on('teams') || on('squads')) ? (
      <ContentSection id="teams" title="Teams" href={tournamentPath(slug, on('teams') ? 'teams' : 'squads')} linkLabel={on('teams') ? 'All teams' : 'Squads'}>
        <TeamsGrid hub={hub} />
      </ContentSection>
    ) : null,

    about: (
      <ContentSection id="about" title="About the tournament">
        <AboutTournament hub={hub} />
      </ContentSection>
    ),
  };

  const metrics = [
    hub.teams.length > 0 && { label: 'Teams', value: String(hub.teams.length), icon: ShieldCheck },
    league.registeredPlayers > 0 && { label: 'Players', value: String(league.registeredPlayers), icon: Users },
    league.soldPlayers.length > 0 && { label: 'Players sold', value: String(league.soldPlayers.length), icon: Gavel },
    league.totalSpend > 0 && { label: 'Auction value', value: formatINR(league.totalSpend), icon: IndianRupee },
    completed.length > 0 && { label: 'Matches played', value: String(completed.length), icon: Swords },
  ].filter((m): m is { label: string; value: string; icon: typeof Users } => !!m);

  const shown = PRIORITY[hub.status].filter((b) => blocks[b]);

  return (
    <>
      <HubHero hub={hub} url={tournamentUrl(slug)} actions={heroActions(hub)} pulsing={liveMatches.length > 0} />

      {metrics.length > 0 && (
        <section aria-label="Tournament in numbers" className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {metrics.map((m) => <MetricTile key={m.label} label={m.label} value={m.value} icon={m.icon} />)}
        </section>
      )}

      <div className="mt-8 space-y-10">
        {shown.map((b) => <div key={b}>{blocks[b]}</div>)}
        {hub.status === 'upcoming' && hub.teams.length === 0 && hub.matches.length === 0 && (
          <EmptyState icon={ShieldCheck} title="Teams and fixtures are on their way">
            The organizers are still setting {league.name} up. Teams, the auction and fixtures will appear here as soon as they are added.
          </EmptyState>
        )}
      </div>
    </>
  );
}
