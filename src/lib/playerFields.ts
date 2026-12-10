import { isTrustedImageUrl } from './imageUrl';

export const BATTING_TYPES = ['Right-Hand Bat', 'Left-Hand Bat'];
export const BOWLING_TYPES = [
  'Right-Arm Fast', 'Right-Arm Medium', 'Right-Arm Off-Spin', 'Right-Arm Leg-Spin',
  'Left-Arm Fast', 'Left-Arm Medium', 'Left-Arm Spin', 'N/A',
];
export const ROLES = ['Batter', 'Bowler', 'All-Rounder', 'Wicket-Keeper Batter'];

const INTEGER_STATS = ['statsMatches', 'statsRuns', 'statsWickets'] as const;
const DECIMAL_STATS = ['statsAverage', 'statsSR'] as const;

/**
 * The checks every write of a card's own details answers to: the players POST
 * (which also requires the identity fields) and the player PUT, which a card's
 * anonymous holder can call. Only the fields present in `body` are checked, so
 * a PUT can send a partial patch. Returns the error to show, or null.
 *
 * Image URLs must be on a trusted host (`isTrustedImageUrl`): an empty photo
 * or receipt is allowed here, and the POST separately insists on a photo.
 */
export function playerFieldsError(body: Record<string, unknown>): string | null {
  const has = (key: string) => key in body && body[key] !== undefined;

  if (has('name')) {
    const name = body.name;
    if (typeof name !== 'string' || !name.trim() || name.trim().length > 80) return 'Name must be 1–80 characters';
  }
  if (has('battingType') && !BATTING_TYPES.includes(body.battingType as string)) return 'Invalid player details';
  if (has('bowlingType') && !BOWLING_TYPES.includes(body.bowlingType as string)) return 'Invalid player details';
  if (has('role') && !ROLES.includes(body.role as string)) return 'Invalid player details';
  if (has('isWicketKeeper') && typeof body.isWicketKeeper !== 'boolean') return 'Invalid player details';
  if (has('photo') && body.photo !== null && body.photo !== '' && !isTrustedImageUrl(body.photo)) {
    return 'Invalid photo URL';
  }
  if (has('paymentProofUrl') && body.paymentProofUrl !== null && body.paymentProofUrl !== '' && !isTrustedImageUrl(body.paymentProofUrl)) {
    return 'Invalid payment proof URL';
  }
  if (has('contactNumber') && body.contactNumber !== null && (typeof body.contactNumber !== 'string' || body.contactNumber.length > 40)) {
    return 'Invalid contact number';
  }
  for (const key of INTEGER_STATS) {
    const v = body[key];
    if (has(key) && v !== null && !(Number.isInteger(v) && (v as number) >= 0 && (v as number) <= 1_000_000)) return 'Invalid stats';
  }
  for (const key of DECIMAL_STATS) {
    const v = body[key];
    if (has(key) && v !== null && !(typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 1_000_000)) return 'Invalid stats';
  }
  return null;
}
