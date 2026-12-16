import { NextResponse } from 'next/server';
import { getAdminEngagement } from '@/lib/store';
import { requireAdmin } from '@/lib/adminAuth';

export const dynamic = 'force-dynamic';

/** Daily, weekly and monthly active accounts for each of the last 90 days. */
export async function GET() {
  try {
    const { error, status } = await requireAdmin();
    if (error) return NextResponse.json({ error }, { status });
    return NextResponse.json(await getAdminEngagement(), { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    console.error('Error loading admin engagement:', error);
    return NextResponse.json({ error: 'Failed to load active users' }, { status: 500 });
  }
}
