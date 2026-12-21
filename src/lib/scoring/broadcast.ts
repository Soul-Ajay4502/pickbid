import { ballChip, dismissalText, nameLookup, oversText, resultText, runRate, teamNameLookup } from './format';
import { upcomingInnings } from './engine';
import { matchAwards } from './awards';
import { playerMatchLines, summarizeMatch } from './stats';
import type { BallRecord, InningsState, MatchState } from './types';

// What the live-stream overlay draws, derived from a replayed match. Pure, like
// the rest of the engine, so a scorebug can never show a number the scorecard
// disagrees with: both come from the same `replay`.

/** Broadcast form, "66-0". The app's own screens write "66/0". */
export function bugScore(inn: Pick<InningsState, 'runs' | 'wickets'>): string {
  return `${inn.runs}-${inn.wickets}`;
}

/** Bowling figures the broadcast way: wickets-runs, "1-26". */
export function bugFigures(b: { wickets: number; runs: number }): string {
  return `${b.wickets}-${b.runs}`;
}

export interface BugBatter {
  id: string;
  name: string;
  runs: number;
  balls: number;
  onStrike: boolean;
}

export interface BugBall {
  id: string;
  /** The ball's chip text, "4", "W", "Wd", "Nb+4". */
  chip: string;
  tone: 'wicket' | 'six' | 'four' | 'extra' | 'dot' | 'run';
}

export interface Scorebug {
  inningsIndex: number;
  battingTeamId: string;
  bowlingTeamId: string;
  superOver: boolean;
  score: string;
  overs: string;
  maxOvers: number;
  runRate: string;
  batters: BugBatter[];
  bowler: { id: string; name: string; figures: string; overs: string } | null;
  /** The over being bowled, or the one just finished until the next ball. */
  over: { finished: boolean; balls: BugBall[] };
  chase: { target: number; need: number; balls: number; requiredRate: string } | null;
  /** The side that batted first in this pair, for the ticker. */
  opponent: { teamId: string; score: string; overs: string } | null;
  freeHit: boolean;
}

function chipOf(b: BallRecord): BugBall {
  // Unlike the scorecard's `ballTone`, four wides or byes to the rope aren't
  // lit up as a boundary: on a broadcast the gold chip means the batter hit it.
  const tone = b.wicket ? 'wicket'
    : offTheBat(b) && b.boundary === 6 ? 'six'
      : offTheBat(b) && b.boundary === 4 ? 'four'
        : b.extra ? 'extra'
          : b.total === 0 ? 'dot' : 'run';
  return { id: b.eventId, chip: ballChip(b), tone };
}

/** A boundary the batter hit: not four wides or four byes to the rope. */
function offTheBat(b: BallRecord): boolean {
  return b.boundary !== null && (b.extra === null || (b.extra === 'nb' && b.nbRunsAs === 'bat'));
}

/** The always-on strip, while an innings is being bowled; null otherwise. */
export function scorebug(state: MatchState): Scorebug | null {
  const inn = state.innings[state.innings.length - 1];
  if (!inn || inn.complete || state.phase !== 'live') return null;
  const bpo = state.setup.rules.ballsPerOver;

  const batter = (id: string | null): BugBatter | null => {
    const b = id ? inn.batters.find((x) => x.id === id) : undefined;
    return b ? { id: b.id, name: b.name, runs: b.runs, balls: b.balls, onStrike: b.id === inn.strikerId } : null;
  };
  const batters = [batter(inn.strikerId), batter(inn.nonStrikerId)].filter((b): b is BugBatter => b !== null);

  const bowlerState = inn.bowlerId ? inn.bowlers.find((b) => b.id === inn.bowlerId) : undefined;
  const bowler = bowlerState
    ? { id: bowlerState.id, name: bowlerState.name, figures: bugFigures(bowlerState), overs: oversText(bowlerState.balls, bpo) }
    : null;

  // An over's record appears with its first ball, so until then the last
  // record is the over just finished — worth showing rather than an empty row.
  const last = inn.overs[inn.overs.length - 1];
  const currentOver = Math.floor(inn.legalBalls / bpo);
  const over = last
    ? { finished: last.index < currentOver, balls: last.balls.map(chipOf) }
    : { finished: false, balls: [] };

  let chase: Scorebug['chase'] = null;
  if (inn.target !== null) {
    const need = Math.max(0, inn.target - inn.runs);
    const balls = Math.max(0, inn.maxOvers * bpo - inn.legalBalls);
    chase = { target: inn.target, need, balls, requiredRate: balls > 0 ? runRate(need, balls, bpo) : '—' };
  }

  const first = inn.index % 2 === 1 ? state.innings[inn.index - 1] : undefined;
  const opponent = first
    ? { teamId: first.battingTeamId, score: bugScore(first), overs: oversText(first.legalBalls, bpo) }
    : null;

  return {
    inningsIndex: inn.index,
    battingTeamId: inn.battingTeamId,
    bowlingTeamId: inn.bowlingTeamId,
    superOver: inn.superOver,
    score: bugScore(inn),
    overs: oversText(inn.legalBalls, bpo),
    maxOvers: inn.maxOvers,
    runRate: runRate(inn.runs, inn.legalBalls, bpo),
    batters,
    bowler,
    over,
    chase,
    opponent,
    freeHit: inn.freeHit,
  };
}

/** A graphic that pops up over the stream for one ball, then goes. */
export type Moment =
  | {
      kind: 'six' | 'four';
      /** The ball's event id: a moment is shown once per key. */
      key: string;
      teamId: string;
      batter: string;
      /** "31 (14)", the batter's innings as it now stands. */
      line: string;
      /** How many of this kind the batter has hit this innings, this one included. */
      count: number;
      bowler: string;
      over: string;
    }
  | {
      kind: 'wicket';
      key: string;
      teamId: string;
      batter: string;
      line: string;
      /** "c Rahul b Arjun" */
      how: string;
      /** The batting side's score after the wicket, "40-3". */
      score: string;
      bowler: string;
      over: string;
    };

/**
 * The moment the latest delivery calls for, if any — a boundary off the bat
 * or a wicket. Only the most recent ball counts, so when the overlay first
 * loads (or reloads mid-match) it marks this key as seen instead of replaying
 * an old six.
 */
export function latestMoment(state: MatchState): Moment | null {
  const inn = state.innings[state.innings.length - 1];
  const ball = inn?.overs[inn.overs.length - 1]?.balls.at(-1);
  if (!inn || !ball) return null;
  const nameOf = nameLookup(state);

  if (ball.wicket) {
    const out = inn.batters.find((b) => b.id === ball.wicket!.outId);
    return {
      kind: 'wicket',
      key: ball.eventId,
      teamId: inn.battingTeamId,
      batter: nameOf(ball.wicket.outId),
      line: out ? `${out.runs} (${out.balls})` : '',
      how: out ? dismissalText(out.dismissal, nameOf) : '',
      score: bugScore(inn),
      bowler: nameOf(ball.bowlerId),
      over: ball.label,
    };
  }

  if (offTheBat(ball) && (ball.boundary === 4 || ball.boundary === 6)) {
    const batter = inn.batters.find((b) => b.id === ball.strikerId);
    return {
      kind: ball.boundary === 6 ? 'six' : 'four',
      key: ball.eventId,
      teamId: inn.battingTeamId,
      batter: nameOf(ball.strikerId),
      line: batter ? `${batter.runs} (${batter.balls})` : '',
      count: batter ? (ball.boundary === 6 ? batter.sixes : batter.fours) : 1,
      bowler: nameOf(ball.bowlerId),
      over: ball.label,
    };
  }
  return null;
}

export interface InningsBreakCard {
  battingTeamId: string;
  score: string;
  overs: string;
  runRate: string;
  topBatters: { id: string; name: string; runs: number; balls: number }[];
  topBowlers: { id: string; name: string; figures: string; overs: string }[];
  /** Who bats next and what they need; null when no chase follows. */
  next: { teamId: string; target: number | null; balls: number; requiredRate: string | null } | null;
}

/** The card shown between innings: the one just finished, and what comes next. */
export function inningsBreakCard(state: MatchState): InningsBreakCard | null {
  if (state.phase !== 'break') return null;
  const inn = state.innings[state.innings.length - 1];
  if (!inn) return null;
  const bpo = state.setup.rules.ballsPerOver;

  const topBatters = inn.batters
    .filter((b) => b.balls > 0 || b.runs > 0)
    .sort((a, b) => b.runs - a.runs || a.balls - b.balls)
    .slice(0, 2)
    .map((b) => ({ id: b.id, name: b.name, runs: b.runs, balls: b.balls }));
  const topBowlers = [...inn.bowlers]
    .filter((b) => b.balls > 0)
    .sort((a, b) => b.wickets - a.wickets || a.runs - b.runs)
    .slice(0, 2)
    .map((b) => ({ id: b.id, name: b.name, figures: bugFigures(b), overs: oversText(b.balls, bpo) }));

  const upcoming = upcomingInnings(state);
  const next = upcoming
    ? {
        teamId: upcoming.battingTeamId,
        target: upcoming.target,
        balls: upcoming.overs * bpo,
        requiredRate: upcoming.target !== null ? runRate(upcoming.target, upcoming.overs * bpo, bpo) : null,
      }
    : null;

  return {
    battingTeamId: inn.battingTeamId,
    score: bugScore(inn),
    overs: oversText(inn.legalBalls, bpo),
    runRate: runRate(inn.runs, inn.legalBalls, bpo),
    topBatters,
    topBowlers,
    next,
  };
}

export interface ResultStrip {
  text: string;
  winnerTeamId: string | null;
  /** Each side's regulation innings, in batting order. */
  sides: { teamId: string; score: string; overs: string }[];
  playerOfMatch: string | null;
}

/** The strip left on screen once the match is over. */
export function resultStrip(state: MatchState): ResultStrip | null {
  if (state.phase !== 'completed') return null;
  const bpo = state.setup.rules.ballsPerOver;
  const result = state.result;
  return {
    text: resultText(result, teamNameLookup(state)),
    winnerTeamId: result && 'winnerTeamId' in result ? result.winnerTeamId : null,
    sides: state.innings
      .filter((i) => !i.superOver)
      .map((i) => ({ teamId: i.battingTeamId, score: bugScore(i), overs: oversText(i.legalBalls, bpo) })),
    // The same award the match centre shows: the scorer's pick, else the points.
    playerOfMatch: matchAwards(playerMatchLines(state), summarizeMatch(state))?.playerOfMatch?.name ?? null,
  };
}
