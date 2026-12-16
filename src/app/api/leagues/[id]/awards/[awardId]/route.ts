import { NextRequest, NextResponse } from 'next/server';
import { updateAward, deleteAward, AwardError } from '@/lib/store';
import { requireLeagueManager } from '@/lib/leagueAuth';
import { logLeagueActivity } from '@/lib/activityLog';
import { parseAwardInput } from '@/lib/awardInput';

/** Replaces one award's title, recipient and details; its place in the list is kept. */
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; awardId: string }> }
) {
  try {
    const { id, awardId } = await params;
    const access = await requireLeagueManager(id);
    const { error, status } = access;
    if (error) return NextResponse.json({ error }, { status });

    const parsed = parseAwardInput(await request.json().catch(() => null));
    if ('error' in parsed) return NextResponse.json({ error: parsed.error }, { status: 400 });

    const award = await updateAward(id, awardId, parsed.input);
    if (!award) return NextResponse.json({ error: 'Award not found' }, { status: 404 });
    logLeagueActivity(access, 'league.award_updated', award.title);
    return NextResponse.json(award);
  } catch (error) {
    if (error instanceof AwardError) return NextResponse.json({ error: error.message }, { status: 400 });
    console.error('Error updating award:', error);
    return NextResponse.json({ error: 'Failed to update award' }, { status: 500 });
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string; awardId: string }> }
) {
  try {
    const { id, awardId } = await params;
    const access = await requireLeagueManager(id);
    const { error, status } = access;
    if (error) return NextResponse.json({ error }, { status });

    if (!(await deleteAward(id, awardId))) {
      return NextResponse.json({ error: 'Award not found' }, { status: 404 });
    }
    logLeagueActivity(access, 'league.award_removed');
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting award:', error);
    return NextResponse.json({ error: 'Failed to delete award' }, { status: 500 });
  }
}
