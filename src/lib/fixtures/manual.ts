import { parseMatchStage, type MatchStage } from '../types';
import { countParticipation } from './pairs';
import { isIsoDate } from './schedule';
import { loserSlot, parseSlot, winnerSlot } from './slots';
import type { FixtureMatch, FixtureResult, PossibleMatch } from './types';

/**
 * A fixture an organizer writes match by match instead of generating. A side is
 * a team, or a slot (`slots.ts`) for one that isn't known yet: a winner/loser
 * slot points at an earlier match in this list by its index, or at a match the
 * league already has by its id. An empty side hasn't been chosen.
 */
export interface ManualMatch extends PossibleMatch {
  /** Null for a league match. */
  stage: MatchStage | null;
  /** `YYYY-MM-DD`, or null while undated. */
  date: string | null;
}

/** Whether a winner/loser slot's reference is a position in the list rather than a saved match's id. */
const isIndex = (ref: string) => /^\d+$/.test(ref);

/** Reads a list from a request body; `manualFixtureError` then checks it. Null when malformed. */
export function parseManualMatches(raw: unknown): ManualMatch[] | null {
  if (!Array.isArray(raw)) return null;
  const matches: ManualMatch[] = [];
  for (const m of raw as (Record<string, unknown> | null)[]) {
    const stage = parseMatchStage(m?.stage);
    const date = m?.date ?? null;
    if (!m || typeof m.teamAId !== 'string' || typeof m.teamBId !== 'string' || stage === undefined) return null;
    if (date !== null && !isIsoDate(date)) return null;
    matches.push({ teamAId: m.teamAId, teamBId: m.teamBId, stage, date });
  }
  return matches;
}

/**
 * The first thing wrong with a list, or null. `savedMatches` are the ids a slot
 * may point at; `firstNumber` is the number the first match is shown under.
 */
export function manualFixtureError(
  matches: readonly ManualMatch[],
  teams: readonly string[],
  savedMatches: readonly string[] = [],
  firstNumber = 1,
): string | null {
  if (matches.length === 0) return 'Add at least one match.';
  const known = new Set(teams);
  const saved = new Set(savedMatches);
  for (const [i, m] of matches.entries()) {
    const label = `M${i + firstNumber}`;
    const sides = [m.teamAId, m.teamBId];
    for (const side of sides) {
      const slot = parseSlot(side);
      if (!slot) {
        if (!known.has(side)) return `${label}: choose both teams.`;
        continue;
      }
      // A league match feeds the table, which the places are read from
      if (!m.stage) return `${label}: choose a knockout stage, since its teams aren't decided yet.`;
      if (slot.kind === 'rank') {
        if (!Number.isInteger(slot.rank) || slot.rank < 1 || slot.rank > teams.length) return `${label}: the points table has no such place.`;
      } else if (isIndex(slot.match)) {
        const source = Number(slot.match);
        if (source >= i) return `${label}: it can only follow a match above it.`;
        const sourceDate = matches[source].date;
        if (m.date && sourceDate && m.date < sourceDate) return `${label}: it's dated before M${source + firstNumber}, which decides its teams.`;
      } else if (!saved.has(slot.match)) {
        return `${label}: the match it follows no longer exists.`;
      }
    }
    if (sides[0] === sides[1]) return `${label}: choose two different teams.`;
  }
  return null;
}

/**
 * Round numbers for matches that only have an order: a new round at each new
 * date or stage, or when a team would otherwise appear twice in one.
 */
export function roundsInOrder(matches: readonly (PossibleMatch & { stage: MatchStage | null; date: string | null })[]): number[] {
  let round = 0;
  let previous: (typeof matches)[number] | null = null;
  let busy = new Set<string>();
  return matches.map((m) => {
    if (!previous || m.date !== previous.date || m.stage !== previous.stage || busy.has(m.teamAId) || busy.has(m.teamBId)) {
      round++;
      busy = new Set();
    }
    previous = m;
    busy.add(m.teamAId).add(m.teamBId);
    return round;
  });
}

/** The list as a fixture, or what's wrong with it, in the shape the generator answers in. */
export function buildManualFixture(
  matches: readonly ManualMatch[],
  teams: readonly string[],
  savedMatches: readonly string[] = [],
  firstNumber = 1,
): FixtureResult {
  const message = manualFixtureError(matches, teams, savedMatches, firstNumber);
  if (message) return { success: false, error: { code: 'INVALID_CONFIGURATION', message } };
  const rounds = roundsInOrder(matches);
  const fixture = matches.map<FixtureMatch>((m, i) => ({
    teamAId: m.teamAId, teamBId: m.teamBId, round: rounds[i], date: m.date, ...(m.stage ? { stage: m.stage } : {}),
  }));
  const league = fixture.filter((m) => !m.stage);
  return {
    success: true,
    matches: fixture,
    stats: {
      totalMatches: fixture.length,
      rounds: rounds[rounds.length - 1],
      teamParticipation: league.length ? Object.fromEntries(countParticipation(teams, league)) : {},
    },
    score: 0,
    seed: null,
  };
}

/** Takes a match out: slots after it keep pointing at the same matches, and any that pointed at it are emptied. */
export function removeManualMatch(matches: readonly ManualMatch[], index: number): ManualMatch[] {
  const shift = (side: string) => {
    const slot = parseSlot(side);
    if (!slot || slot.kind === 'rank' || !isIndex(slot.match)) return side;
    const source = Number(slot.match);
    if (source === index) return '';
    if (source < index) return side;
    return slot.kind === 'winner' ? winnerSlot(source - 1) : loserSlot(source - 1);
  };
  return matches.filter((_, i) => i !== index).map((m) => ({ ...m, teamAId: shift(m.teamAId), teamBId: shift(m.teamBId) }));
}
