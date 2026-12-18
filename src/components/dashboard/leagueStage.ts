import { formatAuctionTime, formatDateRange, formatFixtureDay } from '@/lib/tournament';
import type { League, LeagueOverview, TournamentStatus } from '@/lib/types';

/** How the signed-in user relates to a league. Creator and co-organizer can manage it. */
export type LeagueRole = 'creator' | 'co-organizer' | 'player';

export interface DashboardLeague {
  league: League;
  overview: LeagueOverview;
  role: LeagueRole;
}

export interface Step {
  label: 'Registration' | 'Auction';
  state: 'done' | 'current' | 'todo';
  /** The step's headline figure. */
  value: string;
  detail: string;
  /** 0–1, how much of the step's bar is filled. */
  ratio: number;
}

const ratio = (done: number, total: number) => (total > 0 ? Math.min(1, done / total) : 0);
const players = (n: number) => `${n} ${n === 1 ? 'player' : 'players'}`;

/**
 * Registration then auction: the two steps a league goes through here. While it
 * waits for its auction, registration counts against the league's total slots;
 * afterwards the slots no longer matter and only the outcome is shown.
 */
export function leagueSteps({ league, overview: o }: DashboardLeague, now: number): [Step, Step] {
  if (o.status === 'upcoming') {
    const left = Math.max(0, league.totalPlayers - o.registered);
    const finished = league.registrationClosed || left === 0;
    const scheduled = league.auctionAt && new Date(league.auctionAt).getTime() > now ? league.auctionAt : null;
    return [
      {
        label: 'Registration',
        state: finished ? 'done' : 'current',
        value: `${o.registered} of ${league.totalPlayers} slots filled`,
        detail: league.registrationClosed ? 'Registration closed' : left === 0 ? 'All slots taken' : `${left} ${left === 1 ? 'slot' : 'slots'} left`,
        ratio: ratio(o.registered, league.totalPlayers),
      },
      {
        label: 'Auction',
        state: finished ? 'current' : 'todo',
        value: 'Waiting to start',
        detail: scheduled ? formatAuctionTime(scheduled) : 'No date set',
        ratio: 0,
      },
    ];
  }

  const registration: Step = { label: 'Registration', state: 'done', value: `${players(o.registered)} registered`, detail: 'Complete', ratio: 1 };
  if (o.status === 'auction-live') {
    const { sold = 0, total = 0, round = 1 } = o.liveAuction ?? {};
    return [registration, {
      label: 'Auction', state: 'current', ratio: ratio(sold, total),
      value: total > 0 ? `${sold} of ${total} sold` : 'Starting', detail: `Live now, round ${round}`,
    }];
  }
  if (o.status === 'auction-in-progress') {
    return [registration, {
      label: 'Auction', state: 'current', ratio: ratio(o.sold, o.sold + o.available),
      value: `${o.sold} sold`, detail: `${players(o.available)} still to go`,
    }];
  }
  // Matches can be played without ever running an auction here
  return [registration, o.sold > 0
    ? { label: 'Auction', state: 'done', value: `${players(o.sold)} sold`, detail: 'Complete', ratio: 1 }
    : { label: 'Auction', state: 'todo', value: 'Not held', detail: 'Teams were set without one', ratio: 0 }];
}

/** A league's one-line state, as the carousel poster and the compact list print it. */
export function leagueHeadline({ league, overview: o }: DashboardLeague): string {
  switch (o.status) {
    case 'upcoming':
      return `${o.registered} of ${league.totalPlayers} slots filled`;
    case 'auction-live': {
      const { sold = 0, total = 0 } = o.liveAuction ?? {};
      return total > 0 ? `${sold} of ${total} sold` : 'Starting now';
    }
    case 'auction-in-progress':
      return `${o.sold} sold, ${o.available} to go`;
    case 'auction-completed':
      return o.sold > 0 ? `${players(o.sold)} sold` : 'Teams set';
    case 'live':
      return `${o.matchesPlayed} of ${o.matches} matches played`;
    case 'completed':
      return o.champion ? `Won by ${o.champion.name}` : 'Season complete';
  }
}

/**
 * How urgently a league wants its organizer or players, most first. Finished
 * seasons want nothing, so they never make the phone's carousel.
 */
const URGENCY: Record<TournamentStatus, number | null> = {
  'auction-live': 0,
  'auction-in-progress': 1,
  live: 2,
  'auction-completed': 3,
  upcoming: 4,
  completed: null,
};

/** The carousel stays a handful of posters however many leagues someone has. */
export const ON_NOW_MAX = 6;

/**
 * The phone's carousel: the leagues that need attention now, a live auction
 * always first, newest first within a stage (the input's order — `sort` is
 * stable). Someone whose every season has finished still gets their newest
 * few, so the screen never opens on an empty stage.
 */
export function onNowLeagues(items: DashboardLeague[]): DashboardLeague[] {
  const active = items.filter((i) => URGENCY[i.overview.status] !== null);
  if (active.length === 0) return items.slice(0, 3);
  return active
    .sort((a, b) => URGENCY[a.overview.status]! - URGENCY[b.overview.status]!)
    .slice(0, ON_NOW_MAX);
}

/** The most useful date we have: what's next, then when it's on, then when it was made. */
export function stageDate({ league, overview: o }: DashboardLeague): string {
  if (o.status !== 'completed' && o.nextMatchDate) return `Next match ${formatFixtureDay(o.nextMatchDate)}`;
  return formatDateRange(league.startDate, league.endDate)
    ?? `Created ${new Date(league.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}`;
}

export interface LeagueAction {
  label: string;
  href: string;
}

/**
 * What this person can jump to, the likeliest next thing first. Follows the
 * sidebar's rule: someone who can't manage a private league isn't offered its
 * teams, matches or stats.
 */
export function leagueActions({ league, overview: o, role }: DashboardLeague): LeagueAction[] {
  const base = `/leagues/${league.id}`;
  const open = { label: 'Open league', href: base };
  const manages = role !== 'player';
  const lead: LeagueAction[] = [];

  if (o.status === 'auction-live') {
    if (manages) lead.push({ label: 'Resume auction', href: `${base}/auction` });
    lead.push({ label: 'Watch live', href: `${base}/watch` });
  } else if (manages) {
    if (o.status === 'upcoming') lead.push({ label: 'Add player', href: `${base}/players/new` });
    if (o.status === 'auction-in-progress') lead.push({ label: 'Continue auction', href: `${base}/auction` });
    if (o.status === 'auction-completed' && o.matches === 0) lead.push({ label: 'Set up fixtures', href: `${base}/matches` });
  }

  const pages = manages || league.isPublic
    ? [
        { label: 'Teams', href: `${base}/teams` },
        { label: 'Matches', href: `${base}/matches` },
        { label: 'Player stats', href: `${base}/stats` },
      ]
    : [];
  return [...lead, open, ...pages.filter((p) => !lead.some((l) => l.href === p.href))];
}
