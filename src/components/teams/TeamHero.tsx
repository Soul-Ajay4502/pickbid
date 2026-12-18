import type { CSSProperties, ReactNode } from 'react';
import Link from 'next/link';
import { ArrowLeft, Pencil } from 'lucide-react';
import Stat from '@/components/broadcast/Stat';
import { inkOn } from '@/components/broadcast/inkOn';
import { initials } from '@/components/chat/format';
import { auctionLimits } from '@/lib/auctionRules';
import type { Player, Team } from '@/lib/types';
import { cloudinaryImage, cn, formatINR } from '@/lib/utils';

/** One team's header, washed in its colour: who they are, and their purse and squad in numbers. */
export default function TeamHero({ team, squad, spent, basePrice, auctionOpen, showTotals, leagueName, conductedBy, backHref, actions, onEditCrest }: {
  team: Team;
  squad: Player[];
  spent: number;
  basePrice: number | null;
  /** There are still players without a team, so the next bid's limit is worth showing. */
  auctionOpen: boolean;
  /** Off when the viewer sees only part of the roster, so counts would be wrong. */
  showTotals: boolean;
  leagueName: string;
  conductedBy: string;
  backHref: string;
  actions: ReactNode;
  /** Organizers only: the crest opens the team editor, where the logo is uploaded. */
  onEditCrest?: () => void;
}) {
  const limits = auctionLimits({
    budget: team.budget, spent, squadSize: squad.length,
    minPlayers: team.minPlayers, maxPlayers: team.maxPlayers, basePrice,
  });
  const icons = squad.filter(p => p.isIcon).length;
  const squadPct = team.maxPlayers > 0 ? Math.min(100, (squad.length / team.maxPlayers) * 100) : 0;
  const spentPct = team.budget > 0 ? Math.min(100, (spent / team.budget) * 100) : 0;

  return (
    <header className="tm-header"
      style={{ '--team': team.colorHex, '--team-ink': inkOn(team.colorHex), '--tm-wash': team.colorHex } as CSSProperties}>
      <div className="mx-auto max-w-7xl px-4 pb-6 pt-6 sm:px-6">
        <Link href={backHref}
          className="group inline-flex items-center gap-1.5 text-sm font-medium transition-opacity hover:opacity-75">
          <ArrowLeft className="size-4 transition-transform group-hover:-translate-x-0.5" /> Back to Teams
        </Link>

        <div className="mt-6 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="flex min-w-0 items-center gap-4 sm:gap-5">
            {onEditCrest ? (
              <button type="button" onClick={onEditCrest} aria-label={`Edit ${team.name}'s logo`} title="Edit team logo"
                className="group relative shrink-0 cursor-pointer rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current">
                <Crest team={team} />
                <span aria-hidden="true"
                  className="absolute -bottom-1.5 -right-1.5 flex size-7 items-center justify-center rounded-full border-2 border-background bg-foreground text-background shadow transition-transform group-hover:scale-110">
                  <Pencil className="size-3.5" />
                </span>
              </button>
            ) : <Crest team={team} />}
            <div className="min-w-0">
              <h1 className={cn('tm-display text-balance uppercase wrap-anywhere', team.name.length > 18 ? 'text-3xl sm:text-5xl' : 'text-4xl sm:text-7xl')}>
                {team.name}
              </h1>
              <p className="mt-2 text-base font-medium">{leagueName}, conducted by {conductedBy}</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 lg:shrink-0 lg:justify-end">{actions}</div>
        </div>

        {showTotals && (
          <section aria-label="Team summary"
            className="mt-6 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-border bg-border lg:grid-cols-4">
            <Stat label="Squad" value={squad.length}
              of={`of ${team.maxPlayers}${team.minPlayers < team.maxPlayers
                ? `, minimum ${team.minPlayers}${squad.length >= team.minPlayers ? ' reached' : ''}` : ''}`}>
              <Meter pct={squadPct} />
            </Stat>
            <Stat label="Purse spent" value={formatINR(spent)} of={`of ${formatINR(team.budget)}`}>
              <Meter pct={spentPct} />
            </Stat>
            <Stat label="Purse left"
              value={<span className={cn(limits.balance < 0 && 'text-destructive')}>{formatINR(limits.balance)}</span>}
              of={auctionOpen && limits.slotsLeft > 0 ? `highest bid ${formatINR(limits.maxBid)}` : undefined} />
            <Stat label="Icon players" value={icons} />
          </section>
        )}
      </div>
    </header>
  );
}

/** Repeats the figure above it, so it stays out of the accessibility tree. */
function Meter({ pct }: { pct: number }) {
  return (
    <div className="mt-3 h-2 overflow-hidden rounded-full bg-muted" aria-hidden="true">
      <div className="h-full rounded-full bg-(--team) transition-[width] duration-500" style={{ width: `${pct}%` }} />
    </div>
  );
}

/** The team's logo on white, or its initials in its colour. */
function Crest({ team }: { team: Team }) {
  const box = 'flex size-16 shrink-0 items-center justify-center rounded-2xl shadow-lg sm:size-24';
  if (team.logoUrl) {
    return (
      <span aria-hidden="true" className={cn(box, 'overflow-hidden bg-white ring-2 ring-(--team)')}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={cloudinaryImage(team.logoUrl, { w: 192, h: 192, mode: 'fit' })} alt="" className="size-[84%] object-contain" />
      </span>
    );
  }
  return (
    <span aria-hidden="true" className={cn(box, 'tm-display bg-(--team) text-3xl text-(--team-ink) sm:text-5xl')}>
      {initials(team.name)}
    </span>
  );
}
