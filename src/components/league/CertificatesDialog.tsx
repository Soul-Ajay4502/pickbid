'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import {
  Award, Check, CircleCheck, FileDown, CalendarDays, Palette, Undo2, ImageOff,
} from 'lucide-react';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { CERTIFICATE_STYLES, type CertificateStyleId } from '@/lib/certificateStyles';

interface CertificatesDialogProps {
  leagueId: string;
  leagueName: string;
  /** Busts the previews' short cache when the league's colours change. */
  templateId: string;
  certificatesReleasedAt: string | null;
  certificateStyle: CertificateStyleId;
  playerCount: number;
  /** The rail's PATCH, so errors read the same as every other Manage action. */
  patchLeague: (body: Record<string, unknown>) => Promise<unknown>;
  /** The league changed: re-read the rail and the page. */
  onChanged: () => void;
  onClose: () => void;
}

/** The certificate PNG's aspect ratio (A4 landscape), so frames never jump on load. */
const RATIO = '1754 / 1240';

function releasedOn(iso: string): string {
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
}

/**
 * One server-rendered preview. The frame holds the certificate's ratio while
 * the PNG renders (a second or so for a design whose fonts are cold), with a
 * shimmer rather than an empty box, and says so if the render failed.
 */
function Preview({ src, alt, className = '' }: { src: string; alt: string; className?: string }) {
  const [state, setState] = useState<{ src: string; status: 'loading' | 'ready' | 'error' }>({ src, status: 'loading' });
  // A new design resets the frame during render, not in an effect, so the old
  // image never flashes under the new one's spinner
  const status = state.src === src ? state.status : 'loading';
  if (state.src !== src) setState({ src, status: 'loading' });

  return (
    <div className={`relative overflow-hidden bg-muted ${className}`} style={{ aspectRatio: RATIO }}>
      {status !== 'ready' && (
        <div className="absolute inset-0 flex items-center justify-center">
          {status === 'loading'
            ? <div className="absolute inset-0 animate-pulse bg-gradient-to-br from-muted via-muted-foreground/10 to-muted" />
            : (
              <span className="flex flex-col items-center gap-1.5 text-xs text-muted-foreground">
                <ImageOff className="size-5" />
                Preview unavailable
              </span>
            )}
        </div>
      )}
      {/* A plain <img>: the PNG is a session-gated API response, which the
          image optimizer would fetch without the organizer's cookie */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        key={src}
        src={src}
        alt={alt}
        draggable={false}
        onLoad={() => setState({ src, status: 'ready' })}
        onError={() => setState({ src, status: 'error' })}
        className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-300 ${status === 'ready' ? 'opacity-100' : 'opacity-0'}`}
      />
    </div>
  );
}

/**
 * Release participation certificates, choose their design, or withdraw them.
 *
 * Replaces the rail's one-tap toggle: the design is something an organizer
 * wants to see before every player can download it, so the release happens
 * here, beside a full-size render of the exact artwork. Releasing and saving
 * the design go up in one PATCH, so a release can never pair with the wrong
 * design. After release the design can still change — every download is drawn
 * fresh — while the issue date stays the release date.
 */
export default function CertificatesDialog({
  leagueId, leagueName, templateId, certificatesReleasedAt, certificateStyle, playerCount,
  patchLeague, onChanged, onClose,
}: CertificatesDialogProps) {
  const released = !!certificatesReleasedAt;
  const [selected, setSelected] = useState<CertificateStyleId>(certificateStyle);
  const [pending, setPending] = useState<'release' | 'save' | 'withdraw' | null>(null);
  const [confirmWithdraw, setConfirmWithdraw] = useState(false);
  const dirty = selected !== certificateStyle;
  const busy = pending !== null;

  const previewUrl = (style: CertificateStyleId) =>
    `/api/leagues/${leagueId}/certificate-preview?style=${style}&t=${encodeURIComponent(templateId)}&n=${encodeURIComponent(leagueName)}`;
  const current = CERTIFICATE_STYLES.find((s) => s.id === selected)!;

  async function run(kind: 'release' | 'save' | 'withdraw', body: Record<string, unknown>, success: string) {
    setPending(kind);
    try {
      await patchLeague(body);
      toast.success(success);
      onChanged();
      onClose();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to update certificates');
    } finally {
      setPending(null);
    }
  }

  const release = () => run(
    'release',
    { certificateStyle: selected, certificatesReleased: true },
    'Certificates released — players can download theirs from their profile',
  );
  const saveDesign = () => run(
    'save',
    { certificateStyle: selected },
    released ? `Every certificate now uses ${current.name}` : `${current.name} saved for when you release`,
  );
  const withdraw = () => run('withdraw', { certificatesReleased: false }, 'Certificates withdrawn');

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !busy) onClose(); }}>
      <DialogContent className="gap-0 overflow-hidden p-0 sm:max-w-[min(72rem,calc(100%-2rem))] max-h-[calc(100dvh-2rem)] grid-rows-[auto_minmax(0,1fr)_auto]">
        {/* Header */}
        <div className="flex flex-wrap items-start gap-4 border-b px-5 py-4 sm:px-6">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-amber-600 text-white shadow-sm">
            <Award className="size-5.5" />
          </span>
          <div className="min-w-0 flex-1 space-y-1">
            <DialogTitle className="text-lg font-semibold">Participation Certificates</DialogTitle>
            <DialogDescription>
              Pick a design for {leagueName}. Every player gets a personalised certificate as a PNG and print-ready PDF.
            </DialogDescription>
          </div>
          {released ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-500/25 dark:text-emerald-400">
              <CircleCheck className="size-3.5" />
              Released {releasedOn(certificatesReleasedAt!)}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-3 py-1 text-xs font-semibold text-muted-foreground ring-1 ring-border">
              <span className="size-1.5 rounded-full bg-amber-500" />
              Not released yet
            </span>
          )}
        </div>

        {/* Body: big preview beside the design list; stacked on phones */}
        <div className="grid min-h-0 overflow-y-auto lg:grid-cols-[minmax(0,1fr)_20rem] lg:overflow-hidden">
          <div className="flex min-h-0 flex-col gap-4 bg-muted/40 p-5 sm:p-6 lg:overflow-y-auto">
            <div className="rounded-xl bg-background p-2 shadow-lg ring-1 ring-foreground/10 sm:p-3">
              <Preview
                src={previewUrl(selected)}
                alt={`${current.name} certificate preview`}
                className="rounded-md ring-1 ring-foreground/5"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
              <span>
                <span className="font-semibold text-foreground">{current.name}</span> · {current.description}
              </span>
              <span>Sample player shown · your league&apos;s name, logo and colours</span>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              {[
                { Icon: FileDown, title: 'PNG + PDF', body: 'Players download from their profile, A4 landscape.' },
                { Icon: CalendarDays, title: 'Dated on release', body: 'The issue date is the day you release.' },
                { Icon: Palette, title: 'Change any time', body: 'A new design redraws every certificate.' },
              ].map(({ Icon, title, body }) => (
                <div key={title} className="flex gap-3 rounded-lg bg-background/70 p-3 ring-1 ring-border">
                  <Icon className="mt-0.5 size-4 shrink-0 text-primary" />
                  <div>
                    <p className="text-sm font-semibold">{title}</p>
                    <p className="text-xs text-muted-foreground">{body}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex min-h-0 flex-col border-t lg:border-t-0 lg:border-l">
            <p className="px-5 pt-5 pb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground sm:px-6">
              Choose a design
            </p>
            <div
              role="radiogroup"
              aria-label="Certificate design"
              className="flex gap-3 overflow-x-auto px-5 pb-5 sm:px-6 lg:flex-col lg:overflow-x-visible lg:overflow-y-auto"
            >
              {CERTIFICATE_STYLES.map((style) => {
                const isSelected = selected === style.id;
                const isLive = style.id === certificateStyle;
                return (
                  <button
                    key={style.id}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    disabled={busy}
                    onClick={() => setSelected(style.id)}
                    className={`group flex w-56 shrink-0 flex-col gap-2 rounded-xl p-2 text-left transition-all lg:w-auto lg:flex-row lg:items-center lg:gap-3 ${
                      isSelected
                        ? 'bg-primary/8 ring-2 ring-primary'
                        : 'ring-1 ring-border hover:bg-muted/60 hover:ring-foreground/20'
                    }`}
                  >
                    <Preview
                      src={previewUrl(style.id)}
                      alt=""
                      className="w-full shrink-0 rounded-md ring-1 ring-foreground/10 lg:w-28"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5 text-sm font-semibold">
                        {style.name}
                        {isSelected && <Check className="size-3.5 text-primary" />}
                      </span>
                      <span className="block text-xs text-muted-foreground">{style.description}</span>
                      {isLive && (
                        <span className="mt-1 inline-block rounded bg-muted px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                          {released ? 'Live' : 'Saved'}
                        </span>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer: what the primary action does depends on the release state */}
        <div className="flex flex-col-reverse gap-2 border-t bg-muted/50 px-5 py-4 sm:flex-row sm:items-center sm:px-6">
          {released && !confirmWithdraw && (
            <Button variant="destructive" size="lg" disabled={busy} onClick={() => setConfirmWithdraw(true)}>
              <Undo2 />
              Withdraw
            </Button>
          )}
          {confirmWithdraw ? (
            <>
              <p className="text-sm text-muted-foreground sm:mr-auto">
                Players lose the download from their profile until you release again, and a re-release carries a new date.
              </p>
              <Button variant="outline" size="lg" disabled={busy} onClick={() => setConfirmWithdraw(false)}>
                Keep released
              </Button>
              <Button variant="destructive" size="lg" disabled={busy} onClick={withdraw}>
                {pending === 'withdraw' && <Spinner />}
                {pending === 'withdraw' ? 'Withdrawing…' : 'Withdraw certificates'}
              </Button>
            </>
          ) : (
            <>
              {!released && playerCount === 0 && (
                <p className="text-sm text-muted-foreground sm:mr-auto">Add players before releasing certificates.</p>
              )}
              <div className="hidden flex-1 sm:block" />
              <Button variant="outline" size="lg" disabled={busy} onClick={onClose}>
                {released ? 'Close' : 'Cancel'}
              </Button>
              {(released || dirty) && (
                <Button
                  variant={released ? 'default' : 'outline'}
                  size="lg"
                  disabled={busy || !dirty}
                  onClick={saveDesign}
                >
                  {pending === 'save' && <Spinner />}
                  {pending === 'save' ? 'Saving…' : released ? 'Apply design' : 'Save design only'}
                </Button>
              )}
              {!released && (
                <Button size="lg" disabled={busy || playerCount === 0} onClick={release}>
                  {pending === 'release' ? <Spinner /> : <Award />}
                  {pending === 'release' ? 'Releasing…' : `Release to ${playerCount} player${playerCount === 1 ? '' : 's'}`}
                </Button>
              )}
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Spinner() {
  return <span className="size-3.5 rounded-full border-2 border-current/30 border-t-current animate-spin" />;
}
