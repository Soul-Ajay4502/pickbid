'use client';

import { BookOpen, Copy, ExternalLink } from 'lucide-react';
import { toast } from 'sonner';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { SITE_URL } from '@/lib/seo';
import { copyToClipboard } from '@/lib/utils';

/**
 * Hands an organizer the live-stream overlay link for one match, with how to
 * put it over a YouTube stream. The link is the canonical host's, never
 * `window.location`, since it is pasted into another app and kept for the
 * whole match.
 */
export default function StreamOverlayDialog({ leagueId, matchId, onClose }: {
  leagueId: string;
  matchId: string;
  onClose: () => void;
}) {
  const path = `/leagues/${leagueId}/matches/${matchId}/overlay`;
  const url = `${SITE_URL}${path}`;

  async function copy() {
    if (await copyToClipboard(url)) toast.success('Overlay link copied');
    else toast.error("Couldn't copy — select the link and copy it");
  }

  const steps = [
    { app: 'Laptop — OBS Studio', how: 'Sources → + → Browser. Paste the link, set width 1920 and height 1080, and put it above your camera.' },
    { app: 'Phone — Prism Live Studio', how: 'Widgets → Web widget. Paste the link and stretch it over the whole picture.' },
    { app: 'Go live on YouTube', how: 'Stream to your YouTube channel as usual. Every ball you score here appears on the stream, with a graphic for each six, four and wicket.' },
  ];

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="sm:max-w-lg">
        <DialogTitle>Live stream overlay</DialogTitle>
        <DialogDescription>
          Score graphics for your YouTube stream. The page is see-through, so your streaming app shows the camera with the score on top.
        </DialogDescription>
        <div className="flex gap-2">
          <input readOnly value={url} aria-label="Overlay link" onFocus={(e) => e.currentTarget.select()}
            className="h-10 min-w-0 flex-1 rounded-lg border border-border bg-muted/40 px-3 font-mono text-xs" />
          <button type="button" onClick={copy}
            className="btn-premium h-10 px-3 rounded-lg text-sm font-semibold inline-flex items-center gap-1.5 shrink-0">
            <Copy className="w-4 h-4" />Copy
          </button>
        </div>
        <ol className="space-y-3">
          {steps.map((s, i) => (
            <li key={s.app} className="flex gap-3 text-sm">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">{i + 1}</span>
              <span><span className="font-semibold">{s.app}.</span> <span className="text-muted-foreground">{s.how}</span></span>
            </li>
          ))}
        </ol>
        <div className="flex flex-wrap gap-x-5 gap-y-2">
          <a href={path} target="_blank" rel="noopener"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline">
            <ExternalLink className="w-4 h-4" />Preview the overlay
          </a>
          <a href="/resources/live-stream-cricket-match" target="_blank" rel="noopener"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline">
            <BookOpen className="w-4 h-4" />Full streaming guide
          </a>
        </div>
      </DialogContent>
    </Dialog>
  );
}
