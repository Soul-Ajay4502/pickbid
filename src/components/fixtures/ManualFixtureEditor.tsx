'use client';

import { useId } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { loserSlot, rankSlot, removeManualMatch, slotLabel, winnerSlot, type ManualMatch } from '@/lib/fixtures';
import { MATCH_STAGE_LABEL } from '@/lib/tournament';
import { MATCH_STAGES, type MatchStage } from '@/lib/types';

/** A match the league already has, offered as "Winner of M5" for a side that isn't known yet. */
export interface SavedMatchRef {
  id: string;
  number: number;
}

const labelClass = 'text-[11px] font-semibold text-muted-foreground uppercase tracking-wide';
const inputClass = 'w-full min-w-0 h-10 px-3 rounded-xl border border-border bg-input text-sm focus:outline-none focus:ring-2 focus:ring-primary/30';

/** A fixture written by hand: one card per match, each side a team or a place still to be decided. */
export default function ManualFixtureEditor({ teams, value, onChange, savedMatches, firstNumber }: {
  teams: { id: string; name: string }[];
  value: ManualMatch[];
  onChange: (next: ManualMatch[]) => void;
  savedMatches: SavedMatchRef[];
  /** The number the first match is shown under, after any the league already has. */
  firstNumber: number;
}) {
  const uid = useId();
  const update = (index: number, patch: Partial<ManualMatch>) =>
    onChange(value.map((m, i) => (i === index ? { ...m, ...patch } : m)));
  // The next match is usually on the same day in the same stage
  const add = () => {
    const last = value[value.length - 1];
    onChange([...value, { teamAId: '', teamBId: '', stage: last?.stage ?? null, date: last?.date ?? null }]);
  };

  const teamIds = new Set(teams.map((t) => t.id));
  const places = teams.map((_, i) => rankSlot(i + 1));
  const savedNumber = new Map(savedMatches.map((m) => [m.id, m.number]));
  const numberOf = (ref: string) => savedNumber.get(ref) ?? Number(ref) + firstNumber;

  const sideSelect = (index: number, side: 'teamAId' | 'teamBId', label: string) => {
    const match = value[index];
    const other = match[side === 'teamAId' ? 'teamBId' : 'teamAId'];
    const results = [...savedMatches.map((m) => m.id), ...value.slice(0, index).map((_, i) => i)]
      .flatMap((ref) => [winnerSlot(ref), loserSlot(ref)]);
    // A team deleted since it was chosen leaves the side to be chosen again
    const current = teamIds.has(match[side]) || places.includes(match[side]) || results.includes(match[side]) ? match[side] : '';
    const option = (slot: string) => slot !== other && <option key={slot} value={slot}>{slotLabel(slot, numberOf)}</option>;
    return (
      <div className="space-y-1">
        <label htmlFor={`${uid}-${index}-${side}`} className={labelClass}>{label}</label>
        <select id={`${uid}-${index}-${side}`} value={current} onChange={(e) => update(index, { [side]: e.target.value })} className={inputClass}>
          <option value="">Choose a team</option>
          <optgroup label="Teams">
            {teams.filter((t) => t.id !== other).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </optgroup>
          <optgroup label="Points table place">{places.map(option)}</optgroup>
          {results.length > 0 && <optgroup label="Result of a match">{results.map(option)}</optgroup>}
        </select>
      </div>
    );
  };

  return (
    <div className="space-y-3">
      <ol className="space-y-3">
        {value.map((match, i) => (
          <li key={i} className="rounded-xl border border-border p-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-sm font-bold tabular-nums">M{firstNumber + i}</span>
              <button type="button" onClick={() => onChange(removeManualMatch(value, i))} aria-label={`Remove match M${firstNumber + i}`}
                className="-my-1 -mr-1 flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive">
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {sideSelect(i, 'teamAId', 'Team 1')}
              {sideSelect(i, 'teamBId', 'Team 2')}
              <div className="space-y-1">
                <label htmlFor={`${uid}-${i}-stage`} className={labelClass}>Stage</label>
                <select id={`${uid}-${i}-stage`} value={match.stage ?? ''} className={inputClass}
                  onChange={(e) => update(i, { stage: (e.target.value || null) as MatchStage | null })}>
                  <option value="">League stage</option>
                  {MATCH_STAGES.map((s) => <option key={s} value={s}>{MATCH_STAGE_LABEL[s]}</option>)}
                </select>
              </div>
              <div className="space-y-1">
                <label htmlFor={`${uid}-${i}-date`} className={labelClass}>Date <span className="normal-case font-normal">(optional)</span></label>
                <input id={`${uid}-${i}-date`} type="date" value={match.date ?? ''} className={inputClass}
                  onChange={(e) => update(i, { date: e.target.value || null })} />
              </div>
            </div>
          </li>
        ))}
      </ol>
      <button type="button" onClick={add}
        className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-border py-2.5 text-sm font-semibold text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground">
        <Plus className="h-4 w-4" />Add match
      </button>
      <p className="text-xs text-muted-foreground">
        For a knockout, a side can be “1st place” or “Winner of M{firstNumber}” until the results decide it.
      </p>
    </div>
  );
}
