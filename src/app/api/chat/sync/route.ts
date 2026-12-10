import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { syncChat } from '@/lib/store';

/**
 * POST /api/chat/sync — the nav's unread badge. A POST because it also writes
 * the delivered receipt (everything so far has now reached this user), though
 * repeating it is harmless. The nav sends it on a slow beat, only while the tab
 * is visible, and never from the immersive screens, which have no nav.
 */
export async function POST() {
  try {
    const session = await auth();
    if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
    const result = await syncChat({ kind: 'user', userId: session.user.id });
    return NextResponse.json(result, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    console.error('Error syncing chat:', error);
    return NextResponse.json({ error: 'Failed to sync' }, { status: 500 });
  }
}
