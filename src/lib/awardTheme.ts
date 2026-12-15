/**
 * Which look an award gets, read from its free-text title. Organizers type
 * anything, so this is a best guess with a neutral fallback, never a rule:
 * nothing but the colours depends on it. Pure and React-free — the class
 * strings live with the component (`AwardCard`), tested by `npm test`.
 *
 *   gold     Winners, Champions
 *   silver   Runners-up, Finalist
 *   bronze   Semi-finalist, Third place
 *   mvp      MVP, Player/Man of the Tournament/Series
 *   batting  Best Batter, Orange Cap, Most Runs
 *   bowling  Best Bowler, Purple Cap, Most Wickets
 *   fielding Best Fielder, Wicket-Keeper, Catch of the Season
 *   honour   anything else — Emerging Player, Fair Play, …
 */
export type AwardTone = 'gold' | 'silver' | 'bronze' | 'mvp' | 'batting' | 'bowling' | 'fielding' | 'honour';

// Order matters: "semi-finalist" before "finalist", "runner" before "run",
// "wicket-keeper" before "wicket".
const RULES: [AwardTone, RegExp][] = [
  ['bronze', /semi|third|3rd|bronze/],
  ['silver', /runner|finalist|second|2nd|silver/],
  ['gold', /winner|champion|\bwon\b|1st|first place|gold/],
  ['mvp', /\bmvp\b|most valuable|(player|man) of the (tournament|series|season|league)/],
  ['fielding', /field|keeper|catch|stump/],
  ['batting', /bat|orange cap|\bruns?\b|centur|six|boundar/],
  ['bowling', /bowl|purple cap|wicket|economy|hat[- ]?trick/],
];

export function awardTone(title: string): AwardTone {
  const t = title.toLowerCase();
  for (const [tone, pattern] of RULES) {
    if (pattern.test(t)) return tone;
  }
  return 'honour';
}

/** How the honours board lays a league's awards out. */
export interface AwardArrangement<T> {
  /** The champion, runner-up and up to two third places, drawn as a podium. */
  podium: { first: T | null; second: T | null; third: T[] };
  /** MVP, batting, bowling and fielding honours. */
  individual: T[];
  /** Everything else, plus any placing the podium had no step for. */
  special: T[];
}

/**
 * Groups awards (already in the organizers' order) for the honours board.
 * The podium takes the first gold, the first silver and the first two bronze
 * awards — two, because semi-finals usually produce two losing semi-finalists.
 * A second "Winners" (an under-19 title, say) has no step left, so it is
 * listed with the special awards rather than lost.
 */
export function arrangeAwards<T extends { title: string }>(awards: readonly T[]): AwardArrangement<T> {
  const arranged: AwardArrangement<T> = { podium: { first: null, second: null, third: [] }, individual: [], special: [] };
  for (const award of awards) {
    const tone = awardTone(award.title);
    if (tone === 'gold' && !arranged.podium.first) arranged.podium.first = award;
    else if (tone === 'silver' && !arranged.podium.second) arranged.podium.second = award;
    else if (tone === 'bronze' && arranged.podium.third.length < 2) arranged.podium.third.push(award);
    else if (tone === 'mvp' || tone === 'batting' || tone === 'bowling' || tone === 'fielding') arranged.individual.push(award);
    else arranged.special.push(award);
  }
  return arranged;
}

/** The awards on the podium, in place order — the part of the order that dragging can't change. */
export function podiumAwards<T>(podium: AwardArrangement<T>['podium']): T[] {
  return [podium.first, podium.second, ...podium.third].filter((a): a is T => a !== null);
}
