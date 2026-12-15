/**
 * Request-body validation for a league award, shared by the create (POST) and
 * edit (PUT) handlers so the two can't accept different shapes. Whether a
 * linked team or card really belongs to the league is the store's check —
 * this only judges the shape.
 */

export const AWARD_TITLE_MAX = 60;
export const AWARD_RECIPIENT_MAX = 80;
export const AWARD_DETAILS_MAX = 200;

/**
 * An award as the client sends it. At most one of `teamId` / `playerId`: an
 * honour goes to a team or to a player, and a free-text `recipientName` covers
 * anyone else (an umpire, a volunteer). All three empty means "not announced
 * yet".
 */
export interface AwardInput {
  title: string;
  recipientName: string;
  teamId: string | null;
  playerId: string | null;
  details: string | null;
}

function optionalId(value: unknown): string | null | undefined {
  if (value === undefined || value === null || value === '') return null;
  return typeof value === 'string' ? value : undefined;
}

export function parseAwardInput(body: unknown): { input: AwardInput } | { error: string } {
  if (!body || typeof body !== 'object') return { error: 'Invalid request body' };
  const b = body as Record<string, unknown>;

  const title = typeof b.title === 'string' ? b.title.trim() : '';
  if (!title) return { error: 'Award title is required' };
  if (title.length > AWARD_TITLE_MAX) return { error: `Award title must be at most ${AWARD_TITLE_MAX} characters` };

  if (b.recipientName !== undefined && b.recipientName !== null && typeof b.recipientName !== 'string') {
    return { error: 'Invalid recipient name' };
  }
  const recipientName = typeof b.recipientName === 'string' ? b.recipientName.trim() : '';
  if (recipientName.length > AWARD_RECIPIENT_MAX) {
    return { error: `Recipient name must be at most ${AWARD_RECIPIENT_MAX} characters` };
  }

  const teamId = optionalId(b.teamId);
  const playerId = optionalId(b.playerId);
  if (teamId === undefined || playerId === undefined) return { error: 'Invalid recipient' };
  if (teamId && playerId) return { error: 'An award goes to a team or a player, not both' };

  if (b.details !== undefined && b.details !== null && typeof b.details !== 'string') {
    return { error: 'Invalid details' };
  }
  const details = typeof b.details === 'string' ? b.details.trim() : '';
  if (details.length > AWARD_DETAILS_MAX) return { error: `Details must be at most ${AWARD_DETAILS_MAX} characters` };

  return { input: { title, recipientName, teamId, playerId, details: details || null } };
}
