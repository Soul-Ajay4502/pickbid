import { NextRequest, NextResponse } from 'next/server';
import { getLeague, cloneLeague, canManageLeague } from '@/lib/store';
import { parsePickPreference } from '@/lib/types';
import { auth } from '@/auth';
import { logActivity } from '@/lib/activityLog';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const session = await auth();
    if (!session?.user?.id || !session.user.email) {
      return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
    }

    const source = await getLeague(id);
    if (!source) {
      return NextResponse.json({ error: 'League not found' }, { status: 404 });
    }
    // A clone carries the roster: names, photos and the accounts each card is
    // linked to. Only the source's organizers may take that, which is also
    // the only place the rail offers *Clone League*. Checked by hand rather than
    // through `requireLeagueManager`, because the clone needs a real account to
    // own it, which the owner console doesn't have.
    if (!(await canManageLeague(session.user.id, source))) {
      return NextResponse.json({ error: 'Only the league organizers can clone it' }, { status: 403 });
    }

    const body = await request.json();
    const { name, conductedBy, totalPlayers, templateId, logoUrl, pickPreference, includeTeams, includePlayers, includeOfficials, preserveAuctionResults } = body;

    const parsedPickPreference = parsePickPreference(pickPreference);
    if (pickPreference !== undefined && parsedPickPreference === undefined) {
      return NextResponse.json({ error: 'Invalid pick preference' }, { status: 400 });
    }

    const overrides = {
      ...(name !== undefined && { name: String(name).trim() }),
      ...(conductedBy !== undefined && { conductedBy: String(conductedBy).trim() }),
      ...(totalPlayers !== undefined && { totalPlayers: Number(totalPlayers) }),
      ...(templateId !== undefined && { templateId }),
      ...(logoUrl !== undefined && { logoUrl }),
      ...(pickPreference !== undefined && { pickPreference: parsedPickPreference }),
    };

    const clone = await cloneLeague(id, session.user.id, session.user.email, overrides, {
      includeTeams,
      includePlayers,
      includeOfficials,
      preserveAuctionResults: Boolean(preserveAuctionResults),
      // Contact numbers are the organisers' private records; the caller runs
      // the source league (checked above), so they can already see them there
      copyContactNumbers: true,
    });

    logActivity(session.user.id, 'league.cloned', { league: clone, subject: `from ${source.name}` });
    return NextResponse.json(clone, { status: 201 });
  } catch (error) {
    console.error('Error cloning league:', error);
    return NextResponse.json({ error: 'Failed to clone league' }, { status: 500 });
  }
}
