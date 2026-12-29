import type { ReactNode } from 'react';
import Link from 'next/link';
import { CalendarClock, ShieldCheck, Trophy, UserPlus } from 'lucide-react';
import { formatINR } from '@/lib/utils';
import {
  MATCH_STAGE_LABEL,
  formatAuctionTime,
  formatDateRange,
  resultLine,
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
import {
  ContentSection,
  EmptyState,
  MatchCard,
  ScoreStrip,
  StandingsTable,
  TeamCrest,
  TopBuyStrap,
  matchHref,
  type ScoreItem,
} from '@/components/tournament/HubUi';
import {
  AboutTournament,
  AuctionHighlights,
  AwardTile,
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
    // Before teams or fixtures exist the overview is template text around a
    // registration count, which is thin content. Keep it out of the index until it fills.
    const empty = hub.teams.length === 0 && hub.matches.length === 0;
    return hubMetadata(hub, { title, description: overviewDescription(hub), empty });
  });
}

/**
 * What the overview leads with, below the hero, at each point in the
 * tournament's life. Blocks a tournament has nothing for (or whose section is
 * switched off) simply drop out, so the order is a priority, not a promise.
 * The single most important thing — the countdown, the live match, the top
 * buy, the champions — is the hero's spotlight instead, so it isn't repeated.
 */
type Block =
  | 'register' | 'liveAuction' | 'liveMatches' | 'awards'
  | 'auction' | 'fixtures' | 'results' | 'standings' | 'leaders' | 'teams' | 'about';

const PRIORITY: Record<TournamentStatus, Block[]> = {
  upcoming:              ['register', 'about', 'teams', 'fixtures'],
  'auction-live':        ['liveAuction', 'auction', 'teams', 'about'],
  'auction-in-progress': ['auction', 'teams', 'fixtures', 'about'],
  'auction-completed':   ['auction', 'teams', 'fixtures', 'about'],
  live:                  ['liveMatches', 'fixtures', 'standings', 'results', 'leaders', 'auction', 'about'],
  completed:             ['awards', 'standings', 'results', 'leaders', 'auction', 'about'],
};

/** A label over the spotlight, as on a broadcast's corner graphic. */
function SpotlightLabel({ children }: { children: ReactNode }) {
  return (
    <p className="mb-2.5 flex items-center gap-1.5 text-[11px] font-black uppercase tracking-[0.16em] text-(--tm-gold)">
      {children}
    </p>
  );
}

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

  const teamById = new Map(hub.teams.map((t) => [t.id, t]));
  const topBuy = league.soldPlayers[0];
  const topBuyTeam = topBuy?.teamId ? teamById.get(topBuy.teamId) : undefined;
  const matchesShown = on('fixtures') || on('results');

  // The hero's spotlight: the one thing that matters most at this stage
  const spotlight: ReactNode = (() => {
    switch (hub.status) {
      case 'upcoming':
        return auctionAhead || startAhead ? (
          <div>
            <SpotlightLabel><CalendarClock className="h-3.5 w-3.5" />{auctionAhead ? 'Player auction in' : 'First ball in'}</SpotlightLabel>
            <Countdown
              target={(auctionAhead ?? startAhead)!}
              fallback={auctionAhead ? formatAuctionTime(auctionAhead) : formatDateRange(league.startDate, null) ?? ''}
              doneLabel={auctionAhead ? 'The auction is about to begin' : 'The tournament is under way'}
            />
            <p className="mt-2.5 text-sm text-white/75">
              {auctionAhead ? formatAuctionTime(auctionAhead) : formatDateRange(league.startDate, league.endDate)}
            </p>
          </div>
        ) : null;
      case 'auction-live':
      case 'auction-in-progress':
      case 'auction-completed':
        return topBuy?.soldPrice ? (
          <TopBuyStrap name={topBuy.name} photo={topBuy.photo} price={topBuy.soldPrice}
            teamName={topBuyTeam?.name} teamColor={topBuyTeam?.colorHex}
            label={hub.status === 'auction-completed' ? 'Top buy' : 'Top buy so far'} />
        ) : null;
      case 'live': {
        if (liveMatches[0]) {
          return (
            <div>
              <SpotlightLabel><span className="h-1.5 w-1.5 rounded-full bg-[#ff4d6a] animate-pulse" />On air now</SpotlightLabel>
              <MatchCard slug={slug} match={liveMatches[0]} venue={league.venue} />
            </div>
          );
        }
        // Between matches: what's next, else the last thing that happened
        const next = upcoming[0];
        const last = completed.at(-1);
        if (!matchesShown || !(next || last)) return null;
        return (
          <div>
            <SpotlightLabel>{next ? 'Next match' : 'Latest result'}</SpotlightLabel>
            {next
              ? <MatchCard slug={slug} match={next} venue={league.venue} />
              : <MatchCard slug={slug} match={last!} potm={potmName(last!.id)} />}
          </div>
        );
      }
      case 'completed':
        return hub.champion && hub.final ? (
          <div className="text-center lg:text-left">
            <SpotlightLabel><Trophy className="h-3.5 w-3.5" />Champions</SpotlightLabel>
            <div className="flex items-center justify-center gap-4 lg:justify-start">
              <TeamCrest name={hub.champion.name} color={hub.champion.colorHex} size={64} className="rounded-2xl ring-2 ring-(--tm-gold)/60" />
              <p className="tm-display min-w-0 text-4xl uppercase wrap-anywhere sm:text-5xl">{hub.champion.name}</p>
            </div>
            {matchesShown ? (
              <Link href={matchHref(slug, hub.final)} className="mt-4 block text-sm text-white/80 hover:text-white">
                {MATCH_STAGE_LABEL.final}: {resultLine(hub.final)}
              </Link>
            ) : null}
            {hub.runnerUp ? <p className="mt-1 text-xs text-white/60">Runner-up: {hub.runnerUp.name}</p> : null}
          </div>
        ) : null;
    }
  })();

  const blocks: Record<Block, ReactNode> = {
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

    // The first live match is the hero's spotlight; any others are listed here
    liveMatches: liveMatches.length > 1 ? (
      <ContentSection id="live" title="Also live">
        <div className="grid gap-4 md:grid-cols-2">
          {liveMatches.slice(1).map((m) => <MatchCard key={m.id} slug={slug} match={m} venue={league.venue} />)}
        </div>
      </ContentSection>
    ) : null,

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

  // Only figures the tournament actually has — never a placeholder zero
  const metrics = ([
    hub.teams.length > 0 && { label: 'Teams', value: hub.teams.length },
    league.registeredPlayers > 0 && { label: 'Players registered', value: league.registeredPlayers },
    league.soldPlayers.length > 0 && { label: 'Players sold', value: league.soldPlayers.length },
    league.totalSpend > 0 && { label: 'Auction value', value: formatINR(league.totalSpend) },
    completed.length > 0 && { label: 'Matches played', value: completed.length, of: `of ${hub.matches.length}` },
  ] as (ScoreItem | false)[]).filter((m): m is ScoreItem => !!m);

  const shown = PRIORITY[hub.status].filter((b) => blocks[b]);

  return (
    <>
      <HubHero
        hub={hub}
        url={tournamentUrl(slug)}
        actions={heroActions(hub)}
        pulsing={liveMatches.length > 0}
        light={hub.champion?.colorHex ?? (hub.status.startsWith('auction') ? topBuyTeam?.colorHex : null)}
        spotlight={spotlight}
        scoreboard={<ScoreStrip label="Tournament in numbers" items={metrics} />}
      />

      <div className="mt-12 space-y-14">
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
