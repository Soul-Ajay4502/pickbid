'use client';

import { useState } from 'react';
import { Check } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { MATCH_STAGE_LABEL } from '@/lib/tournament';
import { cn } from '@/lib/utils';
import { MATCH_STAGES, type MatchStage } from '@/lib/types';

/**
 * Tags a match as a knockout round, or returns it to the league stage. A
 * decided final crowns the champion on the Tournament Hub; staged matches
 * leave the points table.
 */
export default function StageDialog({ title, stage, onSave, onClose }: {
  /** "Team A vs Team B" */
  title: string;
  stage: MatchStage | null;
  /** Resolves once saved; the dialog closes only then. */
  onSave: (stage: MatchStage | null) => Promise<boolean>;
  onClose: () => void;
}) {
  const [saving, setSaving] = useState<MatchStage | 'league' | null>(null);

  async function pick(next: MatchStage | null) {
    if (next === stage) { onClose(); return; }
    setSaving(next ?? 'league');
    if (await onSave(next)) onClose();
    else setSaving(null);
  }

  const options: { value: MatchStage | null; label: string; hint?: string }[] = [
    { value: null, label: 'League stage', hint: 'Counts towards the points table' },
    ...MATCH_STAGES.map((s) => ({
      value: s,
      label: MATCH_STAGE_LABEL[s],
      hint: s === 'final' ? 'Its winner is crowned champion on your Tournament Hub' : undefined,
    })),
  ];

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !saving) onClose(); }}>
      <DialogContent className="sm:max-w-sm">
        <div className="space-y-1.5 pr-8">
          <DialogTitle>Match stage</DialogTitle>
          <DialogDescription>{title}</DialogDescription>
        </div>
        <div className="grid gap-1.5">
          {options.map((o) => {
            const current = o.value === stage;
            const pending = saving === (o.value ?? 'league');
            return (
              <button key={o.value ?? 'league'} type="button" disabled={!!saving} onClick={() => pick(o.value)}
                aria-pressed={current}
                className={cn('flex cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left text-sm transition-colors disabled:cursor-wait',
                  current ? 'border-primary bg-primary/10' : 'border-border hover:bg-muted',
                  o.value === 'final' && !current && 'border-amber-500/40')}>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{o.label}</span>
                  {o.hint && <span className="block text-xs text-muted-foreground">{o.hint}</span>}
                </span>
                {pending ? <span className="text-xs text-muted-foreground">Saving…</span>
                  : current ? <Check className="size-4 text-primary" /> : null}
              </button>
            );
          })}
        </div>
      </DialogContent>
    </Dialog>
  );
}
