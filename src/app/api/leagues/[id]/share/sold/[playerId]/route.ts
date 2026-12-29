// GET /api/leagues/[id]/share/sold/[playerId]?format=story|post — one sale as
// a PNG to post. Ungated like /watch and the Wrapped poster: it shows only
// what the spectator screen already broadcast (name, photo, team, price).

import { NextRequest, NextResponse } from 'next/server';
import { getLeague, getPlayer, getTeams } from '@/lib/store';
import { parseShareFormat } from '@/lib/shareImage';
import { renderSold } from '../../cards';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; playerId: string }> }
) {
  try {
    const { id, playerId } = await params;
    const [league, player] = await Promise.all([getLeague(id), getPlayer(playerId)]);
    if (!league || !player || player.leagueId !== id) {
      return NextResponse.json({ error: 'Player not found' }, { status: 404 });
    }
    const team = player.teamId ? (await getTeams(id, league)).find((t) => t.id === player.teamId) : null;
    // Only a decided sale, or an icon pick, has anything to celebrate
    const price = player.soldPrice && player.soldPrice > 0 ? player.soldPrice : null;
    if (!team || (price === null && !player.isIcon)) {
      return NextResponse.json({ error: 'This player hasn’t been sold' }, { status: 404 });
    }
    return await renderSold(
      {
        leagueName: league.name,
        name: player.name,
        role: player.role,
        photo: player.photo,
        team: { name: team.name, colorHex: team.colorHex, logoUrl: team.logoUrl },
        price,
        preAssignedRole: player.preAssignedRole ?? null,
      },
      parseShareFormat(request.nextUrl.searchParams.get('format')),
      'public, max-age=60, s-maxage=300',
    );
  } catch (error) {
    console.error('Error rendering sold share image:', error);
    return NextResponse.json({ error: 'Failed to render the image' }, { status: 500 });
  }
}
