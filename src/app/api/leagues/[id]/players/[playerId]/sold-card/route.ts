// GET — one player's auction result as a shareable PNG. Ungated like the
// Wrapped poster: it shows only what /watch already broadcast (name, photo,
// role, team, price) and nothing organizer-only.

import { NextRequest, NextResponse } from 'next/server';
import { getLeague, getPlayer, getTeams } from '@/lib/store';
import { renderSoldCard } from './soldCard';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string; playerId: string }> }
) {
  try {
    const { id, playerId } = await params;
    const [league, player, teams] = await Promise.all([getLeague(id), getPlayer(playerId), getTeams(id)]);
    if (!league || !player || player.leagueId !== id) {
      return NextResponse.json({ error: 'Player not found' }, { status: 404 });
    }
    const team = teams.find((t) => t.id === player.teamId);
    // Only a settled result has a card: a sale, or an icon placed in a team
    if (!team || !(player.soldPrice || player.isIcon)) {
      return NextResponse.json({ error: 'This player hasn’t been sold' }, { status: 404 });
    }
    return await renderSoldCard(league, player, team);
  } catch (error) {
    console.error('Error rendering sold card:', error);
    return NextResponse.json({ error: 'Failed to render the card' }, { status: 500 });
  }
}
