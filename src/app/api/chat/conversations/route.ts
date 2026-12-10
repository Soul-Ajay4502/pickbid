import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { listUserConversations } from '@/lib/store';

export const dynamic = 'force-dynamic';

/** GET /api/chat/conversations — the signed-in user's inbox, most recent first. */
export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
    const conversations = await listUserConversations(session.user.id);
    return NextResponse.json({ conversations }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    console.error('Error listing conversations:', error);
    return NextResponse.json({ error: 'Failed to load conversations' }, { status: 500 });
  }
}
