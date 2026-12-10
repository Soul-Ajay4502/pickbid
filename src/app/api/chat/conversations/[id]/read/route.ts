import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { markChatRead } from '@/lib/store';
import { messageIdParam } from '@/lib/chatInput';

/** POST `{ upTo }` — the user has read this conversation up to that message id. */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await auth();
    if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
    const upTo = messageIdParam((await request.json().catch(() => null))?.upTo);
    if (!upTo) return NextResponse.json({ error: 'Invalid upTo' }, { status: 400 });

    const { id } = await params;
    const ok = await markChatRead(id, { kind: 'user', userId: session.user.id }, upTo);
    if (!ok) return NextResponse.json({ error: 'Conversation not found' }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Error marking conversation read:', error);
    return NextResponse.json({ error: 'Failed to mark read' }, { status: 500 });
  }
}
