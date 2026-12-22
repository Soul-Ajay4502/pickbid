'use client';

import { useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import { ArrowLeft, Check, ChevronRight, Flame, Lock, Share2, X } from 'lucide-react';
import Confetti from '@/components/Confetti';
import BadgeMedal from '@/components/rewards/BadgeMedal';
import { primeRewards } from '@/components/rewards/rewardsStore';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import {
  BADGES, BADGE_BY_ID, CATEGORY_LABELS, LEVEL_STEP, badgeKey, badgeStanding, countEarnedBadges, highestTiers,
  medalTone, playerLevel, progressLabel, questAction, remainingLabel, tierName,
  type BadgeCategory, type BadgeStanding, type MedalTone, type PlayerLevel,
} from '@/lib/badges';
import { SITE_URL } from '@/lib/seo';
import { copyToClipboard } from '@/lib/utils';
import type { EarnedBadge, PickStreak, RewardGoal, RewardsOverview, WeeklyStreak } from '@/lib/types';
import { REWARDS_FONTS } from './font';
import './rewards.css';

const CATEGORIES: BadgeCategory[] = ['career', 'auction', 'match', 'organizer', 'streak', 'milestone'];

const CATEGORY_BLURBS: Record<BadgeCategory, string> = {
  career: 'Your profile, your leagues and the people you play with.',
  auction: 'What happens under the hammer.',
  match: 'Results, rivalries and the seasons you play through.',
  organizer: 'For running leagues people want to play in.',
  streak: 'Keep showing up — and keep getting picked.',
  milestone: 'Badges for collecting badges.',
};

/** Each set's tile colour and the darker edge it sits on. */
const SET_COLORS: Record<BadgeCategory, { bg: string; edge: string }> = {
  career: { bg: '#3ddc84', edge: '#1f9e55' },
  auction: { bg: '#ffc94d', edge: '#c9921a' },
  match: { bg: '#5ec8ff', edge: '#2a8fc4' },
  organizer: { bg: '#c59bff', edge: '#8a5fd6' },
  streak: { bg: '#ff8a1f', edge: '#b85a07' },
  milestone: { bg: '#ff7aa8', edge: '#c94a77' },
};

const TONE_TEXT: Record<MedalTone, string> = {
  bronze: 'text-[#e6a774]',
  silver: 'text-[#dfe3ea]',
  gold: 'text-[#ffc94d]',
  emerald: 'text-[#5fe3a1]',
  locked: 'text-[var(--rw-ink-2)]',
};

const DAY_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/** A tier wears the "New" tag for a week after it's struck. */
const NEW_FOR_MS = 7 * 24 * 60 * 60 * 1000;

// True once hydrated. `Confetti` styles its pieces with long floats that the
// server and the browser don't always print identically, so it only ever
// renders on the client.
const noSubscribe = () => () => {};
function useHydrated(): boolean {
  return useSyncExternalStore(noSubscribe, () => true, () => false);
}

function plural(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}

function rarityLabel(share: number | undefined): string | null {
  if (share === undefined) return null;
  const p = share * 100;
  return p < 1 ? 'Held by under 1% of players' : `Held by ${Math.round(p)}% of players`;
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-GB', {
    day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata',
  });
}

/** "Premium Pick Silver", or just the name for a one-off badge. */
function tierTitle(badgeId: string, tier: number): string {
  const def = BADGE_BY_ID.get(badgeId);
  if (!def) return badgeId;
  const t = tierName(def, tier);
  return t ? `${def.name} ${t}` : def.name;
}

/** "Silver", "Earned" for a one-off, "Locked" before the first tier. */
function statusText(s: BadgeStanding): string {
  if (s.tier === 0) return 'Locked';
  return tierName(s.def, s.tier) || 'Earned';
}

/** The browser's share sheet where there is one, else the link on the clipboard. */
async function shareText(text: string) {
  const url = `${SITE_URL}/rewards`;
  try {
    if (typeof navigator.share === 'function') {
      await navigator.share({ text, url });
      return;
    }
    if (await copyToClipboard(`${text}\n${url}`)) toast.success('Copied — paste it anywhere');
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') return;
    if (await copyToClipboard(`${text}\n${url}`)) toast.success('Copied — paste it anywhere');
  }
}

/**
 * The rewards page, as a game screen: level, this week's streak, three quests
 * with a button to where each is earned, and the latest unlocks — with the
 * full catalogue one tap away as the collection view (`?view=collection`).
 * Server-rendered with its data by `page.tsx`; anything this visit unlocked
 * opens as a full-screen moment.
 */
export default function RewardsClient({ userId, overview }: { userId: string; overview: RewardsOverview }) {
  const [detailId, setDetailId] = useState<string | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const hydrated = useHydrated();

  // The collection is a view of this page, not a route: opening it must not
  // re-run the evaluation in page.tsx. Native history keeps Back working.
  const params = useSearchParams();
  const view = params.get('view') === 'collection' ? 'collection' : 'home';
  const setParam = params.get('set');
  const activeSet: BadgeCategory = CATEGORIES.includes(setParam as BadgeCategory) ? (setParam as BadgeCategory) : 'career';
  const pushedRef = useRef(false);

  const tiers = useMemo(() => highestTiers(overview.earned), [overview.earned]);
  const earnedAt = useMemo(
    () => new Map(overview.earned.map((e) => [badgeKey(e.badgeId, e.tier), e.earnedAt])),
    [overview.earned]
  );
  const standings = useMemo(
    () => new Map(BADGES.map((def) => [def.id, badgeStanding(def, overview.metrics, tiers.get(def.id) ?? 0)])),
    [overview.metrics, tiers]
  );
  const badgesEarned = countEarnedBadges(overview.earned);
  const level = playerLevel(overview.metrics.badgeLevels);

  // Measured against the evaluation's clock, not the browser's, so the server
  // render and hydration agree on which tiers are new.
  const now = Date.parse(overview.evaluatedAt);
  const isNew = (e: EarnedBadge) => now - Date.parse(e.earnedAt) < NEW_FOR_MS;

  // A layout effect so it lands before the nav's watcher runs its passive
  // effect — this evaluation makes that check-in redundant.
  useLayoutEffect(() => {
    primeRewards(userId, {
      streak: { current: overview.weekly.current, longest: overview.weekly.longest },
      unlocked: [],
      badgesEarned,
      next: overview.next,
    });
  }, [userId, overview, badgesEarned]);

  // The unlock moment walks through what this visit struck, one tier at a time
  const unlocked = useMemo(
    () => overview.justUnlocked
      .map((key) => {
        const [badgeId, t] = key.split(':');
        return { badgeId, tier: Number(t) };
      })
      .filter((u) => BADGE_BY_ID.has(u.badgeId)),
    [overview.justUnlocked]
  );
  const [unlockIndex, setUnlockIndex] = useState(0);
  const [unlockOpen, setUnlockOpen] = useState(unlocked.length > 0);

  function openBadge(id: string) {
    setDetailId(id);
    setDetailOpen(true);
  }

  function showCollection(set: BadgeCategory) {
    const url = `/rewards?view=collection&set=${set}`;
    if (view === 'collection') {
      window.history.replaceState(null, '', url);
    } else {
      window.history.pushState(null, '', url);
      pushedRef.current = true;
      window.scrollTo(0, 0);
    }
  }

  function showHome() {
    if (pushedRef.current) {
      pushedRef.current = false;
      window.history.back();
    } else {
      window.history.replaceState(null, '', '/rewards');
    }
    window.scrollTo(0, 0);
  }

  const detail = detailId ? standings.get(detailId) ?? null : null;

  return (
    <div className={`rw-scope rw-page min-h-dvh ${REWARDS_FONTS}`}>
      {hydrated && unlocked.length > 0 && <Confetti fixed />}

      <div className="mx-auto max-w-6xl px-4 pb-14 pt-6 sm:px-6 lg:px-8">
        {view === 'home' ? (
          <div className="grid gap-6 lg:grid-cols-12 lg:gap-7">
            <div className="flex flex-col gap-6 lg:col-span-5">
              <LevelCard level={level} />
              <StreakCard
                weekly={overview.weekly}
                thisWeek={overview.thisWeek}
                pick={overview.pickStreak}
                tiers={tiers}
                onOpen={openBadge}
              />
            </div>
            <div className="flex flex-col gap-7 lg:col-span-7">
              <Quests quests={overview.quests} standings={standings} onOpen={openBadge} />
              <RecentUnlocks
                earned={overview.earned}
                isNew={isNew}
                onOpen={openBadge}
                onShare={() => shareText(
                  `I'm Level ${level.level} · ${level.title} on Pickbid, with ${plural(badgesEarned, 'badge')} collected.`
                )}
              />
              <CollectionLink badgesEarned={badgesEarned} tiers={tiers} onOpen={() => showCollection('career')} />
            </div>
          </div>
        ) : (
          <CollectionView
            active={activeSet}
            badgesEarned={badgesEarned}
            standings={standings}
            onSet={showCollection}
            onBack={showHome}
            onOpen={openBadge}
          />
        )}

        <p className="mt-12 text-xs leading-relaxed text-(--rw-ink-2)">
          Badges count your cards, auctions and results across every league, and update each time you open
          Pickbid. Every {LEVEL_STEP} badge levels is a new player level. Weeks run Monday to Sunday, India time.
        </p>
      </div>

      <Dialog open={detailOpen} onOpenChange={setDetailOpen}>
        {detail && <BadgeDetail s={detail} earnedAt={earnedAt} rarity={overview.rarity} />}
      </Dialog>

      {unlocked.length > 0 && (
        <UnlockMoment
          open={unlockOpen}
          onOpenChange={setUnlockOpen}
          unlocked={unlocked}
          index={unlockIndex}
          onNext={() => setUnlockIndex((i) => i + 1)}
          level={level}
          rarity={overview.rarity}
        />
      )}
    </div>
  );
}

// ── Level ─────────────────────────────────────────────────────────────────────

function LevelCard({ level }: { level: PlayerLevel }) {
  const toGo = LEVEL_STEP - level.into;
  return (
    <section aria-label="Your level" className="rw-level rounded-[1.75rem] p-5 sm:p-6 animate-rise-in">
      <div className="flex items-center gap-4">
        <span className="grid size-20 shrink-0 place-items-center rounded-3xl bg-(--rw-gold) text-(--rw-gold-ink) shadow-[0_5px_0_var(--rw-gold-edge)] sm:size-24">
          <span className="rw-display text-[2.6rem] sm:text-5xl">{level.level}</span>
        </span>
        <div className="min-w-0">
          <p className="text-xs font-black uppercase tracking-[0.12em] text-[#e3d4ff]">Level {level.level}</p>
          <h1 className="rw-display mt-1.5 text-4xl sm:text-[2.75rem]">{level.title}</h1>
        </div>
      </div>
      <div
        className="rw-bar mt-5 h-4!"
        data-tone="gold"
        role="progressbar"
        aria-label={`Level ${level.level + 1} progress`}
        aria-valuemin={0}
        aria-valuemax={LEVEL_STEP}
        aria-valuenow={level.into}
      >
        <span style={{ width: `${(level.into / LEVEL_STEP) * 100}%` }} />
      </div>
      <p className="mt-2.5 text-sm text-[#efe6ff]">
        <b className="text-white">{plural(toGo, 'more badge level')}</b> to reach Level {level.level + 1}
        {level.nextTitle ? ` · ${level.nextTitle}` : ''}
      </p>
    </section>
  );
}

// ── Streak ────────────────────────────────────────────────────────────────────

/**
 * Where the run sits on the milestone track, 0–1. Milestones are evenly
 * spaced (stop `i` at `(i + 1) / n`) rather than to scale, so 4 weeks and 52
 * both get room; the run fills each gap in proportion.
 */
function trackPosition(value: number, stops: readonly number[]): number {
  let from = 0;
  let fromPos = 0;
  for (let i = 0; i < stops.length; i++) {
    const pos = (i + 1) / stops.length;
    if (value <= stops[i]) return fromPos + (Math.max(0, value - from) / (stops[i] - from)) * (pos - fromPos);
    from = stops[i];
    fromPos = pos;
  }
  return 1;
}

function StreakCard({
  weekly, thisWeek, pick, tiers, onOpen,
}: {
  weekly: WeeklyStreak;
  thisWeek: RewardsOverview['thisWeek'];
  pick: PickStreak;
  tiers: Map<string, number>;
  onOpen: (id: string) => void;
}) {
  const roll = BADGE_BY_ID.get('on-a-roll');
  const forever = BADGE_BY_ID.get('unbreakable');
  // On a Roll's tiers, then Unbreakable's year, as one ladder
  const stops = [
    ...(roll ? roll.thresholds.map((n, i) => ({ n, def: roll, tier: i + 1, label: tierName(roll, i + 1) })) : []),
    ...(forever ? [{ n: forever.thresholds[0], def: forever, tier: 1, label: forever.name }] : []),
  ];
  const position = trackPosition(weekly.current, stops.map((s) => s.n));

  return (
    <section aria-labelledby="rw-streak" className="rw-card p-5 sm:p-6 animate-rise-in">
      <div className="flex items-center gap-3">
        <Flame className="size-11 shrink-0 fill-(--rw-flame) text-(--rw-flame)" />
        <div className="min-w-0">
          <h2 id="rw-streak" className="rw-display text-[1.75rem]">
            {weekly.current}-week streak
          </h2>
          <p className="mt-1 text-sm text-(--rw-go)">
            This week is safe <span className="text-(--rw-ink-2)">· best {plural(weekly.longest, 'week')}</span>
          </p>
        </div>
      </div>

      <ol aria-label="This week" className="mt-4 grid grid-cols-7 gap-1.5 text-center">
        {thisWeek.days.map((on, i) => (
          <li key={i} className="flex flex-col items-center gap-1.5">
            <span aria-hidden="true" className="text-[11px] font-extrabold text-(--rw-ink-2)">{DAY_LETTERS[i]}</span>
            <span className="rw-day" data-on={on || undefined} data-today={i === thisWeek.today || undefined}>
              {on && <Check className="size-4" strokeWidth={3.5} aria-hidden="true" />}
              <span className="sr-only">
                {DAY_NAMES[i]}{i === thisWeek.today ? ' (today)' : ''}: {on ? 'here' : 'not here'}
              </span>
            </span>
          </li>
        ))}
      </ol>

      <p className="mt-4 rounded-2xl bg-white/6 px-3.5 py-3 text-[13px] leading-relaxed text-(--rw-ink-1)">
        Open Pickbid on <b className="text-white">any one day</b> each week, Monday to Sunday, to keep your streak.
        Come back next week to make it {weekly.current + 1}. Miss a whole week and it starts again from 1.
      </p>

      {stops.length > 0 && (
        <div className="mt-5">
          <p className="text-[11px] font-black uppercase tracking-[0.12em] text-(--rw-ink-2)">Streak badges</p>
          {/* Inset by half a marker on the right, so the last one centres on the bar's end */}
          <div className="relative mr-6 mt-2.5 h-16">
            <div className="rw-bar absolute inset-x-0 top-4 h-2!" data-tone="flame">
              <span style={{ width: `${position * 100}%` }} />
            </div>
            <ul>
              {stops.map((s, i) => {
                const earned = (tiers.get(s.def.id) ?? 0) >= s.tier;
                return (
                  <li
                    key={`${s.def.id}:${s.tier}`}
                    className="absolute top-0 w-14 -translate-x-1/2 text-center"
                    style={{ left: `${((i + 1) / stops.length) * 100}%` }}
                  >
                    <button
                      type="button"
                      onClick={() => onOpen(s.def.id)}
                      aria-haspopup="dialog"
                      aria-label={`${s.def.name} ${s.label}: ${s.n} weeks${earned ? ', earned' : ''}`}
                      className="medal-host mx-auto grid place-items-center rounded-full"
                    >
                      <BadgeMedal def={s.def} tier={earned ? s.tier : 0} ringTier={s.tier} size={40} />
                    </button>
                    <span className="mt-1 block text-[10.5px] font-extrabold text-(--rw-ink-2)">
                      {s.n} wks
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={() => onOpen('hot-property')}
        aria-haspopup="dialog"
        className="mt-4 flex w-full items-center justify-between gap-3 rounded-2xl bg-white/6 px-3.5 py-3 text-left text-sm transition-colors hover:bg-white/10"
      >
        <span>
          <span className="block text-[11px] font-black uppercase tracking-[0.12em] text-(--rw-ink-2)">Picked at auction</span>
          <span className="mt-0.5 block">
            {pick.auctions === 0
              ? 'Get picked at your next auction'
              : `${plural(pick.current, 'auction')} in a row · best ${pick.longest}`}
          </span>
        </span>
        <ChevronRight className="size-4 shrink-0 text-(--rw-ink-2)" />
      </button>
    </section>
  );
}

// ── Quests ────────────────────────────────────────────────────────────────────

function Quests({
  quests, standings, onOpen,
}: {
  quests: RewardGoal[];
  standings: Map<string, BadgeStanding>;
  onOpen: (id: string) => void;
}) {
  return (
    <section aria-labelledby="rw-quests">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="rw-quests" className="rw-display text-[1.75rem] sm:text-[2rem]">Your quests</h2>
        <span className="text-xs text-(--rw-ink-2)">Closest to unlocking first</span>
      </div>
      {quests.length === 0 ? (
        <p className="rw-card mt-3.5 p-5 text-sm text-(--rw-ink-1)">Every badge earned. Nothing left to unlock.</p>
      ) : (
        <ul className="mt-3.5 space-y-3.5">
          {quests.map((q, i) => {
            const def = BADGE_BY_ID.get(q.badgeId);
            const s = standings.get(q.badgeId);
            if (!def || !s) return null;
            const action = questAction(def);
            return (
              <li
                key={q.badgeId}
                className="rw-card flex flex-wrap items-center gap-x-4 gap-y-3 p-4 sm:flex-nowrap sm:px-5 animate-fade-in-up"
                style={{ animationDelay: `${i * 60}ms` }}
              >
                <button
                  type="button"
                  onClick={() => onOpen(def.id)}
                  aria-label={`${def.name} details`}
                  aria-haspopup="dialog"
                  className="medal-host shrink-0 rounded-full"
                >
                  <BadgeMedal def={def} tier={s.tier} size={56} progress={s.progress} />
                </button>
                <div className="min-w-0 flex-1 basis-40">
                  <p className="text-base font-black leading-snug">{def.goal(q.target)}</p>
                  <p className="mt-0.5 text-xs text-(--rw-ink-2)">
                    Unlocks <b className={TONE_TEXT[medalTone(def, q.tier)]}>{tierTitle(def.id, q.tier)}</b>
                  </p>
                  <div className="rw-bar mt-2.5" aria-hidden="true">
                    <span style={{ width: `${Math.round(s.progress * 100)}%` }} />
                  </div>
                  <p className="mt-1.5 text-xs tabular-nums text-(--rw-ink-1)">
                    {progressLabel(def, q.value, q.target)} · {remainingLabel(def, q.value, q.target)}
                  </p>
                </div>
                {action && (
                  <Link href={action.href} className="rw-btn rw-btn-go w-full sm:w-auto">
                    {action.label}
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

// ── Recent unlocks ────────────────────────────────────────────────────────────

function RecentUnlocks({
  earned, isNew, onOpen, onShare,
}: {
  earned: EarnedBadge[];
  isNew: (e: EarnedBadge) => boolean;
  onOpen: (id: string) => void;
  onShare: () => void;
}) {
  // The newest tier of each badge, newest first
  const recent: EarnedBadge[] = [];
  const seen = new Set<string>();
  for (const e of [...earned].sort((a, b) => Date.parse(b.earnedAt) - Date.parse(a.earnedAt))) {
    if (seen.has(e.badgeId) || !BADGE_BY_ID.has(e.badgeId)) continue;
    seen.add(e.badgeId);
    recent.push(e);
    if (recent.length === 3) break;
  }
  if (recent.length === 0) return null;

  return (
    <section aria-labelledby="rw-recent">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="rw-recent" className="rw-display text-[1.75rem] sm:text-[2rem]">Latest unlocks</h2>
        <button type="button" onClick={onShare} className="inline-flex min-h-11 items-center gap-1.5 text-sm font-black text-(--rw-gold) hover:text-[#ffd672]">
          <Share2 className="size-4" />
          Share
        </button>
      </div>
      <ul className="mt-3 grid grid-cols-3 gap-2.5 sm:gap-3.5">
        {recent.map((e) => {
          const def = BADGE_BY_ID.get(e.badgeId)!;
          return (
            <li key={e.badgeId}>
              <button
                type="button"
                onClick={() => onOpen(def.id)}
                aria-haspopup="dialog"
                className="rw-card medal-host relative flex h-full w-full flex-col items-center px-1.5 pb-3.5 pt-5 text-center"
              >
                {isNew(e) && <span className="rw-new absolute -top-2 right-2">NEW</span>}
                <BadgeMedal def={def} tier={e.tier} size={64} />
                <span className="mt-2.5 text-[13px] font-black leading-tight sm:text-sm">{def.name}</span>
                <span className={`mt-1 text-[11px] font-extrabold ${TONE_TEXT[medalTone(def, e.tier)]}`}>
                  {tierName(def, e.tier) || 'Earned'}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function CollectionLink({
  badgesEarned, tiers, onOpen,
}: {
  badgesEarned: number;
  tiers: Map<string, number>;
  onOpen: () => void;
}) {
  return (
    <button type="button" onClick={onOpen} className="rw-card flex w-full items-center gap-4 p-4 text-left sm:px-5">
      <span className="min-w-0 flex-1">
        <span className="rw-display block text-2xl">Badge collection</span>
        <span className="mt-1 block text-sm text-(--rw-ink-2)">
          {badgesEarned} of {BADGES.length} collected across {CATEGORIES.length} sets
        </span>
      </span>
      <span className="hidden gap-1.5 sm:flex" aria-hidden="true">
        {CATEGORIES.map((c) => (
          <span
            key={c}
            className="grid size-10 place-items-center rounded-xl text-[13px] font-black text-[#140c33]"
            style={{ background: SET_COLORS[c].bg, boxShadow: `0 3px 0 ${SET_COLORS[c].edge}` }}
          >
            {BADGES.filter((d) => d.category === c && (tiers.get(d.id) ?? 0) > 0).length}
          </span>
        ))}
      </span>
      <ChevronRight className="size-6 shrink-0" strokeWidth={3} />
    </button>
  );
}

// ── Collection ────────────────────────────────────────────────────────────────

function CollectionView({
  active, badgesEarned, standings, onSet, onBack, onOpen,
}: {
  active: BadgeCategory;
  badgesEarned: number;
  standings: Map<string, BadgeStanding>;
  onSet: (c: BadgeCategory) => void;
  onBack: () => void;
  onOpen: (id: string) => void;
}) {
  const inSet = BADGES.filter((d) => d.category === active).map((d) => standings.get(d.id)!);
  const collected = inSet.filter((s) => s.tier > 0);
  const inProgress = inSet
    .filter((s) => s.nextTier !== null && (s.tier > 0 || s.value > 0))
    .sort((a, b) => b.progress - a.progress);
  const locked = inSet.filter((s) => s.tier === 0 && s.value <= 0);

  return (
    <div>
      <div className="flex items-center gap-3">
        <button type="button" onClick={onBack} aria-label="Back to rewards" className="rw-btn rw-btn-ghost size-11 px-0!">
          <ArrowLeft className="size-5" strokeWidth={3} />
        </button>
        <div className="min-w-0">
          <h1 className="rw-display text-3xl sm:text-4xl">Badge collection</h1>
          <p className="mt-1 text-sm text-(--rw-ink-2)">{badgesEarned} of {BADGES.length} collected</p>
        </div>
      </div>

      <div role="group" aria-label="Badge sets" className="mt-5 grid grid-cols-3 gap-2.5 sm:grid-cols-6 sm:gap-3">
        {CATEGORIES.map((c) => {
          const defs = BADGES.filter((d) => d.category === c);
          const got = defs.filter((d) => (standings.get(d.id)?.tier ?? 0) > 0).length;
          const on = c === active;
          return (
            <button
              key={c}
              type="button"
              aria-pressed={on}
              onClick={() => onSet(c)}
              className="flex h-20 flex-col items-center justify-center rounded-2xl text-[#140c33] transition-transform active:translate-y-0.5"
              style={{
                background: SET_COLORS[c].bg,
                boxShadow: `0 4px 0 ${SET_COLORS[c].edge}`,
                outline: on ? '3px solid #fff' : 'none',
                outlineOffset: 3,
              }}
            >
              <span className="rw-display text-2xl tabular-nums">{got}/{defs.length}</span>
              <span className="mt-0.5 text-xs font-black">{CATEGORY_LABELS[c]}</span>
            </button>
          );
        })}
      </div>

      <div className="mt-8">
        <h2 className="rw-display text-3xl" style={{ color: SET_COLORS[active].bg }}>{CATEGORY_LABELS[active]}</h2>
        <p className="mt-1.5 text-sm text-(--rw-ink-2)">{CATEGORY_BLURBS[active]}</p>
      </div>

      {inProgress.length > 0 && (
        <section className="mt-6" aria-labelledby="rw-progress">
          <h3 id="rw-progress" className="text-xs font-black uppercase tracking-[0.12em] text-(--rw-go)">
            In progress · {inProgress.length}
          </h3>
          <ul className="mt-3 grid gap-3 sm:grid-cols-2">
            {inProgress.map((s) => (
              <li key={s.def.id}>
                <button
                  type="button"
                  onClick={() => onOpen(s.def.id)}
                  aria-haspopup="dialog"
                  className="rw-card medal-host flex w-full items-center gap-3.5 p-3.5 text-left"
                >
                  <BadgeMedal def={s.def} tier={s.tier} size={48} progress={s.progress} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15px] font-black">
                      {s.def.name}{' '}
                      <span className={`text-[11px] uppercase ${TONE_TEXT[medalTone(s.def, s.nextTier ?? 1)]}`}>
                        {tierName(s.def, s.nextTier ?? 1)}
                      </span>
                    </span>
                    <span className="mt-0.5 block truncate text-xs text-(--rw-ink-1)">
                      {s.def.goal(s.target ?? 0)}
                    </span>
                    <span className="rw-bar mt-2 block h-2!" aria-hidden="true">
                      <span style={{ width: `${Math.round(s.progress * 100)}%` }} />
                    </span>
                    <span className="mt-1 block text-[11px] tabular-nums text-(--rw-ink-2)">
                      {s.target !== null && progressLabel(s.def, s.value, s.target)}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <MedalGrid title="Collected" tone="text-(--rw-gold)" items={collected} onOpen={onOpen} />
      <MedalGrid title="Still locked" tone="text-(--rw-ink-2)" items={locked} onOpen={onOpen} />

      <p className="mt-6 text-sm text-(--rw-ink-2)">Tap any badge to see every tier and how to earn it.</p>
    </div>
  );
}

function MedalGrid({
  title, tone, items, onOpen,
}: {
  title: string;
  tone: string;
  items: BadgeStanding[];
  onOpen: (id: string) => void;
}) {
  if (items.length === 0) return null;
  return (
    <section className="mt-7">
      <h3 className={`text-xs font-black uppercase tracking-[0.12em] ${tone}`}>{title} · {items.length}</h3>
      <ul className="mt-3.5 grid grid-cols-4 gap-x-2 gap-y-5 sm:grid-cols-6 lg:grid-cols-8">
        {items.map((s) => (
          <li key={s.def.id}>
            <button
              type="button"
              onClick={() => onOpen(s.def.id)}
              aria-haspopup="dialog"
              className="medal-host flex w-full flex-col items-center rounded-2xl p-1 text-center focus-visible:outline-2 focus-visible:outline-white"
            >
              <BadgeMedal def={s.def} tier={s.tier} size={60} />
              <span className={`mt-2 text-[11.5px] font-extrabold leading-tight ${s.tier ? 'text-white' : 'text-(--rw-ink-1)'}`}>
                {s.def.name}
              </span>
              {s.tier > 0 && (
                <span className={`mt-0.5 text-[10px] font-black uppercase ${TONE_TEXT[medalTone(s.def, s.tier)]}`}>
                  {statusText(s)}
                </span>
              )}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

// ── Unlock moment ─────────────────────────────────────────────────────────────

function UnlockMoment({
  open, onOpenChange, unlocked, index, onNext, level, rarity,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  unlocked: { badgeId: string; tier: number }[];
  index: number;
  onNext: () => void;
  level: PlayerLevel;
  rarity: Record<string, number>;
}) {
  const current = unlocked[Math.min(index, unlocked.length - 1)];
  const def = BADGE_BY_ID.get(current.badgeId)!;
  const tier = tierName(def, current.tier);
  const held = rarityLabel(rarity[badgeKey(def.id, current.tier)]);
  const more = index < unlocked.length - 1;
  const title = tierTitle(def.id, current.tier);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className={`rw-scope ${REWARDS_FONTS} overflow-hidden rounded-[1.75rem] border-0 bg-(--rw-bg) p-0 text-white ring-0 sm:max-w-md`}
      >
        <div className="relative flex min-h-136 flex-col items-center bg-[radial-gradient(70%_45%_at_50%_30%,#6c34e6,transparent)] px-6 pb-6 pt-5 text-center">
          <div aria-hidden="true" className="rw-rays pointer-events-none absolute left-1/2 top-44 size-[40rem] -translate-x-1/2 -translate-y-1/2" />
          <DialogClose className="rw-btn rw-btn-ghost relative size-11 self-end px-0!" aria-label="Close">
            <X className="size-5" strokeWidth={3} />
          </DialogClose>

          <p className="relative mt-3 text-[13px] font-black uppercase tracking-[0.2em] text-[#e3d4ff]">
            Badge unlocked{unlocked.length > 1 ? ` · ${index + 1} of ${unlocked.length}` : ''}
          </p>
          <span key={`${def.id}:${current.tier}`} className="relative mt-7">
            <BadgeMedal def={def} tier={current.tier} size={152} celebrate />
          </span>
          <DialogTitle className="relative mt-7 text-[2.6rem] leading-none"><span className="rw-display">{def.name}</span></DialogTitle>
          <span className={`relative mt-3 rounded-full bg-white/12 px-4 py-1.5 text-sm font-black uppercase tracking-[0.08em] ${TONE_TEXT[medalTone(def, current.tier)]}`}>
            {tier || 'Earned'}
          </span>
          <DialogDescription className="relative mt-4 max-w-xs text-[15px] leading-relaxed text-(--rw-ink-1)">
            {def.goal(def.thresholds[current.tier - 1])}.{held ? ` ${held}.` : ''}
          </DialogDescription>

          <div className="relative mt-5 flex w-full items-center gap-3 rounded-2xl bg-black/25 p-3 text-left">
            <span className="rw-display grid size-11 shrink-0 place-items-center rounded-xl bg-(--rw-gold) text-xl text-(--rw-gold-ink) shadow-[0_3px_0_var(--rw-gold-edge)]">
              {level.level}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[13px] font-black">Level {level.level} · {level.title}</span>
              <span className="rw-bar mt-1.5 block h-2.5!" data-tone="gold" aria-hidden="true">
                <span style={{ width: `${(level.into / LEVEL_STEP) * 100}%` }} />
              </span>
            </span>
            <span className="shrink-0 text-xs text-[#e3d4ff]">{LEVEL_STEP - level.into} to Lv {level.level + 1}</span>
          </div>

          <div className="relative mt-6 grid w-full gap-3">
            <button
              type="button"
              className="rw-btn rw-btn-gold min-h-13!"
              onClick={() => shareText(`I just unlocked ${title} on Pickbid.`)}
            >
              <Share2 className="size-4.5" />
              Share
            </button>
            {more ? (
              <button type="button" className="rw-btn rw-btn-go min-h-13!" onClick={onNext}>
                Next badge
              </button>
            ) : (
              <DialogClose className="rw-btn rw-btn-go min-h-13!">See my quests</DialogClose>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ── Badge detail ──────────────────────────────────────────────────────────────

function BadgeDetail({
  s, earnedAt, rarity,
}: {
  s: BadgeStanding;
  earnedAt: Map<string, string>;
  rarity: Record<string, number>;
}) {
  const def = s.def;
  const action = s.nextTier !== null ? questAction(def) : null;
  return (
    <DialogContent className={`rw-scope ${REWARDS_FONTS} gap-0 overflow-hidden rounded-[1.75rem] bg-(--rw-card) p-0 text-white ring-0 sm:max-w-md`}>
      <div className="medal-host flex flex-col items-center bg-[radial-gradient(80%_100%_at_50%_0,#4b23c8,transparent)] px-6 pb-5 pt-8 text-center">
        <BadgeMedal def={def} tier={s.tier} size={112} progress={s.nextTier ? s.progress : undefined} />
        <DialogTitle className="mt-4 text-3xl leading-none"><span className="rw-display">{def.name}</span></DialogTitle>
        <DialogDescription className="mt-1.5 text-(--rw-ink-2)">
          {CATEGORY_LABELS[def.category]} badge · {statusText(s)}
        </DialogDescription>
      </div>

      <ol className="space-y-2 px-5 pb-5">
        {def.thresholds.map((threshold, i) => {
          const tier = i + 1;
          const at = earnedAt.get(badgeKey(def.id, tier));
          const isNext = !at && s.nextTier === tier && s.target !== null;
          const held = rarityLabel(rarity[badgeKey(def.id, tier)]);
          return (
            <li
              key={tier}
              className={`flex items-center gap-3 rounded-2xl p-3 ${
                at ? 'bg-white/8' : isNext ? 'border-2 border-dashed border-(--rw-go)/50' : 'bg-black/15'
              }`}
            >
              <BadgeMedal def={def} tier={at ? tier : 0} size={40} progress={isNext ? s.progress : undefined} ringTier={tier} />
              <div className="min-w-0 flex-1">
                <p className={`text-sm font-black ${at ? TONE_TEXT[medalTone(def, tier)] : 'text-white'}`}>
                  {tierName(def, tier) || def.name}
                </p>
                <p className="text-xs text-(--rw-ink-1)">{def.goal(threshold)}</p>
                {isNext && (
                  <>
                    <span className="rw-bar mt-2 block h-2!">
                      <span style={{ width: `${Math.round(s.progress * 100)}%` }} />
                    </span>
                    <p className="mt-1 text-[11px] tabular-nums text-(--rw-ink-2)">
                      {progressLabel(def, s.value, threshold)} · {remainingLabel(def, s.value, threshold)}
                    </p>
                  </>
                )}
                {held && <p className="mt-0.5 text-[10.5px] text-(--rw-ink-2)">{held}</p>}
              </div>
              <div className="shrink-0 text-right text-[11px] text-(--rw-ink-2)">
                {at ? (
                  <>
                    <span className="inline-flex items-center gap-1 font-black text-(--rw-go)">
                      <Check className="size-3.5" strokeWidth={3} />
                      Earned
                    </span>
                    <span className="block tabular-nums">{formatDate(at)}</span>
                  </>
                ) : (
                  !isNext && <Lock className="size-4" aria-label="Locked" />
                )}
              </div>
            </li>
          );
        })}
      </ol>

      {action && (
        <div className="px-5 pb-5">
          <Link href={action.href} className="rw-btn rw-btn-go w-full">
            {action.label}
          </Link>
        </div>
      )}
    </DialogContent>
  );
}
