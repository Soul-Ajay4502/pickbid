import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { hasOpenSlot, matchNumbers, openSlotLabel, resolveMatchTeams } from './bracket';
import {
  buildKnockout, generateTournament, knockoutError, listNumber, paginatePoster, parseKnockoutConfig, slotLabel,
  bindSlot, buildManualFixture, manualFixtureError, parseManualMatches, removeManualMatch,
  type FixtureMatch, type KnockoutConfig, type ManualMatch,
} from './fixtures';
import type { Match, Team } from './types';

const ids = (n: number) => Array.from({ length: n }, (_, i) => `t${i + 1}`);
const table = (size: number, extra: Partial<KnockoutConfig> = {}): KnockoutConfig => ({ format: 'bracket', size, thirdPlace: false, teamIds: null, ...extra });
/** "semi-final: 1st place v 4th place", as an organizer reads it. */
const read = (matches: FixtureMatch[]) => matches.map((m) =>
  `${m.stage}: ${slotLabel(m.teamAId, listNumber) ?? m.teamAId} v ${slotLabel(m.teamBId, listNumber) ?? m.teamBId}`);

describe('building the knockouts', () => {
  test('semi-finals seed 1 v 4 and 2 v 3, with the third-place match before the final', () => {
    const matches = buildKnockout(table(4, { thirdPlace: true }));
    assert.deepEqual(read(matches), [
      'semi-final: 1st place v 4th place',
      'semi-final: 2nd place v 3rd place',
      'third-place: Loser of M1 v Loser of M2',
      'final: Winner of M1 v Winner of M2',
    ]);
    assert.deepEqual(matches.map((m) => m.round), [1, 1, 2, 2]);
  });

  test('three qualifiers send 1st straight to the final', () => {
    assert.deepEqual(read(buildKnockout(table(3))), [
      'semi-final: 2nd place v 3rd place',
      'final: 1st place v Winner of M1',
    ]);
  });

  test('quarter-finals keep the top two seeds apart until the final', () => {
    assert.deepEqual(read(buildKnockout(table(8))), [
      'quarter-final: 1st place v 8th place',
      'quarter-final: 4th place v 5th place',
      'quarter-final: 2nd place v 7th place',
      'quarter-final: 3rd place v 6th place',
      'semi-final: Winner of M1 v Winner of M2',
      'semi-final: Winner of M3 v Winner of M4',
      'final: Winner of M5 v Winner of M6',
    ]);
  });

  test('playoffs give the top two a second chance', () => {
    assert.deepEqual(read(buildKnockout(table(4, { format: 'playoffs' }))), [
      'qualifier: 1st place v 2nd place',
      'eliminator: 3rd place v 4th place',
      'qualifier: Loser of M1 v Winner of M2',
      'final: Winner of M1 v Winner of M3',
    ]);
  });

  test('a draw of any size needs one match fewer than its teams, each team entering once', () => {
    for (let n = 2; n <= 16; n++) {
      const teamIds = ids(n);
      const config = table(n, { teamIds });
      assert.equal(knockoutError(config, teamIds), null);
      const matches = buildKnockout(config);
      assert.equal(matches.length, n - 1, `${n} teams`);
      const sides = matches.flatMap((m) => [m.teamAId, m.teamBId]);
      assert.deepEqual(sides.filter((s) => !s.startsWith('@')).sort(), [...teamIds].sort());
      assert.equal(new Set(sides).size, sides.length, 'nobody enters twice');
      assert.equal(matches[matches.length - 1].stage, 'final');
      // A slot only ever points back at an earlier match
      matches.forEach((m, i) => [m.teamAId, m.teamBId].forEach((s) => {
        if (s.startsWith('@')) assert.ok(Number(s.split(':')[1]) < i);
      }));
    }
  });

  test('knockouts after a league stage carry on its rounds and numbering', () => {
    const r = generateTournament(ids(4), { league: { mode: 'full_round_robin' }, knockout: table(4) });
    assert.ok(r.success);
    assert.equal(r.stats.totalMatches, 9);
    assert.equal(r.stats.rounds, 5);
    assert.deepEqual(r.stats.teamParticipation, { t1: 3, t2: 3, t3: 3, t4: 3 });
    assert.equal(read(r.matches.slice(-1))[0], 'final: Winner of M7 v Winner of M8');
  });

  test('configs that cannot be played are refused', () => {
    assert.ok(knockoutError(table(8), ids(6)));
    assert.ok(knockoutError(table(17), ids(20)));
    assert.ok(knockoutError(table(1), ids(4)));
    assert.ok(knockoutError(table(3, { format: 'playoffs' }), ids(4)));
    assert.ok(knockoutError(table(2, { teamIds: ['t1', 't1'] }), ids(4)));
    assert.ok(knockoutError(table(2, { teamIds: ['t1', 'stranger'] }), ids(4)));
    for (const bad of [null, {}, { format: 'swiss', size: 4 }, { format: 'bracket', size: '4' }, { format: 'bracket', size: 4, teamIds: [1] }]) {
      assert.equal(parseKnockoutConfig(bad).ok, false);
    }
  });

  test('the poster heads each knockout stage separately and keeps given numbers', () => {
    const [page] = paginatePoster([
      { a: 0, b: 1, round: 4, label: 'Third-place play-off', number: 8 },
      { a: 2, b: 3, round: 4, label: 'Final', number: 9 },
    ], 'portrait');
    assert.deepEqual(page.columns[0].map((b) => [b.label, b.matches[0].number]), [['Third-place play-off', 8], ['Final', 9]]);
  });
});

describe('writing a fixture by hand', () => {
  const m = (teamAId: string, teamBId: string, stage: ManualMatch['stage'] = null, date: string | null = null): ManualMatch => ({ teamAId, teamBId, stage, date });

  test('keeps the matches as written, with rounds split by stage, date and busy teams', () => {
    const r = buildManualFixture([
      m('t1', 't2'), m('t3', 't4'), m('t1', 't3'),
      m('@rank:2', '@rank:3', 'semi-final', '2026-12-20'), m('@rank:1', '@winner:3', 'final', '2026-12-21'),
    ], ids(4));
    assert.ok(r.success);
    assert.deepEqual(r.matches.map((x) => [x.round, x.date]), [[1, null], [1, null], [2, null], [3, '2026-12-20'], [4, '2026-12-21']]);
    assert.deepEqual(r.stats.teamParticipation, { t1: 2, t2: 1, t3: 2, t4: 1 });
  });

  test('says which match is wrong, under the number it is shown by', () => {
    const bad: [ManualMatch[], RegExp][] = [
      [[], /at least one/],
      [[m('t1', '')], /^M5: choose both teams/],
      [[m('t1', 'stranger')], /^M5: choose both teams/],
      [[m('t1', 't1')], /two different/],
      [[m('@rank:1', 't2')], /knockout stage/],
      [[m('@rank:5', 't2', 'final')], /no such place/],
      [[m('@winner:0', 't2', 'final')], /match above/],
      [[m('@winner:gone', 't2', 'final')], /no longer exists/],
      [[m('t1', 't2', 'semi-final', '2026-12-21'), m('@winner:0', 't3', 'final', '2026-12-20')], /^M6: it's dated before M5/],
    ];
    for (const [matches, reason] of bad) assert.match(manualFixtureError(matches, ids(4), ['saved'], 5) ?? 'accepted', reason);
    assert.equal(manualFixtureError([m('@winner:saved', 't2', 'final')], ids(4), ['saved']), null);
  });

  test('removing a match keeps later slots on the matches they meant', () => {
    const list = [m('t1', 't2', 'semi-final'), m('t3', 't4', 'semi-final'), m('@winner:0', '@winner:1', 'final')];
    assert.deepEqual(removeManualMatch(list, 0)[1], m('', '@winner:0', 'final'));
    assert.deepEqual(removeManualMatch(list, 1)[1], m('@winner:0', '', 'final'));
  });

  test('saving binds list positions and leaves saved matches alone', () => {
    assert.equal(bindSlot('@winner:1', (n) => `id-${n}`), '@winner:id-1');
    assert.equal(bindSlot('@loser:3f2a-uuid', (n) => `id-${n}`), '@loser:3f2a-uuid');
  });

  test('a malformed request is refused', () => {
    assert.equal(parseManualMatches({}), null);
    assert.equal(parseManualMatches([null]), null);
    assert.equal(parseManualMatches([{ teamAId: 't1', teamBId: 't2', stage: 'bogus' }]), null);
    assert.equal(parseManualMatches([{ teamAId: 't1', teamBId: 't2', date: '2026-02-30' }]), null);
    assert.deepEqual(parseManualMatches([{ teamAId: 't1', teamBId: 't2' }]), [m('t1', 't2')]);
  });
});

describe('filling the slots in', () => {
  const teams: Team[] = ids(4).map((id) => ({ id, leagueId: 'l', name: id, colorHex: '#000000', budget: 0, minPlayers: 11, maxPlayers: 15, logoUrl: null, createdAt: '' }));
  const match = (n: number, team1Id: string, team2Id: string, extra: Partial<Match> = {}): Match => ({
    id: `m${n}`, leagueId: 'l', team1Id, team2Id, team1Score: null, team2Score: null, winnerTeamId: null,
    matchDate: null, stage: null, createdAt: `2026-10-01T00:00:00.0${String(n).padStart(2, '0')}Z`, ...extra,
  });
  const sides = (matches: Match[], id: string) => {
    const m = resolveMatchTeams(matches, teams).find((x) => x.id === id)!;
    return [m.team1Id, m.team2Id];
  };
  // t1 wins 3, t2 wins 2, t3 wins 1, t4 none
  const league = [
    match(1, 't1', 't2', { winnerTeamId: 't1' }), match(2, 't3', 't4', { winnerTeamId: 't3' }),
    match(3, 't1', 't3', { winnerTeamId: 't1' }), match(4, 't2', 't4', { winnerTeamId: 't2' }),
    match(5, 't1', 't4', { winnerTeamId: 't1' }), match(6, 't2', 't3', { winnerTeamId: 't2' }),
  ];
  const knockouts = [
    match(7, '@rank:1', '@rank:4', { stage: 'semi-final' }), match(8, '@rank:2', '@rank:3', { stage: 'semi-final' }),
    match(9, '@loser:m7', '@loser:m8', { stage: 'third-place' }), match(10, '@winner:m7', '@winner:m8', { stage: 'final' }),
  ];

  test('table places wait for the last league match', () => {
    const open = league.map((m) => (m.id === 'm6' ? { ...m, winnerTeamId: null } : m));
    assert.deepEqual(sides([...open, ...knockouts], 'm7'), ['@rank:1', '@rank:4']);
    assert.deepEqual(sides([...league, ...knockouts], 'm7'), ['t1', 't4']);
    assert.deepEqual(sides([...league, ...knockouts], 'm8'), ['t2', 't3']);
  });

  test('places shared by level teams are left for the organizers', () => {
    const level = [match(1, 't1', 't2', { winnerTeamId: 't1' }), match(2, 't3', 't4', { winnerTeamId: 't3' })];
    assert.deepEqual(sides([...level, ...knockouts], 'm7'), ['@rank:1', '@rank:4']);
  });

  test('winners and losers go through, and undoing the result takes them back out', () => {
    const decided = knockouts.map((m) => (m.id === 'm7' ? { ...m, winnerTeamId: 't4' } : m));
    const all = [...league, ...decided];
    assert.deepEqual(sides(all, 'm10'), ['t4', '@winner:m8']);
    assert.deepEqual(sides(all, 'm9'), ['t1', '@loser:m8']);
    assert.deepEqual(sides([...league, ...knockouts], 'm10'), ['@winner:m7', '@winner:m8']);
  });

  test('a tie, a deleted match or a slot pointing at itself stays open', () => {
    const tied = knockouts.map((m) => (m.id === 'm7' ? { ...m, team1Score: '80/4', team2Score: '80/6' } : m));
    assert.deepEqual(sides([...league, ...tied], 'm10'), ['@winner:m7', '@winner:m8']);
    assert.deepEqual(sides([match(1, '@winner:gone', '@loser:m1', { stage: 'final' })], 'm1'), ['@winner:gone', '@loser:m1']);
    assert.equal(openSlotLabel('@winner:gone', new Map()), 'To be decided');
  });

  test('two slots never resolve to the same team', () => {
    const clash = [...league, match(11, '@rank:1', 't1', { stage: 'final' })];
    const m = resolveMatchTeams(clash, teams).find((x) => x.id === 'm11')!;
    assert.ok(hasOpenSlot(m));
  });

  test('labels use the number the match is listed under', () => {
    const numbers = matchNumbers([...league, ...knockouts]);
    assert.equal(openSlotLabel('@winner:m7', numbers), 'Winner of M7');
    assert.equal(openSlotLabel('@rank:2', numbers), '2nd place');
    assert.equal(openSlotLabel('t1', numbers), null);
  });
});
