'use client';

import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { ArrowLeft, Check, ChevronDown, UserPlus, X } from 'lucide-react';
import { DEFAULT_RULES, defaultBowlerQuota, LIMITS, type LineupPlayer, type MatchSetup, type ScoringRules } from '@/lib/scoring';
import type { Match, MatchScorecard, Player, Team } from '@/lib/types';
import { cn } from '@/lib/utils';
import { eventId } from './useScorecardSync';
import { Initials } from './ScorerDialogs';

interface SideDraft {
  /** Card ids chosen from the league roster, in the order they were ticked. */
  cardIds: string[];
  guests: LineupPlayer[];
  captainId: string | null;
  keeperId: string | null;
}

const OVER_PRESETS = [20, 10, 8, 6, 5];

function rulesKey(leagueId: string) {
  return `pickbid_scoring_rules_${leagueId}`;
}

/** The rules this league last played under on this device, so every fixture isn't set up from scratch. */
function lastRules(leagueId: string): ScoringRules {
  try {
    const raw = localStorage.getItem(rulesKey(leagueId));
    if (raw) return { ...DEFAULT_RULES, ...(JSON.parse(raw) as Partial<ScoringRules>) };
  } catch { /* nothing remembered */ }
  return DEFAULT_RULES;
}

function draftFor(team: Team, players: Player[], existing: MatchSetup['sides'][number] | null, squadOnly: boolean): SideDraft {
  if (existing) {
    const ownIds = new Set(players.filter((p) => p.teamId === team.id).map((p) => p.id));
    const cardIds = existing.players.filter((p) => !p.id.startsWith('guest:') && (!squadOnly || ownIds.has(p.id))).map((p) => p.id);
    return {
      cardIds,
      guests: squadOnly ? [] : existing.players.filter((p) => p.id.startsWith('guest:')),
      captainId: !squadOnly || cardIds.includes(existing.captainId ?? '') ? existing.captainId : null,
      keeperId: !squadOnly || cardIds.includes(existing.keeperId ?? '') ? existing.keeperId : null,
    };
  }
  const squad = players.filter((p) => p.teamId === team.id);
  const icons = squad.filter((p) => p.isIcon);
  const selected = squadOnly ? squad.slice(0, 11) : squad;
  return {
    cardIds: selected.map((p) => p.id),
    guests: [],
    captainId: icons.length === 1 && selected.some((p) => p.id === icons[0].id) ? icons[0].id : null,
    keeperId: selected.find((p) => p.isWicketKeeper)?.id ?? null,
  };
}

function Toggle({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className="w-full flex items-center justify-between gap-3 py-2.5 text-left"
      aria-pressed={checked}
    >
      <span className="min-w-0">
        <span className="block text-sm font-medium">{label}</span>
        {hint && <span className="block text-xs text-muted-foreground">{hint}</span>}
      </span>
      <span className={cn('relative w-10 h-6 rounded-full transition-colors shrink-0', checked ? 'bg-primary' : 'bg-muted-foreground/30')}>
        <span className={cn('absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-all', checked ? 'left-4.5' : 'left-0.5')} />
      </span>
    </button>
  );
}

function Stepper({ value, onChange, min, max, label }: { value: number; onChange: (v: number) => void; min: number; max: number; label: string }) {
  return (
    <div className="flex items-center justify-between gap-3 py-2">
      <span className="text-sm font-medium">{label}</span>
      <div className="flex items-center gap-1.5">
        <button type="button" onClick={() => onChange(Math.max(min, value - 1))} disabled={value <= min}
          className="w-8 h-8 rounded-lg border border-border bg-card text-lg leading-none disabled:opacity-40" aria-label={`Fewer: ${label}`}>−</button>
        <span className="w-8 text-center font-bold tabular-nums">{value}</span>
        <button type="button" onClick={() => onChange(Math.min(max, value + 1))} disabled={value >= max}
          className="w-8 h-8 rounded-lg border border-border bg-card text-lg leading-none disabled:opacity-40" aria-label={`More: ${label}`}>+</button>
      </div>
    </div>
  );
}

type SetupStep = 'rules' | 'xi0' | 'xi1' | 'toss';
const STEPS: SetupStep[] = ['rules', 'xi0', 'xi1', 'toss'];
/** Openers are the fifth step, asked by the console once the setup is saved. */
const TOTAL_STEPS = 5;

const tile = (on: boolean) => cn(
  'relative rounded-2xl border-2 transition-colors touch-manipulation',
  on ? 'border-primary bg-primary/8' : 'border-transparent bg-card shadow-[0_1px_0_var(--border)] hover:bg-muted/60',
);

function teamCode(name: string): string {
  const words = name.split(/\s+/).filter(Boolean);
  return (words.length > 1 ? words.map((w) => w[0]).join('') : name).slice(0, 3).toUpperCase();
}

function SquadPicker({
  team, draft, onChange, roster, borrowable, squadOnly,
}: {
  team: Team;
  draft: SideDraft;
  onChange: (d: SideDraft) => void;
  roster: Player[];
  /** League players on neither squad — borrowed or unsold. */
  borrowable: Player[];
  squadOnly: boolean;
}) {
  const [guestName, setGuestName] = useState('');
  const [addingGuest, setAddingGuest] = useState(false);
  const chosen = new Set(draft.cardIds);
  const extra = draft.cardIds.filter((id) => !roster.some((p) => p.id === id));
  const byId = (id: string) => roster.find((p) => p.id === id) ?? borrowable.find((p) => p.id === id);
  const squad: LineupPlayer[] = [
    ...draft.cardIds.map((id) => ({ id, name: byId(id)?.name ?? 'Player' })),
    ...draft.guests,
  ];
  const allOn = roster.length > 0 && roster.every((p) => chosen.has(p.id));

  function toggle(id: string) {
    const cardIds = chosen.has(id) ? draft.cardIds.filter((x) => x !== id) : [...draft.cardIds, id];
    onChange({
      ...draft,
      cardIds,
      captainId: cardIds.includes(draft.captainId ?? '') || draft.guests.some((g) => g.id === draft.captainId) ? draft.captainId : null,
      keeperId: cardIds.includes(draft.keeperId ?? '') || draft.guests.some((g) => g.id === draft.keeperId) ? draft.keeperId : null,
    });
  }

  function addGuest() {
    const name = guestName.trim();
    if (!name) return;
    onChange({ ...draft, guests: [...draft.guests, { id: `guest:${eventId()}`, name: name.slice(0, 80) }] });
    setGuestName('');
    setAddingGuest(false);
  }

  const badges = (id: string) => (
    <span className="absolute top-2 left-2 flex gap-1">
      {draft.captainId === id && <span className="rounded-md bg-amber-400 px-1.5 text-[10px] font-black leading-[18px] text-amber-950">C</span>}
      {draft.keeperId === id && <span className="rounded-md bg-amber-400 px-1.5 text-[10px] font-black leading-[18px] text-amber-950">WK</span>}
    </span>
  );
  const tick = (
    <span className="absolute top-2 right-2 w-5 h-5 rounded-full bg-primary text-primary-foreground inline-flex items-center justify-center">
      <Check className="w-3 h-3" />
    </span>
  );

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {roster.length > 0 && (
          <button type="button"
            className="h-8 px-3 rounded-full bg-card text-xs font-semibold shadow-[0_1px_0_var(--border)] hover:bg-muted"
            onClick={() => {
              const rosterIds = new Set(roster.map((p) => p.id));
              const cardIds = allOn
                ? draft.cardIds.filter((x) => !rosterIds.has(x))
                : [...new Set([...draft.cardIds, ...rosterIds])];
              onChange({ ...draft, cardIds });
            }}>
            {allOn ? 'Clear team' : 'Select whole team'}
          </button>
        )}
        <span className="ml-auto text-xs text-muted-foreground">Tap to pick</span>
      </div>

      {roster.length === 0 && extra.length === 0 && draft.guests.length === 0 && (
        <p className="text-sm text-muted-foreground">Nobody is on this team yet — add players from the league or as guests below.</p>
      )}

      <ul className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        {[...roster, ...extra.map((id) => byId(id)).filter((p): p is Player => !!p)].map((p) => {
          const on = chosen.has(p.id);
          return (
            <li key={p.id}>
              <button type="button" onClick={() => toggle(p.id)} aria-pressed={on}
                className={cn(tile(on), 'w-full h-full min-h-24 px-2 py-3 flex flex-col items-center justify-center gap-1 text-center')}>
                <Initials id={p.id} name={p.name} color={on ? team.colorHex : undefined} />
                <span className="max-w-full truncate text-[13px] font-bold">{p.name}</span>
                <span className="text-[11px] text-muted-foreground">{p.teamId === team.id ? p.role : 'Borrowed'}</span>
                {on && tick}
                {on && badges(p.id)}
              </button>
            </li>
          );
        })}
        {draft.guests.map((g) => (
          <li key={g.id} className={cn(tile(true), 'min-h-24 px-2 py-3 flex flex-col items-center justify-center gap-1 text-center')}>
            <Initials name={g.name} color={team.colorHex} />
            <span className="max-w-full truncate text-[13px] font-bold">{g.name}</span>
            <span className="text-[11px] text-muted-foreground">Guest</span>
            {badges(g.id)}
            <button type="button" aria-label={`Remove ${g.name}`}
              className="absolute top-1.5 right-1.5 w-7 h-7 inline-flex items-center justify-center rounded-full text-muted-foreground hover:text-destructive hover:bg-muted"
              onClick={() => onChange({ ...draft, guests: draft.guests.filter((x) => x.id !== g.id), captainId: draft.captainId === g.id ? null : draft.captainId, keeperId: draft.keeperId === g.id ? null : draft.keeperId })}>
              <X className="w-4 h-4" />
            </button>
          </li>
        ))}
        {!squadOnly && !addingGuest && (
          <li>
            <button type="button" onClick={() => setAddingGuest(true)}
              className="w-full h-full min-h-24 rounded-2xl border-2 border-dashed border-border text-sm font-semibold text-muted-foreground hover:text-foreground hover:border-primary/50 inline-flex flex-col items-center justify-center gap-1">
              <UserPlus className="w-5 h-5" />Guest
            </button>
          </li>
        )}
      </ul>

      {!squadOnly && addingGuest && (
        <div className="flex gap-2">
          <input value={guestName} autoFocus onChange={(e) => setGuestName(e.target.value)} placeholder="Guest player name" maxLength={80}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addGuest(); } if (e.key === 'Escape') setAddingGuest(false); }}
            className="flex-1 min-w-0 h-11 px-3 rounded-xl border border-border bg-input text-sm" />
          <button type="button" onClick={addGuest} disabled={!guestName.trim()}
            className="h-11 px-4 rounded-xl bg-primary text-primary-foreground text-sm font-bold disabled:opacity-40">Add</button>
        </div>
      )}
      {!squadOnly && borrowable.length > 0 && (
        <select value="" onChange={(e) => { if (e.target.value) toggle(e.target.value); }}
          className="w-full h-11 px-3 rounded-xl border border-border bg-input text-sm"
          aria-label="Add a player from elsewhere in the league">
          <option value="">+ Borrow a league player…</option>
          {borrowable.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      )}
      {squadOnly && (
        <p className="text-xs text-muted-foreground">
          Unselected squad members stay on the bench; change the lineup before scoring starts.
        </p>
      )}

      <div className="grid grid-cols-2 gap-2 rounded-2xl bg-card p-3 shadow-[0_1px_0_var(--border)]">
        <label className="space-y-1 min-w-0">
          <span className="block text-[11px] font-bold uppercase tracking-wide text-muted-foreground">Captain</span>
          <select value={draft.captainId ?? ''} onChange={(e) => onChange({ ...draft, captainId: e.target.value || null })}
            className="w-full h-10 px-2 rounded-xl border border-border bg-input text-sm">
            <option value="">—</option>
            {squad.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </label>
        <label className="space-y-1 min-w-0">
          <span className="block text-[11px] font-bold uppercase tracking-wide text-muted-foreground">Wicketkeeper</span>
          <select value={draft.keeperId ?? ''} onChange={(e) => onChange({ ...draft, keeperId: e.target.value || null })}
            className="w-full h-10 px-2 rounded-xl border border-border bg-input text-sm">
            <option value="">—</option>
            {squad.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </label>
      </div>
    </div>
  );
}

const BAT_ICON = <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M14 4l6 6-9 9-3 1-2-2 1-3z" /><path d="M5 19l-2 2" /></svg>;
const BALL_ICON = <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden><circle cx="12" cy="12" r="8" /><path d="M8 5.5c2 3 2 10 0 13M16 5.5c-2 3-2 10 0 13" /></svg>;

/**
 * The match setup as one question per screen, CricHeroes-style: rules, each
 * side's playing XI, then the toss. Openers are step five, asked by the
 * console once this is saved. Back keeps everything already chosen.
 */
export default function MatchSetupForm({
  leagueId, match, teams, players, existing, onSaved, onExit, squadOnly = false,
}: {
  leagueId: string;
  match: Pick<Match, 'id' | 'team1Id' | 'team2Id'>;
  teams: Team[];
  players: Player[];
  existing: MatchScorecard | null;
  squadOnly?: boolean;
  onSaved: (card: MatchScorecard) => void;
  /** Leave the setup: back to the match centre, or to the console when editing. */
  onExit: () => void;
}) {
  const team1 = teams.find((t) => t.id === match.team1Id);
  const team2 = teams.find((t) => t.id === match.team2Id);
  const [rules, setRules] = useState<ScoringRules>(() => existing?.setup.rules ?? lastRules(leagueId));
  const [initialOvers] = useState(rules.overs);
  const lastOvers = existing ? null : initialOvers;
  const [quotaTouched, setQuotaTouched] = useState(!!existing);
  const [customOvers, setCustomOvers] = useState(false);
  const [moreRules, setMoreRules] = useState(false);
  const [step, setStep] = useState<SetupStep>('rules');
  const [sides, setSides] = useState<[SideDraft, SideDraft] | null>(() =>
    team1 && team2
      ? [draftFor(team1, players, existing?.setup.sides[0] ?? null, squadOnly), draftFor(team2, players, existing?.setup.sides[1] ?? null, squadOnly)]
      : null,
  );
  const [tossWinner, setTossWinner] = useState<string>(existing?.setup.toss.winnerTeamId ?? '');
  const [decision, setDecision] = useState<'bat' | 'bowl'>(existing?.setup.toss.decision ?? 'bat');
  const [saving, setSaving] = useState(false);

  const borrowable = useMemo(() => {
    if (!sides) return [[], []] as [Player[], Player[]];
    const taken = new Set([...sides[0].cardIds, ...sides[1].cardIds]);
    const pool = players.filter((p) => !squadOnly && !taken.has(p.id));
    return [
      pool.filter((p) => p.teamId !== match.team1Id),
      pool.filter((p) => p.teamId !== match.team2Id),
    ] as [Player[], Player[]];
  }, [players, sides, match.team1Id, match.team2Id, squadOnly]);

  if (!team1 || !team2 || !sides) {
    return <p className="p-6 text-center text-sm text-muted-foreground">One of this match&apos;s teams no longer exists.</p>;
  }

  const nameOf = (id: string) => players.find((p) => p.id === id)?.name ?? 'Player';
  const lineup = (d: SideDraft): LineupPlayer[] => [...d.cardIds.map((id) => ({ id, name: nameOf(id) })), ...d.guests];
  const counts = [lineup(sides[0]).length, lineup(sides[1]).length];
  const squadOk = (n: number) => n >= LIMITS.squad.min && n <= LIMITS.squad.max;
  const teamsBoth = [team1, team2] as const;
  const at = STEPS.indexOf(step);
  const xi = step === 'xi0' ? 0 : step === 'xi1' ? 1 : null;
  const battingFirst = tossWinner ? (decision === 'bat' ? tossWinner : teamsBoth.find((t) => t.id !== tossWinner)!.id) : null;

  const blocker = xi !== null && !squadOk(counts[xi])
    ? `Pick ${LIMITS.squad.min}–${LIMITS.squad.max} players`
    : step === 'toss' && !tossWinner ? 'Pick who won the toss' : null;

  function setOvers(overs: number) {
    setRules((r) => ({ ...r, overs, maxOversPerBowler: quotaTouched ? r.maxOversPerBowler : defaultBowlerQuota(overs) }));
  }

  async function submit() {
    if (!sides || !team1 || !team2 || !counts.every(squadOk) || !tossWinner) return;
    setSaving(true);
    const quota = rules.maxOversPerBowler === null ? null : Math.min(rules.maxOversPerBowler, rules.overs);
    const setup: MatchSetup = {
      squadOnly,
      rules: { ...rules, maxOversPerBowler: quota },
      sides: [
        { teamId: team1.id, name: team1.name, color: team1.colorHex, players: lineup(sides[0]), captainId: sides[0].captainId, keeperId: sides[0].keeperId },
        { teamId: team2.id, name: team2.name, color: team2.colorHex, players: lineup(sides[1]), captainId: sides[1].captainId, keeperId: sides[1].keeperId },
      ],
      toss: { winnerTeamId: tossWinner, decision },
    };
    try {
      const res = await fetch(`/api/leagues/${leagueId}/matches/${match.id}/score`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ baseVersion: existing?.version ?? 0, setup }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(body?.error ?? 'Could not save the match setup');
      try { localStorage.setItem(rulesKey(leagueId), JSON.stringify(setup.rules)); } catch { /* fine */ }
      onSaved(body as MatchScorecard);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not save the match setup');
      setSaving(false);
    }
  }

  function next() {
    if (blocker) return;
    if (step === 'toss') { void submit(); return; }
    setStep(STEPS[at + 1]);
    window.scrollTo({ top: 0 });
  }

  function back() {
    if (at === 0) onExit();
    else { setStep(STEPS[at - 1]); window.scrollTo({ top: 0 }); }
  }

  const question = step === 'rules' ? 'How many overs?' : xi !== null ? `${teamsBoth[xi].name} XI` : 'Who won the toss?';
  const nextLabel = step === 'rules' ? `Next: ${team1.name} XI` : step === 'xi0' ? `Next: ${team2.name} XI` : step === 'xi1' ? 'Next: toss'
    : existing ? 'Save setup' : 'Next: openers';
  const overTiles = [...new Set([20, initialOvers, ...OVER_PRESETS])].sort((a, b) => b - a).slice(0, 5);
  const quotaOptions = Array.from({ length: rules.overs }, (_, i) => i + 1);
  const stepSummary: Record<SetupStep, string> = {
    rules: `${rules.overs} overs${rules.maxOversPerBowler !== null ? ` · ${rules.maxOversPerBowler} per bowler` : ''}`,
    xi0: `${counts[0]} players`,
    xi1: `${counts[1]} players`,
    toss: tossWinner ? `${teamsBoth.find((t) => t.id === tossWinner)?.name} chose to ${decision}` : '',
  };
  const stepName: Record<SetupStep, string> = { rules: 'Rules', xi0: `${team1.name} XI`, xi1: `${team2.name} XI`, toss: 'Toss' };

  return (
    <div className="min-h-dvh flex flex-col bg-muted/40">
      <header className="bg-emerald-950 text-white">
        <div className="max-w-5xl mx-auto px-3 sm:px-4 pt-2.5 pb-4">
          <div className="flex items-center gap-2">
            <button type="button" onClick={back} aria-label="Back"
              className="w-10 h-10 shrink-0 inline-flex items-center justify-center rounded-xl bg-white/10 hover:bg-white/20">
              <ArrowLeft className="w-4 h-4" />
            </button>
            <p className="flex-1 min-w-0 truncate text-sm font-bold">{team1.name} <span className="font-medium text-emerald-100/70">v</span> {team2.name}</p>
            <span className="shrink-0 text-xs font-semibold text-emerald-300 tabular-nums">{at + 1} of {TOTAL_STEPS}</span>
          </div>
          <div className="mt-3 flex gap-1" aria-hidden>
            {Array.from({ length: TOTAL_STEPS }, (_, i) => (
              <span key={i} className={cn('h-1 flex-1 rounded-full', i <= at ? 'bg-emerald-400' : 'bg-white/20')} />
            ))}
          </div>
          <div className="mt-3 flex items-end justify-between gap-3">
            <h1 className="text-2xl font-black tracking-tight truncate">{question}</h1>
            {xi !== null && (
              <span className={cn('shrink-0 pb-0.5 text-sm font-bold tabular-nums', squadOk(counts[xi]) ? 'text-emerald-300' : 'text-amber-300')}>
                {counts[xi]} picked · {rules.lastManStanding ? counts[xi] : Math.max(0, counts[xi] - 1)} wkts
              </span>
            )}
          </div>
        </div>
      </header>

      <div className="flex-1 w-full max-w-5xl mx-auto px-3 sm:px-4 pt-4 pb-32 lg:grid lg:grid-cols-[230px_minmax(0,1fr)] lg:gap-8">
        {/* A laptop shows the whole route; a phone has the progress bar */}
        <nav aria-label="Setup steps" className="hidden lg:block">
          <ol className="sticky top-6 space-y-1">
            {STEPS.map((s, i) => (
              <li key={s}>
                <button type="button" disabled={i > at} onClick={() => setStep(s)}
                  className={cn('w-full flex items-start gap-3 rounded-xl px-3 py-2.5 text-left', i === at ? 'bg-card shadow-[0_1px_0_var(--border)]' : 'hover:bg-card/60 disabled:hover:bg-transparent')}>
                  <span className={cn('mt-0.5 w-6 h-6 shrink-0 rounded-full inline-flex items-center justify-center text-[11px] font-black',
                    i < at ? 'bg-primary text-primary-foreground' : i === at ? 'bg-emerald-950 text-white' : 'border border-border text-muted-foreground')}>
                    {i < at ? <Check className="w-3.5 h-3.5" /> : i + 1}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-bold truncate">{stepName[s]}</span>
                    {i <= at && <span className="block text-xs text-muted-foreground truncate">{stepSummary[s]}</span>}
                  </span>
                </button>
              </li>
            ))}
            <li className="flex items-start gap-3 px-3 py-2.5 text-muted-foreground">
              <span className="mt-0.5 w-6 h-6 shrink-0 rounded-full border border-border inline-flex items-center justify-center text-[11px] font-black">5</span>
              <span className="text-sm font-bold">Openers</span>
            </li>
          </ol>
        </nav>

        <main className="min-w-0 space-y-4">
          {step === 'rules' && (
            <>
              <div className="grid grid-cols-3 gap-2">
                {overTiles.map((n) => (
                  <button key={n} type="button" aria-pressed={!customOvers && rules.overs === n}
                    onClick={() => { setCustomOvers(false); setOvers(n); }}
                    className={cn(tile(!customOvers && rules.overs === n), 'h-20 flex flex-col items-center justify-center')}>
                    <span className="text-3xl font-black leading-none tabular-nums">{n}</span>
                    <span className="mt-1 text-xs text-muted-foreground">{n === lastOvers ? 'Last used' : n === 20 ? 'T20' : n === 10 ? 'T10' : 'overs'}</span>
                  </button>
                ))}
                <button type="button" aria-pressed={customOvers} onClick={() => setCustomOvers(true)}
                  className={cn(tile(customOvers), 'h-20 flex flex-col items-center justify-center')}>
                  <span className="text-base font-bold">Other</span>
                  <span className="mt-1 text-xs text-muted-foreground">{LIMITS.overs.min}–{LIMITS.overs.max}</span>
                </button>
              </div>

              <div className="rounded-2xl bg-card px-4 divide-y divide-border/60 shadow-[0_1px_0_var(--border)]">
                {customOvers && (
                  <Stepper label="Overs per innings" value={rules.overs} min={LIMITS.overs.min} max={LIMITS.overs.max} onChange={setOvers} />
                )}
                <div className="flex items-center justify-between gap-3 py-2.5">
                  <span className="text-sm font-medium">Overs per bowler</span>
                  <select
                    value={rules.maxOversPerBowler === null ? '' : String(rules.maxOversPerBowler)}
                    onChange={(e) => { setQuotaTouched(true); setRules((r) => ({ ...r, maxOversPerBowler: e.target.value ? Number(e.target.value) : null })); }}
                    className="h-9 px-2 rounded-lg border border-border bg-input text-sm font-semibold"
                  >
                    <option value="">No limit</option>
                    {quotaOptions.map((n) => <option key={n} value={n}>{n}</option>)}
                  </select>
                </div>
                <Stepper label="Balls per over" value={rules.ballsPerOver} min={LIMITS.ballsPerOver.min} max={LIMITS.ballsPerOver.max}
                  onChange={(v) => setRules((r) => ({ ...r, ballsPerOver: v }))} />
              </div>

              <div className="rounded-2xl bg-card px-4 shadow-[0_1px_0_var(--border)]">
                <button type="button" onClick={() => setMoreRules((v) => !v)} aria-expanded={moreRules}
                  className="w-full flex items-center justify-between gap-3 py-3 text-left">
                  <span className="text-sm font-bold">Wide, no-ball and more</span>
                  <ChevronDown className={cn('w-4 h-4 text-muted-foreground transition-transform', moreRules && 'rotate-180')} />
                </button>
                {moreRules ? (
                  <div className="divide-y divide-border/60 border-t border-border/60">
                    <Stepper label="Runs for a wide" value={rules.wideRuns} min={0} max={LIMITS.penaltyRuns.max} onChange={(v) => setRules((r) => ({ ...r, wideRuns: v }))} />
                    <Stepper label="Runs for a no-ball" value={rules.noBallRuns} min={0} max={LIMITS.penaltyRuns.max} onChange={(v) => setRules((r) => ({ ...r, noBallRuns: v }))} />
                    <Toggle label="Free hit after a no-ball" checked={rules.freeHit} onChange={(v) => setRules((r) => ({ ...r, freeHit: v }))} />
                    <Toggle label="Wides are bowled again" hint="Off: a wide counts as one of the over's balls"
                      checked={rules.wideReball} onChange={(v) => setRules((r) => ({ ...r, wideReball: v }))} />
                    <Toggle label="No-balls are bowled again" hint="Off: a no-ball counts as one of the over's balls"
                      checked={rules.noBallReball} onChange={(v) => setRules((r) => ({ ...r, noBallReball: v }))} />
                    <Toggle label="Last man standing" hint="The last batter can carry on alone"
                      checked={rules.lastManStanding} onChange={(v) => setRules((r) => ({ ...r, lastManStanding: v }))} />
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-1.5 pb-3">
                    {[
                      `Wide ${rules.wideRuns} run${rules.wideRuns === 1 ? '' : 's'} · ${rules.wideReball ? 'bowled again' : 'counts as a ball'}`,
                      `No ball ${rules.noBallRuns} run${rules.noBallRuns === 1 ? '' : 's'} · ${rules.freeHit ? 'free hit' : 'no free hit'}`,
                      rules.lastManStanding ? 'Last man bats alone' : 'Last man can’t bat alone',
                    ].map((t) => <span key={t} className="rounded-full bg-muted px-2.5 py-1 text-xs">{t}</span>)}
                  </div>
                )}
              </div>
            </>
          )}

          {xi !== null && (
            <SquadPicker
              key={teamsBoth[xi].id}
              team={teamsBoth[xi]}
              draft={sides[xi]}
              onChange={(d) => setSides((s) => (s ? (xi === 0 ? [d, s[1]] : [s[0], d]) : s))}
              roster={players.filter((p) => p.teamId === teamsBoth[xi].id)}
              borrowable={borrowable[xi]}
              squadOnly={squadOnly}
            />
          )}

          {step === 'toss' && (
            <>
              <div className="grid grid-cols-2 gap-3">
                {teamsBoth.map((t) => (
                  <button key={t.id} type="button" onClick={() => setTossWinner(t.id)} aria-pressed={tossWinner === t.id}
                    className={cn(tile(tossWinner === t.id), 'h-36 px-2 flex flex-col items-center justify-center gap-2.5')}>
                    <span className="w-16 h-16 rounded-full inline-flex items-center justify-center text-xl font-black text-white" style={{ background: t.colorHex }}>
                      {teamCode(t.name)}
                    </span>
                    <span className="max-w-full truncate text-sm font-bold">{t.name}</span>
                    {tossWinner === t.id && selectedMark}
                  </button>
                ))}
              </div>
              <p className="pt-1 text-lg font-black tracking-tight">And chose to…</p>
              <div className="grid grid-cols-2 gap-3">
                {(['bat', 'bowl'] as const).map((d) => (
                  <button key={d} type="button" onClick={() => setDecision(d)} aria-pressed={decision === d}
                    className={cn(tile(decision === d), 'h-28 flex flex-col items-center justify-center gap-2 text-base font-black', decision === d && 'text-primary')}>
                    {d === 'bat' ? BAT_ICON : BALL_ICON}{d === 'bat' ? 'Bat' : 'Bowl'}
                  </button>
                ))}
              </div>
              {tossWinner && battingFirst && (
                <div className="rounded-2xl bg-emerald-950 text-white px-4 py-3.5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-300">First innings</p>
                  <p className="mt-1 font-bold">{teamsBoth.find((t) => t.id === tossWinner)?.name} won the toss and chose to {decision}</p>
                  <p className="mt-0.5 text-sm text-emerald-100/80">
                    {teamsBoth.find((t) => t.id === battingFirst)?.name} bat first · {rules.overs} overs
                  </p>
                </div>
              )}
            </>
          )}
        </main>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-background/95 backdrop-blur-xl px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <div className="max-w-2xl mx-auto">
          {blocker && <p className="text-xs text-muted-foreground text-center mb-2">{blocker}</p>}
          <div className="grid grid-cols-[auto_1fr] gap-2">
            <button type="button" onClick={back}
              className="h-12 px-5 rounded-xl border border-border bg-card text-sm font-semibold hover:bg-muted">
              {at === 0 ? 'Cancel' : 'Back'}
            </button>
            <button type="button" onClick={next} disabled={!!blocker || saving}
              className="btn-premium h-12 rounded-xl font-bold inline-flex items-center justify-center gap-2 disabled:opacity-50 truncate px-3">
              {saving && <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />}
              <span className="truncate">{nextLabel}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

const selectedMark = (
    <span className="absolute top-2.5 right-2.5 w-6 h-6 rounded-full bg-primary text-primary-foreground inline-flex items-center justify-center">
      <Check className="w-3.5 h-3.5" />
    </span>
);
