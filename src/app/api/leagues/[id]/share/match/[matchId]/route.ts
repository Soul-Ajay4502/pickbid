// GET /api/leagues/[id]/share/match/[matchId]?format=story|post — a finished
// match as a PNG to post. Ungated like the match centre it comes from; the
// awards are derived from the scorecard exactly as the match centre does.

import { NextRequest, NextResponse } from 'next/server';
import { getLeague, getMatches, getScorecard, getTeams } from '@/lib/store';
import { matchNumbers } from '@/lib/bracket';
import { matchAwards, playerMatchLines, replay, summarizeMatch, type MatchAward } from '@/lib/scoring';
import { parseShareFormat } from '@/lib/shareImage';
import { MATCH_STAGE_LABEL, formatFixtureDay, matchNumberLabel } from '@/lib/tournament';
import { renderMatch, type MatchShare } from '../../cards';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; matchId: string }> }
) {
  try {
    const { id, matchId } = await params;
    const [league, matches, teams, card] = await Promise.all([getLeague(id), getMatches(id), getTeams(id), getScorecard(matchId)]);
    const match = matches.find((m) => m.id === matchId);
    if (!league || !match) return NextResponse.json({ error: 'Match not found' }, { status: 404 });

    // A live score is still changing, and an unplayed match has nothing to show
    const phase = match.scoring?.phase;
    const played = phase === 'completed' || (!phase && !!(match.team1Score || match.team2Score || match.winnerTeamId));
    const team1 = teams.find((t) => t.id === match.team1Id);
    const team2 = teams.find((t) => t.id === match.team2Id);
    if (!played || !team1 || !team2) {
      return NextResponse.json({ error: 'This match has no result yet' }, { status: 404 });
    }

    const winner = match.winnerTeamId === team1.id ? team1 : match.winnerTeamId === team2.id ? team2 : null;
    const result = match.scoring?.resultText ?? (winner ? `${winner.name} won` : 'No result');

    const awards: MatchShare['awards'] = [];
    if (card && card.leagueId === id && card.phase === 'completed') {
      const state = replay(card.setup, card.events);
      const found = matchAwards(playerMatchLines(state), summarizeMatch(state));
      const add = (label: string, award: MatchAward | null) => {
        if (award && !awards.some((a) => a.name === award.name)) awards.push({ label, name: award.name, detail: award.detail });
      };
      add('PLAYER OF THE MATCH', found?.playerOfMatch ?? null);
      add('BEST BATTER', found?.bestBatter ?? null);
      add('BEST BOWLER', found?.bestBowler ?? null);
    }

    const number = matchNumbers(matches).get(match.id);
    const kicker = match.stage ? MATCH_STAGE_LABEL[match.stage] : number ? matchNumberLabel(number) : 'Match';
    const date = match.matchDate && /^\d{4}-\d{2}-\d{2}$/.test(match.matchDate) ? formatFixtureDay(match.matchDate) : null;
    const side = (t: typeof team1, score: string | null) => ({
      team: { name: t.name, colorHex: t.colorHex, logoUrl: t.logoUrl },
      score,
      won: winner?.id === t.id,
    });

    return await renderMatch(
      { leagueName: league.name, kicker, date, sides: [side(team1, match.team1Score), side(team2, match.team2Score)], result, awards },
      parseShareFormat(request.nextUrl.searchParams.get('format')),
      'public, max-age=60, s-maxage=300',
    );
  } catch (error) {
    console.error('Error rendering match share image:', error);
    return NextResponse.json({ error: 'Failed to render the image' }, { status: 500 });
  }
}
