import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { getChatThread, getConversationSummary, sendChatMessage } from '@/lib/store';
import { logActivity } from '@/lib/activityLog';
import { messageInput, threadCursor } from '@/lib/chatInput';
import { withinRateLimit, RATE_LIMITED } from '@/lib/rateLimit';

export const dynamic = 'force-dynamic';

const NO_STORE = { 'Cache-Control': 'private, no-store' };

/**
 * GET — a page of the thread. `?after=<id>` is the open thread's poll (only
 * newer messages); without it, the newest page plus the conversation's inbox
 * row, or `?before=<id>` for older history. 404 for anyone not in it.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await auth();
    if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
    const { id } = await params;
    const viewer = { kind: 'user', userId: session.user.id } as const;
    const cursor = threadCursor(request.nextUrl.searchParams);

    const thread = await getChatThread(id, viewer, cursor);
    if (!thread) return NextResponse.json({ error: 'Conversation not found' }, { status: 404 });
    const conversation = cursor.after === undefined && cursor.before === undefined
      ? await getConversationSummary(id, viewer)
      : undefined;
    return NextResponse.json({ ...thread, conversation }, { headers: NO_STORE });
  } catch (error) {
    console.error('Error reading conversation:', error);
    return NextResponse.json({ error: 'Failed to load messages' }, { status: 500 });
  }
}

/** POST — send `{ body, attachmentUrl?, clientId }`. Retrying the same clientId is safe. */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await auth();
    if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
    if (!(await withinRateLimit('chat-send', session.user.id, 30, 60))) {
      return NextResponse.json(RATE_LIMITED, { status: 429 });
    }
    const input = messageInput(await request.json().catch(() => null));
    if ('error' in input) return NextResponse.json({ error: input.error }, { status: 400 });

    const { id } = await params;
    const message = await sendChatMessage(id, { kind: 'user', userId: session.user.id }, input);
    if (!message) return NextResponse.json({ error: 'Conversation not found' }, { status: 404 });
    if (message === 'readonly') return NextResponse.json({ error: 'Only Pickbid can post in this conversation' }, { status: 403 });
    if (message === 'conflict') return NextResponse.json({ error: 'Duplicate clientId' }, { status: 409 });
    // Support is the only conversation a user can post in today
    logActivity(session.user.id, 'account.support_message');
    return NextResponse.json({ message }, { status: 201, headers: NO_STORE });
  } catch (error) {
    console.error('Error sending message:', error);
    return NextResponse.json({ error: 'Failed to send message' }, { status: 500 });
  }
}
