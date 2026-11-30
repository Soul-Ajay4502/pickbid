'use client';

import { useState, useSyncExternalStore } from 'react';
import { toast } from 'sonner';
import { Copy, MessageCircle, QrCode, Share2 } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { cn, copyToClipboard, whatsappShareLink } from '@/lib/utils';
import TournamentQr from './TournamentQr';

const subscribeNever = () => () => {};

/**
 * "Share Tournament": WhatsApp, copy link, the phone's own share sheet where it
 * has one, and the QR code. Every option carries `url` exactly as the server
 * handed it in — the canonical `/tournaments/{slug}` address on the canonical
 * host — never `window.location`, which could be a preview deployment, a
 * sub-page or the league-id fallback.
 */
export default function ShareTournament({
  url,
  title,
  message,
  qrFileName,
  variant = 'button',
  className,
}: {
  url: string;
  title: string;
  /** The text that goes ahead of the link on WhatsApp and the share sheet. */
  message: string;
  qrFileName: string;
  variant?: 'button' | 'primary' | 'icon';
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  // Read after hydration only: the server can't know whether this browser has a share sheet
  const canNativeShare = useSyncExternalStore(
    subscribeNever,
    () => typeof navigator !== 'undefined' && typeof navigator.share === 'function',
    () => false,
  );
  const text = `${message}\n${url}`;

  async function nativeShare() {
    try {
      await navigator.share({ title, text: message, url });
    } catch { /* dismissed */ }
  }

  async function copy() {
    if (await copyToClipboard(url)) toast.success('Link copied');
    else toast.error('Could not copy — long-press the address to copy it');
  }

  const trigger =
    variant === 'icon' ? (
      <button type="button" onClick={() => setOpen(true)} aria-label="Share tournament"
        className={cn('inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-border bg-card text-muted-foreground transition-colors hover:text-foreground hover:bg-muted', className)}>
        <Share2 className="h-4 w-4" />
      </button>
    ) : (
      <button type="button" onClick={() => setOpen(true)}
        className={cn(
          'inline-flex h-10 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold',
          variant === 'primary' ? 'btn-premium' : 'btn-outline bg-card/70',
          className,
        )}>
        <Share2 className="h-4 w-4" />Share Tournament
      </button>
    );

  return (
    <>
      {trigger}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogTitle>Share {title}</DialogTitle>
          <DialogDescription>
            One link for teams, squads, auction, fixtures, scores and standings.
          </DialogDescription>

          <div className="mt-1 flex items-center gap-2 rounded-xl border border-border bg-muted/40 px-3 py-2">
            <span className="min-w-0 flex-1 truncate font-mono text-xs text-foreground" title={url}>{url.replace(/^https?:\/\//, '')}</span>
            <button type="button" onClick={copy} className="inline-flex h-8 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-primary hover:bg-primary/10">
              <Copy className="h-3.5 w-3.5" />Copy
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <a href={whatsappShareLink(text)} target="_blank" rel="noopener noreferrer"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#25D366] px-3 text-sm font-semibold text-white transition-opacity hover:opacity-90">
              <MessageCircle className="h-4 w-4" />WhatsApp
            </a>
            {canNativeShare ? (
              <button type="button" onClick={nativeShare}
                className="btn-outline inline-flex h-11 items-center justify-center gap-2 rounded-xl px-3 text-sm font-semibold">
                <Share2 className="h-4 w-4" />More apps
              </button>
            ) : (
              <button type="button" onClick={copy}
                className="btn-outline inline-flex h-11 items-center justify-center gap-2 rounded-xl px-3 text-sm font-semibold">
                <Copy className="h-4 w-4" />Copy link
              </button>
            )}
          </div>

          <div className="rounded-2xl border border-border bg-card p-4">
            <p className="mb-3 flex items-center justify-center gap-1.5 text-xs font-bold uppercase tracking-[0.14em] text-muted-foreground">
              <QrCode className="h-3.5 w-3.5" />Scan to follow tournament
            </p>
            <TournamentQr url={url} fileName={qrFileName} size={160} downloadable />
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
