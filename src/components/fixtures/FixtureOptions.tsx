'use client';

import { useId } from 'react';
import {
  MAX_KNOCKOUT_TEAMS, seededRandom, shuffled,
  type FixtureConfig, type FixtureMode, type FixtureResult, type KnockoutConfig, type ManualMatch, type TeamRequirement,
} from '@/lib/fixtures';
import ManualFixtureEditor, { type SavedMatchRef } from './ManualFixtureEditor';

/**
 * The fixture-type form shared by a league's matches screen and the public
 * fixture-generator tool. Controlled and string-valued, so a half-typed number
 * is kept as typed; `toFixtureConfig` and `toKnockoutConfig` turn it into the
 * engine's configs, and anything malformed comes back from the engine as a readable error that the
 * summary shows straight away.
 */

type KnockoutChoice = 'none' | 'final' | 'semi-final' | 'quarter-final' | 'round-of-16' | 'playoffs';

export interface FixtureFormState {
  /** A league format, `knockout` for knockout rounds with no league stage, or `manual` for a list written by hand. */
  mode: FixtureMode | 'knockout' | 'manual';
  homeAndAway: boolean;
  matchesPerTeam: string;
  totalMatches: string;
  /** total_matches: bounds for every team; custom: the default for teams without their own. */
  minPerTeam: string;
  maxPerTeam: string;
  allowRematches: boolean;
  minRest: string;
  maxInARow: string;
  /** custom: per-team bounds, keyed by team id. */
  teamLimits: Record<string, { min: string; max: string }>;
  /** The knockout rounds after the league stage. */
  knockout: KnockoutChoice;
  /** Teams going through from the table; null for as many as the rounds hold. Fewer gives the top places byes. */
  qualifiers: number | null;
  thirdPlace: boolean;
  /** `knockout` mode: take teams by points-table place, or draw all of them now. */
  knockoutTeams: 'table' | 'draw';
  manual: ManualMatch[];
}

export const EMPTY_MANUAL: ManualMatch[] = [{ teamAId: '', teamBId: '', stage: null, date: null }];

export const DEFAULT_FIXTURE_FORM: FixtureFormState = {
  mode: 'full_round_robin',
  homeAndAway: false,
  matchesPerTeam: '2',
  totalMatches: '',
  minPerTeam: '',
  maxPerTeam: '',
  allowRematches: false,
  minRest: '',
  maxInARow: '',
  teamLimits: {},
  knockout: 'none',
  qualifiers: null,
  thirdPlace: false,
  knockoutTeams: 'draw',
  manual: EMPTY_MANUAL,
};

const MODES: { mode: FixtureFormState['mode']; label: string; hint: string }[] = [
  { mode: 'full_round_robin', label: 'Full Round Robin', hint: 'Every team plays every other' },
  { mode: 'matches_per_team', label: 'Matches Per Team', hint: 'Each team plays the same number' },
  { mode: 'total_matches', label: 'Total Matches', hint: 'A set number, spread evenly' },
  { mode: 'custom', label: 'Custom', hint: 'A range for each team' },
  { mode: 'knockout', label: 'Knockout Only', hint: 'Straight to quarters, semis or the final' },
  { mode: 'manual', label: 'Manual', hint: 'Pick every match yourself' },
];

const KNOCKOUTS: { value: Exclude<KnockoutChoice, 'none'>; label: string; places: number; minTeams: number }[] = [
  { value: 'final', label: 'Final only', places: 2, minTeams: 2 },
  { value: 'semi-final', label: 'Semi-finals and final', places: 4, minTeams: 3 },
  { value: 'quarter-final', label: 'Quarter-finals onwards', places: 8, minTeams: 5 },
  { value: 'round-of-16', label: 'Round of 16 onwards', places: 16, minTeams: 9 },
  { value: 'playoffs', label: 'Playoffs (qualifiers, eliminator)', places: 4, minTeams: 4 },
];

/**
 * The knockout rounds in force: the chosen ones, or the most these teams can
 * fill when some were removed after choosing, with how many teams go through.
 * Null for none.
 */
function chosenKnockout(form: FixtureFormState, teamCount: number) {
  if (form.knockout === 'none' && form.mode !== 'knockout') return null;
  const fits = KNOCKOUTS.filter((k) => k.minTeams <= teamCount);
  const wanted = form.knockout === 'none' ? 'semi-final' : form.knockout;
  const chosen = fits.find((k) => k.value === wanted) ?? fits.filter((k) => k.value !== 'playoffs').at(-1);
  if (!chosen) return null;
  const most = Math.min(chosen.places, teamCount);
  return { ...chosen, most, size: Math.min(most, Math.max(chosen.minTeams, form.qualifiers ?? most)) };
}

/** The form's knockout rounds. A draw is in the order given, or shuffled by `seed`. */
export function toKnockoutConfig(form: FixtureFormState, teamIds: readonly string[], seed: string | null): KnockoutConfig | null {
  if (form.mode === 'manual') return null;
  const n = teamIds.length;
  if (form.mode === 'knockout' && form.knockoutTeams === 'draw') {
    const order = seed === null ? [...teamIds] : shuffled(teamIds, seededRandom(`${seed}:draw`));
    return { format: 'bracket', size: n, thirdPlace: form.thirdPlace, teamIds: order };
  }
  const chosen = chosenKnockout(form, n);
  if (!chosen) return null;
  return {
    format: chosen.value === 'playoffs' ? 'playoffs' : 'bracket',
    size: chosen.size,
    thirdPlace: form.thirdPlace,
    teamIds: null,
  };
}

const optionalNumber = (s: string) => (s.trim() === '' ? undefined : Number(s));

export function toFixtureConfig(form: FixtureFormState, teamIds: readonly string[]): FixtureConfig | null {
  const ordering = {
    minRestMatches: optionalNumber(form.minRest),
    maxConsecutiveMatches: optionalNumber(form.maxInARow),
  };
  const bounds = {
    noRematches: !form.allowRematches,
    minMatchesPerTeam: optionalNumber(form.minPerTeam),
    maxMatchesPerTeam: optionalNumber(form.maxPerTeam),
  };
  switch (form.mode) {
    case 'knockout':
    case 'manual':
      return null;
    case 'full_round_robin':
      return { mode: form.mode, legs: form.homeAndAway ? 2 : 1, rules: ordering };
    case 'matches_per_team':
      return { mode: form.mode, matchesPerTeam: optionalNumber(form.matchesPerTeam), rules: { noRematches: !form.allowRematches, ...ordering } };
    case 'total_matches':
      return { mode: form.mode, totalMatches: optionalNumber(form.totalMatches), rules: { ...bounds, ...ordering } };
    case 'custom': {
      const teamRequirements: Record<string, TeamRequirement> = {};
      for (const id of teamIds) {
        const min = optionalNumber(form.teamLimits[id]?.min ?? '');
        const max = optionalNumber(form.teamLimits[id]?.max ?? '');
        if (min !== undefined || max !== undefined) teamRequirements[id] = { min, max };
      }
      return { mode: form.mode, totalMatches: optionalNumber(form.totalMatches), teamRequirements, rules: { ...bounds, ...ordering } };
    }
  }
}

const labelClass = 'text-xs font-semibold text-muted-foreground uppercase tracking-wide';
const inputClass = 'w-full min-w-0 h-10 px-3 rounded-xl border border-border bg-input text-sm focus:outline-none focus:ring-2 focus:ring-primary/30';

function NumberField({ id, label, value, onChange, placeholder, min = 0 }: {
  id: string; label: string; value: string; onChange: (v: string) => void; placeholder?: string; min?: number;
}) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className={labelClass}>{label}</label>
      <input id={id} type="number" inputMode="numeric" min={min} step={1} value={value} placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)} className={inputClass} />
    </div>
  );
}

export default function FixtureOptions({ teams, value, onChange, result, savedMatches = [], firstNumber = 1 }: {
  teams: { id: string; name: string }[];
  value: FixtureFormState;
  onChange: (next: FixtureFormState) => void;
  /** The engine's answer for the current settings, summarised under the form. */
  result: FixtureResult | null;
  /** For the manual list: matches already in the league that a side can follow, and the number to start from. */
  savedMatches?: SavedMatchRef[];
  firstNumber?: number;
}) {
  const isLeague = value.mode !== 'knockout' && value.mode !== 'manual';
  const uid = useId();
  const set = (patch: Partial<FixtureFormState>) => onChange({ ...value, ...patch });
  const setLimit = (teamId: string, key: 'min' | 'max', v: string) =>
    set({ teamLimits: { ...value.teamLimits, [teamId]: { ...(value.teamLimits[teamId] ?? { min: '', max: '' }), [key]: v } } });

  const counts = result?.success ? Object.values(result.stats.teamParticipation) : [];
  const fewest = counts.length ? Math.min(...counts) : 0;
  const most = counts.length ? Math.max(...counts) : 0;

  const knockoutMatches = result?.success ? result.matches.filter((m) => m.stage).length : 0;
  const drawing = value.mode === 'knockout' && value.knockoutTeams === 'draw';
  const knockout = chosenKnockout(value, teams.length);
  const places = knockout?.size ?? 0;
  /** "1st goes straight to the final" when `size` teams leave places empty; '' when they don't. */
  const byeText = (size: number) => {
    const byes = knockout ? knockout.places - size : 0;
    if (byes <= 0) return '';
    const next = knockout!.places === 4 ? 'final' : knockout!.places === 8 ? 'semi-finals' : 'quarter-finals';
    return byes === 1 ? `1st goes straight to the ${next}` : `top ${byes} go straight to the ${next}`;
  };
  // It needs two losing semi-finalists; in the playoffs, Qualifier 2 already decides third
  const canPlayThird = drawing ? teams.length >= 4 && teams.length <= MAX_KNOCKOUT_TEAMS : places >= 4 && knockout?.value !== 'playoffs';

  return (
    <div className="space-y-4">
      <fieldset>
        <legend className={`${labelClass} mb-2`}>Fixture type</legend>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {MODES.map((o) => {
            const checked = value.mode === o.mode;
            return (
              <label key={o.mode}
                className={`flex items-start gap-2.5 rounded-xl border px-3 py-2.5 cursor-pointer transition-colors ${checked ? 'border-primary/50 bg-primary/5' : 'border-border hover:border-primary/30'}`}>
                <input type="radio" name={`${uid}-mode`} value={o.mode} checked={checked}
                  onChange={() => set({ mode: o.mode })} className="mt-0.5 h-4 w-4 accent-primary" />
                <span>
                  <span className="block text-sm font-semibold">{o.label}</span>
                  <span className="block text-xs text-muted-foreground">{o.hint}</span>
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>

      {value.mode === 'full_round_robin' && (
        <label className="flex items-center gap-2.5 text-sm">
          <input type="checkbox" checked={value.homeAndAway} onChange={(e) => set({ homeAndAway: e.target.checked })}
            className="h-4 w-4 rounded border-border accent-primary" />
          Home and away (each pair plays twice)
        </label>
      )}

      {value.mode === 'matches_per_team' && (
        <div className="grid grid-cols-2 gap-3">
          <NumberField id={`${uid}-per-team`} label="Matches per team" min={1} value={value.matchesPerTeam}
            onChange={(v) => set({ matchesPerTeam: v })} />
        </div>
      )}

      {value.mode === 'total_matches' && (
        <div className="grid grid-cols-3 items-end gap-3">
          <NumberField id={`${uid}-total`} label="Total matches" min={1} value={value.totalMatches}
            onChange={(v) => set({ totalMatches: v })} />
          <NumberField id={`${uid}-min`} label="Min per team" value={value.minPerTeam} placeholder="Any"
            onChange={(v) => set({ minPerTeam: v })} />
          <NumberField id={`${uid}-max`} label="Max per team" value={value.maxPerTeam} placeholder="Any"
            onChange={(v) => set({ maxPerTeam: v })} />
        </div>
      )}

      {value.mode === 'custom' && (
        <div className="space-y-3">
          <div className="grid grid-cols-3 items-end gap-3">
            <NumberField id={`${uid}-total`} label="Total matches" min={1} value={value.totalMatches} placeholder="Fewest"
              onChange={(v) => set({ totalMatches: v })} />
            <NumberField id={`${uid}-min`} label="Default min" value={value.minPerTeam} placeholder="0"
              onChange={(v) => set({ minPerTeam: v })} />
            <NumberField id={`${uid}-max`} label="Default max" value={value.maxPerTeam} placeholder="Any"
              onChange={(v) => set({ maxPerTeam: v })} />
          </div>
          {teams.length > 0 && (
            <div className="rounded-xl border border-border overflow-hidden">
              <div className="grid grid-cols-[minmax(0,1fr)_3.5rem_3.5rem] sm:grid-cols-[minmax(0,1fr)_5rem_5rem] gap-2 px-3 py-2 bg-muted/40 border-b border-border">
                <span className={labelClass}>Team</span>
                <span className={labelClass}>Min</span>
                <span className={labelClass}>Max</span>
              </div>
              <div className="max-h-64 overflow-y-auto divide-y divide-border/60">
                {teams.map((t) => (
                  <div key={t.id} className="grid grid-cols-[minmax(0,1fr)_3.5rem_3.5rem] sm:grid-cols-[minmax(0,1fr)_5rem_5rem] gap-2 items-center px-3 py-1.5">
                    <span className="text-sm wrap-anywhere">{t.name}</span>
                    <input type="number" inputMode="numeric" min={0} step={1} aria-label={`${t.name} minimum matches`}
                      value={value.teamLimits[t.id]?.min ?? ''} placeholder={value.minPerTeam || '0'}
                      onChange={(e) => setLimit(t.id, 'min', e.target.value)} className={`${inputClass} h-8 px-2`} />
                    <input type="number" inputMode="numeric" min={0} step={1} aria-label={`${t.name} maximum matches`}
                      value={value.teamLimits[t.id]?.max ?? ''} placeholder={value.maxPerTeam || 'Any'}
                      onChange={(e) => setLimit(t.id, 'max', e.target.value)} className={`${inputClass} h-8 px-2`} />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {isLeague && value.mode !== 'full_round_robin' && (
        <label className="flex items-center gap-2.5 text-sm">
          <input type="checkbox" checked={!value.allowRematches} onChange={(e) => set({ allowRematches: !e.target.checked })}
            className="h-4 w-4 rounded border-border accent-primary" />
          No rematches (each pair meets at most once)
        </label>
      )}

      {isLeague && <details className="rounded-xl border border-border px-3 py-2">
        <summary className="cursor-pointer text-sm font-semibold select-none">Rest rules</summary>
        <div className="grid grid-cols-2 items-end gap-3 pt-3 pb-1">
          <NumberField id={`${uid}-rest`} label="Rest between matches" value={value.minRest} placeholder="None"
            onChange={(v) => set({ minRest: v })} />
          <NumberField id={`${uid}-run`} label="Most in a row" min={1} value={value.maxInARow} placeholder="Any"
            onChange={(v) => set({ maxInARow: v })} />
        </div>
        <p className="text-xs text-muted-foreground pb-1">Counted in matches: a rest of 1 means a team sits out at least one match between its own.</p>
      </details>}

      {value.mode === 'manual' && (
        <ManualFixtureEditor teams={teams} value={value.manual} onChange={(manual) => set({ manual })}
          savedMatches={savedMatches} firstNumber={firstNumber} />
      )}

      {value.mode !== 'manual' && <div className="space-y-3 rounded-xl border border-border p-3">
        {value.mode === 'knockout' && (
          <div className="space-y-1.5">
            <label htmlFor={`${uid}-ko-teams`} className={labelClass}>Teams</label>
            <select id={`${uid}-ko-teams`} value={value.knockoutTeams} className={inputClass}
              onChange={(e) => set({ knockoutTeams: e.target.value as FixtureFormState['knockoutTeams'] })}>
              <option value="table">By points table place</option>
              <option value="draw">Draw every team now</option>
            </select>
          </div>
        )}
        {!drawing && (
          <div className="space-y-1.5">
            <label htmlFor={`${uid}-ko`} className={labelClass}>{value.mode === 'knockout' ? 'Rounds' : 'Knockout rounds'}</label>
            <select id={`${uid}-ko`} value={knockout?.value ?? 'none'} className={inputClass}
              onChange={(e) => set({ knockout: e.target.value as KnockoutChoice, qualifiers: null })}>
              {value.mode !== 'knockout' && <option value="none">None, league stage only</option>}
              {KNOCKOUTS.filter((k) => k.minTeams <= teams.length).map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
            </select>
          </div>
        )}
        {!drawing && knockout && knockout.most > knockout.minTeams && (
          <div className="space-y-1.5">
            <label htmlFor={`${uid}-ko-size`} className={labelClass}>Teams that qualify</label>
            <select id={`${uid}-ko-size`} value={places} className={inputClass}
              onChange={(e) => set({ qualifiers: Number(e.target.value) })}>
              {Array.from({ length: knockout.most - knockout.minTeams + 1 }, (_, i) => knockout.most - i).map((size) => (
                <option key={size} value={size}>Top {size}{byeText(size) && `: ${byeText(size)}`}</option>
              ))}
            </select>
          </div>
        )}
        {canPlayThird && (
          <label className="flex items-center gap-2.5 text-sm">
            <input type="checkbox" checked={value.thirdPlace} onChange={(e) => set({ thirdPlace: e.target.checked })}
              className="h-4 w-4 shrink-0 rounded border-border accent-primary" />
            Add a third-place play-off
          </label>
        )}
        {(knockout || drawing) && (
          <p className="text-xs text-muted-foreground">
            {drawing
              ? 'Later rounds show “Winner of M1” until those results are in. Shuffle the preview for a random draw.'
              : `The top ${places} in the points table go through${byeText(places) && `; ${byeText(places)}`}. Teams show as “1st place” or “Winner of M1” until the results decide them.`}
          </p>
        )}
      </div>}

      <div aria-live="polite" className="rounded-xl bg-muted/40 px-3 py-2.5 text-sm">
        {teams.length < 2 ? (
          <p className="text-muted-foreground">Add at least two teams to build a fixture.</p>
        ) : (
          <>
            <p className="flex flex-wrap gap-x-4 gap-y-1">
              <span>Teams: <strong className="tabular-nums">{teams.length}</strong></span>
              {result?.success && (
                <>
                  {counts.length > 0 && <span>{knockoutMatches > 0 ? 'League matches' : 'Matches'} per team: <strong className="tabular-nums">{fewest === most ? most : `${fewest}–${most}`}</strong></span>}
                  {counts.length > 0 && knockoutMatches > 0 && <span>Knockout matches: <strong className="tabular-nums">{knockoutMatches}</strong></span>}
                  <span>Total matches: <strong className="tabular-nums">{result.stats.totalMatches}</strong></span>
                  <span>Rounds: <strong className="tabular-nums">{result.stats.rounds}</strong></span>
                </>
              )}
            </p>
            {result && !result.success && (
              <p className="mt-1.5 text-destructive font-medium">❌ {result.error.message}</p>
            )}
          </>
        )}
      </div>
    </div>
  );
}
