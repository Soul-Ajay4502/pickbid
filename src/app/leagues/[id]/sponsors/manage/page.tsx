'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { useRouter, useParams } from 'next/navigation';
import { toast } from 'sonner';
import { ArrowLeft, ExternalLink, Handshake, ImagePlus, MonitorPlay, Pencil, Plus, Trash2 } from 'lucide-react';
import ConfirmDialog from '@/components/ui/confirm-dialog';
import SponsorDialog from '@/components/sponsors/SponsorDialog';
import { displayBroadcast } from '@/components/broadcast/font';
import { cloudinaryImage } from '@/lib/utils';
import type { LeagueWithPlayers, Sponsor } from '@/lib/types';
import '@/components/broadcast/broadcast.css';

/** "https://www.example.com/path" → "example.com/path", for a tile's caption. */
function shortUrl(url: string): string {
  return url.replace(/^[a-z][a-z\d+.-]*:\/\//i, '').replace(/^www\./, '').replace(/\/$/, '');
}

export default function ManageSponsorsPage() {
  const router = useRouter();
  const { id } = useParams<{ id: string }>();
  const [league, setLeague] = useState<LeagueWithPlayers | null>(null);
  const [sponsors, setSponsors] = useState<Sponsor[]>([]);
  const [loading, setLoading] = useState(true);
  // undefined: closed; null: adding; a sponsor: editing it
  const [editing, setEditing] = useState<Sponsor | null | undefined>(undefined);
  const [removing, setRemoving] = useState<Sponsor | null>(null);

  const fetchData = useCallback(async () => {
    const leagueRes = await fetch(`/api/leagues/${id}`);
    if (!leagueRes.ok) { router.push('/'); return; }
    const leagueJson: LeagueWithPlayers = await leagueRes.json();
    // Managing sponsors is an organizer action — everyone else just watches the marquee
    if (!leagueJson.canManage) { router.push(`/leagues/${id}/sponsors`); return; }
    setLeague(leagueJson);

    const sponsorsRes = await fetch(`/api/leagues/${id}/sponsors`);
    setSponsors(sponsorsRes.ok ? await sponsorsRes.json() : []);
    setLoading(false);
  }, [id, router]);

  useEffect(() => { fetchData(); }, [fetchData]);

  async function handleRemove(sponsor: Sponsor) {
    try {
      const res = await fetch(`/api/leagues/${id}/sponsors`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sponsorId: sponsor.id }),
      });
      if (!res.ok) throw new Error();
      setSponsors(prev => prev.filter(s => s.id !== sponsor.id));
      setRemoving(null);
      toast.success(`${sponsor.name} removed`);
    } catch {
      toast.error('Failed to remove sponsor');
    }
  }

  function handleSaved(saved: Sponsor) {
    setSponsors(prev => prev.some(s => s.id === saved.id)
      ? prev.map(s => s.id === saved.id ? saved : s)
      : [...prev, saved]);
    setEditing(undefined);
  }

  if (loading || !league) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6">
        <div className="mb-3 h-4 w-40 rounded-lg bg-muted shimmer" />
        <div className="mb-6 h-10 w-48 rounded-xl bg-muted shimmer" />
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {[1, 2, 3, 4].map(n => <div key={n} className="aspect-4/3 rounded-2xl bg-muted shimmer" />)}
        </div>
      </div>
    );
  }

  return (
    <div className={`broadcast-scope ${displayBroadcast.variable}`}>
      {/* The stage stays night in both themes, like the wall it stands for */}
      <header className="sponsor-stage">
        <div className="relative mx-auto max-w-5xl px-4 pb-6 pt-5 sm:px-6 sm:pb-8">
          <Link href={`/leagues/${id}`}
            className="group inline-flex items-center gap-1.5 text-sm font-medium text-white/65 transition-colors hover:text-white">
            <ArrowLeft className="size-4 transition-transform group-hover:-translate-x-0.5" />Back to League
          </Link>
          <div className="mt-4 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
            <div className="min-w-0">
              <p className="tm-display truncate text-sm uppercase tracking-[0.18em] text-(--tm-gold)">
                {league.name} · Presented by
              </p>
              <h1 className="tm-display mt-2 text-5xl uppercase text-white sm:text-6xl">
                {sponsors.length > 0 && <span className="tabular-nums">{sponsors.length} </span>}
                {sponsors.length === 1 ? 'Sponsor' : 'Sponsors'}
              </h1>
              <p className="mt-2 max-w-md text-sm text-white/70">
                Their logos scroll on the sponsor wall and sit on your Tournament Hub.
              </p>
            </div>
            <div className="flex w-full items-center gap-2 sm:w-auto">
              <button type="button" onClick={() => setEditing(null)}
                className="tm-plate tm-plate-gold mx-1.5 inline-flex h-11 flex-1 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap px-6 font-(family-name:--font-display) text-[15px] font-bold uppercase tracking-[0.06em] sm:flex-none">
                <Plus className="size-4" />Add sponsor
              </button>
              {sponsors.length > 0 && (
                <Link href={`/leagues/${id}/sponsors`} title="Open the full-screen sponsor wall"
                  className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-lg border border-white/20 px-4 text-[13px] font-semibold text-white transition-colors hover:border-white/40 hover:bg-white/5">
                  <MonitorPlay className="size-4" /><span className="hidden sm:inline">Sponsor wall</span><span className="sm:hidden">Wall</span>
                </Link>
              )}
            </div>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-5xl px-4 pb-10 pt-5 sm:px-6 sm:pt-7">
        {sponsors.length === 0 ? (
          <button type="button" onClick={() => setEditing(null)}
            className="flex w-full cursor-pointer flex-col items-center rounded-2xl border border-dashed border-border px-6 py-14 text-center transition-colors hover:border-primary/50 hover:bg-primary/5">
            <span className="flex size-12 -skew-x-6 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/25">
              <Handshake className="size-5 skew-x-6" />
            </span>
            <span className="tm-display mt-4 text-2xl">No sponsors yet</span>
            <span className="mt-1 max-w-sm text-sm text-muted-foreground">
              Add the businesses backing your league — their logos scroll on the sponsor wall and your Tournament Hub.
            </span>
          </button>
        ) : (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
            {sponsors.map(sponsor => (
              <li key={sponsor.id}
                className={`flex flex-col overflow-hidden rounded-2xl border bg-card transition-shadow hover:shadow-lg ${sponsor.logoUrl ? 'border-border' : 'border-amber-400/60'}`}>
                {/* Logos are drawn on white, as on the wall, so a dark logo never vanishes in dark mode */}
                {sponsor.logoUrl ? (
                  <div className="flex aspect-16/10 items-center justify-center border-b border-border bg-white p-4">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={cloudinaryImage(sponsor.logoUrl, { w: 480, h: 300, mode: 'fit' })} alt={sponsor.name}
                      loading="lazy" decoding="async" className="max-h-full max-w-full object-contain" />
                  </div>
                ) : (
                  <button type="button" onClick={() => setEditing(sponsor)}
                    className="sponsor-no-logo flex aspect-16/10 cursor-pointer flex-col items-center justify-center gap-1 text-amber-800 dark:text-amber-300">
                    <ImagePlus className="size-5" />
                    <span className="tm-display text-lg uppercase">Add a logo</span>
                  </button>
                )}
                <div className="flex flex-1 flex-col gap-1.5 pt-2.5">
                  {/* The name on a lower-third strap, as the broadcast captions a player */}
                  <p title={sponsor.name}
                    className={`tm-strap-tag tm-display mr-3 truncate py-1.5 pl-3 pr-5 text-[13px] uppercase tracking-[0.05em] sm:text-sm ${sponsor.logoUrl ? 'bg-primary text-white' : 'bg-muted text-foreground'}`}>
                    {sponsor.name}
                  </p>
                  <div className="mt-auto flex items-center gap-0.5 pb-1 pl-3 pr-1">
                    <div className="min-w-0 flex-1">
                      {/* The API stores the text as given, so link only a web address */}
                      {sponsor.website && /^https?:\/\//i.test(sponsor.website) ? (
                        <a href={sponsor.website} target="_blank" rel="noopener noreferrer"
                          className="flex items-center gap-1 text-xs text-muted-foreground hover:text-primary">
                          <ExternalLink className="size-3 shrink-0" /><span className="truncate">{shortUrl(sponsor.website)}</span>
                        </a>
                      ) : !sponsor.logoUrl ? (
                        <p className="truncate text-xs text-amber-700 dark:text-amber-400">Shows as a name card</p>
                      ) : (
                        <p className="truncate text-xs text-muted-foreground/70">No website</p>
                      )}
                    </div>
                    <button type="button" onClick={() => setEditing(sponsor)} aria-label={`Edit ${sponsor.name}`} title="Edit"
                      className="flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground">
                      <Pencil className="size-3.5" />
                    </button>
                    <button type="button" onClick={() => setRemoving(sponsor)} aria-label={`Remove ${sponsor.name}`} title="Remove"
                      className="flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive">
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                </div>
              </li>
            ))}
            <li>
              <button type="button" onClick={() => setEditing(null)}
                className="group flex h-full min-h-44 w-full cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border-[1.5px] border-dashed border-border text-sm font-semibold text-muted-foreground transition-colors hover:border-primary/50 hover:bg-primary/5 hover:text-primary">
                <Plus className="size-7 text-amber-600 transition-colors group-hover:text-primary dark:text-(--tm-gold)" />Add a sponsor
              </button>
            </li>
          </ul>
        )}
      </div>

      {editing !== undefined && (
        <SponsorDialog leagueId={id} leagueName={league.name} sponsor={editing}
          onSaved={handleSaved} onClose={() => setEditing(undefined)} />
      )}
      <ConfirmDialog
        open={removing !== null}
        title={`Remove ${removing?.name ?? 'this sponsor'}?`}
        description="Their logo comes off the sponsor wall and the Tournament Hub. You can add them again later."
        confirmLabel="Remove"
        pendingLabel="Removing…"
        onConfirm={() => { if (removing) return handleRemove(removing); }}
        onClose={() => setRemoving(null)}
      />
    </div>
  );
}
