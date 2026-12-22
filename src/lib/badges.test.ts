import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BADGES, BADGE_BY_ID, LEVEL_STEP, nextGoal, nextGoals, playerLevel, questAction } from './badges';
import type { EarnedBadge, RewardMetrics } from './types';

/** Every metric 0 except the ones given. */
function metrics(values: Partial<RewardMetrics> = {}): RewardMetrics {
  return new Proxy(values, { get: (target, key) => (target as Record<string | symbol, number>)[key] ?? 0 }) as RewardMetrics;
}

test('playerLevel starts at level 1 and climbs every LEVEL_STEP badge levels', () => {
  assert.deepEqual(playerLevel(0), { level: 1, title: 'Rookie', into: 0, nextTitle: null });
  assert.equal(playerLevel(LEVEL_STEP - 1).level, 1);
  assert.equal(playerLevel(LEVEL_STEP - 1).into, LEVEL_STEP - 1);
  assert.equal(playerLevel(LEVEL_STEP).level, 2);
  assert.equal(playerLevel(LEVEL_STEP).into, 0);
});

test('playerLevel names the next title only where it changes', () => {
  assert.equal(playerLevel(LEVEL_STEP).nextTitle, 'Club player');
  assert.equal(playerLevel(LEVEL_STEP * 2).title, 'Club player');
  assert.equal(playerLevel(LEVEL_STEP * 2).nextTitle, null);
});

test('playerLevel ignores negative and fractional input', () => {
  assert.equal(playerLevel(-3).level, 1);
  assert.equal(playerLevel(LEVEL_STEP + 0.9).into, 0);
});

test('nextGoals orders by progress, nearest first, and skips maxed and pending tiers', () => {
  const m = metrics({ leaguesJoined: 4, matchWins: 21, cards: 1 });
  const earned: EarnedBadge[] = [
    { badgeId: 'debut', tier: 1, earnedAt: '2026-01-01T00:00:00Z' },
    { badgeId: 'journeyman', tier: 1, earnedAt: '2026-01-01T00:00:00Z' },
    { badgeId: 'match-winner', tier: 2, earnedAt: '2026-01-01T00:00:00Z' },
  ];
  const goals = nextGoals(m, earned, 3);
  assert.equal(goals.length, 3);
  assert.deepEqual(goals[0], { badgeId: 'match-winner', tier: 3, value: 21, target: 25 });
  assert.deepEqual(goals[1], { badgeId: 'journeyman', tier: 2, value: 4, target: 5 });
  assert.ok(!goals.some((g) => g.badgeId === 'debut'), 'one-off already earned');
  for (let i = 1; i < goals.length; i++) {
    assert.ok(goals[i - 1].value / goals[i - 1].target >= goals[i].value / goals[i].target);
  }
});

test('nextGoal is the first of nextGoals', () => {
  const m = metrics({ leaguesJoined: 1 });
  assert.deepEqual(nextGoal(m, []), nextGoals(m, [], 5)[0]);
  // Nothing in progress: catalog order wins the tie, pointing a new account at its first card
  assert.equal(nextGoal(metrics(), [])?.badgeId, 'debut');
});

test('questAction gives every non-streak badge somewhere to go', () => {
  assert.equal(questAction(BADGE_BY_ID.get('verified')!)?.href, '/profile');
  assert.equal(questAction(BADGE_BY_ID.get('founder')!)?.href, '/leagues/new');
  assert.equal(questAction(BADGE_BY_ID.get('on-a-roll')!), null);
  for (const def of BADGES) {
    if (def.category === 'streak' || def.category === 'milestone') continue;
    assert.ok(questAction(def), `${def.id} has an action`);
  }
});
