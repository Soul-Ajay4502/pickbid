import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { getSeasonsForUser } from '@/lib/store';

/**
 * GET /api/profile/seasons — every league the signed-in user has a card in,
 * with the team and price the auction gave them, for the team history on
 * /profile.
 *
 * Scoped to the session user by construction, like the certificates route:
 * there is no id in the URL to tamper with.
 */
export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
    }
    const seasons = await getSeasonsForUser(session.user.id);
    return NextResponse.json({ seasons }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    console.error('Error fetching profile seasons:', error);
    return NextResponse.json({ error: 'Failed to fetch seasons' }, { status: 500 });
  }
}
