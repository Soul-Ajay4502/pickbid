import type { MatchStage } from '../types';
import { generateFixtures } from './generate';
import { loserSlot, rankSlot, winnerSlot } from './slots';
import type { FixtureConfig, FixtureMatch, FixtureResult, GenerateOptions } from './types';

/**
 * Knockout rounds: the bracket after (or instead of) a league stage. Unlike the
 * league stage nothing is searched for — a config has exactly one bracket, so
 * the preview and the save endpoint both build it and get the same matches.
 */
export interface KnockoutConfig {
  /**
   * `bracket`: straight knockout down to the final. `playoffs`: the top four
   * play Qualifier 1 (1st v 2nd), an Eliminator (3rd v 4th), Qualifier 2 (loser
   * of the first v winner of the second) and the final.
   */
  format: 'bracket' | 'playoffs';
  /** Teams that take part. Any count works for a bracket: the top seeds get byes. */
  size: number;
  /** A match between the losing semi-finalists. Needs two semi-finals. */
  thirdPlace: boolean;
  /** Seeds in order when the teams are drawn now; null when they come from points-table places. */
  teamIds: string[] | null;
}

export const MAX_KNOCKOUT_TEAMS = 16;

const BRACKET_STAGE: Record<number, MatchStage> = { 16: 'round-of-16', 8: 'quarter-final', 4: 'semi-final', 2: 'final' };

/** Checks a config against the teams it will be played by. Null when it's fine, else why not. */
export function knockoutError(config: KnockoutConfig, teams: readonly string[]): string | null {
  const { format, size, teamIds } = config;
  if (!Number.isInteger(size) || size < 2) return 'Knockout rounds need at least two teams.';
  if (size > MAX_KNOCKOUT_TEAMS) return `Knockout rounds can have at most ${MAX_KNOCKOUT_TEAMS} teams.`;
  if (size > teams.length) return `${size} teams can't qualify from ${teams.length}.`;
  if (format === 'playoffs' && size !== 4) return 'Playoffs are for exactly four teams.';
  if (teamIds) {
    const known = new Set(teams);
    if (teamIds.length !== size || new Set(teamIds).size !== size || !teamIds.every((id) => known.has(id))) {
      return "The knockout draw doesn't match the current teams.";
    }
  }
  return null;
}

/** Reads a config from a request body; `knockoutError` then checks it against the teams. */
export function parseKnockoutConfig(raw: unknown): { ok: true; config: KnockoutConfig } | { ok: false; message: string } {
  const r = raw as Record<string, unknown> | null;
  if (!r || typeof r !== 'object' || (r.format !== 'bracket' && r.format !== 'playoffs') || typeof r.size !== 'number') {
    return { ok: false, message: 'The knockout settings are malformed.' };
  }
  const ids = r.teamIds ?? null;
  if (ids !== null && !(Array.isArray(ids) && ids.every((id) => typeof id === 'string'))) {
    return { ok: false, message: 'The knockout draw is malformed.' };
  }
  return { ok: true, config: { format: r.format, size: r.size, thirdPlace: r.thirdPlace === true, teamIds: ids as string[] | null } };
}

/** Seeds in bracket order, so 1 and 2 can only meet in the final: 1 4 2 3, then 1 8 4 5 2 7 3 6. */
function seedOrder(size: number): number[] {
  let order = [1];
  while (order.length < size) {
    const next = order.length * 2;
    order = order.flatMap((seed) => [seed, next + 1 - seed]);
  }
  return order;
}

/**
 * The knockout matches, in play order. `after` is the league stage they follow:
 * rounds continue from its last, and winner/loser slots count its matches, so
 * the two lists can simply be joined. Expects a config `knockoutError` accepts.
 */
export function buildKnockout(config: KnockoutConfig, after: readonly FixtureMatch[] = []): FixtureMatch[] {
  const matches: FixtureMatch[] = [];
  const firstRound = after.reduce((last, m) => Math.max(last, m.round), 0) + 1;
  const seed = (n: number) => config.teamIds?.[n - 1] ?? rankSlot(n);
  /** Adds a match and returns its index in the joined list. */
  const add = (teamAId: string, teamBId: string, round: number, stage: MatchStage) =>
    after.length + matches.push({ teamAId, teamBId, round: firstRound + round, stage }) - 1;

  if (config.format === 'playoffs') {
    const first = add(seed(1), seed(2), 0, 'qualifier');
    const eliminator = add(seed(3), seed(4), 0, 'eliminator');
    const second = add(loserSlot(first), winnerSlot(eliminator), 1, 'qualifier');
    add(winnerSlot(first), winnerSlot(second), 2, 'final');
    return matches;
  }

  let places = 2;
  while (places < config.size) places *= 2;
  // A null is a place nobody fills: the side it would have met goes straight through.
  let sides: (string | null)[] = seedOrder(places).map((n) => (n <= config.size ? seed(n) : null));
  let semis: number[] = [];
  for (let round = 0; sides.length > 1; round++) {
    const stage = BRACKET_STAGE[sides.length];
    if (stage === 'final' && config.thirdPlace && semis.length === 2) {
      add(loserSlot(semis[0]), loserSlot(semis[1]), round, 'third-place');
    }
    const played: number[] = [];
    const through: (string | null)[] = [];
    for (let i = 0; i < sides.length; i += 2) {
      const [a, b] = [sides[i], sides[i + 1]];
      if (a === null || b === null) { through.push(a ?? b); continue; }
      const index = add(a, b, round, stage);
      played.push(index);
      through.push(winnerSlot(index));
    }
    if (stage === 'semi-final') semis = played;
    sides = through;
  }
  return matches;
}

/**
 * A whole tournament: the league stage, the knockout rounds after it, or either
 * alone. `teamParticipation` counts league matches only, since who plays on in
 * the knockouts isn't known yet.
 */
export function generateTournament(
  teams: readonly string[],
  config: { league: FixtureConfig | null; knockout: KnockoutConfig | null },
  options: GenerateOptions = {},
): FixtureResult {
  const league: FixtureResult = config.league
    ? generateFixtures(teams, config.league, options)
    : { success: true, matches: [], stats: { totalMatches: 0, rounds: 0, teamParticipation: {} }, score: 0, seed: null };
  if (!league.success || !config.knockout) return league;

  const message = knockoutError(config.knockout, teams);
  if (message) return { success: false, error: { code: 'IMPOSSIBLE_CONFIGURATION', message } };
  const matches = [...league.matches, ...buildKnockout(config.knockout, league.matches)];
  return {
    ...league,
    matches,
    stats: { ...league.stats, totalMatches: matches.length, rounds: matches[matches.length - 1].round },
  };
}
