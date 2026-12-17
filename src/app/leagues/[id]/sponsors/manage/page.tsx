'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { useRouter, useParams } from 'next/navigation';
import { toast } from 'sonner';
import { ArrowLeft, ExternalLink, Handshake, MonitorPlay, Pencil, Plus, Trash2 } from 'lucide-react';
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
      <header className="tm-header">
        <div className="mx-auto max-w-5xl px-4 pb-5 pt-5 sm:px-6">
          <Link href={`/leagues/${id}`}
            className="group inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground">
            <ArrowLeft className="size-4 transition-transform group-hover:-translate-x-0.5" />Back to League
          </Link>
          <div className="mt-3 flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-muted-foreground">{league.name}</p>
              <h1 className="tm-display mt-1 flex items-baseline gap-3 text-4xl">
                Sponsors
                {sponsors.length > 0 && <span className="font-sans text-sm font-semibold text-muted-foreground tabular-nums">{sponsors.length}</span>}
              </h1>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {sponsors.length > 0 && (
                <Link href={`/leagues/${id}/sponsors`} className="toolbar-btn" title="Open the full-screen sponsor wall">
                  <MonitorPlay className="size-3.5" />Sponsor wall
                </Link>
              )}
              <button type="button" onClick={() => setEditing(null)}
                className="tm-gold-btn inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg px-4 text-[13px] font-semibold">
                <Plus className="size-4" />Add sponsor
              </button>
            </div>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-5xl px-4 pb-10 pt-1 sm:px-6">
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
          <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {sponsors.map(sponsor => (
              <li key={sponsor.id} className="group relative overflow-hidden rounded-2xl border border-border bg-card transition-shadow hover:shadow-lg">
                {/* Logos are drawn on white, as on the wall, so a dark logo never vanishes in dark mode */}
                <div className={`flex aspect-16/10 items-center justify-center p-4 ${sponsor.logoUrl ? 'bg-white' : 'bg-muted/60'}`}>
                  {sponsor.logoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={cloudinaryImage(sponsor.logoUrl, { w: 480, h: 300, mode: 'fit' })} alt={sponsor.name}
                      loading="lazy" decoding="async" className="max-h-full max-w-full object-contain" />
                  ) : (
                    <span className="tm-display line-clamp-2 text-center text-xl text-muted-foreground">{sponsor.name}</span>
                  )}
                </div>
                <div className="flex items-center gap-1 border-t border-border px-3 py-2">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold" title={sponsor.name}>{sponsor.name}</p>
                    {/* The API stores the text as given, so link only a web address */}
                    {sponsor.website && /^https?:\/\//i.test(sponsor.website) ? (
                      <a href={sponsor.website} target="_blank" rel="noopener noreferrer"
                        className="flex items-center gap-1 truncate text-xs text-muted-foreground hover:text-primary">
                        <ExternalLink className="size-3 shrink-0" /><span className="truncate">{shortUrl(sponsor.website)}</span>
                      </a>
                    ) : !sponsor.logoUrl ? (
                      <p className="text-xs text-amber-600 dark:text-amber-400">No logo yet</p>
                    ) : null}
                  </div>
                  <button type="button" onClick={() => setEditing(sponsor)} aria-label={`Edit ${sponsor.name}`} title="Edit"
                    className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground">
                    <Pencil className="size-3.5" />
                  </button>
                  <button type="button" onClick={() => setRemoving(sponsor)} aria-label={`Remove ${sponsor.name}`} title="Remove"
                    className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive">
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              </li>
            ))}
            <li>
              <button type="button" onClick={() => setEditing(null)}
                className="flex h-full min-h-32 w-full cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border border-dashed border-border text-sm font-semibold text-muted-foreground transition-colors hover:border-primary/50 hover:bg-primary/5 hover:text-primary">
                <Plus className="size-5" />Add sponsor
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
