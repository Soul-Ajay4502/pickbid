import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildTournamentHub,
  formatDateRange,
  isValidTournamentSlug,
  parseHubSettings,
  slugify,
  tournamentTitle,
  uniqueSlugs,
  visibleSections,
} from './tournament';
import { calcStandings } from './standings';
import type { PublicLeagueView, PublicMatch, PublicPlayer, PublicTeam, Team } from './types';

// ── Fixtures ─────────────────────────────────────────────────────────────────

function team(id: string, name: string, players: PublicPlayer[] = []): PublicTeam {
  return { id, name, colorHex: '#22c55e', logoUrl: '', budget: 10000, minPlayers: 11, maxPlayers: 15, spent: 0, players, officials: [] };
}

function player(id: string, extra: Partial<PublicPlayer> = {}): PublicPlayer {
  return {
    id, name: `Player ${id}`, photo: '', role: 'Batter', battingType: 'Right-Hand Bat', bowlingType: 'N/A',
    isWicketKeeper: false, isIcon: false, preAssignedRole: null, teamId: null, soldPrice: null, statsMatches: null, statsRuns: null,
    statsWickets: null, statsAverage: null, statsSR: null, createdAt: '2026-01-01T00:00:00.000Z', ...extra,
  };
}

function match(id: string, t1: PublicTeam, t2: PublicTeam, extra: Partial<PublicMatch> = {}): PublicMatch {
  const winner = extra.winnerTeamId ?? null;
  return {
    id, team1Id: t1.id, team2Id: t2.id, team1Name: t1.name, team2Name: t2.name, team1Color: t1.colorHex, team2Color: t2.colorHex,
    team1Score: null, team2Score: null, winnerTeamId: winner,
    winnerTeamName: winner === t1.id ? t1.name : winner === t2.id ? t2.name : null,
    matchDate: null, stage: null, createdAt: `2026-10-01T00:00:00.00${id.length}Z`,
    played: !!(extra.team1Score || extra.team2Score || winner), scoring: null, ...extra,
  };
}

function view(extra: Partial<PublicLeagueView> = {}): PublicLeagueView {
  return {
    id: 'league-1', name: 'Thirumarady Softball Premier League', conductedBy: 'TSPL Committee', logoUrl: '', templateId: 'classic-green', cardStyle: 'spotlight',
    totalPlayers: 110, registrationClosed: false, createdAt: '2026-01-01T00:00:00.000Z', slug: 'tspl-2026',
    shortName: 'TSPL', season: 'Season 3', description: null, venue: null, startDate: null, endDate: null, auctionAt: null,
    overs: 6, ballType: null, coverUrl: null, hubHiddenSections: [], teams: [], soldPlayers: [], unsoldPlayers: [],
    availablePlayers: [], matches: [], standings: [], sponsors: [], auctionStatus: 'not-started', liveAuction: null,
    registeredPlayers: 0, totalSpend: 0, ...extra,
  };
}

/** The standings the store would attach, from the same function it uses. */
function withStandings(v: PublicLeagueView): PublicLeagueView {
  const teams: Team[] = v.teams.map((t) => ({ id: t.id, leagueId: v.id, name: t.name, colorHex: t.colorHex, budget: t.budget, minPlayers: 11, maxPlayers: 15, logoUrl: '', createdAt: '' }));
  const standings = calcStandings(teams, v.matches).map((s) => ({
    teamId: s.team.id, teamName: s.team.name, colorHex: s.team.colorHex, played: s.played, won: s.won, lost: s.lost, tied: s.tied, points: s.points, nrr: s.nrr,
  }));
  return { ...v, standings };
}

// ── Addresses ────────────────────────────────────────────────────────────────

test('slugify folds accents, reads & as "and", and trims to a clean slug', () => {
  assert.equal(slugify('Thirumarady Softball Premier League'), 'thirumarady-softball-premier-league');
  assert.equal(slugify('TSPL 2026'), 'tspl-2026');
  assert.equal(slugify('  Café & Co. — Cup!! '), 'cafe-and-co-cup');
  assert.equal(slugify('തിരുമറാടി'), '');
  const long = slugify('a'.repeat(58) + ' bb cc');
  assert.ok(long.length <= 60 && !long.endsWith('-'));
});

test('uniqueSlugs numbers repeats in the order given and never collides', () => {
  assert.deepEqual(uniqueSlugs(['Falcons', 'CAT', 'Falcons', 'Falcons 2', '!!'], (s) => s, 'team'), ['falcons', 'cat', 'falcons-2', 'falcons-2-2', 'team']);
});

test('only lowercase hyphenated slugs are accepted from organizers', () => {
  for (const ok of ['tspl-2026', 'ab', 'cup']) assert.equal(isValidTournamentSlug(ok), true, ok);
  for (const bad of ['a', 'TSPL', 'tspl--2026', '-tspl', 'tspl_2026', 'tspl 2026', 'x'.repeat(61)]) assert.equal(isValidTournamentSlug(bad), false, bad);
});

// ── Labels and dates ─────────────────────────────────────────────────────────

test('the title leads with the short name and adds the season once', () => {
  assert.equal(tournamentTitle({ name: 'Thirumarady Softball Premier League', shortName: 'TSPL', season: 'Season 3' }), 'TSPL Season 3');
  assert.equal(tournamentTitle({ name: 'TSPL 2026', shortName: null, season: '2026' }), 'TSPL 2026');
  assert.equal(tournamentTitle({ name: 'Sunday League', shortName: null, season: null }), 'Sunday League');
});

test('date ranges read naturally and never shift a day', () => {
  assert.equal(formatDateRange('2026-10-17', '2026-10-18'), '17–18 October 2026');
  assert.equal(formatDateRange('2026-09-30', '2026-10-02'), '30 September – 2 October 2026');
  assert.equal(formatDateRange('2026-12-30', '2027-01-02'), '30 December 2026 – 2 January 2027');
  assert.equal(formatDateRange('2026-10-17', null), '17 October 2026');
  assert.equal(formatDateRange(null, null), null);
  assert.equal(formatDateRange('2026-02-30', null), null);
});

test('hidden sections are removed, unknown keys ignored, order kept', () => {
  assert.deepEqual(visibleSections(['auction', 'nonsense']), ['teams', 'squads', 'fixtures', 'standings', 'statistics', 'results', 'awards']);
  assert.equal(visibleSections(null).length, 8);
});

// ── Lifecycle ────────────────────────────────────────────────────────────────

test('a fresh tournament is upcoming; a broadcast makes it auction-live', () => {
  assert.equal(buildTournamentHub(view()).status, 'upcoming');
  const live = view({ liveAuction: { phase: 'showing', round: 1, sold: 3, total: 40, updatedAt: '2026-10-17T10:00:00.000Z' } });
  assert.equal(buildTournamentHub(live).status, 'auction-live');
});

test('an auction on record is completed only when nobody is left to call', () => {
  const sold = [player('p1', { teamId: 't1', soldPrice: 500 })];
  assert.equal(buildTournamentHub(view({ soldPlayers: sold, auctionStatus: 'in-progress' })).status, 'auction-in-progress');
  assert.equal(buildTournamentHub(view({ soldPlayers: sold, auctionStatus: 'complete' })).status, 'auction-completed');
});

test('numbers follow fixture order, slugs follow creation order, and the final crowns the champion', () => {
  const cat = team('t1', 'CAT');
  const falcons = team('t2', 'Falcons');
  const alpha = team('t3', 'Alpha');
  const matches = [
    // added first but played last: keeps the plain slug, gets the last number
    match('m1', cat, falcons, { matchDate: '2026-10-18', stage: 'final', team1Score: '82/4', team2Score: '76/7', winnerTeamId: 't1', createdAt: '2026-10-01T00:00:00.001Z' }),
    match('m2', cat, falcons, { matchDate: '2026-10-17', team1Score: '60/5', team2Score: '61/2', winnerTeamId: 't2', createdAt: '2026-10-01T00:00:00.002Z' }),
    match('m3', alpha, cat, { matchDate: '2026-10-17', team1Score: '50/9', team2Score: '51/1', winnerTeamId: 't1', createdAt: '2026-10-01T00:00:00.003Z' }),
  ];
  const hub = buildTournamentHub(withStandings(view({ teams: [cat, falcons, alpha], matches })));
  assert.deepEqual(hub.matches.map((m) => [m.id, m.number, m.slug]), [
    ['m2', 1, 'cat-vs-falcons-2'],
    ['m3', 2, 'alpha-vs-cat'],
    ['m1', 3, 'cat-vs-falcons'],
  ]);
  assert.equal(hub.status, 'completed');
  assert.equal(hub.champion?.name, 'CAT');
  assert.equal(hub.runnerUp?.name, 'Falcons');
  // The final is a knockout: it adds nothing to the league table
  const catRow = hub.teams.find((t) => t.id === 't1')!.standing!;
  assert.deepEqual([catRow.played, catRow.won, catRow.points], [2, 1, 2]);
});

test('without a decided final there is no champion, however the table looks', () => {
  const cat = team('t1', 'CAT');
  const falcons = team('t2', 'Falcons');
  const played = match('m1', cat, falcons, { team1Score: '82/4', team2Score: '76/7', winnerTeamId: 't1' });
  const final = match('m2', cat, falcons, { stage: 'final' });
  const hub = buildTournamentHub(withStandings(view({ teams: [cat, falcons], matches: [played, final] })));
  assert.equal(hub.status, 'live');
  assert.equal(hub.champion, null);
  assert.equal(hub.final, null);
});

test('a started tournament reads as live only while registration is open with slots left', () => {
  const cat = team('t1', 'CAT');
  const falcons = team('t2', 'Falcons');
  const played = match('m1', cat, falcons, { team1Score: '82/4', team2Score: '76/7', winnerTeamId: 't1' });
  const base = { teams: [cat, falcons], matches: [played] };
  assert.equal(buildTournamentHub(withStandings(view(base))).status, 'live');
  assert.equal(buildTournamentHub(withStandings(view({ ...base, registrationClosed: true }))).status, 'upcoming');
  assert.equal(buildTournamentHub(withStandings(view({ ...base, registeredPlayers: 110 }))).status, 'upcoming');
});

test('a tied final completes the tournament without inventing a champion', () => {
  const cat = team('t1', 'CAT');
  const falcons = team('t2', 'Falcons');
  const final = match('m1', cat, falcons, { stage: 'final', team1Score: '80/5', team2Score: '80/8' });
  const hub = buildTournamentHub(view({ teams: [cat, falcons], matches: [final] }));
  assert.equal(hub.status, 'completed');
  assert.equal(hub.champion, null);
  assert.equal(hub.final?.id, 'm1');
});

test('teams get unique slugs and no table position before any result', () => {
  const hub = buildTournamentHub(withStandings(view({ teams: [team('a', 'Royal XI'), team('b', 'Royal XI')] })));
  assert.deepEqual(hub.teams.map((t) => t.slug), ['royal-xi', 'royal-xi-2']);
  assert.ok(hub.teams.every((t) => t.standing === null));
});

// ── Organizer settings ───────────────────────────────────────────────────────

const none = { startDate: null, endDate: null };

test('settings are trimmed, emptied to null and only what was sent is written', () => {
  const r = parseHubSettings({ shortName: '  TSPL ', venue: '', overs: '6', hubHiddenSections: ['awards', 'teams', 'teams'] }, none);
  assert.ok(r.ok);
  assert.deepEqual(r.patch, { shortName: 'TSPL', venue: null, overs: 6, hubHiddenSections: ['teams', 'awards'] });
});

test('bad settings are refused with a reason', () => {
  const cases: Record<string, unknown>[] = [
    { slug: 'TSPL 2026!' },
    { overs: 0 },
    { overs: 6.5 },
    { startDate: '2026-10-18', endDate: '2026-10-17' },
    { startDate: '17/10/2026' },
    { coverUrl: 'https://evil.example/cover.jpg' },
    { hubHiddenSections: ['overview'] },
    { shortName: 'x'.repeat(25) },
    { auctionAt: 'tomorrow evening' },
  ];
  for (const body of cases) assert.equal(parseHubSettings(body, none).ok, false, JSON.stringify(body));
});

test('the date order is checked against the end that is already stored', () => {
  assert.equal(parseHubSettings({ startDate: '2026-10-20' }, { startDate: null, endDate: '2026-10-18' }).ok, false);
  assert.equal(parseHubSettings({ startDate: '2026-10-17' }, { startDate: null, endDate: '2026-10-18' }).ok, true);
});

test('slugs are lowercased, and images must be uploads; clearing the logo stores an empty string', () => {
  const r = parseHubSettings({ slug: ' TSPL-2026 ', logoUrl: null, coverUrl: 'https://res.cloudinary.com/demo/image/upload/v1/c.jpg' }, none);
  assert.ok(r.ok);
  assert.deepEqual(r.patch, { slug: 'tspl-2026', logoUrl: '', coverUrl: 'https://res.cloudinary.com/demo/image/upload/v1/c.jpg' });
});
