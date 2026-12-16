import { NextRequest, NextResponse } from 'next/server';
import { getMatches, getMatch, getTeams, createMatch, deleteMatch, setMatchStage, setMatchTeams } from '@/lib/store';
import { requireLeagueManager } from '@/lib/leagueAuth';
import { logLeagueActivity } from '@/lib/activityLog';
import { revalidateHub } from '@/lib/tournamentHub';
import { parseMatchStage } from '@/lib/types';

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const matches = await getMatches(id);
  return NextResponse.json(matches);
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const access = await requireLeagueManager(id);
  const { error, status, league } = access;
  if (error !== null) return NextResponse.json({ error }, { status });

  const body = await request.json();
  const { team1Id, team2Id, team1Score, team2Score, winnerTeamId, matchDate } = body;
  if (!team1Id || !team2Id) return NextResponse.json({ error: 'team1Id and team2Id required' }, { status: 400 });
  const stage = parseMatchStage(body.stage);
  if (stage === undefined) return NextResponse.json({ error: 'Unknown match stage' }, { status: 400 });

  const match = await createMatch({ leagueId: id, team1Id, team2Id, team1Score, team2Score, winnerTeamId, matchDate, stage });
  revalidateHub(league.slug);
  logLeagueActivity(access, 'match.created');
  return NextResponse.json(match, { status: 201 });
}

const TEAMS_REFUSED = {
  missing: ['Match not found', 404],
  started: ['This match has already started, so its teams are fixed', 409],
  'not-knockout': ['Only a knockout match can have its teams changed', 400],
  'same-team': ['A match needs two different teams', 400],
} as const;

/**
 * Tags an existing match with its stage — a semi-final, the final — or puts it
 * back in the league stage with `stage: null`. Only the stage: results are
 * written by the scorer or the add form, never here. A decided final is what
 * crowns the Tournament Hub's champion, and staged matches leave the table.
 *
 * Or, with `team1Id` / `team2Id` in place of `stage`, names the teams of an
 * unplayed knockout match whose placeholder the results can't settle.
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const access = await requireLeagueManager(id);
    const { error, status, league } = access;
    if (error !== null) return NextResponse.json({ error }, { status });

    const body = await request.json().catch(() => null);
    const matchId = typeof body?.matchId === 'string' ? body.matchId : '';
    if (!matchId) return NextResponse.json({ error: 'matchId required' }, { status: 400 });

    if (body.team1Id !== undefined || body.team2Id !== undefined) {
      const known = new Set((await getTeams(id)).map((t) => t.id));
      const sides: { team1Id?: string; team2Id?: string } = {};
      for (const side of ['team1Id', 'team2Id'] as const) {
        if (body[side] === undefined) continue;
        if (!known.has(body[side])) return NextResponse.json({ error: 'Choose a team in this league' }, { status: 400 });
        sides[side] = body[side];
      }
      const outcome = await setMatchTeams(id, matchId, sides);
      if (outcome !== 'ok') {
        const [message, code] = TEAMS_REFUSED[outcome];
        return NextResponse.json({ error: message }, { status: code });
      }
      revalidateHub(league.slug);
      logLeagueActivity(access, 'match.teams_set');
      return NextResponse.json(await getMatch(id, matchId));
    }

    const stage = parseMatchStage(body.stage);
    if (stage === undefined) return NextResponse.json({ error: 'Unknown match stage' }, { status: 400 });

    const match = await setMatchStage(id, matchId, stage);
    if (!match) return NextResponse.json({ error: 'Match not found' }, { status: 404 });
    revalidateHub(league.slug);
    logLeagueActivity(access, 'match.stage_changed');
    return NextResponse.json(match);
  } catch (error) {
    console.error('Error updating match stage:', error);
    return NextResponse.json({ error: 'Failed to update match' }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const access = await requireLeagueManager(id);
  const { error, status, league } = access;
  if (error !== null) return NextResponse.json({ error }, { status });

  const { matchId } = await request.json();
  if (!matchId) return NextResponse.json({ error: 'matchId required' }, { status: 400 });
  await deleteMatch(id, matchId);
  revalidateHub(league.slug);
  logLeagueActivity(access, 'match.deleted');
  return NextResponse.json({ success: true });
}
