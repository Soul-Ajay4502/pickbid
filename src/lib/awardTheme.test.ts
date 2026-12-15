import { test } from 'node:test';
import assert from 'node:assert/strict';
import { arrangeAwards, awardTone, podiumAwards } from './awardTheme';

test('podium titles', () => {
  assert.equal(awardTone('Winners'), 'gold');
  assert.equal(awardTone('Champions 2026'), 'gold');
  assert.equal(awardTone('Runners-up'), 'silver');
  assert.equal(awardTone('Finalist'), 'silver');
  assert.equal(awardTone('Semi-finalist'), 'bronze');
  assert.equal(awardTone('Semi Finalists'), 'bronze');
});

test('individual honours', () => {
  assert.equal(awardTone('MVP'), 'mvp');
  assert.equal(awardTone('Player of the Tournament'), 'mvp');
  assert.equal(awardTone('Man of the Series'), 'mvp');
  assert.equal(awardTone('Best Batter'), 'batting');
  assert.equal(awardTone('Orange Cap'), 'batting');
  assert.equal(awardTone('Most Runs'), 'batting');
  assert.equal(awardTone('Best Bowler'), 'bowling');
  assert.equal(awardTone('Most Wickets'), 'bowling');
  assert.equal(awardTone('Best Wicket-Keeper'), 'fielding');
  assert.equal(awardTone('Best Fielder'), 'fielding');
});

test('anything else falls back to a neutral honour', () => {
  assert.equal(awardTone('Emerging Player'), 'honour');
  assert.equal(awardTone('Fair Play Award'), 'honour');
  assert.equal(awardTone(''), 'honour');
});

const t = (title: string) => ({ title });

test('the podium takes the first winner, runner-up and two semi-finalists', () => {
  const a = arrangeAwards([
    t('Best Batter'), t('Semi-finalist'), t('Runners-up'), t('Winners'), t('Semi-finalist B'),
    t('Fair Play Award'), t('MVP'),
  ]);
  assert.equal(a.podium.first?.title, 'Winners');
  assert.equal(a.podium.second?.title, 'Runners-up');
  assert.deepEqual(a.podium.third.map((x) => x.title), ['Semi-finalist', 'Semi-finalist B']);
  assert.deepEqual(a.individual.map((x) => x.title), ['Best Batter', 'MVP']);
  assert.deepEqual(a.special.map((x) => x.title), ['Fair Play Award']);
});

test('placings with no step left are listed as special awards, never dropped', () => {
  const a = arrangeAwards([t('Winners'), t('U-19 Winners'), t('Semi 1'), t('Semi 2'), t('Semi 3')]);
  assert.equal(a.podium.first?.title, 'Winners');
  assert.equal(a.podium.second, null);
  assert.deepEqual(a.special.map((x) => x.title), ['U-19 Winners', 'Semi 3']);
  const all = [...podiumAwards(a.podium), ...a.individual, ...a.special];
  assert.equal(all.length, 5);
});

test('podiumAwards lists places in order and skips empty steps', () => {
  const a = arrangeAwards([t('Semi-finalist'), t('Winners')]);
  assert.deepEqual(podiumAwards(a.podium).map((x) => x.title), ['Winners', 'Semi-finalist']);
});
