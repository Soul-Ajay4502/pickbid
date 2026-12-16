// League awards — Winners, Runners-up, MVP, Best Bowler, or any honour the
// organizers name.
//
// Organizers (creator, co-organizers, the platform owner) write them through
// `requireLeagueManager`. Everyone who can see the league reads them: anyone
// on a public league, members only on a private one. The response carries the
// caller's `canManage`, so it is per-viewer and never shared-cached.

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import {
  getLeague, canManageLeague, isLeagueMember, getAwards, createAward, reorderAwards, AwardError,
} from '@/lib/store';
import { requireLeagueManager } from '@/lib/leagueAuth';
import { logLeagueActivity } from '@/lib/activityLog';
import { isAdmin } from '@/lib/adminAuth';
import { parseAwardInput } from '@/lib/awardInput';
import type { LeagueAwardsResponse } from '@/lib/types';

const PRIVATE = { 'Cache-Control': 'private, no-store' };

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const [session, league, platformAdmin] = await Promise.all([auth(), getLeague(id), isAdmin()]);
    if (!league) return NextResponse.json({ error: 'League not found' }, { status: 404 });

    const userId = session?.user?.id;
    const canManage = platformAdmin || (await canManageLeague(userId, league));
    if (!canManage && !league.isPublic && !(await isLeagueMember(userId, league))) {
      return NextResponse.json(
        { error: userId ? 'Only this league\'s players and organizers can view its awards' : 'Unauthorised' },
        { status: userId ? 403 : 401, headers: PRIVATE }
      );
    }

    const awards = await getAwards(id);
    return NextResponse.json<LeagueAwardsResponse>({ canManage, awards }, { headers: PRIVATE });
  } catch (error) {
    console.error('Error fetching awards:', error);
    return NextResponse.json({ error: 'Failed to fetch awards' }, { status: 500 });
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const access = await requireLeagueManager(id);
    const { error, status } = access;
    if (error) return NextResponse.json({ error }, { status });

    const parsed = parseAwardInput(await request.json().catch(() => null));
    if ('error' in parsed) return NextResponse.json({ error: parsed.error }, { status: 400 });

    const award = await createAward(id, parsed.input);
    logLeagueActivity(access, 'league.award_added', award.title);
    return NextResponse.json(award, { status: 201 });
  } catch (error) {
    if (error instanceof AwardError) return NextResponse.json({ error: error.message }, { status: 400 });
    console.error('Error creating award:', error);
    return NextResponse.json({ error: 'Failed to create award' }, { status: 500 });
  }
}

/** Reorders the list: `{ order: [awardId, …] }`, every award of the league exactly once. */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const { error, status } = await requireLeagueManager(id);
    if (error) return NextResponse.json({ error }, { status });

    const body = await request.json().catch(() => null);
    const order: unknown = body?.order;
    if (!Array.isArray(order) || !order.every((v) => typeof v === 'string')) {
      return NextResponse.json({ error: 'order must be a list of award ids' }, { status: 400 });
    }

    const awards = await reorderAwards(id, order);
    return NextResponse.json(awards);
  } catch (error) {
    if (error instanceof AwardError) return NextResponse.json({ error: error.message }, { status: 409 });
    console.error('Error reordering awards:', error);
    return NextResponse.json({ error: 'Failed to reorder awards' }, { status: 500 });
  }
}
