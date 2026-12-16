import { isSlot, parseSlot, slotLabel } from './fixtures/slots';
import { calcStandings } from './standings';
import { fixtureOrder } from './tournament';
import type { Match, Team } from './types';

/**
 * Saved knockout matches whose sides are still slots (see fixtures/slots.ts).
 * Who fills a slot is worked out on every read rather than written when a
 * result lands, so correcting or undoing a result corrects the bracket too. It
 * is fixed on the row only once that match itself starts being scored.
 *
 * Relative imports only: tested by `npm test`.
 */

export const hasOpenSlot = (m: Pick<Match, 'team1Id' | 'team2Id'>) => isSlot(m.team1Id) || isSlot(m.team2Id);

const isPlayed = (m: Match) => !!(m.team1Score || m.team2Score || m.winnerTeamId);

/**
 * Teams by final league place, once every league match has been played. A place
 * shared by teams level on everything the table sorts by is null: the order
 * shown between them is arbitrary, so the organizers have to decide it.
 */
function finalPlaces(matches: readonly Match[], teams: Team[]): (string | null)[] {
  const league = matches.filter((m) => !m.stage);
  if (league.length === 0 || !league.every(isPlayed)) return [];
  const table = calcStandings(teams, league);
  const level = (i: number, j: number) => {
    const a = table[i], b = table[j];
    return !!a && !!b && a.points === b.points && (a.nrr ?? 0) === (b.nrr ?? 0) && a.won === b.won;
  };
  return table.map((row, i) => (level(i, i - 1) || level(i, i + 1) ? null : row.team.id));
}

/** Fills every slot that is decided. Undecided ones stay as they are. */
export function resolveMatchTeams<T extends Match>(matches: readonly T[], teams: Team[]): T[] {
  const byId = new Map(matches.map((m) => [m.id, m]));
  let places: (string | null)[] | null = null;

  const resolve = (side: string, seen: readonly string[]): string => {
    const slot = parseSlot(side);
    if (!slot) return side;
    if (slot.kind === 'rank') {
      places ??= finalPlaces(matches, teams);
      return places[slot.rank - 1] ?? side;
    }
    const source = byId.get(slot.match);
    if (!source?.winnerTeamId || seen.includes(source.id)) return side;
    if (slot.kind === 'winner') return source.winnerTeamId;
    const loser = [source.team1Id, source.team2Id]
      .map((id) => resolve(id, [...seen, source.id]))
      .find((id) => id !== source.winnerTeamId);
    return loser && !isSlot(loser) ? loser : side;
  };

  return matches.map((m) => {
    if (!hasOpenSlot(m)) return m;
    const team1Id = resolve(m.team1Id, [m.id]);
    const team2Id = resolve(m.team2Id, [m.id]);
    // Only possible after a side was set by hand; leave it for the organizers to sort out
    return team1Id === team2Id ? m : { ...m, team1Id, team2Id };
  });
}

/** The number each match is listed under — the "7" in "Winner of M7" — in fixture order. */
export function matchNumbers(matches: readonly Pick<Match, 'id' | 'matchDate' | 'createdAt'>[]): Map<string, number> {
  return new Map([...matches].sort(fixtureOrder).map((m, i) => [m.id, i + 1]));
}

/** What an undecided side is called, or null for a real team. */
export const openSlotLabel = (side: string, numbers: ReadonlyMap<string, number>) =>
  slotLabel(side, (id) => numbers.get(id));
