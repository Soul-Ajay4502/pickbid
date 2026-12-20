'use client';

import { useState } from 'react';
import { Menu } from '@base-ui/react/menu';
import { motion } from 'motion/react';
import { toast } from 'sonner';
import { MoreHorizontal, Pencil, Share2, Trash2, UserRoundCheck } from 'lucide-react';
import { awardRecipient } from '@/components/league/AwardCard';
import ShareImageDialog from '@/components/share/ShareImageDialog';
import { awardShare } from '@/components/share/shareSubjects';
import { SITE_URL } from '@/lib/seo';
import { copyToClipboard, cn, whatsappShareLink } from '@/lib/utils';
import type { LeagueAward } from '@/lib/types';

/** Where a shared award points: the league's honours board, scrolled to that award. */
export function awardShareUrl(leagueId: string, awardId: string): string {
  return `${SITE_URL}/leagues/${leagueId}/awards#award-${awardId}`;
}

const cornerBtn = cn(
  'w-8 h-8 flex items-center justify-center rounded-full text-muted-foreground shadow-sm',
  'bg-background/80 backdrop-blur-md ring-1 ring-border hover:text-foreground hover:bg-background transition-colors',
  'outline-none focus-visible:ring-2 focus-visible:ring-primary',
);

/**
 * Shares one award. An announced one opens the image share sheet; one still to
 * be announced goes out as text — the phone's share sheet where there is one,
 * WhatsApp on a desktop, and the link copied if neither works out.
 */
export function AwardShareButton({ award, leagueId, leagueName }: {
  award: LeagueAward; leagueId: string; leagueName: string;
}) {
  const [imageOpen, setImageOpen] = useState(false);
  const name = awardRecipient(award);

  async function share() {
    // An announced award shares as a picture; one still to be announced as a line of text
    if (name) { setImageOpen(true); return; }
    const url = awardShareUrl(leagueId, award.id);
    const text = `🏆 ${award.title} — to be announced\n${leagueName}`;
    try {
      if (typeof navigator.share === 'function') {
        await navigator.share({ text, url });
        return;
      }
      window.open(whatsappShareLink(`${text}\n${url}`), '_blank', 'noopener');
    } catch (err) {
      // Closing the share sheet is not a failure; anything else falls back to a copied link
      if (err instanceof DOMException && err.name === 'AbortError') return;
      if (await copyToClipboard(url)) toast.success('Link copied');
    }
  }

  return (
    <>
      <motion.button type="button" onClick={share} whileTap={{ scale: 0.88 }}
        className={cornerBtn} title="Share this award" aria-label={`Share ${award.title}`}>
        <Share2 className="w-3.5 h-3.5" />
      </motion.button>
      {imageOpen && name && (
        <ShareImageDialog
          {...awardShare(leagueId, leagueName, award, name, awardShareUrl(leagueId, award.id))}
          onClose={() => setImageOpen(false)}
        />
      )}
    </>
  );
}

const itemClass = cn(
  'flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium cursor-default select-none outline-none',
  'data-highlighted:bg-muted',
);

/** The organizer's menu on a card: edit, announce or change the winner, remove. */
export function AwardManageMenu({ award, onEdit, onDelete }: {
  award: LeagueAward; onEdit: () => void; onDelete: () => void;
}) {
  const announced = !!awardRecipient(award);
  return (
    <Menu.Root>
      <Menu.Trigger className={cornerBtn} aria-label={`Manage ${award.title}`} title="Manage award">
        <MoreHorizontal className="w-4 h-4" />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner sideOffset={6} align="end" className="z-50">
          <Menu.Popup
            className={cn(
              'min-w-44 rounded-xl border border-border bg-popover p-1 text-popover-foreground shadow-xl outline-none',
              'origin-(--transform-origin) transition-[transform,opacity] duration-150',
              'data-starting-style:scale-95 data-starting-style:opacity-0 data-ending-style:scale-95 data-ending-style:opacity-0',
            )}
          >
            <Menu.Item className={itemClass} onClick={onEdit}>
              {announced ? <Pencil className="w-4 h-4 text-muted-foreground" /> : <UserRoundCheck className="w-4 h-4 text-primary" />}
              {announced ? 'Edit award' : 'Announce winner'}
            </Menu.Item>
            <Menu.Item className={cn(itemClass, 'text-destructive data-highlighted:bg-destructive/10')} onClick={onDelete}>
              <Trash2 className="w-4 h-4" />Remove
            </Menu.Item>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
