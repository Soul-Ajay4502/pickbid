'use client';

import { useEffect, useState } from 'react';
import { Download, Link2, Loader2, MessageCircle, Share2 } from 'lucide-react';
import { toast } from 'sonner';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { SHARE_FORMATS, shareImagePath, type ShareFormat, type ShareSubject } from '@/lib/shareImage';
import { cn, copyToClipboard } from '@/lib/utils';

type Fetched = { src: string } & ({ status: 'error' } | { status: 'ready'; file: File; url: string });

/**
 * The share sheet: a server-drawn image of a sale, result or team, handed to
 * the phone's own share sheet with the file attached, so nobody has to take
 * a screenshot. The image is fetched as soon as the sheet opens, because
 * `navigator.share` must run straight from the tap — awaiting a download
 * first would lose the gesture on iOS.
 */
export default function ShareImageDialog({ leagueId, subject, version, title, text, pageUrl, fileName, onClose }: {
  leagueId: string;
  subject: ShareSubject;
  /** Changes whenever what the image shows does, so a stale cached copy isn't reused. */
  version: string;
  title: string;
  /** The message that goes with the image, before the link. */
  text: string;
  /** Absolute link back to the live page. */
  pageUrl: string;
  fileName: string;
  onClose: () => void;
}) {
  const [format, setFormat] = useState<ShareFormat>('story');
  const src = shareImagePath(leagueId, subject, format, version);
  const [fetched, setFetched] = useState<Fetched | null>(null);
  // Whatever was fetched for another size or version is still loading for this one
  const image = fetched?.src === src ? fetched : { status: 'loading' as const };

  useEffect(() => {
    let objectUrl: string | null = null;
    const controller = new AbortController();
    void (async () => {
      try {
        const res = await fetch(src, { signal: controller.signal });
        if (!res.ok) throw new Error();
        const blob = await res.blob();
        objectUrl = URL.createObjectURL(blob);
        const file = new File([blob], `${fileName}-${format}.png`, { type: 'image/png' });
        setFetched({ src, status: 'ready', file, url: objectUrl });
      } catch {
        if (!controller.signal.aborted) setFetched({ src, status: 'error' });
      }
    })();
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [src, fileName, format]);

  const message = `${text} ${pageUrl}`;

  function download() {
    if (image.status !== 'ready') return;
    const a = document.createElement('a');
    a.href = image.url;
    a.download = image.file.name;
    a.click();
  }

  async function share() {
    if (image.status !== 'ready') return;
    const files = [image.file];
    // Desktop browsers mostly can't share files; there the image is saved instead
    if (!navigator.canShare?.({ files })) { download(); return; }
    try {
      await navigator.share({ files, text: message });
    } catch (err) {
      // Closing the share sheet is not a failure
      if (err instanceof DOMException && err.name === 'AbortError') return;
      toast.error('Couldn’t open sharing, so the image was saved instead');
      download();
    }
  }

  async function copyLink() {
    if (await copyToClipboard(pageUrl)) toast.success('Link copied');
    else toast.error('Couldn’t copy the link');
  }

  const { width, height } = SHARE_FORMATS[format];
  const secondary = 'flex h-12 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-border bg-background text-[13px] font-semibold transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50';

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="max-h-[92dvh] gap-4 overflow-y-auto sm:max-w-md">
        <div className="space-y-1 pr-8">
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>Made to post — the right size, your colours and a link back to the live page.</DialogDescription>
        </div>

        <div className="flex gap-4">
          <div className="relative w-36 shrink-0 overflow-hidden rounded-xl bg-[#05091c] shadow-lg" style={{ aspectRatio: `${width} / ${height}` }}>
            {image.status === 'ready' ? (
              // eslint-disable-next-line @next/next/no-img-element -- a blob we just fetched
              <img src={image.url} alt={`${title} preview`} className="h-full w-full object-cover" />
            ) : (
              <span className="absolute inset-0 flex items-center justify-center p-3 text-center text-xs text-white/70">
                {image.status === 'loading' ? <Loader2 className="size-5 animate-spin" aria-label="Drawing the image" /> : 'Couldn’t draw the image. Try again in a moment.'}
              </span>
            )}
          </div>
          <fieldset className="min-w-0 flex-1 space-y-2">
            <legend className="mb-2 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">Size</legend>
            {(Object.keys(SHARE_FORMATS) as ShareFormat[]).map((f) => (
              <button key={f} type="button" onClick={() => setFormat(f)} aria-pressed={format === f}
                className={cn('flex h-11 w-full cursor-pointer flex-col items-center justify-center rounded-full text-[13px] font-semibold leading-tight transition-colors',
                  format === f ? 'bg-foreground text-background' : 'border border-border hover:bg-muted')}>
                {SHARE_FORMATS[f].label} · {SHARE_FORMATS[f].ratio}
              </button>
            ))}
            <p className="pt-1 text-xs text-muted-foreground">{format === 'story' ? 'For WhatsApp status and Instagram stories.' : 'For a feed post or a group chat.'}</p>
          </fieldset>
        </div>

        <button type="button" onClick={share} disabled={image.status !== 'ready'}
          className="flex h-12 cursor-pointer items-center justify-center gap-2 rounded-full bg-[#ffc94d] text-[15px] font-bold text-[#221703] transition-colors hover:bg-[#ffd672] disabled:cursor-not-allowed disabled:opacity-60">
          {image.status === 'loading' ? <Loader2 className="size-4 animate-spin" /> : <Share2 className="size-4" />}
          Share image
        </button>
        <div className="grid grid-cols-3 gap-2">
          <a href={`https://wa.me/?text=${encodeURIComponent(message)}`} target="_blank" rel="noopener noreferrer" className={secondary}>
            <MessageCircle className="size-4 text-green-600" />WhatsApp
          </a>
          <button type="button" onClick={download} disabled={image.status !== 'ready'} className={secondary}>
            <Download className="size-4" />Save
          </button>
          <button type="button" onClick={copyLink} className={secondary}>
            <Link2 className="size-4" />Copy link
          </button>
        </div>
        <p className="text-center text-xs text-muted-foreground">WhatsApp sends the link; Share image sends the picture itself.</p>
      </DialogContent>
    </Dialog>
  );
}
