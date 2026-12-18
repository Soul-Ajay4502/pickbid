'use client';

import type { CSSProperties } from 'react';
import Link from 'next/link';
import { Briefcase, Download, Eye, Loader2, MoreHorizontal, Pencil, Star, StarOff, Trash2, X } from 'lucide-react';
import PosterPhoto from '@/components/broadcast/PosterPhoto';
import { inkOn } from '@/components/broadcast/inkOn';
import ActionMenu from '@/components/teams/ActionMenu';
import Avatar from '@/components/teams/Avatar';
import { TeamCrest } from '@/components/tournament/HubUi';
import { auctionLimits } from '@/lib/auctionRules';
import { PLAYER_ROLES, type Player, type PlayerRole, type Team, type TeamOfficial } from '@/lib/types';
import { cn, formatINR } from '@/lib/utils';

const ROLE_SHORT: Record<PlayerRole, string> = {
  'Batter': 'Bat', 'Bowler': 'Bowl', 'All-Rounder': 'AR', 'Wicket-Keeper Batter': 'WK',
};

/** Biggest signings first. */
function byPrice(a: Player, b: Player) {
  return (b.soldPrice ?? 0) - (a.soldPrice ?? 0) || a.name.localeCompare(b.name);
}

function squadStatus(team: Team, size: number) {
  const places = team.maxPlayers - size;
  if (places <= 0) return 'Squad full';
  const open = `${places} place${places === 1 ? '' : 's'} left`;
  if (team.minPlayers >= team.maxPlayers) return open;
  return size >= team.minPlayers ? `${open}, minimum reached` : `${team.minPlayers - size} more to reach the minimum`;
}

export interface TeamCardActions {
  onEdit: () => void;
  onDelete: () => void;
  onPickIcon: () => void;
  onRemoveIcon: (player: Player) => void;
  onAddOfficial: () => void;
  onRemoveOfficial: (official: TeamOfficial) => void;
}

export default function TeamCard({
  team, href, squad, officials, spent, basePrice, auctionOpen, rosterHidden, query, exporting, exportBusy,
  onPreviewPoster, onDownloadPoster, manage,
}: {
  team: Team;
  href: string;
  squad: Player[];
  officials: TeamOfficial[];
  spent: number;
  basePrice: number | null;
  /** There are still players to sell, so the next bid's limit is worth showing. */
  auctionOpen: boolean;
  /** The viewer sees only part of the roster, so counts and totals would be wrong. */
  rosterHidden: boolean;
  /** Lower-cased search text; players who match it are listed. */
  query: string;
  exporting: boolean;
  exportBusy: boolean;
  onPreviewPoster: () => void;
  onDownloadPoster: () => void;
  /** Present only for organizers. */
  manage?: TeamCardActions;
}) {
  const limits = auctionLimits({
    budget: team.budget, spent, squadSize: squad.length,
    minPlayers: team.minPlayers, maxPlayers: team.maxPlayers, basePrice,
  });
  const icons = squad.filter(p => p.isIcon).sort(byPrice);
  const full = limits.slotsLeft === 0;
  const spentPct = team.budget > 0 ? Math.min(100, (spent / team.budget) * 100) : 0;

  // The full squad lives on the team's own page; the poster carries its icon
  // players, or whoever the search is looking for
  const found = query === '' ? [] : squad.filter(p => p.name.toLowerCase().includes(query)).sort(byPrice);
  const shown = found.length > 0 ? found : icons;
  const lead = shown.at(0);

  return (
    // The team name's link is stretched over the card (`after:inset-0`), so the
    // whole card opens the squad; every other control sits above it on z-10.
    // The poster stacks its layers in one grid cell instead of positioning them,
    // because a positioned box there would trap the stretched link inside it.
    <article
      data-team-card
      style={{ '--team': team.colorHex, '--team-ink': inkOn(team.colorHex) } as CSSProperties}
      className="tm-team relative flex min-w-0 flex-col overflow-hidden rounded-2xl border border-border bg-card"
    >
      <div className="tm-poster grid aspect-[5/4] overflow-hidden text-white *:[grid-area:1/1] sm:aspect-[4/5]">
        <PosterPhoto photo={lead?.photo} name={team.name} width={640} height={800} initialsClassName="pt-[16%] text-[8.5rem]" />
        <div aria-hidden="true" className="tm-poster-shade" />
        <div className="flex min-w-0 flex-col justify-between p-4">
          <div className="flex items-start justify-between gap-2">
            {lead ? (
              <span className={cn('tm-display rounded-md px-2 py-1.5 text-sm leading-none',
                lead.isIcon ? 'inline-flex items-center gap-1 bg-(--tm-gold) text-(--tm-gold-ink)' : 'bg-white text-black')}>
                {lead.isIcon ? <><Star className="size-3.5 fill-current" />Icon</> : formatINR(lead.soldPrice ?? 0)}
              </span>
            ) : <span />}
            <ActionMenu
              label={`Actions for ${team.name}`}
              triggerClassName="relative z-10 -mr-1 -mt-1 flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-black/45 text-white transition-colors hover:bg-black/70 data-popup-open:bg-black/70"
              trigger={exporting ? <Loader2 className="size-4 animate-spin" /> : <MoreHorizontal className="size-5" />}
              groups={[
                manage ? [
                  { label: 'Edit team', Icon: Pencil, onSelect: manage.onEdit },
                  {
                    label: 'Set icon player', Icon: Star, onSelect: manage.onPickIcon, disabled: full,
                    hint: full ? 'This squad is full' : undefined,
                  },
                  ...icons.map(p => ({ label: `Remove icon ${p.name}`, Icon: StarOff, onSelect: () => manage.onRemoveIcon(p) })),
                  { label: 'Add official', Icon: Briefcase, onSelect: manage.onAddOfficial },
                ] : [],
                [
                  { label: 'Preview poster', Icon: Eye, onSelect: onPreviewPoster, disabled: exportBusy },
                  { label: 'Download poster', Icon: Download, onSelect: onDownloadPoster, disabled: exportBusy },
                ],
                manage ? [{ label: 'Delete team', Icon: Trash2, onSelect: manage.onDelete, destructive: true }] : [],
              ]}
            />
          </div>
          <div className="min-w-0">
            {manage ? (
              <button type="button" onClick={manage.onEdit} title="Edit team logo" aria-label={`Edit ${team.name}'s logo`}
                className="group relative z-10 mb-2 inline-flex cursor-pointer rounded-xl">
                <TeamCrest name={team.name} color={team.colorHex} logo={team.logoUrl} size={44} />
                <span aria-hidden="true"
                  className="absolute -bottom-1 -right-1 flex size-5 items-center justify-center rounded-full bg-white text-black shadow transition-transform group-hover:scale-110">
                  <Pencil className="size-3" />
                </span>
              </button>
            ) : team.logoUrl && (
              <TeamCrest name={team.name} color={team.colorHex} logo={team.logoUrl} size={44} className="mb-2" />
            )}
            <h2 className="tm-display line-clamp-2 text-4xl uppercase wrap-anywhere">
              <Link href={href} title={team.name}
                className="outline-none after:absolute after:inset-0 after:rounded-2xl focus-visible:after:ring-3 focus-visible:after:ring-ring focus-visible:after:ring-inset">
                {team.name}
              </Link>
            </h2>
            {shown.length > 0 && (
              <p className="mt-2 line-clamp-2 text-sm font-medium text-white/90">{shown.map(p => p.name).join(', ')}</p>
            )}
          </div>
        </div>
      </div>

      {!rosterHidden && (
        <div className="tm-strap h-12 grid-cols-[minmax(0,1fr)_auto]">
          <span className="flex items-center bg-(--team) pl-4 pr-5 text-sm font-semibold leading-tight text-(--team-ink)">
            {squadStatus(team, squad.length)}
          </span>
          <span className={cn('flex items-center gap-1.5 pl-5 pr-4 tabular-nums',
            limits.balance < 0 ? 'bg-[#d81e3c] text-white' : 'bg-(--tm-gold) text-(--tm-gold-ink)')}>
            <span className="tm-display text-2xl">{formatINR(limits.balance)}</span>
            <span className="text-xs font-semibold">left</span>
          </span>
        </div>
      )}

      <div className="flex flex-1 flex-col gap-4 p-4">
        {rosterHidden ? (
          <p className="text-sm text-muted-foreground">Purse of {formatINR(team.budget)}</p>
        ) : (
          <>
            <div>
              <p className="flex items-baseline justify-between gap-2 text-xs text-muted-foreground tabular-nums">
                <span>Squad</span>
                <span><b className="font-semibold text-foreground">{squad.length}</b> of {team.maxPlayers}</span>
              </p>
              {/* One block per place while they are wide enough to count, else a plain bar */}
              <div className="mt-1.5 flex h-2 gap-0.5" aria-hidden="true">
                {team.maxPlayers <= 25
                  ? Array.from({ length: team.maxPlayers }, (_, i) => (
                    <span key={i} className={cn('flex-1 -skew-x-12 rounded-[2px]', i < squad.length ? 'bg-(--team)' : 'bg-muted')} />
                  ))
                  : (
                    <span className="flex-1 overflow-hidden rounded-full bg-muted">
                      <span className="block h-full bg-(--team)" style={{ width: `${Math.min(100, (squad.length / team.maxPlayers) * 100)}%` }} />
                    </span>
                  )}
              </div>
            </div>
            <div>
              <p className="flex items-baseline justify-between gap-2 text-xs text-muted-foreground tabular-nums">
                <span>Spent</span>
                <span><b className="font-semibold text-foreground">{formatINR(spent)}</b> of {formatINR(team.budget)}</span>
              </p>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted" aria-hidden="true">
                <div className="h-full rounded-full bg-(--team) transition-[width] duration-500" style={{ width: `${spentPct}%` }} />
              </div>
            </div>
            {auctionOpen && !full && (
              <p className="flex items-baseline justify-between gap-2 text-xs text-muted-foreground">
                Highest bid it can make
                <b className="tm-display text-lg tabular-nums text-foreground">{formatINR(limits.maxBid)}</b>
              </p>
            )}
            {auctionOpen && limits.shortfall > 0 && (
              <p className="rounded-lg bg-destructive/10 px-3 py-2 text-xs text-destructive">
                {formatINR(limits.shortfall)} short of filling its required places at the base price.
              </p>
            )}
            <dl className="mt-auto grid grid-cols-4 divide-x divide-border border-t border-border pt-3 text-center">
              {PLAYER_ROLES.map(role => {
                const count = squad.filter(p => p.role === role).length;
                return (
                  <div key={role} className="flex flex-col-reverse" title={role}>
                    <dt className="text-xs text-muted-foreground">{ROLE_SHORT[role]}</dt>
                    <dd className={cn('tm-display text-2xl tabular-nums', count === 0 && 'text-muted-foreground')}>{count}</dd>
                  </div>
                );
              })}
            </dl>
          </>
        )}

        {officials.length > 0 && (
          <ul aria-label="Officials" className="space-y-2 border-t border-border pt-3">
            {officials.map(o => (
              <li key={o.id} className="flex min-w-0 items-center gap-2.5">
                <Avatar name={o.name} photo={o.photo} className="size-8" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium leading-tight">{o.name}</p>
                  <p className="truncate text-xs text-muted-foreground">{o.role}</p>
                </div>
                {manage && (
                  <button type="button" onClick={() => manage.onRemoveOfficial(o)}
                    aria-label={`Remove official ${o.name}`} title="Remove official"
                    className="relative z-10 flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive">
                    <X className="size-3.5" />
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </article>
  );
}
