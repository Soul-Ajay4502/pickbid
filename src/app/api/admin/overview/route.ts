import { NextResponse } from 'next/server';
import { getAdminOverview } from '@/lib/store';
import { requireAdmin } from '@/lib/adminAuth';

export const dynamic = 'force-dynamic';

/**
 * The analytics view: platform totals, growth, distributions and the short
 * leaderboards — aggregates only. The league, user and activity lists are
 * paginated in the database by their own endpoints, so this payload stays the
 * same size however large the platform grows.
 */
export async function GET() {
  try {
    const { error, status } = await requireAdmin();
    if (error) return NextResponse.json({ error }, { status });

    const overview = await getAdminOverview();
    return NextResponse.json(overview, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    console.error('Error building admin overview:', error);
    return NextResponse.json({ error: 'Failed to load admin data' }, { status: 500 });
  }
}
