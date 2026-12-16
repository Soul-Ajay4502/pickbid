import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/adminAuth';
import { listBroadcasts, sendBroadcast } from '@/lib/store';
import { messageInput } from '@/lib/chatInput';

export const dynamic = 'force-dynamic';

const NO_STORE = { 'Cache-Control': 'private, no-store' };
const PAGE_SIZE = 10;

/** GET — past announcements, newest first: `?page`. */
export async function GET(request: NextRequest) {
  try {
    const { error, status } = await requireAdmin();
    if (error) return NextResponse.json({ error }, { status });
    const page = Math.min(Math.max(1, Number.parseInt(request.nextUrl.searchParams.get('page') ?? '1', 10) || 1), 1000);
    const result = await listBroadcasts({ page, size: PAGE_SIZE });
    return NextResponse.json({ ...result, page }, { headers: NO_STORE });
  } catch (error) {
    console.error('Error listing broadcasts:', error);
    return NextResponse.json({ error: 'Failed to load broadcasts' }, { status: 500 });
  }
}

/**
 * POST — announce `{ body, attachmentUrl?, clientId }` to every account, as
 * Pickbid. Retrying the same clientId is safe: it never announces twice.
 */
export async function POST(request: NextRequest) {
  try {
    const { error, status } = await requireAdmin();
    if (error) return NextResponse.json({ error }, { status });
    const input = messageInput(await request.json().catch(() => null));
    if ('error' in input) return NextResponse.json({ error: input.error }, { status: 400 });
    const broadcast = await sendBroadcast(input);
    return NextResponse.json({ broadcast }, { status: 201, headers: NO_STORE });
  } catch (error) {
    console.error('Error sending broadcast:', error);
    return NextResponse.json({ error: 'Failed to send broadcast' }, { status: 500 });
  }
}
