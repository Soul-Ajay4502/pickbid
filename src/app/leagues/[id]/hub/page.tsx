'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { toast } from 'sonner';
import {
  Copy, ExternalLink, Eye, EyeOff, Globe, Handshake, ImagePlus, Link2, Lock, QrCode, Save, Trash2,
} from 'lucide-react';
import { SITE_HOST } from '@/lib/seo';
import { checkImageFile, cloudinaryImage, cn, copyToClipboard, sanitizeFolder, uploadFile } from '@/lib/utils';
import {
  HUB_SECTION_LABEL,
  HUB_TEXT_LIMITS,
  SLUG_MAX_LENGTH,
  isValidTournamentSlug,
  slugify,
  tournamentPath,
  tournamentUrl,
} from '@/lib/tournament';
import { HUB_SECTIONS, type HubSection, type HubSettings } from '@/lib/types';
import { useLeagueNavRefresh, useLeagueRevision } from '@/components/league/LeagueChrome';
import TournamentQr from '@/components/tournament/TournamentQr';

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

const inputClass = 'w-full h-10 px-3 rounded-xl border border-border bg-input text-sm focus:outline-none focus:ring-2 focus:ring-primary/30';
const labelClass = 'text-xs font-semibold uppercase tracking-wide text-muted-foreground';

function Card({ title, icon: Icon, description, children }: { title: string; icon: typeof Globe; description?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-border bg-card overflow-hidden">
      <header className="flex items-center gap-2.5 border-b border-border bg-muted/40 px-5 py-4">
        <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-primary"><Icon className="h-4 w-4" /></span>
        <div>
          <h2 className="text-sm font-semibold">{title}</h2>
          {description ? <p className="text-xs text-muted-foreground">{description}</p> : null}
        </div>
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
    <div className="space-y-1.5">
      <p className={labelClass}>{label}</p>
      <div className="flex items-center gap-3">
        <div className={cn('flex shrink-0 items-center justify-center overflow-hidden rounded-xl border border-dashed border-border bg-muted/40',
          aspect === 'square' ? 'h-16 w-16' : 'h-16 w-36')}>
          {url
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={cloudinaryImage(url, aspect === 'square' ? { w: 128, h: 128, mode: 'fit' } : { w: 288, h: 128 })} alt="" className={cn('h-full w-full', aspect === 'square' ? 'object-contain' : 'object-cover')} />
            : <ImagePlus className="h-5 w-5 text-muted-foreground" />}
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={busy} onClick={() => input.current?.click()}
            className="btn-outline inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold disabled:opacity-50">
            {busy ? <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current/30 border-t-current" /> : <ImagePlus className="h-3.5 w-3.5" />}
            {url ? 'Replace' : 'Upload'}
          </button>
          {url && (
            <button type="button" disabled={busy} onClick={onRemove}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold text-muted-foreground hover:bg-destructive/10 hover:text-destructive disabled:opacity-50">
              <Trash2 className="h-3.5 w-3.5" />Remove
            </button>
          )}
        </div>
        <input ref={input} type="file" accept="image/*" className="hidden"
          onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) onPick(f); }} />
      </div>
      <p className="text-xs text-muted-foreground">{hint}</p>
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
      <div className="mx-auto max-w-3xl space-y-3 px-4 py-10">
        {[1, 2, 3].map((n) => <div key={n} className="h-28 rounded-2xl bg-muted shimmer" />)}
      </div>
    );
  }

  const url = tournamentUrl(settings.slug);
  const slugDraft = form.slug.trim().toLowerCase();
  const slugValid = isValidTournamentSlug(slugDraft);
  const slugChanged = slugDraft !== settings.slug;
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
    <div className="mx-auto max-w-3xl space-y-5 px-4 py-8 sm:px-6 animate-fade-in-up">
      <div>
        <h1 className="text-2xl font-black tracking-tight text-gradient-green">Tournament Hub</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Your tournament&apos;s own public website — teams, squads, the auction, fixtures, live scores, standings and awards, at one address. It updates itself as the tournament happens.
        </p>
      </div>

      <Card title="Public address" icon={Link2} description="The link to put on WhatsApp, posters and banners">
        <div className="flex flex-col gap-3 rounded-xl border border-border bg-muted/30 p-3 sm:flex-row sm:items-center">
          <span className="min-w-0 flex-1 truncate font-mono text-sm" title={url}>{SITE_HOST}{tournamentPath(settings.slug)}</span>
          <div className="flex shrink-0 gap-2">
            <button type="button" onClick={copyLink} className="btn-outline inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold">
              <Copy className="h-3.5 w-3.5" />Copy link
            </button>
            {settings.isPublic ? (
              <a href={tournamentPath(settings.slug)} target="_blank" rel="noopener noreferrer"
                className="btn-premium inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold">
                <ExternalLink className="h-3.5 w-3.5" />Open hub
              </a>
            ) : null}
          </div>
        </div>

        <div className="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="Visibility">
          {[
            { value: true, label: 'Public', icon: Globe, text: 'Anyone with the link can follow the tournament. Listed in Discover.' },
            { value: false, label: 'Private', icon: Lock, text: 'The hub link shows “not found”. Members still see the league when signed in.' },
          ].map((o) => {
            const on = settings.isPublic === o.value;
            return (
              <button key={o.label} type="button" role="radio" aria-checked={on} disabled={toggling || on}
                onClick={() => setPublic(o.value)}
                className={cn('flex items-start gap-3 rounded-xl border p-3 text-left transition-colors disabled:cursor-default',
                  on ? 'border-primary/50 bg-primary/5' : 'border-border hover:bg-muted/50')}>
                <span className={cn('mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border', on ? 'border-primary' : 'border-muted-foreground/40')}>
                  {on ? <span className="h-2 w-2 rounded-full bg-primary" /> : null}
                </span>
                <span>
                  <span className="flex items-center gap-1.5 text-sm font-semibold"><o.icon className="h-3.5 w-3.5" />{o.label}</span>
                  <span className="mt-0.5 block text-xs text-muted-foreground">{o.text}</span>
                </span>
              </button>
            );
          })}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="hub-slug" className={labelClass}>Address</label>
          <div className={cn('flex items-center overflow-hidden rounded-xl border bg-input text-sm focus-within:ring-2 focus-within:ring-primary/30', slugValid ? 'border-border' : 'border-destructive/60')}>
            <span className="hidden shrink-0 border-r border-border bg-muted/50 px-3 py-2.5 text-muted-foreground sm:block">{SITE_HOST}/tournaments/</span>
            <input id="hub-slug" value={form.slug} maxLength={SLUG_MAX_LENGTH} spellCheck={false} autoCapitalize="none"
              onChange={(e) => set('slug', e.target.value.toLowerCase().replace(/\s+/g, '-'))}
              onBlur={() => set('slug', slugify(form.slug) || form.slug)}
              className="h-10 min-w-0 flex-1 bg-transparent px-3 font-mono focus:outline-none" />
          </div>
          {!slugValid ? (
            <p className="text-xs text-destructive">Use lowercase letters, numbers and single hyphens — like <span className="font-mono">tspl-2026</span>.</p>
          ) : slugChanged ? (
            <p className="text-xs text-amber-600 dark:text-amber-400">
              Changing the address breaks links and QR codes you&apos;ve already shared. The old address stops working once you save.
            </p>
          ) : (
            <p className="text-xs text-muted-foreground">Short and memorable works best — e.g. the abbreviation and the year.</p>
          )}
        </div>
      </Card>

      <Card title="Tournament details" icon={Globe} description="Shown on the hub. Leave anything blank and it simply isn't shown.">
        <div className="grid gap-3 sm:grid-cols-2">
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
              className="w-full rounded-xl border border-border bg-input px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30" />
            <p className="text-right text-[11px] text-muted-foreground">{form.description.length}/{HUB_TEXT_LIMITS.description}</p>
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <label htmlFor="hub-venue" className={labelClass}>Venue</label>
            <input id="hub-venue" value={form.venue} maxLength={HUB_TEXT_LIMITS.venue} placeholder="e.g. GVHSS Ground, Thirumarady"
              onChange={(e) => set('venue', e.target.value)} className={inputClass} />
          </div>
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
            <p className="text-[11px] text-muted-foreground">The hub counts down to it.</p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="hub-overs" className={labelClass}>Overs</label>
              <input id="hub-overs" type="number" min={1} max={100} inputMode="numeric" value={form.overs} placeholder="e.g. 6"
                onChange={(e) => set('overs', e.target.value)} className={inputClass} />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="hub-ball" className={labelClass}>Ball</label>
              <input id="hub-ball" list="hub-ball-types" value={form.ballType} maxLength={HUB_TEXT_LIMITS.ballType} placeholder="e.g. Tennis"
                onChange={(e) => set('ballType', e.target.value)} className={inputClass} />
              <datalist id="hub-ball-types">{BALL_TYPES.map((b) => <option key={b} value={b} />)}</datalist>
            </div>
          </div>
        </div>
      </Card>

      <Card title="Display" icon={Eye} description="The overview is always on. Switch off any page you don't want public.">
        <div className="grid gap-2 sm:grid-cols-2">
          {HUB_SECTIONS.map((section) => {
            const shown = !form.hidden.includes(section);
            return (
              <label key={section} className={cn('flex cursor-pointer items-center gap-3 rounded-xl border px-3 py-2.5 text-sm transition-colors',
                shown ? 'border-border' : 'border-dashed border-border bg-muted/40 text-muted-foreground')}>
                <input type="checkbox" checked={shown} className="h-4 w-4 accent-primary"
                  onChange={() => set('hidden', shown ? [...form.hidden, section] : form.hidden.filter((s) => s !== section))} />
                <span className="flex-1 font-semibold">{HUB_SECTION_LABEL[section]}</span>
                {shown ? <Eye className="h-3.5 w-3.5 text-muted-foreground" /> : <EyeOff className="h-3.5 w-3.5" />}
              </label>
            );
          })}
        </div>
        <p className="text-xs text-muted-foreground">
          Match pages follow Fixtures and Results. Mark your semi-finals and final on the <Link href={`/leagues/${id}/matches`} className="font-semibold text-primary hover:underline">Matches</Link> screen — the final&apos;s winner is crowned champion on the hub.
        </p>
      </Card>

      <div className="sticky bottom-3 z-10 flex justify-end">
        <button type="button" onClick={save} disabled={saving || !slugValid}
          className="btn-premium inline-flex h-11 items-center gap-2 rounded-xl px-5 text-sm font-semibold shadow-lg disabled:opacity-50">
          {saving ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" /> : <Save className="h-4 w-4" />}
          Save changes
        </button>
      </div>

      <Card title="Branding" icon={ImagePlus} description="Saved as soon as you pick an image">
        <ImageField label="Logo" hint="Square works best. Shown in the hub's header, its link preview and on player cards."
          url={settings.logoUrl || null} aspect="square" busy={uploading === 'logoUrl'}
          onPick={(f) => uploadImage('logoUrl', f)} onRemove={() => removeImage('logoUrl')} />
        <ImageField label="Cover image" hint="A wide photo of the ground or last season's trophy — the backdrop of the hub's hero."
          url={settings.coverUrl} aspect="wide" busy={uploading === 'coverUrl'}
          onPick={(f) => uploadImage('coverUrl', f)} onRemove={() => removeImage('coverUrl')} />
      </Card>

      <Card title="Sponsors" icon={Handshake}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">
            {settings.sponsorCount > 0
              ? `${settings.sponsorCount} ${settings.sponsorCount === 1 ? 'sponsor is' : 'sponsors are'} shown in the hub's hero and footer.`
              : 'Sponsors you add appear in the hub’s hero and footer.'}
          </p>
          <Link href={`/leagues/${id}/sponsors/manage`} className="btn-outline inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold">
            <Handshake className="h-3.5 w-3.5" />Manage sponsors
          </Link>
        </div>
      </Card>

      <Card title="QR code" icon={QrCode} description="For posters, banners, auction screens and the ground">
        <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
          <TournamentQr url={url} fileName={`${settings.slug}-qr`} size={152} downloadable />
          <p className="text-sm text-muted-foreground">
            Scans open <span className="font-mono text-foreground">{SITE_HOST}{tournamentPath(settings.slug)}</span>.
            The PNG is 1024px — sharp enough for an A3 poster — and the SVG scales to any banner.
            {!settings.isPublic ? ' Make the tournament public before printing it, or scans will land on “not found”.' : ''}
            {slugChanged ? ' Save first: this code is for the current address.' : ''}
          </p>
        </div>
      </Card>
    </div>
  );
}
