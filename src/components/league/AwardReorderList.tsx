'use client';

import { useState } from 'react';
import { Reorder, useDragControls } from 'motion/react';
import { Check, GripVertical, Lock, X } from 'lucide-react';
import { AwardPortrait, awardRecipient, awardToneStyle } from '@/components/league/AwardCard';
import { podiumAwards, type AwardArrangement } from '@/lib/awardTheme';
import { cn } from '@/lib/utils';
import type { LeagueAward } from '@/lib/types';

function Row({ award, draggable }: { award: LeagueAward; draggable: boolean }) {
  const tone = awardToneStyle(award.title);
  const name = awardRecipient(award);
  return (
    <div className="flex items-center gap-3 px-3 py-2.5">
      <AwardPortrait award={award} tone={tone} size={40} celebrate={false} />
      <div className="min-w-0 flex-1">
        <p className="text-[10px] font-black uppercase tracking-[0.1em] text-muted-foreground truncate">{award.title}</p>
        <p className={cn('font-bold truncate', !name && 'text-muted-foreground')}>{name || 'To be announced'}</p>
      </div>
      {draggable ? null : <Lock className="w-4 h-4 text-muted-foreground/60 shrink-0" />}
    </div>
  );
}

/** A row dragged by its handle only, so a finger on the rest of the row still scrolls the page. */
function DraggableRow({ award }: { award: LeagueAward }) {
  const controls = useDragControls();
  return (
    <Reorder.Item
      value={award}
      dragListener={false}
      dragControls={controls}
      className="relative flex items-center rounded-2xl border border-border bg-card shadow-sm select-none"
      whileDrag={{ scale: 1.03, boxShadow: '0 18px 40px rgb(0 0 0 / 0.25)', zIndex: 10 }}
    >
      <button
        type="button"
        aria-label={`Drag ${award.title}`}
        onPointerDown={(e) => controls.start(e)}
        className="self-stretch px-2.5 flex items-center text-muted-foreground hover:text-foreground cursor-grab active:cursor-grabbing touch-none"
      >
        <GripVertical className="w-5 h-5" />
      </button>
      <div className="flex-1 min-w-0 -ml-2"><Row award={award} draggable /></div>
    </Reorder.Item>
  );
}

function SectionList({ title, items, onReorder }: {
  title: string; items: LeagueAward[]; onReorder: (next: LeagueAward[]) => void;
}) {
  if (items.length === 0) return null;
  return (
    <div className="space-y-2">
      <p className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">{title}</p>
      <Reorder.Group axis="y" values={items} onReorder={onReorder} className="space-y-2">
        {items.map((a) => <DraggableRow key={a.id} award={a} />)}
      </Reorder.Group>
    </div>
  );
}

/**
 * The honours board's rearrange mode. Podium places follow their titles, so
 * only the player and special awards are dragged; Done saves the whole order
 * in one request.
 */
export default function AwardReorderList({ arrangement, saving, onCancel, onSave }: {
  arrangement: AwardArrangement<LeagueAward>;
  saving: boolean;
  onCancel: () => void;
  onSave: (order: string[]) => void;
}) {
  const [individual, setIndividual] = useState(arrangement.individual);
  const [special, setSpecial] = useState(arrangement.special);
  const podium = podiumAwards(arrangement.podium);

  return (
    <div className="rounded-3xl border border-primary/30 bg-card/60 p-4 sm:p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-black text-lg">Rearrange awards</p>
          <p className="text-sm text-muted-foreground">Drag the handles to change the order. Podium places follow their titles.</p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={onCancel} disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-border text-sm font-medium text-muted-foreground hover:text-foreground disabled:opacity-50">
            <X className="w-4 h-4" />Cancel
          </button>
          <button type="button" disabled={saving}
            onClick={() => onSave([...podium, ...individual, ...special].map((a) => a.id))}
            className="btn-premium inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold disabled:opacity-50">
            {saving
              ? <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              : <Check className="w-4 h-4" />}
            Done
          </button>
        </div>
      </div>

      {podium.length > 0 && (
        <div className="space-y-2">
          <p className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">Podium</p>
          <div className="rounded-2xl border border-dashed border-border divide-y divide-border/60">
            {podium.map((a) => <Row key={a.id} award={a} draggable={false} />)}
          </div>
        </div>
      )}
      <SectionList title="Player awards" items={individual} onReorder={setIndividual} />
      <SectionList title="Special awards" items={special} onReorder={setSpecial} />
    </div>
  );
}
