'use client';

import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { toast } from 'sonner';
import {
  CalendarDays, CircleDot, Copy, ExternalLink, Eye, EyeOff, Globe, Handshake, ImagePlus, Lock, MapPin, QrCode,
  RotateCcw, Save, Timer, Trash2,
} from 'lucide-react';
import { SITE_HOST } from '@/lib/seo';
import { checkImageFile, cloudinaryImage, cn, copyToClipboard, sanitizeFolder, uploadFile } from '@/lib/utils';
import {
  HUB_SECTION_LABEL,
  HUB_TEXT_LIMITS,
  SLUG_MAX_LENGTH,
  formatAuctionTime,
  formatDateRange,
  isValidTournamentSlug,
  slugify,
  tournamentPath,
  tournamentUrl,
} from '@/lib/tournament';
import { HUB_SECTIONS, type HubSection, type HubSettings } from '@/lib/types';
import { useLeagueNavRefresh, useLeagueRevision } from '@/components/league/LeagueChrome';
import TournamentQr from '@/components/tournament/TournamentQr';
import { displayBroadcast } from '@/components/broadcast/font';
import '@/components/broadcast/broadcast.css';

interface FormState {
  slug: string;
  shortName: string;
  season: string;
  description: string;
  venue: string;
  startDate: string;
  endDate: string;
  auctionAt: string;
  overs: string;
  ballType: string;
  hidden: HubSection[];
}

const BALL_TYPES = ['Tennis', 'Leather', 'Softball', 'Tape ball', 'Rubber'];

/** What each section of the public hub holds — the switch's second line. */
const SECTION_HINT: Record<HubSection, string> = {
  teams: 'Team posters and each squad’s page',
  squads: 'Every player, with auction prices',
  auction: 'Live board, top buys and spending',
  fixtures: 'The schedule and live scores',
  standings: 'The points table',
  statistics: 'Runs, wickets and the MVP race',
  results: 'Every result and scorecard',
  awards: 'Champions and player awards',
};

const pad = (n: number) => String(n).padStart(2, '0');

/** ISO instant → the `datetime-local` value for this browser's timezone. */
function toLocalInput(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function toForm(s: HubSettings): FormState {
  return {
    slug: s.slug,
    shortName: s.shortName ?? '',
    season: s.season ?? '',
    description: s.description ?? '',
    venue: s.venue ?? '',
    startDate: s.startDate ?? '',
    endDate: s.endDate ?? '',
    auctionAt: toLocalInput(s.auctionAt),
    overs: s.overs ? String(s.overs) : '',
    ballType: s.ballType ?? '',
    hidden: s.hubHiddenSections,
  };
}

/** Field-for-field, so a section switched off and on again isn't a change. */
function sameForm(a: FormState, b: FormState): boolean {
  return (Object.keys(a) as (keyof FormState)[]).every((k) =>
    k === 'hidden' ? [...a.hidden].sort().join() === [...b.hidden].sort().join() : a[k] === b[k]);
}

const inputClass = 'w-full h-11 px-3 rounded-xl border border-border bg-input text-sm transition-shadow focus:outline-none focus:ring-2 focus:ring-primary/30';
const labelClass = 'text-xs font-semibold text-muted-foreground';

/** One step of the editor: a numbered broadcast heading over a card. */
function Panel({ step, title, description, children, aside }: {
  step: number; title: string; description?: string; children: ReactNode; aside?: ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-2xl border border-border bg-card">
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-border px-5 py-4">
        <div className="flex min-w-0 items-start gap-3">
          <span aria-hidden="true" className="tm-display flex h-8 w-9 shrink-0 -skew-x-12 items-center justify-center rounded-md bg-foreground text-lg text-background">
            <span className="skew-x-12">{step}</span>
          </span>
          <div className="min-w-0">
            <h2 className="tm-display text-2xl">{title}</h2>
            {description ? <p className="mt-0.5 text-xs text-muted-foreground">{description}</p> : null}
          </div>
        </div>
        {aside}
      </header>
      <div className="space-y-4 p-5">{children}</div>
    </section>
  );
}

function ImageField({
  label, hint, url, aspect, busy, onPick, onRemove,
}: {
  label: string; hint: string; url: string | null; aspect: 'square' | 'wide'; busy: boolean;
  onPick: (file: File) => void; onRemove: () => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className={cn('flex gap-4', aspect === 'wide' ? 'flex-col' : 'items-center')}>
      <button type="button" disabled={busy} onClick={() => input.current?.click()} aria-label={`${url ? 'Replace' : 'Upload'} ${label.toLowerCase()}`}
        className={cn('group relative flex shrink-0 items-center justify-center overflow-hidden rounded-xl border-2 border-dashed border-border bg-muted/40 transition-colors hover:border-primary/50 disabled:opacity-60',
          aspect === 'square' ? 'h-24 w-24' : 'aspect-[16/7] w-full')}>
        {url
          // eslint-disable-next-line @next/next/no-img-element
          ? <img src={cloudinaryImage(url, aspect === 'square' ? { w: 192, h: 192, mode: 'fit' } : { w: 960, h: 420 })} alt="" className={cn('h-full w-full', aspect === 'square' ? 'object-contain p-1.5' : 'object-cover')} />
          : <span className="flex flex-col items-center gap-1 text-xs font-semibold text-muted-foreground"><ImagePlus className="h-6 w-6" />{aspect === 'wide' ? 'Add a cover photo' : 'Add logo'}</span>}
        {busy ? (
          <span className="absolute inset-0 flex items-center justify-center bg-background/70">
            <span className="h-6 w-6 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
          </span>
        ) : null}
      </button>
      <div className="min-w-0 space-y-2">
        <p className="text-sm font-semibold">{label}</p>
        <p className="text-xs text-muted-foreground">{hint}</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={busy} onClick={() => input.current?.click()}
            className="btn-outline inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold disabled:opacity-50">
            <ImagePlus className="h-3.5 w-3.5" />{url ? 'Replace' : 'Upload'}
          </button>
          {url && (
            <button type="button" disabled={busy} onClick={onRemove}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold text-muted-foreground hover:bg-destructive/10 hover:text-destructive disabled:opacity-50">
              <Trash2 className="h-3.5 w-3.5" />Remove
            </button>
          )}
        </div>
      </div>
      <input ref={input} type="file" accept="image/*" className="hidden"
        onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) onPick(f); }} />
    </div>
  );
}

/**
 * The public hub's hero in miniature, drawn from the form as it is being
 * typed — what a fan will see once this is saved. It mirrors `HubHero`'s
 * look (night stage, display face, gold facts) without its data; the real
 * thing is one click away under "Open hub".
 */
function HubPreview({ name, form, logoUrl, coverUrl, isPublic }: {
  name: string; form: FormState; logoUrl: string; coverUrl: string | null; isPublic: boolean;
}) {
  const eyebrow = [form.shortName.trim(), form.season.trim()].filter(Boolean).join(' · ');
  const dates = formatDateRange(form.startDate || null, form.endDate || null);
  const format = [form.overs ? `${form.overs} overs` : null, form.ballType.trim() || null].filter(Boolean).join(' · ');
  // A half-typed `datetime-local` is an invalid date, and toISOString would throw on it
  const auctionDate = form.auctionAt ? new Date(form.auctionAt) : null;
  const auction = auctionDate && !Number.isNaN(auctionDate.getTime()) ? auctionDate.toISOString() : null;
  const tabs = ['Overview', ...HUB_SECTIONS.filter((s) => !form.hidden.includes(s)).map((s) => HUB_SECTION_LABEL[s])];
  const facts: [typeof CalendarDays, string][] = [];
  if (dates) facts.push([CalendarDays, dates]);
  if (form.venue.trim()) facts.push([MapPin, form.venue.trim()]);
  if (format) facts.push([form.overs ? Timer : CircleDot, format]);

  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-[0_24px_60px_-32px_rgb(0_0_0/0.6)]">
      {/* The hub's tab row, as switched on below */}
      <div className="flex gap-3 overflow-hidden border-b border-border px-3 py-2 text-[10px] font-semibold text-muted-foreground" aria-hidden="true">
        {tabs.map((t, i) => (
          <span key={t} className={cn('shrink-0', i === 0 && 'text-foreground underline decoration-primary decoration-2 underline-offset-[7px]')}>{t}</span>
        ))}
      </div>
      {/* `dark` in both themes: the stage is always night */}
      <div style={{ '--team': '#507dff' } as CSSProperties} className="tm-stage dark relative isolate overflow-hidden p-4 text-white">
        {coverUrl ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={cloudinaryImage(coverUrl, { w: 720, h: 420 })} alt="" className="absolute inset-0 -z-20 h-full w-full object-cover" />
            <div aria-hidden="true" className="absolute inset-0 -z-10 bg-linear-to-t from-(--tm-night) via-(--tm-night)/80 to-(--tm-night)/30" />
          </>
        ) : <div aria-hidden="true" className="tm-beams"><i /><i /><i /></div>}
        <div className="flex items-center gap-2">
          <span className={cn('tm-strap-tag py-0.5 pl-2 pr-4 text-[9px] font-black uppercase tracking-wider',
            isPublic ? 'bg-emerald-500 text-white' : 'bg-white/85 text-black')}>
            {isPublic ? 'Live on the web' : 'Private'}
          </span>
          {eyebrow ? <span className="truncate text-[10px] font-bold uppercase tracking-[0.14em] text-white/75">{eyebrow}</span> : null}
        </div>
        <div className="mt-4 flex items-center gap-3">
          {logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={cloudinaryImage(logoUrl, { w: 112, h: 112, mode: 'fit' })} alt="" className="h-12 w-12 shrink-0 rounded-xl bg-white/95 object-contain p-1" />
          ) : null}
          <p className="tm-display line-clamp-2 min-w-0 text-3xl uppercase wrap-break-word">{name}</p>
        </div>
        {facts.length > 0 ? (
          <ul className="mt-3 space-y-1">
            {facts.map(([Icon, text]) => (
              <li key={text} className="flex min-w-0 items-center gap-1.5 text-xs text-white/90">
                <Icon className="h-3.5 w-3.5 shrink-0 text-(--tm-gold)" /><span className="truncate">{text}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-xs text-white/60">Add dates, a venue and the format to show them here.</p>
        )}
        {auction ? (
          <p className="mt-3 inline-flex items-center gap-1.5 rounded-md bg-white/10 px-2 py-1 text-[11px] text-white/90">
            Counts down to the auction · {formatAuctionTime(auction)}
          </p>
        ) : null}
      </div>
    </div>
  );
}

/**
 * Tournament Hub settings — the organizer side of `/tournaments/{slug}`.
 *
 * Everything here is optional: a league that never opens this screen still has
 * a working hub (made from its name, teams, auction and matches) the moment it
 * is public. This only adds what the app can't know — dates, venue, format, a
 * cover — and lets organizers move the address or hide sections. Visibility is
 * the league's own Public/Private switch, the same one the sidebar flips.
 *
 * Laid out as an editor: the form on the left, and beside it (above it on a
 * phone) a live preview of the hub's hero with the address, visibility and
 * QR. Text fields save together from the bar at the foot; images, visibility
 * and the QR act at once.
 */
export default function TournamentHubSettingsPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const revision = useLeagueRevision();
  const refreshNav = useLeagueNavRefresh();
  const [settings, setSettings] = useState<HubSettings | null>(null);
  const [form, setForm] = useState<FormState | null>(null);
  const [saving, setSaving] = useState(false);
  const [toggling, setToggling] = useState(false);
  const [uploading, setUploading] = useState<'logoUrl' | 'coverUrl' | null>(null);

  const load = useCallback(async () => {
    const res = await fetch(`/api/leagues/${id}/hub`);
    if (res.status === 401 || res.status === 403 || res.status === 404) {
      toast.error('Only the organizers can change the Tournament Hub');
      router.push(`/leagues/${id}`);
      return;
    }
    if (!res.ok) { toast.error('Could not load the Tournament Hub settings'); return; }
    const data = (await res.json()) as HubSettings;
    setSettings(data);
    setForm(toForm(data));
  }, [id, router]);

  useEffect(() => {
    // Inside an async function so the state it sets lands after the fetch,
    // not synchronously in the effect body. `revision` reloads after the
    // sidebar flips Public/Private.
    void (async () => { await load(); })();
  }, [load, revision]);

  if (!settings || !form) {
    return (
      <div className="mx-auto grid max-w-6xl grid-cols-1 gap-5 px-4 py-10 sm:px-6 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="space-y-4">{[1, 2, 3].map((n) => <div key={n} className="h-40 rounded-2xl bg-muted shimmer" />)}</div>
        <div className="h-80 rounded-2xl bg-muted shimmer" />
      </div>
    );
  }

  const url = tournamentUrl(settings.slug);
  const slugDraft = form.slug.trim().toLowerCase();
  const slugValid = isValidTournamentSlug(slugDraft);
  const slugChanged = slugDraft !== settings.slug;
  const dirty = !sameForm(form, toForm(settings));
  const shownCount = HUB_SECTIONS.length - form.hidden.length;
  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => setForm((f) => (f ? { ...f, [key]: value } : f));

  async function patch(body: Record<string, unknown>): Promise<HubSettings | null> {
    const res = await fetch(`/api/leagues/${id}/hub`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) { toast.error((data as { error?: string }).error || 'Could not save'); return null; }
    return data as HubSettings;
  }

  async function save() {
    if (!form || !settings) return;
    if (!slugValid) { toast.error('Fix the tournament address first'); return; }
    setSaving(true);
    try {
      const next = await patch({
        slug: slugDraft,
        shortName: form.shortName,
        season: form.season,
        description: form.description,
        venue: form.venue,
        startDate: form.startDate || null,
        endDate: form.endDate || null,
        auctionAt: form.auctionAt ? new Date(form.auctionAt).toISOString() : null,
        overs: form.overs || null,
        ballType: form.ballType,
        hubHiddenSections: form.hidden,
      });
      if (next) {
        setSettings(next);
        setForm(toForm(next));
        toast.success(slugChanged ? 'Saved — the hub has a new address' : 'Tournament Hub saved');
      }
    } finally {
      setSaving(false);
    }
  }

  async function uploadImage(key: 'logoUrl' | 'coverUrl', file: File) {
    const tooBig = checkImageFile(file);
    if (tooBig) { toast.error(tooBig); return; }
    setUploading(key);
    try {
      const uploaded = await uploadFile(file, `${sanitizeFolder(settings!.name)}/hub`);
      const next = await patch({ [key]: uploaded });
      if (next) { setSettings(next); toast.success(key === 'logoUrl' ? 'Logo updated' : 'Cover updated'); refreshNav(); }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Upload failed');
    } finally {
      setUploading(null);
    }
  }

  async function removeImage(key: 'logoUrl' | 'coverUrl') {
    setUploading(key);
    try {
      const next = await patch({ [key]: null });
      if (next) setSettings(next);
    } finally {
      setUploading(null);
    }
  }

  async function setPublic(isPublic: boolean) {
    setToggling(true);
    try {
      const res = await fetch(`/api/leagues/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isPublic }),
      });
      if (!res.ok) throw new Error();
      setSettings((s) => (s ? { ...s, isPublic } : s));
      refreshNav();
      toast.success(isPublic ? 'Your Tournament Hub is live' : 'Your Tournament Hub is now private');
    } catch {
      toast.error('Could not change visibility');
    } finally {
      setToggling(false);
    }
  }

  async function copyLink() {
    if (await copyToClipboard(url)) toast.success('Link copied');
    else toast.error('Could not copy the link');
  }

  return (
    <div className={`broadcast-scope ${displayBroadcast.variable}`}>
      <header className="tm-header">
        <div className="mx-auto flex max-w-6xl flex-col gap-5 px-4 pb-6 pt-8 sm:px-6 md:flex-row md:items-end md:justify-between">
          <div className="min-w-0">
            <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-muted-foreground">
              <span aria-hidden="true" className="h-3.5 w-1.5 -skew-x-12 bg-primary" />{settings.name}
            </p>
            <h1 className="tm-display mt-3 text-5xl sm:text-6xl">Tournament Hub</h1>
            <p className="mt-3 max-w-2xl text-sm text-muted-foreground">
              Your tournament&apos;s own public website — teams, squads, the auction, fixtures, live scores, standings and awards, at one address. It updates itself as the tournament happens.
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            <button type="button" onClick={copyLink} className="btn-outline inline-flex h-11 items-center gap-1.5 rounded-xl px-4 text-sm font-semibold">
              <Copy className="h-4 w-4" />Copy link
            </button>
            {settings.isPublic ? (
              <a href={tournamentPath(settings.slug)} target="_blank" rel="noopener noreferrer"
                className="tm-gold-btn inline-flex h-11 items-center gap-1.5 rounded-xl px-5 text-sm font-bold">
                <ExternalLink className="h-4 w-4" />Open hub
              </a>
            ) : null}
          </div>
        </div>
      </header>

      {/* `grid-cols-1` is minmax(0, 1fr): without it a phone's single column grows to the preview's tab row */}
      <div className="mx-auto grid max-w-6xl grid-cols-1 gap-6 px-4 pb-10 sm:px-6 lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start">
        {/* Preview, address and QR: beside the form on a desktop, above it on a phone */}
        <aside className="min-w-0 space-y-4 lg:sticky lg:top-6 lg:order-last">
          <div>
            <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
              <Eye className="h-3.5 w-3.5" />Live preview{dirty ? <span className="text-amber-600 dark:text-amber-400">· unsaved</span> : null}
            </p>
            <HubPreview name={settings.name} form={form} logoUrl={settings.logoUrl} coverUrl={settings.coverUrl} isPublic={settings.isPublic} />
          </div>

          <div className="space-y-3 rounded-2xl border border-border bg-card p-4">
            <div className="grid grid-cols-2 gap-1 rounded-xl bg-muted p-1" role="radiogroup" aria-label="Visibility">
              {[
                { value: true, label: 'Public', icon: Globe },
                { value: false, label: 'Private', icon: Lock },
              ].map((o) => {
                const on = settings.isPublic === o.value;
                return (
                  <button key={o.label} type="button" role="radio" aria-checked={on} disabled={toggling || on}
                    onClick={() => setPublic(o.value)}
                    className={cn('inline-flex h-10 items-center justify-center gap-1.5 rounded-lg text-sm font-semibold transition-colors disabled:cursor-default',
                      on ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground')}>
                    {toggling && !on
                      ? <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current/30 border-t-current" />
                      : <o.icon className={cn('h-4 w-4', on && o.value && 'text-emerald-500')} />}
                    {o.label}
                  </button>
                );
              })}
            </div>
            <p className="text-xs text-muted-foreground">
              {settings.isPublic
                ? 'Anyone with the link can follow the tournament. Listed in Discover.'
                : 'The hub link shows “not found”. Members still see the league when signed in.'}
            </p>
            <div className="flex items-center gap-2 rounded-xl border border-border bg-muted/30 py-1 pl-3 pr-1">
              <span className="min-w-0 flex-1 truncate font-mono text-xs" title={url}>{SITE_HOST}{tournamentPath(settings.slug)}</span>
              <button type="button" onClick={copyLink} aria-label="Copy link"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground">
                <Copy className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-card p-4">
            <p className="mb-3 flex items-center gap-1.5 text-sm font-semibold"><QrCode className="h-4 w-4 text-primary" />QR code</p>
            <div className="flex items-start gap-4">
              <TournamentQr url={url} fileName={`${settings.slug}-qr`} size={120} downloadable />
              <p className="text-xs text-muted-foreground">
                For posters, banners, auction screens and the ground. The PNG is 1024px — sharp enough for A3 — and the SVG scales to any banner.
                {!settings.isPublic ? <span className="mt-1.5 block font-semibold text-amber-600 dark:text-amber-400">Make the tournament public before printing it, or scans will land on “not found”.</span> : null}
                {slugChanged ? <span className="mt-1.5 block font-semibold text-amber-600 dark:text-amber-400">Save first: this code is for the current address.</span> : null}
              </p>
            </div>
          </div>
        </aside>

        <div className="min-w-0 space-y-5">
          <Panel step={1} title="Address" description="The link to put on WhatsApp, posters and banners">
            <div className="space-y-1.5">
              <label htmlFor="hub-slug" className={labelClass}>Tournament address</label>
              <div className={cn('flex items-center overflow-hidden rounded-xl border bg-input text-sm focus-within:ring-2 focus-within:ring-primary/30', slugValid ? 'border-border' : 'border-destructive/60')}>
                <span className="hidden shrink-0 border-r border-border bg-muted/50 px-3 py-3 text-muted-foreground sm:block">{SITE_HOST}/tournaments/</span>
                <input id="hub-slug" value={form.slug} maxLength={SLUG_MAX_LENGTH} spellCheck={false} autoCapitalize="none"
                  onChange={(e) => set('slug', e.target.value.toLowerCase().replace(/\s+/g, '-'))}
                  onBlur={() => set('slug', slugify(form.slug) || form.slug)}
                  className="h-11 min-w-0 flex-1 bg-transparent px-3 font-mono focus:outline-none" />
              </div>
              {!slugValid ? (
                <p className="text-xs text-destructive">Use lowercase letters, numbers and single hyphens — like <span className="font-mono">tspl-2026</span>.</p>
              ) : slugChanged ? (
                <p className="rounded-lg bg-amber-500/10 px-3 py-2 text-xs text-amber-700 dark:text-amber-300">
                  Changing the address breaks links and QR codes you&apos;ve already shared. The old address stops working once you save.
                </p>
              ) : (
                <p className="text-xs text-muted-foreground">Short and memorable works best — e.g. the abbreviation and the year.</p>
              )}
            </div>
          </Panel>

          <Panel step={2} title="Details" description="Shown on the hub. Leave anything blank and it simply isn't shown.">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor="hub-short" className={labelClass}>Short name</label>
                <input id="hub-short" value={form.shortName} maxLength={HUB_TEXT_LIMITS.shortName} placeholder="e.g. TSPL"
                  onChange={(e) => set('shortName', e.target.value)} className={inputClass} />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="hub-season" className={labelClass}>Season</label>
                <input id="hub-season" value={form.season} maxLength={HUB_TEXT_LIMITS.season} placeholder="e.g. Season 3"
                  onChange={(e) => set('season', e.target.value)} className={inputClass} />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <label htmlFor="hub-desc" className={labelClass}>About the tournament</label>
                <textarea id="hub-desc" value={form.description} maxLength={HUB_TEXT_LIMITS.description} rows={4}
                  placeholder="Who plays, what's at stake, anything a fan should know."
                  onChange={(e) => set('description', e.target.value)}
                  className="w-full rounded-xl border border-border bg-input px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30" />
                <p className="text-right text-[11px] tabular-nums text-muted-foreground">{form.description.length}/{HUB_TEXT_LIMITS.description}</p>
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <label htmlFor="hub-venue" className={labelClass}>Venue</label>
                <input id="hub-venue" value={form.venue} maxLength={HUB_TEXT_LIMITS.venue} placeholder="e.g. GVHSS Ground, Thirumarady"
                  onChange={(e) => set('venue', e.target.value)} className={inputClass} />
              </div>
            </div>

            <div className="border-t border-border pt-4">
              <p className="mb-3 text-sm font-semibold">Dates</p>
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <label htmlFor="hub-start" className={labelClass}>First day</label>
                  <input id="hub-start" type="date" value={form.startDate} onChange={(e) => set('startDate', e.target.value)} className={inputClass} />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="hub-end" className={labelClass}>Last day</label>
                  <input id="hub-end" type="date" value={form.endDate} min={form.startDate || undefined} onChange={(e) => set('endDate', e.target.value)} className={inputClass} />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="hub-auction" className={labelClass}>Auction starts</label>
                  <input id="hub-auction" type="datetime-local" value={form.auctionAt} onChange={(e) => set('auctionAt', e.target.value)} className={inputClass} />
                </div>
              </div>
              <p className="mt-2 text-[11px] text-muted-foreground">Until play begins, the hub counts down to the auction, or to the first day if there is none.</p>
            </div>

            <div className="border-t border-border pt-4">
              <p className="mb-3 text-sm font-semibold">Format</p>
              <div className="grid gap-4 sm:grid-cols-[8rem_minmax(0,1fr)]">
                <div className="space-y-1.5">
                  <label htmlFor="hub-overs" className={labelClass}>Overs</label>
                  <input id="hub-overs" type="number" min={1} max={100} inputMode="numeric" value={form.overs} placeholder="e.g. 6"
                    onChange={(e) => set('overs', e.target.value)} className={inputClass} />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="hub-ball" className={labelClass}>Ball</label>
                  <input id="hub-ball" value={form.ballType} maxLength={HUB_TEXT_LIMITS.ballType} placeholder="e.g. Tennis"
                    onChange={(e) => set('ballType', e.target.value)} className={inputClass} />
                  <div className="flex flex-wrap gap-1.5" role="group" aria-label="Common balls">
                    {BALL_TYPES.map((b) => {
                      const on = form.ballType.trim().toLowerCase() === b.toLowerCase();
                      return (
                        <button key={b} type="button" aria-pressed={on} onClick={() => set('ballType', on ? '' : b)}
                          className={cn('h-8 rounded-full border px-3 text-xs font-semibold transition-colors',
                            on ? 'border-primary bg-primary text-primary-foreground' : 'border-border text-muted-foreground hover:border-foreground/30 hover:text-foreground')}>
                          {b}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </Panel>

          <Panel step={3} title="Pages" description="The overview is always on. Switch off any page you don't want public."
            aside={<span className="rounded-full bg-muted px-2.5 py-1 text-xs font-semibold tabular-nums text-muted-foreground">{shownCount + 1} of {HUB_SECTIONS.length + 1} shown</span>}>
            <div className="grid gap-2 sm:grid-cols-2">
              {HUB_SECTIONS.map((section) => {
                const shown = !form.hidden.includes(section);
                return (
                  <button key={section} type="button" role="switch" aria-checked={shown}
                    onClick={() => set('hidden', shown ? [...form.hidden, section] : form.hidden.filter((s) => s !== section))}
                    className={cn('flex items-center gap-3 rounded-xl border px-3.5 py-3 text-left transition-colors',
                      shown ? 'border-border bg-card hover:border-foreground/25' : 'border-dashed border-border bg-muted/40')}>
                    <span className="min-w-0 flex-1">
                      <span className={cn('flex items-center gap-1.5 text-sm font-semibold', !shown && 'text-muted-foreground line-through decoration-muted-foreground/50')}>
                        {shown ? <Eye className="h-3.5 w-3.5 text-primary" /> : <EyeOff className="h-3.5 w-3.5" />}{HUB_SECTION_LABEL[section]}
                      </span>
                      <span className="mt-0.5 block truncate text-xs text-muted-foreground">{SECTION_HINT[section]}</span>
                    </span>
                    {/* The switch itself */}
                    <span aria-hidden="true" className={cn('relative h-6 w-10 shrink-0 rounded-full transition-colors', shown ? 'bg-primary' : 'bg-muted-foreground/30')}>
                      <span className={cn('absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform', shown ? 'translate-x-[1.125rem]' : 'translate-x-0.5')} />
                    </span>
                  </button>
                );
              })}
            </div>
            <p className="text-xs text-muted-foreground">
              Match pages follow Fixtures and Results. Mark your semi-finals and final on the <Link href={`/leagues/${id}/matches`} className="font-semibold text-primary hover:underline">Matches</Link> screen — the final&apos;s winner is crowned champion on the hub.
            </p>
          </Panel>

          <Panel step={4} title="Branding" description="Saved as soon as you pick an image">
            <ImageField label="Cover image" hint="A wide photo of the ground or last season's trophy — the backdrop of the hub's hero."
              url={settings.coverUrl} aspect="wide" busy={uploading === 'coverUrl'}
              onPick={(f) => uploadImage('coverUrl', f)} onRemove={() => removeImage('coverUrl')} />
            <div className="border-t border-border pt-4">
              <ImageField label="Logo" hint="Square works best. Shown in the hub's header, its link preview and on player cards."
                url={settings.logoUrl || null} aspect="square" busy={uploading === 'logoUrl'}
                onPick={(f) => uploadImage('logoUrl', f)} onRemove={() => removeImage('logoUrl')} />
            </div>
          </Panel>

          <Panel step={5} title="Sponsors">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-muted-foreground">
                {settings.sponsorCount > 0
                  ? `${settings.sponsorCount} ${settings.sponsorCount === 1 ? 'sponsor is' : 'sponsors are'} shown in the hub's hero and footer.`
                  : 'Sponsors you add appear in the hub’s hero and footer.'}
              </p>
              <Link href={`/leagues/${id}/sponsors/manage`} className="btn-outline inline-flex h-10 items-center gap-1.5 rounded-xl px-4 text-sm font-semibold">
                <Handshake className="h-4 w-4" />Manage sponsors
              </Link>
            </div>
          </Panel>

          {/* The save bar: says whether there is anything to save, and offers to undo it */}
          <div className="sticky bottom-3 z-10">
            <div className={cn('flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 shadow-lg backdrop-blur-xl transition-colors',
              dirty ? 'border-amber-500/40 bg-card/95' : 'border-border bg-card/85')}>
              <p className="flex min-w-0 items-center gap-2 text-sm">
                <span className={cn('h-2 w-2 shrink-0 rounded-full', dirty ? 'bg-amber-500' : 'bg-emerald-500')} />
                <span className="truncate font-medium">{dirty ? 'Unsaved changes' : 'All changes saved'}</span>
              </p>
              <div className="flex shrink-0 gap-2">
                {dirty ? (
                  <button type="button" onClick={() => setForm(toForm(settings))} disabled={saving}
                    className="inline-flex h-10 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-50">
                    <RotateCcw className="h-4 w-4" /><span className="hidden sm:inline">Discard</span>
                  </button>
                ) : null}
                <button type="button" onClick={save} disabled={saving || !slugValid || !dirty}
                  className="tm-gold-btn inline-flex h-10 items-center gap-2 rounded-xl px-5 text-sm font-bold disabled:opacity-50 disabled:shadow-none">
                  {saving ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-current/30 border-t-current" /> : <Save className="h-4 w-4" />}
                  Save changes
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
