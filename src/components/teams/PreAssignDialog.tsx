'use client';

import { useState } from 'react';
import { Check, Loader2, Search } from 'lucide-react';
import Avatar from '@/components/teams/Avatar';
import PreAssignedIcon from '@/components/teams/PreAssignedIcon';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from '@/components/ui/dialog';
import {
  OWNER_ROLE, PRE_ASSIGNED_ROLE_MAX, cn, normalizePreAssignedRole, preAssignedKind, type PreAssignedKind,
} from '@/lib/utils';
import type { Player, Team } from '@/lib/types';

/** The three tabs; `glyph` is a role of that kind, for its icon. */
const KINDS: { kind: PreAssignedKind; label: string; glyph: string | null }[] = [
  { kind: 'icon', label: 'Icon', glyph: null },
  { kind: 'owner', label: 'Owner', glyph: OWNER_ROLE },
  { kind: 'custom', label: 'Custom', glyph: 'custom' },
];

/** One write the dialog asks for. Removals come first, so they free places before anyone is added. */
export type PreAssignChange =
  | { type: 'remove'; player: Player }
  | { type: 'role'; player: Player; role: string | null }
  | { type: 'add'; player: Player; role: string | null };

/** A ticked player: which tab they're in, and their own role when it's Custom. */
interface Pick { kind: PreAssignedKind; custom: string }

function picksOf(players: Player[]): Record<string, Pick> {
  return Object.fromEntries(players.map(p => {
    const kind = preAssignedKind(p.preAssignedRole);
    return [p.id, { kind, custom: kind === 'custom' ? p.preAssignedRole ?? '' : '' }];
  }));
}

function roleOf(pick: Pick): string | null {
  return pick.kind === 'icon' ? null : pick.kind === 'owner' ? OWNER_ROLE : normalizePreAssignedRole(pick.custom);
}

/**
 * Every pre-assigned player of `team` in one place: a tab per role, each a
 * multi-select, where a player ticked in one tab leaves the others. It opens
 * on the team's current picks, so the same screen adds, re-roles and removes,
 * and saving sends only what changed.
 */
export default function PreAssignDialog({ team, current, available, capacity, onSave, onClose }: {
  team: Team;
  /** The team's pre-assigned players now; they open ticked, in their roles. */
  current: Player[];
  /** Players without a team, who can be added. */
  available: Player[];
  /** Most pre-assigned players the squad can hold: its free places plus those `current` fill. */
  capacity: number;
  /** Applies the changes in order and closes the dialog on success; reports its own errors. */
  onSave: (changes: PreAssignChange[]) => Promise<void>;
  onClose: () => void;
}) {
  const [picks, setPicks] = useState<Record<string, Pick>>(() => picksOf(current));
  const [tab, setTab] = useState<PreAssignedKind>('icon');
  // A new Custom pick starts from the last role typed, since several often share one
  const [lastCustom, setLastCustom] = useState('');
  const [query, setQuery] = useState('');
  const [saving, setSaving] = useState(false);

  // Read through the props on every render: after a partly failed save the
  // saved players have moved from `available` to `current`, so the diff below
  // leaves them out of the retry
  const candidates = [...current, ...available];
  const countOf = (kind: PreAssignedKind) => candidates.filter(p => picks[p.id]?.kind === kind).length;
  const pickedCount = candidates.filter(p => picks[p.id]).length;
  const full = pickedCount >= capacity;
  const q = query.trim().toLowerCase();
  const shown = candidates.filter(p =>
    (!picks[p.id] || picks[p.id].kind === tab) && p.name.toLowerCase().includes(q));

  const changes: PreAssignChange[] = [
    ...current.filter(p => !picks[p.id]).map(player => ({ type: 'remove' as const, player })),
    ...current.flatMap(player => {
      const pick = picks[player.id];
      return pick && roleOf(pick) !== (player.preAssignedRole ?? null) ? [{ type: 'role' as const, player, role: roleOf(pick) }] : [];
    }),
    ...available.flatMap(player => {
      const pick = picks[player.id];
      return pick ? [{ type: 'add' as const, player, role: roleOf(pick) }] : [];
    }),
  ];
  const roleMissing = candidates.some(p => picks[p.id]?.kind === 'custom' && !picks[p.id].custom.trim());
  const tally = (['add', 'role', 'remove'] as const)
    .map(type => [type, changes.filter(c => c.type === type).length] as const)
    .filter(([, n]) => n > 0)
    .map(([type, n]) => type === 'add' ? `${n} to add` : type === 'role' ? `${n} role change${n === 1 ? '' : 's'}` : `${n} to remove`);

  function toggle(id: string) {
    setPicks(prev => {
      const next = { ...prev };
      if (next[id]) delete next[id];
      else next[id] = { kind: tab, custom: tab === 'custom' ? lastCustom : '' };
      return next;
    });
  }

  function setCustom(id: string, custom: string) {
    setLastCustom(custom);
    setPicks(prev => ({ ...prev, [id]: { kind: 'custom', custom } }));
  }

  async function save() {
    if (changes.length === 0 || roleMissing || saving) return;
    setSaving(true);
    await onSave(changes);
    setSaving(false);
  }

  return (
    <Dialog open onOpenChange={open => { if (!open && !saving) onClose(); }}>
      <DialogContent className="sm:max-w-lg">
        <div className="space-y-1.5 pr-8">
          <DialogTitle>Pre-assigned players · {team.name}</DialogTitle>
          <DialogDescription>
            They join the squad before the auction and skip the bidding. Tick players under each role; anyone ticked
            in one tab leaves the others.
          </DialogDescription>
        </div>

        <form onSubmit={e => { e.preventDefault(); void save(); }} className="space-y-4">
          <div role="tablist" aria-label="Role" className="grid grid-cols-3 gap-2">
            {KINDS.map(k => {
              const n = countOf(k.kind);
              return (
                <button key={k.kind} type="button" role="tab" id={`pre-assign-tab-${k.kind}`} aria-selected={tab === k.kind}
                  aria-controls="pre-assign-panel" onClick={() => setTab(k.kind)} disabled={saving}
                  className={cn('flex h-16 cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border text-sm font-medium transition-colors',
                    tab === k.kind ? 'border-primary bg-primary/10 text-foreground' : 'border-border text-muted-foreground hover:bg-muted')}>
                  <PreAssignedIcon role={k.glyph} className="size-4" />
                  <span>{k.label}{n > 0 && <span className="ml-1 tabular-nums text-primary">{n}</span>}</span>
                </button>
              );
            })}
          </div>

          <fieldset id="pre-assign-panel" role="tabpanel" aria-labelledby={`pre-assign-tab-${tab}`} disabled={saving}>
            <legend className="sr-only">{KINDS.find(k => k.kind === tab)?.label} players</legend>
            <div className="mb-2 flex items-center justify-between gap-2 text-xs text-muted-foreground tabular-nums">
              <span>{tab === 'custom' ? 'Give each ticked player their role' : 'Tick everyone in this role'}</span>
              <span>{pickedCount} of {capacity} place{capacity === 1 ? '' : 's'}</span>
            </div>
            {candidates.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">Every player already has a team.</p>
            ) : (
              <>
                <label className="relative block">
                  <span className="sr-only">Search players</span>
                  <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Search players"
                    className="h-10 w-full rounded-lg border border-border bg-background pl-9 pr-3 text-sm" />
                </label>
                <ul className="-mx-2 mt-2 max-h-[45dvh] overflow-y-auto">
                  {shown.map(p => {
                    const pick = picks[p.id];
                    return (
                      <li key={p.id} className={cn('rounded-lg', pick && 'bg-primary/10')}>
                        <button type="button" onClick={() => toggle(p.id)} aria-pressed={!!pick} disabled={!pick && full}
                          className={cn('flex w-full cursor-pointer items-center gap-3 rounded-lg px-2 py-2 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-50',
                            !pick && 'hover:bg-muted')}>
                          <Avatar name={p.name} photo={p.photo} />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-medium">{p.name}</span>
                            <span className="block text-xs text-muted-foreground">
                              {p.role}{p.teamId ? ', in the squad' : p.isUnsold ? ', unsold' : ''}
                            </span>
                          </span>
                          <span aria-hidden="true" className={cn('flex size-5 shrink-0 items-center justify-center rounded border',
                            pick ? 'border-primary bg-primary text-primary-foreground' : 'border-border')}>
                            {pick && <Check className="size-3.5" />}
                          </span>
                        </button>
                        {pick?.kind === 'custom' && (
                          <label className="block px-2 pb-2 pl-[3.25rem]">
                            <span className="sr-only">{p.name}’s role</span>
                            <input required value={pick.custom} onChange={e => setCustom(p.id, e.target.value)}
                              maxLength={PRE_ASSIGNED_ROLE_MAX} placeholder="Role, e.g. Captain"
                              className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm" />
                          </label>
                        )}
                      </li>
                    );
                  })}
                  {shown.length === 0 && (
                    <li className="py-6 text-center text-sm text-muted-foreground">
                      {q ? `No player matches “${query.trim()}”.` : 'No one left to pick here.'}
                    </li>
                  )}
                </ul>
              </>
            )}
          </fieldset>

          <DialogFooter className="items-center">
            <p className="text-xs text-muted-foreground sm:mr-auto">
              {roleMissing ? 'Every Custom pick needs a role.' : tally.length > 0 ? tally.join(' · ') : 'No changes yet.'}
            </p>
            <Button type="button" variant="outline" size="lg" disabled={saving} onClick={onClose}>Cancel</Button>
            <Button type="submit" size="lg" disabled={changes.length === 0 || roleMissing || saving}>
              {saving && <Loader2 className="animate-spin" />}
              Save
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
