'use client';

import { Copy, Pencil } from 'lucide-react';
import PreAssignedIcon from '@/components/teams/PreAssignedIcon';
import PosterPhoto from '@/components/broadcast/PosterPhoto';
import type { Player } from '@/lib/types';
import { cn, formatINR, preAssignedLabel } from '@/lib/utils';

/** One squad member. Needs `--team` set by an ancestor. */
export default function SquadPlayerCard({ player, phone, onOpen, onEditPrice, onCopyPhone }: {
  player: Player;
  /** Formatted number; empty when there is none or the viewer may not see it. */
  phone: string;
  onOpen: () => void;
  /** Present only for organizers. */
  onEditPrice?: () => void;
  onCopyPhone: () => void;
}) {
  // A pre-assigned player has no price, which is not the same as costing ₹0
  const unpriced = player.isIcon && !player.soldPrice;
  const price = unpriced ? 'Set price' : formatINR(player.soldPrice ?? 0);
  const chip = cn('tm-display inline-flex h-8 items-center gap-1.5 rounded-md px-2 text-lg tabular-nums',
    unpriced ? 'bg-black/55 text-white' : 'bg-(--tm-gold) text-(--tm-gold-ink)');
  const keepsWicket = player.isWicketKeeper && player.role !== 'Wicket-Keeper Batter';

  return (
    // The name's button is stretched over the card (`after:inset-0`), so the
    // whole card opens the player; the other controls sit above it on z-10.
    // Nothing between the two may be positioned, or it would trap the stretch.
    <article className="tm-team relative flex min-w-0 flex-col overflow-hidden rounded-2xl border border-border bg-card">
      <div className="tm-poster grid aspect-[4/5] overflow-hidden text-white *:[grid-area:1/1]">
        <PosterPhoto photo={player.photo} name={player.name} width={560} height={700} initialsClassName="pt-[22%] text-[6rem]" />
        <div aria-hidden="true" className="tm-poster-shade" />
        <div className="flex min-w-0 flex-col justify-between p-3 sm:p-4">
          <div className="flex flex-wrap items-start justify-between gap-1.5">
            {player.isIcon ? (
              <span className="tm-display inline-flex h-8 items-center gap-1 rounded-md bg-white px-2 text-sm text-black">
                <PreAssignedIcon role={player.preAssignedRole} className="size-3.5 shrink-0" /><span className="truncate">{preAssignedLabel(player)}</span>
              </span>
            ) : <span />}
            {onEditPrice ? (
              <button type="button" onClick={onEditPrice} title={`Edit ${player.name}’s price`}
                aria-label={unpriced ? `Set ${player.name}’s price` : `Edit ${player.name}’s price, ${price}`}
                className={cn(chip, 'relative z-10 cursor-pointer transition-[filter] hover:brightness-110 focus-visible:outline-3 focus-visible:outline-white')}>
                {price}<Pencil className="size-3.5" />
              </button>
            ) : !unpriced && <span className={chip}>{price}</span>}
          </div>
          <div className="min-w-0">
            <h3 className="tm-display text-2xl wrap-anywhere sm:text-3xl">
              <button type="button" onClick={onOpen} title={`Open ${player.name}’s card`}
                className="cursor-pointer text-left outline-none after:absolute after:inset-0 after:rounded-2xl focus-visible:after:ring-3 focus-visible:after:ring-ring focus-visible:after:ring-inset">
                {player.name}
              </button>
            </h3>
            <p className="mt-1.5 text-xs font-medium text-white/90 sm:text-sm">{player.role}{keepsWicket && ' (WK)'}</p>
          </div>
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-2 p-3 text-xs text-muted-foreground sm:px-4 sm:text-sm">
        {player.battingType && <p>{player.battingType}</p>}
        {player.bowlingType && player.bowlingType !== 'N/A' && <p>{player.bowlingType}</p>}
        {phone && (
          <button type="button" onClick={onCopyPhone} title="Copy phone number" aria-label={`Copy ${player.name}’s phone number, ${phone}`}
            className="relative z-10 -mx-1.5 mt-auto inline-flex h-9 cursor-pointer items-center justify-between gap-1.5 whitespace-nowrap rounded-md px-1.5 font-medium tabular-nums text-foreground transition-colors hover:bg-muted">
            {phone}<Copy className="size-3.5 shrink-0 text-muted-foreground" />
          </button>
        )}
      </div>
    </article>
  );
}
