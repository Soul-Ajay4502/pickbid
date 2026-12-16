import type { CSSProperties, ReactNode } from 'react';
import Link from 'next/link';
import { ArrowLeft, Star } from 'lucide-react';
import Jersey from '@/components/broadcast/Jersey';
import PosterPhoto from '@/components/broadcast/PosterPhoto';
import { displayBroadcast } from '@/components/broadcast/font';
import { inkOn } from '@/components/broadcast/inkOn';
import { cn } from '@/lib/utils';
import '@/components/broadcast/broadcast.css';

/** One ranked buy. The caller decides what it is ranked on and how that reads. */
export interface BidBoardEntry {
  id: string;
  name: string;
  photo: string;
  isIcon?: boolean;
  teamName: string;
  teamColor: string;
  /** The league, on a board that spans several. */
  leagueName?: string;
  href: string;
  /** The ranked figure, formatted. */
  figure: string;
  /** What the figure is made of, e.g. "₹3,000 of ₹5,000". */
  detail?: string;
  /** How far the colour runs along the entry's strip, 0–1. */
  fill: number;
  /** A short tag beside the name, with the full story for hover and screen readers. */
  tag?: { label: string; detail: string };
}

function teamStyle(color: string) {
  return { '--team': color, '--team-ink': inkOn(color) } as CSSProperties;
}

function IconStar() {
  return (
    <>
      <Star aria-hidden="true" className="mr-[0.2em] inline size-[0.65em] fill-(--tm-gold) align-baseline text-(--tm-gold)" />
      <span className="sr-only">Icon player </span>
    </>
  );
}

// A titled span, not a button: it sits inside the entry's link
function Tag({ tag, className }: { tag: NonNullable<BidBoardEntry['tag']>; className: string }) {
  return (
    <span title={tag.detail} className={cn('shrink-0 rounded px-1.5 py-0.5 text-xs font-semibold', className)}>
      <span aria-hidden="true">{tag.label}</span>
      <span className="sr-only">{tag.detail}</span>
    </span>
  );
}

/** The top buy, standing in the lights beside their name and price. */
function Champion({ entry }: { entry: BidBoardEntry }) {
  return (
    <Link href={entry.href}
      className="group grid min-w-0 items-end rounded-2xl outline-none focus-visible:ring-3 focus-visible:ring-ring md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <span className="tm-cutout mx-auto grid h-80 w-full max-w-md grid-rows-[minmax(0,1fr)] animate-rise-in sm:h-104 md:order-last md:h-136">
        <PosterPhoto photo={entry.photo} name={entry.name} width={900} height={1100}
          fallback={<Jersey name={entry.name} number={1} className="h-full w-full self-end pt-10" />} />
      </span>
      <span className="relative z-1 -mt-16 min-w-0 md:mt-0 md:pb-14">
        <span className="tm-strap-tag inline-block bg-[#d81e3c] py-1.5 pl-3 pr-6 text-sm font-bold sm:text-base">Number one</span>
        <span className={cn('tm-display mt-4 line-clamp-3 pb-[0.12em] wrap-break-word md:-mr-12',
          entry.name.length > 14 ? 'text-5xl lg:text-6xl' : 'text-6xl lg:text-8xl')}>
          {entry.isIcon && <IconStar />}{entry.name}
        </span>
        {(entry.leagueName || entry.tag) && (
          <span className="mt-2 flex flex-wrap items-center gap-2 text-base font-medium text-white/90">
            {entry.leagueName}
            {entry.tag && <Tag tag={entry.tag} className="bg-white/20" />}
          </span>
        )}
        <span className="tm-strap mt-5 min-h-20 max-w-md grid-cols-[minmax(0,1fr)_auto] md:-mr-6">
          <span className="flex min-w-0 items-center bg-(--team) py-2 pl-4 pr-6 text-base font-semibold leading-tight text-(--team-ink)">
            <span className="line-clamp-2 min-w-0 wrap-break-word">{entry.teamName}</span>
          </span>
          <span className="flex flex-col justify-center bg-(--tm-gold) py-2 pl-7 pr-5 text-right tabular-nums text-(--tm-gold-ink)">
            <span className="tm-display text-4xl sm:text-5xl">{entry.figure}</span>
            {entry.detail && <span className="mt-1 text-xs font-semibold">{entry.detail}</span>}
          </span>
        </span>
      </span>
    </Link>
  );
}

/** Second and third, in their own colour at the champion's side. */
function RunnerUp({ entry, rank }: { entry: BidBoardEntry; rank: number }) {
  return (
    <Link href={entry.href}
      className="tm-team tm-poster grid h-72 grid-rows-[minmax(0,1fr)] overflow-hidden rounded-xl border border-white/15 outline-none *:[grid-area:1/1] focus-visible:ring-3 focus-visible:ring-ring lg:h-64">
      <PosterPhoto photo={entry.photo} name={entry.name} width={640} height={640}
        fallback={<Jersey name={entry.name} number={rank} className="h-full w-full pb-12 pt-5" />} />
      <span aria-hidden="true" className="tm-poster-shade" />
      <span className="flex min-w-0 flex-col justify-between">
        <span aria-hidden="true"
          className="tm-strap-tag tm-display self-start bg-(--team) py-1.5 pl-3.5 pr-6 text-4xl text-(--team-ink)">
          {rank}
        </span>
        <span className="flex min-w-0 flex-col gap-2 p-3 sm:flex-row sm:items-end sm:justify-between sm:p-4">
          <span className="min-w-0">
            <span className="tm-display line-clamp-2 pb-[0.12em] text-2xl wrap-break-word sm:text-3xl">
              {entry.isIcon && <IconStar />}{entry.name}
            </span>
            <span className="line-clamp-1 text-xs font-medium text-white/90 sm:text-sm">{entry.teamName}</span>
            {entry.leagueName && <span className="line-clamp-1 text-xs text-white/80">{entry.leagueName}</span>}
          </span>
          <span className="tm-display shrink-0 self-start rounded-md bg-(--tm-gold) px-2 py-1.5 text-xl tabular-nums text-(--tm-gold-ink) sm:self-end sm:text-2xl"
            title={entry.detail}>
            {entry.figure}
          </span>
        </span>
      </span>
    </Link>
  );
}

/** Fourth place and below: one strip each, the team's colour running as far as the buy did. */
function Strip({ entry, rank }: { entry: BidBoardEntry; rank: number }) {
  return (
    <Link href={entry.href}
      className="tm-team relative grid h-18 grid-cols-[2.75rem_4rem_minmax(0,1fr)_auto] items-stretch overflow-hidden rounded-lg border border-border bg-card outline-none focus-visible:ring-3 focus-visible:ring-ring sm:grid-cols-[3.25rem_5.5rem_minmax(0,1fr)_auto]">
      <span aria-hidden="true" className="tm-strip-fill absolute inset-y-0 left-0" style={{ width: `${Math.min(1, entry.fill) * 100}%` }} />
      <span aria-hidden="true" className="tm-display relative self-center text-center text-2xl tabular-nums sm:text-3xl">{rank}</span>
      <span className="tm-poster relative grid h-full grid-rows-[minmax(0,1fr)] overflow-hidden text-white [clip-path:polygon(0.75rem_0,100%_0,calc(100%-0.75rem)_100%,0_100%)]">
        <PosterPhoto photo={entry.photo} name={entry.name} width={220} height={180} initialsClassName="self-center! text-2xl" />
      </span>
      <span className="relative min-w-0 self-center px-3">
        <span className="flex min-w-0 items-center gap-2">
          <span className="tm-display truncate py-0.5 text-lg leading-tight sm:text-xl" title={entry.name}>
            {entry.isIcon && <IconStar />}{entry.name}
          </span>
          {entry.tag && <Tag tag={entry.tag} className="bg-foreground/10 max-sm:hidden" />}
        </span>
        <span className="block truncate text-xs sm:text-sm">
          <span className="font-medium">{entry.teamName}</span>
          {entry.leagueName && <span className="text-muted-foreground">, {entry.leagueName}</span>}
        </span>
      </span>
      <span className="relative flex min-w-24 flex-col justify-center bg-(--team) pl-5 pr-3 text-right tabular-nums text-(--team-ink) [clip-path:polygon(0.75rem_0,100%_0,100%_100%,0_100%)] sm:min-w-32 sm:pr-4">
        <span className="tm-display text-xl sm:text-2xl">{entry.figure}</span>
        {entry.detail && <span className="mt-0.5 text-[0.6875rem] font-medium sm:text-xs">{entry.detail}</span>}
      </span>
    </Link>
  );
}

/**
 * A leaderboard screen, best buy first: the winner on a floodlit stage with
 * second and third beside them, then a strip for everyone else. Shared by the
 * global leaderboard and each league's own.
 */
export default function BidBoard({ description, backHref, entries, stats, emptyText }: {
  description: string;
  backHref?: string;
  entries: BidBoardEntry[];
  /** A scoreboard strip of `Stat`s along the foot of the stage. */
  stats?: ReactNode;
  /** Shown in place of the board while there is nothing to rank. */
  emptyText: string;
}) {
  const [champion, ...others] = entries;
  const runnersUp = others.slice(0, 2);
  const rest = others.slice(2);

  return (
    <div className={`broadcast-scope ${displayBroadcast.variable}`}>
      {/* `dark` in both themes: the stage is always night */}
      <section className="tm-stage dark relative isolate overflow-hidden text-white" style={teamStyle(champion?.teamColor ?? '#507dff')}>
        <div aria-hidden="true" className="tm-beams"><i /><i /><i /></div>
        <div className="mx-auto max-w-7xl px-4 pb-8 pt-6 sm:px-6">
          {backHref && (
            <Link href={backHref}
              className="group mb-5 inline-flex items-center gap-1.5 text-sm font-medium transition-opacity hover:opacity-75">
              <ArrowLeft className="size-4 transition-transform group-hover:-translate-x-0.5" /> Back to League
            </Link>
          )}
          <div className="flex flex-col gap-2 md:flex-row md:items-center md:gap-6">
            <h1 className="tm-display text-4xl sm:text-5xl">Leaderboard</h1>
            <p className="max-w-xl text-sm text-pretty text-white/85 md:border-l md:border-white/25 md:pl-6">{description}</p>
          </div>

          {champion && (
            <ol aria-label="Top three buys"
              className={cn('mt-6 grid grid-cols-2 gap-3 sm:gap-4 lg:mt-2 lg:gap-x-8',
                runnersUp.length > 0 && 'lg:grid-cols-[minmax(0,1fr)_19rem] lg:grid-rows-2')}>
              <li className="col-span-2 min-w-0 lg:col-span-1 lg:row-span-2 lg:self-end"><Champion entry={champion} /></li>
              {runnersUp.map((entry, i) => (
                <li key={entry.id} style={teamStyle(entry.teamColor)} className={cn('min-w-0', i === 0 && 'lg:self-end')}>
                  <RunnerUp entry={entry} rank={i + 2} />
                </li>
              ))}
            </ol>
          )}
          {stats && (
            <section aria-label="Auction summary"
              className="mt-6 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-border bg-border md:grid-cols-3">
              {stats}
            </section>
          )}
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 pb-12 pt-6 sm:px-6 sm:pt-8">
        {!champion && (
          <p className="rounded-2xl border border-dashed border-border px-6 py-16 text-center text-muted-foreground">{emptyText}</p>
        )}
        {rest.length > 0 && (
          // Reads down the first column, then down the second
          <ol start={4} aria-label="The rest of the ranking"
            className="grid gap-2 xl:grid-flow-col xl:grid-cols-2 xl:grid-rows-[repeat(var(--rows),auto)] xl:gap-x-4"
            style={{ '--rows': Math.ceil(rest.length / 2) } as CSSProperties}>
            {rest.map((entry, i) => (
              <li key={entry.id} className="min-w-0" style={teamStyle(entry.teamColor)}><Strip entry={entry} rank={i + 4} /></li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
}
