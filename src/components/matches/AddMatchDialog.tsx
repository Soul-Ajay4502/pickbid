'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from '@/components/ui/dialog';
import { MATCH_STAGE_LABEL } from '@/lib/tournament';
import { MATCH_STAGES, type Match, type Team } from '@/lib/types';

const inputClass = 'h-10 w-full min-w-0 rounded-lg border border-border bg-background px-3 text-sm';
const EMPTY = { team1Id: '', team2Id: '', team1Score: '', team2Score: '', winnerTeamId: '', matchDate: '', stage: '' };

/** One match by hand: a fixture to play, or a result scored somewhere else. */
export default function AddMatchDialog({ leagueId, teams, onAdded, onClose }: {
  leagueId: string;
  teams: Team[];
  onAdded: (match: Match) => void;
  onClose: () => void;
}) {
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const set = (field: keyof typeof EMPTY) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm((f) => ({ ...f, [field]: e.target.value }));

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.team1Id || !form.team2Id || form.team1Id === form.team2Id) {
      toast.error('Select two different teams');
      return;
    }
    setSaving(true);
    try {
      const res = await fetch(`/api/leagues/${leagueId}/matches`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          team1Id: form.team1Id,
          team2Id: form.team2Id,
          team1Score: form.team1Score || null,
          team2Score: form.team2Score || null,
          // A winner the teams no longer include would be refused, so drop a stale pick
          winnerTeamId: [form.team1Id, form.team2Id].includes(form.winnerTeamId) ? form.winnerTeamId : null,
          matchDate: form.matchDate || null,
          stage: form.stage || null,
        }),
      });
      if (!res.ok) throw new Error();
      onAdded(await res.json());
      toast.success('Match added');
    } catch {
      toast.error('Failed to add match');
      setSaving(false);
    }
  }

  const picked = [form.team1Id, form.team2Id].map((tid) => teams.find((t) => t.id === tid)).filter((t): t is Team => !!t);

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !saving) onClose(); }}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-lg">
        <div className="space-y-1.5 pr-8">
          <DialogTitle>Add a match</DialogTitle>
          <DialogDescription>Schedule a fixture, or record a result scored elsewhere. Leave the scores empty for a match still to play.</DialogDescription>
        </div>
        <form onSubmit={handleSubmit} className="contents">
          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1.5">
              <span className="block text-sm font-medium">Team 1</span>
              <select value={form.team1Id} onChange={set('team1Id')} required autoFocus className={inputClass}>
                <option value="">Select team</option>
                {teams.filter((t) => t.id !== form.team2Id).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </label>
            <label className="block space-y-1.5">
              <span className="block text-sm font-medium">Team 2</span>
              <select value={form.team2Id} onChange={set('team2Id')} required className={inputClass}>
                <option value="">Select team</option>
                {teams.filter((t) => t.id !== form.team1Id).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </label>
            <label className="block space-y-1.5">
              <span className="block text-sm font-medium">Score 1 <span className="font-normal text-muted-foreground">(optional)</span></span>
              <input value={form.team1Score} onChange={set('team1Score')} maxLength={40} placeholder="185/6 (20)" className={inputClass} />
            </label>
            <label className="block space-y-1.5">
              <span className="block text-sm font-medium">Score 2 <span className="font-normal text-muted-foreground">(optional)</span></span>
              <input value={form.team2Score} onChange={set('team2Score')} maxLength={40} placeholder="172/8 (20)" className={inputClass} />
            </label>
            <label className="block space-y-1.5">
              <span className="block text-sm font-medium">Winner</span>
              <select value={form.winnerTeamId} onChange={set('winnerTeamId')} className={inputClass}>
                <option value="">No result / upcoming</option>
                {picked.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </label>
            <label className="block space-y-1.5">
              <span className="block text-sm font-medium">Date</span>
              <input type="date" value={form.matchDate} onChange={set('matchDate')} className={inputClass} />
            </label>
            <label className="col-span-2 block space-y-1.5">
              <span className="block text-sm font-medium">Stage</span>
              <select value={form.stage} onChange={set('stage')} className={inputClass}>
                <option value="">League stage (points table)</option>
                {MATCH_STAGES.map((s) => <option key={s} value={s}>{MATCH_STAGE_LABEL[s]}</option>)}
              </select>
              {form.stage === 'final' && (
                <span className="block text-xs text-amber-600 dark:text-amber-400">The winner of the final is crowned champion on your Tournament Hub.</span>
              )}
            </label>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" size="lg" disabled={saving} onClick={onClose}>Cancel</Button>
            <Button type="submit" size="lg" disabled={saving}>{saving ? 'Adding…' : 'Add match'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
