'use client';

import Link from 'next/link';
import { MotionConfig, motion } from 'motion/react';
import { ArrowRight, Trophy } from 'lucide-react';
import AwardCard from '@/components/league/AwardCard';
import type { LeagueAward } from '@/lib/types';

/**
 * The league overview's preview of its latest awards, with a link to the full
 * honours board. Renders nothing until there is an award to show. On a phone
 * the cards scroll sideways rather than stacking three tall cards above the
 * roster.
 */
export default function RecentAwards({ leagueId, awards, total }: {
  leagueId: string;
  awards: LeagueAward[];
  total: number;
}) {
  if (awards.length === 0) return null;
  return (
    <MotionConfig reducedMotion="user">
      <section aria-labelledby="league-awards-heading"
        className="relative mb-8 overflow-hidden rounded-3xl border border-amber-500/20 bg-linear-to-b from-amber-500/[0.07] via-transparent to-transparent p-4 sm:p-6 animate-rise-in">
        <div aria-hidden className="absolute -top-24 left-1/2 -translate-x-1/2 w-96 h-48 rounded-full bg-amber-400/15 blur-3xl pointer-events-none" />

        <div className="relative flex items-center justify-between gap-3 mb-5">
          <div className="flex items-center gap-3 min-w-0">
            <motion.span
              className="w-10 h-10 shrink-0 rounded-2xl bg-linear-to-br from-yellow-200 via-amber-400 to-amber-700 flex items-center justify-center shadow-lg shadow-amber-500/25"
              whileHover={{ rotate: [0, -14, 11, -6, 0], transition: { duration: 0.6 } }}
            >
              <Trophy className="w-5 h-5 text-white drop-shadow" />
            </motion.span>
            <div className="min-w-0">
              <h2 id="league-awards-heading" className="text-lg sm:text-xl font-black text-gradient-gold leading-tight">Honours Board</h2>
              <p className="text-xs text-muted-foreground">
                {total === 1 ? '1 award' : `${total} awards`}{total > awards.length ? ` · latest ${awards.length}` : ''}
              </p>
            </div>
          </div>
          <Link href={`/leagues/${leagueId}/awards`}
            className="group shrink-0 inline-flex items-center gap-1.5 h-9 px-4 rounded-full border border-amber-500/30 bg-amber-500/10 text-sm font-semibold text-amber-700 dark:text-amber-300 hover:bg-amber-500/20 hover:border-amber-500/50 transition-colors">
            View all
            <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
          </Link>
        </div>

        <div className="relative -mx-4 px-4 sm:mx-0 sm:px-0 flex sm:grid sm:grid-cols-3 gap-3 sm:gap-4 overflow-x-auto sm:overflow-visible snap-x snap-mandatory scroll-px-4 sm:scroll-px-0 pb-1 sm:pb-0 [scrollbar-width:none]">
          {awards.map((award, i) => (
            <AwardCard key={award.id} award={award} index={i} href={`/leagues/${leagueId}/awards#award-${award.id}`}
              className="snap-start shrink-0 w-[86%] sm:w-auto" />
          ))}
        </div>
      </section>
    </MotionConfig>
  );
}
