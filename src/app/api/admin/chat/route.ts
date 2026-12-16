import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/adminAuth';
import { getOrCreateSupportConversation, listSupportInbox, SUPPORT_INBOX_FILTERS, type SupportInboxFilter } from '@/lib/store';

export const dynamic = 'force-dynamic';

const NO_STORE = { 'Cache-Control': 'private, no-store' };
const PAGE_SIZE = 30;

/** GET — one page of the help desk, or of what went out as Pickbid: `?filter=open|unread|resolved|all|updates&q&page`. */
export async function GET(request: NextRequest) {
  try {
    const { error, status } = await requireAdmin();
    if (error) return NextResponse.json({ error }, { status });

    const params = request.nextUrl.searchParams;
    const rawFilter = params.get('filter') ?? 'open';
    const filter: SupportInboxFilter = Object.hasOwn(SUPPORT_INBOX_FILTERS, rawFilter) ? (rawFilter as SupportInboxFilter) : 'open';
    const q = (params.get('q') ?? '').trim().slice(0, 100);
    const page = Math.min(Math.max(1, Number.parseInt(params.get('page') ?? '1', 10) || 1), 1000);

    const result = await listSupportInbox({ filter, q, page, size: PAGE_SIZE });
    return NextResponse.json({ ...result, page }, { headers: NO_STORE });
  } catch (error) {
    console.error('Error listing support inbox:', error);
    return NextResponse.json({ error: 'Failed to load inbox' }, { status: 500 });
  }
}

/** POST `{ userId }` — open (or create) the support conversation with that account. */
export async function POST(request: NextRequest) {
  try {
    const { error, status } = await requireAdmin();
    if (error) return NextResponse.json({ error }, { status });

    const userId = (await request.json().catch(() => null))?.userId;
    if (typeof userId !== 'string' || !userId || userId.length > 255) {
      return NextResponse.json({ error: 'Invalid userId' }, { status: 400 });
    }
    const id = await getOrCreateSupportConversation(userId);
    if (!id) return NextResponse.json({ error: 'Account not found' }, { status: 404 });
    return NextResponse.json({ id }, { headers: NO_STORE });
  } catch (error) {
    console.error('Error opening support conversation:', error);
    return NextResponse.json({ error: 'Failed to open conversation' }, { status: 500 });
  }
}
