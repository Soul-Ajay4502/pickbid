import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/adminAuth';
import { syncChat } from '@/lib/store';

/** POST — unread support messages for the console badge; also the delivered receipt. */
export async function POST() {
  try {
    const { error, status } = await requireAdmin();
    if (error) return NextResponse.json({ error }, { status });
    const result = await syncChat({ kind: 'platform' });
    return NextResponse.json(result, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    console.error('Error syncing support inbox:', error);
    return NextResponse.json({ error: 'Failed to sync' }, { status: 500 });
  }
}
