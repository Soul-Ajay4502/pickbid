'use client';

import { useState } from 'react';
import { Loader2, Search } from 'lucide-react';
import Avatar from '@/components/teams/Avatar';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import type { Player, Team } from '@/lib/types';

/** Picks the star player who joins `team` before the auction. */
export default function IconPlayerDialog({ team, available, onPick, onClose }: {
  team: Team;
  /** Players without a team. */
  available: Player[];
  /** Saves the pick and closes the dialog on success; reports its own errors. */
  onPick: (player: Player) => Promise<void>;
  onClose: () => void;
}) {
  const [query, setQuery] = useState('');
  const [savingId, setSavingId] = useState<string | null>(null);
  const q = query.trim().toLowerCase();
  const shown = available.filter(p => p.name.toLowerCase().includes(q));

  async function pick(player: Player) {
    if (savingId) return;
    setSavingId(player.id);
    await onPick(player);
    setSavingId(null);
  }

  return (
    <Dialog open onOpenChange={open => { if (!open && !savingId) onClose(); }}>
      <DialogContent className="sm:max-w-md">
        <div className="space-y-1.5 pr-8">
          <DialogTitle>Icon player for {team.name}</DialogTitle>
          <DialogDescription>Icon players join the squad before the auction and skip the bidding.</DialogDescription>
        </div>
        {available.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">Every player already has a team.</p>
        ) : (
          <>
            <label className="relative block">
              <span className="sr-only">Search players</span>
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Search players"
                className="h-10 w-full rounded-lg border border-border bg-background pl-9 pr-3 text-sm" />
            </label>
            <ul className="-mx-2 max-h-[50dvh] overflow-y-auto">
              {shown.map(p => (
                <li key={p.id}>
                  <button type="button" onClick={() => pick(p)} disabled={!!savingId}
                    className="flex w-full cursor-pointer items-center gap-3 rounded-lg px-2 py-2 text-left transition-colors hover:bg-muted disabled:cursor-wait disabled:opacity-60">
                    <Avatar name={p.name} photo={p.photo} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{p.name}</span>
                      <span className="block text-xs text-muted-foreground">{p.role}{p.isUnsold ? ', unsold' : ''}</span>
                    </span>
                    {savingId === p.id && <Loader2 className="size-4 animate-spin text-muted-foreground" />}
                  </button>
                </li>
              ))}
              {shown.length === 0 && <li className="py-6 text-center text-sm text-muted-foreground">No player matches “{query.trim()}”.</li>}
            </ul>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
