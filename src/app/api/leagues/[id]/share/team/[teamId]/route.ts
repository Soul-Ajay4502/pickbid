// GET /api/leagues/[id]/share/team/[teamId]?format=story|post — a team's squad
// and table place as a PNG to post. Visible exactly where the team page is: to
// anyone on a public league (whose hub already lists every squad), and only to
// the organizers of a private one.

import { NextRequest, NextResponse } from 'next/server';
import { getLeague, getMatches, getPlayers, getTeams } from '@/lib/store';
import { requireLeagueManager } from '@/lib/leagueAuth';
import { calcStandings } from '@/lib/standings';
import { parseShareFormat } from '@/lib/shareImage';
import { preAssignedLabel } from '@/lib/utils';
import { renderTeam } from '../../cards';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function ordinal(n: number): string {
  const tens = n % 100;
  const suffix = tens >= 11 && tens <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th';
  return `${n}${suffix}`;
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; teamId: string }> }
) {
  try {
    const { id, teamId } = await params;
    const league = await getLeague(id);
    if (!league) return NextResponse.json({ error: 'League not found' }, { status: 404 });
    if (!league.isPublic) {
      const { error, status } = await requireLeagueManager(id);
      if (error !== null) return NextResponse.json({ error }, { status });
    }

    const [teams, players, matches] = await Promise.all([getTeams(id, league), getPlayers(id), getMatches(id)]);
    const team = teams.find((t) => t.id === teamId);
    if (!team) return NextResponse.json({ error: 'Team not found' }, { status: 404 });

    // Icons first, then the biggest buys, as on the hub
    const squad = players
      .filter((p) => p.teamId === team.id)
      .sort((a, b) => Number(!!b.isIcon) - Number(!!a.isIcon) || (b.soldPrice ?? 0) - (a.soldPrice ?? 0) || a.name.localeCompare(b.name));
    const lead = squad.find((p) => p.photo);

    const standings = calcStandings(teams, matches);
    const place = standings.findIndex((s) => s.team.id === team.id);
    const mine = standings[place];
    const standing = mine && mine.played > 0
      ? `${ordinal(place + 1)} in the table · ${mine.played} played`
      : null;

    return await renderTeam(
      {
        leagueName: league.name,
        team: { name: team.name, colorHex: team.colorHex, logoUrl: team.logoUrl },
        squad: squad.map((p) => ({ name: p.name, price: p.soldPrice && p.soldPrice > 0 ? p.soldPrice : null, tag: preAssignedLabel(p)?.toUpperCase() ?? null })),
        leadPhoto: lead?.photo ?? null,
        standing,
      },
      parseShareFormat(request.nextUrl.searchParams.get('format')),
      // A private league's squad must never sit in a shared cache
      league.isPublic ? 'public, max-age=60, s-maxage=300' : 'private, no-store',
    );
  } catch (error) {
    console.error('Error rendering team share image:', error);
    return NextResponse.json({ error: 'Failed to render the image' }, { status: 500 });
  }
}
