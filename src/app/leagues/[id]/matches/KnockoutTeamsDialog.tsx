'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from '@/components/ui/dialog';
import { isSlot } from '@/lib/fixtures';
import type { Match, Team } from '@/lib/types';

/**
 * Names a knockout match's teams by hand. Places fill themselves in from the
 * results, so this is for what those can't settle: teams level in the table, a
 * tied match, or a fixture that was deleted.
 */
export default function KnockoutTeamsDialog({ leagueId, match, teams, sideName, onSaved, onClose }: {
  leagueId: string;
  match: Match;
  teams: Team[];
  /** A side's team name, or its placeholder. */
  sideName: (side: string) => string;
  onSaved: () => void;
  onClose: () => void;
}) {
  const [sides, setSides] = useState({ team1Id: match.team1Id, team2Id: match.team2Id });
  const [saving, setSaving] = useState(false);
  const fields = ['team1Id', 'team2Id'] as const;
  // Only what changed is sent: a side left alone keeps following the results
  const changed = fields.filter((f) => sides[f] !== match[f]);

  async function save() {
    setSaving(true);
    try {
      const res = await fetch(`/api/leagues/${leagueId}/matches`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ matchId: match.id, ...Object.fromEntries(changed.map((f) => [f, sides[f]])) }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => null))?.error ?? 'Failed to set the teams');
      toast.success('Teams set');
      onSaved();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Failed to set the teams');
      setSaving(false);
    }
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !saving) onClose(); }}>
      <DialogContent className="sm:max-w-md">
        <div className="space-y-1.5 pr-6">
          <DialogTitle>Set the teams</DialogTitle>
          <DialogDescription>
            Places fill in by themselves as results come in. A team you choose here stays, whatever the results say.
          </DialogDescription>
        </div>
        <div className="space-y-3">
          {fields.map((field, i) => {
            const other = sides[fields[1 - i]];
            return (
              <div key={field} className="space-y-1.5">
                <label htmlFor={`ko-${field}`} className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Team {i + 1}</label>
                <select id={`ko-${field}`} value={sides[field]} onChange={(e) => setSides((s) => ({ ...s, [field]: e.target.value }))}
                  className="w-full min-w-0 h-10 px-3 rounded-xl border border-border bg-input text-sm focus:outline-none focus:ring-2 focus:ring-primary/30">
                  {isSlot(match[field]) && <option value={match[field]}>{sideName(match[field])} (automatic)</option>}
                  {teams.filter((t) => t.id !== other).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
              </div>
            );
          })}
        </div>
        <DialogFooter>
          <Button variant="outline" size="lg" disabled={saving} onClick={onClose}>Cancel</Button>
          <Button size="lg" disabled={saving || changed.length === 0} onClick={save}>{saving ? 'Saving…' : 'Save teams'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
