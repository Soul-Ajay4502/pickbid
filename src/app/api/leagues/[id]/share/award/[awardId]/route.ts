// GET /api/leagues/[id]/share/award/[awardId]?format=story|post — an announced
// honour as a PNG to post. Readable exactly where the awards are: anyone on a
// public league, the members and organizers of a private one.

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { canManageLeague, getAwards, getLeague, getTeams, isLeagueMember } from '@/lib/store';
import { isAdmin } from '@/lib/adminAuth';
import { parseShareFormat } from '@/lib/shareImage';
import { renderAward } from '../../cards';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; awardId: string }> }
) {
  try {
    const { id, awardId } = await params;
    const league = await getLeague(id);
    if (!league) return NextResponse.json({ error: 'League not found' }, { status: 404 });
    if (!league.isPublic) {
      const [session, platformAdmin] = await Promise.all([auth(), isAdmin()]);
      const userId = session?.user?.id;
      const allowed = platformAdmin || (await canManageLeague(userId, league)) || (await isLeagueMember(userId, league));
      if (!allowed) return NextResponse.json({ error: 'Only this league’s players and organizers can see its awards' }, { status: userId ? 403 : 401 });
    }

    const [awards, teams] = await Promise.all([getAwards(id), getTeams(id, league)]);
    const award = awards.find((a) => a.id === awardId);
    const recipient = award && (award.player?.name ?? award.team?.name ?? award.recipientName);
    // An award still to be announced has no winner to show
    if (!award || !recipient) return NextResponse.json({ error: 'This award hasn’t been announced' }, { status: 404 });

    // The team it went to, or the team its winner plays for — with its logo, which the award doesn't carry
    const teamName = award.team?.name ?? award.player?.teamName ?? null;
    const team = (award.teamId ? teams.find((t) => t.id === award.teamId) : null)
      ?? (teamName ? teams.find((t) => t.name === teamName) : null);

    return await renderAward(
      {
        leagueName: league.name,
        title: award.title,
        recipient,
        photo: award.player?.photo || null,
        team: team ? { name: team.name, colorHex: team.colorHex, logoUrl: team.logoUrl } : null,
        details: award.details,
      },
      parseShareFormat(request.nextUrl.searchParams.get('format')),
      league.isPublic ? 'public, max-age=60, s-maxage=300' : 'private, no-store',
    );
  } catch (error) {
    console.error('Error rendering award share image:', error);
    return NextResponse.json({ error: 'Failed to render the image' }, { status: 500 });
  }
}
