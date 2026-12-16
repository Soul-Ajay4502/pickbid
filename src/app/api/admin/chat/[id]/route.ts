import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/adminAuth';
import { getChatThread, getConversationSummary, markChatRead, sendChatMessage, setSupportStatus } from '@/lib/store';
import { messageIdParam, messageInput, threadCursor } from '@/lib/chatInput';

export const dynamic = 'force-dynamic';

// The owner answers as the platform, in its own threads with users (support and
// updates) — the store refuses a direct or group chat as if it didn't exist.
const PLATFORM = { kind: 'platform' } as const;
const NO_STORE = { 'Cache-Control': 'private, no-store' };

/** GET — a page of a support or updates thread (`?after` to poll, `?before` for history). */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { error, status } = await requireAdmin();
    if (error) return NextResponse.json({ error }, { status });
    const { id } = await params;
    const cursor = threadCursor(request.nextUrl.searchParams);

    const thread = await getChatThread(id, PLATFORM, cursor);
    if (!thread) return NextResponse.json({ error: 'Conversation not found' }, { status: 404 });
    const conversation = cursor.after === undefined && cursor.before === undefined
      ? await getConversationSummary(id, PLATFORM)
      : undefined;
    return NextResponse.json({ ...thread, conversation }, { headers: NO_STORE });
  } catch (error) {
    console.error('Error reading support conversation:', error);
    return NextResponse.json({ error: 'Failed to load messages' }, { status: 500 });
  }
}

/** POST — reply as Pickbid Support: `{ body, attachmentUrl?, clientId }`. */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { error, status } = await requireAdmin();
    if (error) return NextResponse.json({ error }, { status });
    const input = messageInput(await request.json().catch(() => null));
    if ('error' in input) return NextResponse.json({ error: input.error }, { status: 400 });

    const { id } = await params;
    const message = await sendChatMessage(id, PLATFORM, input);
    if (!message) return NextResponse.json({ error: 'Conversation not found' }, { status: 404 });
    if (message === 'conflict') return NextResponse.json({ error: 'Duplicate clientId' }, { status: 409 });
    return NextResponse.json({ message }, { status: 201, headers: NO_STORE });
  } catch (error) {
    console.error('Error sending support reply:', error);
    return NextResponse.json({ error: 'Failed to send message' }, { status: 500 });
  }
}

/** PATCH `{ status?: 'open' | 'resolved', readUpTo?: id }`. */
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { error, status } = await requireAdmin();
    if (error) return NextResponse.json({ error }, { status });
    const body = await request.json().catch(() => null);
    const { id } = await params;

    if (body?.status !== undefined) {
      if (body.status !== 'open' && body.status !== 'resolved') {
        return NextResponse.json({ error: 'Invalid status' }, { status: 400 });
      }
      if (!(await setSupportStatus(id, body.status))) {
        return NextResponse.json({ error: 'Conversation not found' }, { status: 404 });
      }
    }
    if (body?.readUpTo !== undefined) {
      const upTo = messageIdParam(body.readUpTo);
      if (!upTo) return NextResponse.json({ error: 'Invalid readUpTo' }, { status: 400 });
      if (!(await markChatRead(id, PLATFORM, upTo))) {
        return NextResponse.json({ error: 'Conversation not found' }, { status: 404 });
      }
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Error updating support conversation:', error);
    return NextResponse.json({ error: 'Failed to update conversation' }, { status: 500 });
  }
}
