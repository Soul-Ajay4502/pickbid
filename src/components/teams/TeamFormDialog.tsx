'use client';

import { useState } from 'react';
import { Check } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from '@/components/ui/dialog';
import { cn, formatINR } from '@/lib/utils';
import type { Team } from '@/lib/types';

// No reds or blacks: new teams take the first one nobody has, so neighbours are
// kept visually distinct.
const TEAM_COLORS = [
  '#22c55e', '#3b82f6', '#8b5cf6', '#f59e0b', '#06b6d4', '#ec4899',
  '#f97316', '#84cc16', '#6366f1', '#14b8a6', '#d946ef', '#0ea5e9',
  '#eab308', '#10b981', '#1e40af', '#b45309', '#0f766e', '#64748b',
];

const inputClass = 'h-10 w-full rounded-lg border border-border bg-background px-3 text-sm';

/** Adds a team, or edits `team` when it is given. */
export default function TeamFormDialog({ leagueId, team, teams, spent = 0, squadSize = 0, sharedSquadSize, rulesLocked, onSaved, onClose }: {
  leagueId: string;
  team?: Team;
  teams: Team[];
  spent?: number;
  squadSize?: number;
  /** The league sets one squad size for everyone, so it can't be set here. */
  sharedSquadSize: boolean;
  /** No players are left to auction: the API refuses purse and squad-size changes. */
  rulesLocked: boolean;
  onSaved: (team: Team) => void;
  onClose: () => void;
}) {
  // A league's teams nearly always share a purse, so a new one starts from the last
  const template = team ?? teams[teams.length - 1];
  const [name, setName] = useState(team?.name ?? '');
  const [color, setColor] = useState(() => team?.colorHex
    ?? TEAM_COLORS.find(c => !teams.some(t => t.colorHex.toLowerCase() === c))
    ?? TEAM_COLORS[teams.length % TEAM_COLORS.length]);
  const [budget, setBudget] = useState(String(template?.budget ?? 10000000));
  const [maxPlayers, setMaxPlayers] = useState(String(template?.maxPlayers ?? 11));
  const [saving, setSaving] = useState(false);

  // A team can carry a colour from outside the palette; keep it choosable
  const colors = !team || TEAM_COLORS.includes(team.colorHex) ? TEAM_COLORS : [team.colorHex, ...TEAM_COLORS];

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    if (!name.trim()) { toast.error('Enter a team name'); return; }
    const body: Record<string, unknown> = { name: name.trim(), colorHex: color };
    if (team) body.teamId = team.id;
    if (!rulesLocked) {
      const purse = Number(budget), size = Number(maxPlayers);
      if (!Number.isInteger(purse) || purse < 1) { toast.error('Enter the budget as a whole number'); return; }
      body.budget = purse;
      if (!sharedSquadSize) {
        if (!Number.isInteger(size) || size < 1 || size > 100) { toast.error('Players per team must be between 1 and 100'); return; }
        body.maxPlayers = size;
      }
    }
    setSaving(true);
    try {
      const res = await fetch(`/api/leagues/${leagueId}/teams`, {
        method: team ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) { toast.error(json.error ?? 'Could not save the team'); return; }
      toast.success(team ? 'Team updated' : `${json.name} added`);
      onSaved(json as Team);
    } catch {
      toast.error('Could not save the team. Check your connection and try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open onOpenChange={open => { if (!open && !saving) onClose(); }}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-md">
        <div className="space-y-1.5 pr-8">
          <DialogTitle>{team ? `Edit ${team.name}` : 'Add a team'}</DialogTitle>
          <DialogDescription>
            {rulesLocked
              ? 'The budget and squad size are locked because no players are left to auction.'
              : 'The budget and squad size set how much this team can bid.'}
          </DialogDescription>
        </div>
        <form onSubmit={handleSubmit} className="contents">
          <label className="block space-y-1.5">
            <span className="block text-sm font-medium">Team name</span>
            <input value={name} onChange={e => setName(e.target.value)} required maxLength={80} autoFocus
              placeholder="e.g. Kochi Strikers" className={inputClass} />
          </label>
          {!rulesLocked && (
            <div className={cn('grid gap-3', !sharedSquadSize && 'grid-cols-2')}>
              <label className="block space-y-1.5">
                <span className="block text-sm font-medium">Budget (₹)</span>
                <input type="number" inputMode="numeric" step="1" min={Math.max(1, spent)} required
                  value={budget} onChange={e => setBudget(e.target.value)} className={inputClass} />
                {spent > 0 && <span className="block text-xs text-muted-foreground">{formatINR(spent)} already spent</span>}
              </label>
              {!sharedSquadSize && (
                <label className="block space-y-1.5">
                  <span className="block text-sm font-medium">Players per team</span>
                  <input type="number" inputMode="numeric" step="1" min={Math.max(1, squadSize)} max="100" required
                    value={maxPlayers} onChange={e => setMaxPlayers(e.target.value)} className={inputClass} />
                  {squadSize > 0 && <span className="block text-xs text-muted-foreground">{squadSize} already signed</span>}
                </label>
              )}
            </div>
          )}
          <fieldset>
            <legend className="mb-2 text-sm font-medium">Colour</legend>
            <div className="grid grid-cols-9 gap-2">
              {colors.map(c => (
                <button key={c} type="button" onClick={() => setColor(c)}
                  aria-label={`Team colour ${c}`} aria-pressed={color === c}
                  className={cn('flex aspect-square max-w-9 cursor-pointer items-center justify-center rounded-lg transition-shadow',
                    color === c ? 'ring-2 ring-foreground ring-offset-2 ring-offset-popover' : 'hover:ring-2 hover:ring-foreground/30')}
                  style={{ background: c }}>
                  {color === c && <Check className="size-4 text-white drop-shadow" />}
                </button>
              ))}
            </div>
          </fieldset>
          <DialogFooter>
            <Button type="button" variant="outline" size="lg" disabled={saving} onClick={onClose}>Cancel</Button>
            <Button type="submit" size="lg" disabled={saving}>{saving ? 'Saving…' : team ? 'Save changes' : 'Add team'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
