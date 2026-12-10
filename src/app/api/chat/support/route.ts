import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { getOrCreateSupportConversation } from '@/lib/store';

/** POST /api/chat/support — the signed-in user's support conversation, created on first use. */
export async function POST() {
  try {
    const session = await auth();
    if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
    const id = await getOrCreateSupportConversation(session.user.id);
    if (!id) return NextResponse.json({ error: 'Account not found' }, { status: 404 });
    return NextResponse.json({ id }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    console.error('Error opening support conversation:', error);
    return NextResponse.json({ error: 'Failed to open support' }, { status: 500 });
  }
}
