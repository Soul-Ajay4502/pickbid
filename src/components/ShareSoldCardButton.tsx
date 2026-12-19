'use client';

import { useEffect, useMemo, useState } from 'react';
import { Download, Loader2, Share2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { SITE_HOST } from '@/lib/seo';
import { cn, formatINR } from '@/lib/utils';

export interface SoldCardSubject {
  leagueId: string;
  playerId: string;
  playerName: string;
  teamName: string;
  /** Null for an icon placed without a bid. */
  price: number | null;
}

/**
 * "Share card" for a sold or icon player: opens a preview of the server-drawn
 * PNG and hands the image itself to the phone's share sheet (WhatsApp status,
 * Instagram story…), so nobody has to screenshot the auction screen. Where a
 * browser can't share files it downloads the image instead.
 */
export default function ShareSoldCardButton({ className, label = 'Share card', ...subject }: SoldCardSubject & {
  className?: string;
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={cn('inline-flex cursor-pointer items-center gap-1.5', className)}
        onClick={(e) => { e.stopPropagation(); setOpen(true); }}>
        <Share2 className="size-4" />{label}
      </button>
      {open && <SoldCardDialog {...subject} onClose={() => setOpen(false)} />}
    </>
  );
}

export function SoldCardDialog({ leagueId, playerId, playerName, teamName, price, onClose }: SoldCardSubject & { onClose: () => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [failed, setFailed] = useState(false);
  const fileName = `${playerName.replace(/[^a-z0-9]+/gi, '_').toLowerCase() || 'player'}_sold.png`;

  // Fetched as soon as the dialog opens, so the Share tap can hand the file
  // over at once — iOS refuses navigator.share once the tap's activation has
  // been spent waiting on a render.
  useEffect(() => {
    let cancelled = false;
    fetch(`/api/leagues/${leagueId}/players/${playerId}/sold-card`)
      .then((res) => (res.ok ? res.blob() : Promise.reject(new Error(String(res.status)))))
      .then((blob) => { if (!cancelled) setFile(new File([blob], fileName, { type: 'image/png' })); })
      .catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; };
  }, [leagueId, playerId, fileName]);

  const preview = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  const canShareFile = !!file && typeof navigator !== 'undefined' && !!navigator.canShare?.({ files: [file] });
  const text = price
    ? `🏏 ${playerName} SOLD to ${teamName} for ${formatINR(price)}! — ${SITE_HOST}`
    : `⭐ ${playerName} is the icon player of ${teamName}! — ${SITE_HOST}`;

  function download() {
    if (!preview) return;
    const a = document.createElement('a');
    a.href = preview;
    a.download = fileName;
    a.click();
  }

  async function share() {
    if (!file) return;
    try {
      await navigator.share({ files: [file], text });
    } catch (err) {
      // Closing the sheet is a choice, not a failure
      if ((err as Error)?.name !== 'AbortError') {
        toast.error('Couldn’t open the share sheet — saving the image instead');
        download();
      }
    }
  }

  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="sm:max-w-sm" onClick={(e) => e.stopPropagation()}>
        <div className="space-y-1.5 pr-8">
          <DialogTitle>Share {playerName}’s card</DialogTitle>
          <DialogDescription>Post it to a WhatsApp status, Instagram story or your team group.</DialogDescription>
        </div>
        <div className="flex aspect-4/5 items-center justify-center overflow-hidden rounded-xl bg-muted">
          {preview ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={preview} alt={`${playerName}, ${price ? `sold to ${teamName} for ${formatINR(price)}` : `icon player of ${teamName}`}`}
              className="size-full object-contain" />
          ) : failed ? (
            <p className="px-6 text-center text-sm text-muted-foreground">Couldn’t draw the card. Close this and try again.</p>
          ) : (
            <Loader2 className="size-6 animate-spin text-muted-foreground" aria-label="Drawing the card" />
          )}
        </div>
        <div className="flex gap-2">
          {canShareFile && (
            <Button size="lg" className="flex-1" onClick={share}><Share2 className="size-4" />Share</Button>
          )}
          <Button size="lg" variant={canShareFile ? 'outline' : 'default'} className="flex-1" disabled={!file} onClick={download}>
            <Download className="size-4" />Download
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
