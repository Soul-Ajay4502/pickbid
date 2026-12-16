/**
 * Placeholders for a knockout side that isn't decided yet: "Winner of M7",
 * "1st place". A slot is written where a team id would be — in a generated
 * fixture and in `matches.team1_id` / `team2_id` — so a bracket can be saved
 * before any of it is known. `resolveMatchTeams` (bracket.ts) swaps a slot for
 * the real team once the matches it depends on are decided.
 *
 * The `@` prefix can't start a stored team id, which is a UUID. In a generated
 * fixture a winner/loser slot points at a match by its 0-based index in the
 * list; `bindSlot` swaps that for the match's id when the list is saved.
 */

export type Slot =
  | { kind: 'rank'; rank: number }
  | { kind: 'winner' | 'loser'; match: string };

export const rankSlot = (rank: number) => `@rank:${rank}`;
export const winnerSlot = (match: string | number) => `@winner:${match}`;
export const loserSlot = (match: string | number) => `@loser:${match}`;

/** The slot a side holds, or null when it is already a team. */
export function parseSlot(side: string): Slot | null {
  const found = /^@(rank|winner|loser):(.+)$/.exec(side);
  if (!found) return null;
  const [, kind, value] = found;
  return kind === 'rank' ? { kind, rank: Number(value) } : { kind: kind as 'winner' | 'loser', match: value };
}

export const isSlot = (side: string) => parseSlot(side) !== null;

/**
 * Points a new fixture's winner/loser slot at a saved match. Anything else is
 * returned as it is, a slot that already holds a saved match's id included.
 */
export function bindSlot(side: string, idOf: (index: number) => string): string {
  const slot = parseSlot(side);
  if (!slot || slot.kind === 'rank' || !/^\d+$/.test(slot.match)) return side;
  return slot.kind === 'winner' ? winnerSlot(idOf(Number(slot.match))) : loserSlot(idOf(Number(slot.match)));
}

function ordinal(n: number): string {
  const tail = n % 100 >= 11 && n % 100 <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[n % 10] ?? 'th';
  return `${n}${tail}`;
}

/** "Winner of M7", "1st place" — or null for a real team. `numberOf` gives the number a match is listed under. */
export function slotLabel(side: string, numberOf: (match: string) => number | undefined): string | null {
  const slot = parseSlot(side);
  if (!slot) return null;
  if (slot.kind === 'rank') return `${ordinal(slot.rank)} place`;
  const number = numberOf(slot.match);
  // The match it waited on was deleted, so an organizer has to name the team
  if (number === undefined) return 'To be decided';
  return `${slot.kind === 'winner' ? 'Winner' : 'Loser'} of M${number}`;
}

/** Match numbers in a generated list, where slots hold list positions. */
export const listNumber = (index: string) => Number(index) + 1;

/** Every slot in these matches as a named stand-in team, for lists that look names up by id. */
export function slotTeams(
  matches: readonly { teamAId: string; teamBId: string }[],
  numberOf: (match: string) => number | undefined,
): { id: string; name: string }[] {
  const sides = new Set(matches.flatMap((m) => [m.teamAId, m.teamBId]));
  return [...sides].flatMap((id) => {
    const name = slotLabel(id, numberOf);
    return name ? [{ id, name }] : [];
  });
}
