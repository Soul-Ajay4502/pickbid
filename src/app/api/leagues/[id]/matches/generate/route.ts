import { NextRequest, NextResponse } from 'next/server';
import { getMatches, getTeams, createMatches } from '@/lib/store';
import { requireLeagueManager } from '@/lib/leagueAuth';
import { logLeagueActivity } from '@/lib/activityLog';
import { revalidateHub } from '@/lib/tournamentHub';
import {
  assignRounds,
  buildKnockout,
  isIsoDate,
  knockoutError,
  manualFixtureError,
  parseFixtureConfig,
  parseKnockoutConfig,
  parseManualMatches,
  scheduleFixtures,
  validateFixture,
  type FixtureConfig,
  type FixtureMatch,
  type KnockoutConfig,
  type PossibleMatch,
} from '@/lib/fixtures';

// 20 teams home-and-away is 380 matches; anything past this is a mistake.
const MAX_FIXTURES = 500;

/**
 * Saves a fixture the organizer previewed on the matches screen. The client
 * sends the exact matches it showed, in order, with the config that produced
 * them; this re-validates that list against the league's *current* teams with
 * the same `validateFixture` the generator uses — so only this league's teams
 * can appear, and a fixture built before a team was added or removed is refused
 * rather than saved half-right. Rounds are worked out here from the order, and
 * dates from the optional schedule. Existing matches are left alone.
 *
 * Knockout rounds come as their config, not as matches: a config has exactly
 * one bracket, so `buildKnockout` here gives the matches the preview showed.
 * Either part may be left out — `config: null` with `matches: []` adds only
 * knockouts, for a league whose fixtures already exist.
 *
 * A list written by hand comes instead as `manual`: each match with its own
 * stage and date, and sides that may be slots. There is no config to hold it
 * to, so it is checked by `manualFixtureError` alone.
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  try {
    const access = await requireLeagueManager(id);
    const { error, status, league } = access;
    if (error !== null) return NextResponse.json({ error }, { status });

    const body = await request.json().catch(() => null);
    const save = async (fixtures: Parameters<typeof createMatches>[1]) => {
      const matches = await createMatches(id, fixtures);
      revalidateHub(league.slug);
      logLeagueActivity(access, 'match.fixtures_generated', `${matches.length} match${matches.length === 1 ? '' : 'es'}`);
      return NextResponse.json(matches, { status: 201 });
    };

    if (body?.manual != null) {
      const manual = parseManualMatches(body.manual);
      if (!manual) return NextResponse.json({ error: 'The fixture is malformed' }, { status: 400 });
      if (manual.length > MAX_FIXTURES) {
        return NextResponse.json({ error: `A fixture can have at most ${MAX_FIXTURES} matches` }, { status: 400 });
      }
      const [teams, saved] = await Promise.all([getTeams(id), getMatches(id)]);
      const problem = manualFixtureError(manual, teams.map((t) => t.id), saved.map((m) => m.id), saved.length + 1);
      if (problem) return NextResponse.json({ error: problem }, { status: 400 });
      return await save(manual.map((m) => ({ team1Id: m.teamAId, team2Id: m.teamBId, matchDate: m.date, stage: m.stage })));
    }

    let config: FixtureConfig | null = null;
    if (body?.config != null) {
      const parsed = parseFixtureConfig(body.config);
      if (!parsed.ok) return NextResponse.json({ error: parsed.message }, { status: 400 });
      config = parsed.config;
    }
    let knockout: KnockoutConfig | null = null;
    if (body?.knockout != null) {
      const parsed = parseKnockoutConfig(body.knockout);
      if (!parsed.ok) return NextResponse.json({ error: parsed.message }, { status: 400 });
      knockout = parsed.config;
    }

    const raw: unknown = body?.matches;
    if (!Array.isArray(raw) || (config ? raw.length === 0 : raw.length > 0 || !knockout)) {
      return NextResponse.json({ error: 'The fixture has no matches' }, { status: 400 });
    }
    if (raw.length > MAX_FIXTURES) {
      return NextResponse.json({ error: `A fixture can have at most ${MAX_FIXTURES} matches` }, { status: 400 });
    }
    const order: PossibleMatch[] = [];
    for (const m of raw) {
      if (!m || typeof m.team1Id !== 'string' || typeof m.team2Id !== 'string') {
        return NextResponse.json({ error: 'The fixture is malformed' }, { status: 400 });
      }
      order.push({ teamAId: m.team1Id, teamBId: m.team2Id });
    }

    let schedule: { startDate: string; daysBetweenRounds: number } | null = null;
    if (body.schedule != null) {
      if (!isIsoDate(body.schedule.startDate)) return NextResponse.json({ error: 'Invalid start date' }, { status: 400 });
      const gap = Math.floor(Number(body.schedule.daysBetweenRounds));
      schedule = { startDate: body.schedule.startDate, daysBetweenRounds: Number.isFinite(gap) ? Math.min(60, Math.max(0, gap)) : 0 };
    }

    // Name order, as the matches screen generates in.
    const teams = (await getTeams(id)).sort((a, b) => a.name.localeCompare(b.name));
    const labels = Object.fromEntries(teams.map((t) => [t.id, t.name]));
    const teamIds = teams.map((t) => t.id);
    const check = config && validateFixture(teamIds, order, config, labels);
    if (check && !check.valid) {
      return NextResponse.json(
        { error: `${check.errors[0].message} Reload the page and generate the fixture again.`, issues: check.errors },
        { status: 400 },
      );
    }

    const problem = knockout && knockoutError(knockout, teamIds);
    if (problem) {
      return NextResponse.json({ error: `${problem} Reload the page and generate the fixture again.` }, { status: 400 });
    }

    const rounds = assignRounds(order);
    const fixture: FixtureMatch[] = order.map((m, i) => ({ ...m, round: rounds[i] }));
    if (knockout) fixture.push(...buildKnockout(knockout, fixture));
    const dated = schedule
      ? scheduleFixtures(fixture, schedule)
      : fixture.map((m) => ({ ...m, matchDate: null }));

    return await save(dated.map((m) => ({ team1Id: m.teamAId, team2Id: m.teamBId, matchDate: m.matchDate, stage: m.stage ?? null })));
  } catch (err) {
    console.error('Failed to save fixtures:', err);
    return NextResponse.json({ error: 'Failed to save fixtures' }, { status: 500 });
  }
}
