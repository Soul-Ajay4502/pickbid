'use client';

import { useSyncExternalStore } from 'react';
import Link from 'next/link';
import { Flame } from 'lucide-react';
import { getRewardsState, getServerRewardsState, subscribeRewards } from './rewardsStore';

/**
 * The dashboard header's one-line rewards summary, linking to the full cabinet.
 * Reads the check-in the nav bar's watcher makes anyway, so the dashboard
 * doesn't pay a second request for it, and shows nothing until that arrives.
 */
export default function RewardsStrip() {
  const { data } = useSyncExternalStore(subscribeRewards, getRewardsState, getServerRewardsState);
  if (!data) return null;

  return (
    <Link
      href="/rewards"
      className="inline-flex h-10 items-center gap-2 rounded-xl px-2 text-sm font-semibold tabular-nums text-orange-700 transition-colors hover:bg-orange-500/10 dark:text-orange-300 animate-fade-in"
    >
      <Flame className="size-4" />
      {data.streak.current}-week streak, {data.badgesEarned} {data.badgesEarned === 1 ? 'badge' : 'badges'}
    </Link>
  );
}
