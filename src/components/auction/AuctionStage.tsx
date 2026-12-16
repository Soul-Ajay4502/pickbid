'use client';

import type { CSSProperties, ReactNode } from 'react';
import { Maximize2 } from 'lucide-react';
import { FONT, initials, rgba, roleText, skillList, statEntries } from '@/components/player-card/shared';
import { getTemplate } from '@/lib/templates';
import { cloudinaryImage } from '@/lib/utils';
import type { Player, PlayerRole } from '@/lib/types';

interface AuctionStageProps {
  player: Player;
  /** The league's colours. Its card *style* isn't used: every style is a portrait card, and this is a landscape. */
  templateId: string;
  leagueName: string;
  logoUrl: string;
  /** Live numbers about this call: base price, highest possible bid and so on. */
  facts: { label: string; value: string }[];
  /** The corner button on the photo: the full photo for the auctioneer, the profile for spectators. */
  onExpand?: () => void;
  expandLabel?: string;
  /** Projector mode: bigger, brighter labels and no soft gradients, which band on a projector. */
  big?: boolean;
  /** The foot of the stage: the auctioneer's buttons, or the result of the call. */
  children: ReactNode;
}

/** For counting the players of a role still to come. */
export const ROLE_PLURAL: Record<PlayerRole, string> = {
  Batter: 'Batters', Bowler: 'Bowlers', 'All-Rounder': 'All-rounders', 'Wicket-Keeper Batter': 'Keepers',
};

const STAT_NAMES: Record<string, string> = {
  Mat: 'Matches', Runs: 'Runs', Wkts: 'Wickets', Avg: 'Average', SR: 'Strike rate',
};

/** Characters on the longer line when the name is broken over two lines as evenly as it can be. */
function longestLine(name: string) {
  const words = name.trim().split(/\s+/);
  let best = name.trim().length;
  for (let i = 1; i < words.length; i++) {
    best = Math.min(best, Math.max(words.slice(0, i).join(' ').length, words.slice(i).join(' ').length));
  }
  return Math.max(best, 4);
}

/**
 * The player on the block, filling whatever room the screen has. Shared by the
 * auctioneer's screen and the /watch broadcast, so the hall sees the same thing.
 *
 * Everything is sized from the stage's own box (container units), not the
 * window, because the team purses beside it open and close. Wide stages put the
 * photo beside the details; narrow ones stack them.
 */
export default function AuctionStage({ player, templateId, leagueName, logoUrl, facts, onExpand, expandLabel = 'View full photo', big = false, children }: AuctionStageProps) {
  const t = getTemplate(templateId);
  const stats = statEntries(player);
  const captionClass = big ? 'text-base leading-tight text-white/90 @3xl:text-2xl' : 'text-[13px] leading-tight text-white/70 @3xl:text-base';
  // 0.5em is a generous width for one Anton capital, so a line never overflows
  const nameEm = longestLine(player.name) * 0.5;

  return (
    <div className="min-h-0 w-full flex-1 self-stretch overflow-y-auto rounded-3xl" style={{ containerType: 'size' }}>
      <div
        key={player.id}
        className="relative flex min-h-full flex-col overflow-clip rounded-3xl text-white @3xl:flex-row"
        style={{
          '--stage': t.rootBg,
          '--accent': t.borderColor,
          '--name-em': nameEm,
          // Without a stats row there is height to spare, and the name takes it
          '--name-max': stats.length > 0 ? '14cqh' : '20cqh',
          background: big ? t.rootBg : `radial-gradient(90% 120% at 100% 0%, ${rgba(t.accentRgb, 0.24)}, transparent 62%), ${t.rootBg}`,
          boxShadow: `inset 0 0 0 1px ${rgba(t.accentRgb, 0.35)}`,
        } as CSSProperties}
      >
        {/* Photo. On a wide stage its edge is cut on a slant over an accent
            sliver of the same shape; stacked, it fades into the details. */}
        <div className="relative min-h-[34cqh] flex-1 @3xl:min-h-0 @3xl:w-[42%] @3xl:flex-none" style={{ animation: 'slideInLeft .5s cubic-bezier(.22,1,.36,1) both' }}>
          <div aria-hidden="true" className="absolute inset-0 hidden bg-(--accent) @3xl:block [clip-path:polygon(0_0,100%_0,86%_100%,0_100%)]" />
          <div className="absolute inset-0 overflow-hidden @3xl:right-2.5 @3xl:[clip-path:polygon(0_0,100%_0,86%_100%,0_100%)]" style={{ background: t.rootBg }}>
            {player.photo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={cloudinaryImage(player.photo, { w: 1100, h: 1400 })}
                alt={player.name}
                className="absolute inset-0 h-full w-full object-cover object-[center_20%]"
              />
            ) : (
              <div aria-hidden="true" className="absolute inset-0 flex items-center justify-center font-bold leading-none text-(--accent)" style={{ background: rgba(t.accentRgb, 0.14), fontFamily: FONT.barlow, fontSize: 'min(24cqw, 44cqh)' }}>
                {initials(player.name)}
              </div>
            )}
            <div className="absolute inset-x-0 bottom-0 h-1/2 bg-linear-to-t from-(--stage) to-transparent @3xl:hidden" />
          </div>
          {onExpand && (
            <button
              type="button"
              onClick={onExpand}
              title={expandLabel}
              aria-label={`${expandLabel}: ${player.name}`}
              className="absolute left-3 top-3 z-10 flex h-11 w-11 items-center justify-center rounded-xl border border-white/20 bg-black/55 text-white/85 transition-colors hover:bg-black/80 hover:text-white"
            >
              <Maximize2 className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Details */}
        <div
          className="relative -mt-[9cqh] flex min-w-0 flex-col gap-[clamp(8px,2.4cqh,26px)] p-4 pt-0 @3xl:mt-0 @3xl:flex-1 @3xl:justify-center @3xl:py-[3cqh] @3xl:pl-[2cqw] @3xl:pr-[3.5cqw]"
          style={{ fontFamily: FONT.barlow, fontWeight: 600, animation: 'fadeInUp .5s .08s cubic-bezier(.22,1,.36,1) both' }}
        >
          {/* First thing to go when the stage is short, e.g. a phone held sideways */}
          <div className="hidden items-center gap-3 text-xl leading-tight text-white/80 @3xl:[@container(min-height:520px)]:flex">
            {logoUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={cloudinaryImage(logoUrl, { w: 112, h: 112, mode: 'fit' })} alt="" className="h-14 w-14 shrink-0 object-contain" />
            )}
            <span className="min-w-0 wrap-anywhere">{leagueName}</span>
          </div>

          <div>
            <h2
              className="uppercase leading-[1.08] text-balance wrap-anywhere text-[clamp(26px,min(calc(88cqw/var(--name-em)),9cqh),80px)] @3xl:text-[clamp(28px,min(calc(50cqw/var(--name-em)),var(--name-max)),190px)]"
              style={{ fontFamily: FONT.anton, fontWeight: 400 }}
            >
              {player.name}
            </h2>
            <div className="mt-[1.2cqh] flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[clamp(17px,2.6cqh,28px)] leading-tight">
              <span className="bg-(--accent) px-3 py-1 font-bold text-(--stage)">{roleText(player)}</span>
              {skillList(player).map((skill) => <span key={skill}>{skill}</span>)}
            </div>
          </div>

          {stats.length > 0 && (
            <dl className="flex justify-between gap-x-3 border-t pt-[clamp(8px,1.8cqh,18px)] @3xl:justify-start @3xl:gap-x-[3.2cqw]" style={{ borderColor: rgba(t.accentRgb, 0.35) }}>
              {stats.map(({ label, value }) => (
                <div key={label} className="flex flex-col-reverse">
                  <dt className={captionClass}>{STAT_NAMES[label]}</dt>
                  <dd className="text-[clamp(20px,min(6cqh,7cqw),60px)] font-bold @3xl:text-[clamp(20px,min(6cqh,4cqw),60px)] leading-none tabular-nums">{value}</dd>
                </div>
              ))}
            </dl>
          )}

          {facts.length > 0 && <dl className="grid auto-cols-fr grid-flow-col gap-2 @3xl:gap-3">
            {facts.map(({ label, value }) => (
              <div key={label} className="flex min-w-0 flex-col-reverse justify-end rounded-xl px-3 py-2 @3xl:px-4 @3xl:py-3" style={{ background: rgba(t.accentRgb, 0.14) }}>
                <dt className={captionClass}>{label}</dt>
                <dd className="text-[clamp(19px,3.6cqh,36px)] font-bold leading-tight tabular-nums" style={{ color: t.awardColor }}>{value}</dd>
              </div>
            ))}
          </dl>}

          {/* Pinned on a stacked stage: the call is always one tap away, however
              much there is to read above it. */}
          <div className="sticky bottom-0 z-10 -mx-4 -mb-4 bg-(--stage) px-4 pb-3 pt-2 font-sans @3xl:static @3xl:m-0 @3xl:bg-transparent @3xl:p-0">{children}</div>
        </div>
      </div>
    </div>
  );
}
