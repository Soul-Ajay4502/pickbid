'use client';

import { Children, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import {
  ArrowLeft, ArrowLeftRight, Award, CloudOff, CloudRain, Coins, Flag, Gavel, ListOrdered, MoreHorizontal, Pencil,
  PlusCircle, Radio, RefreshCw, RotateCcw, Share2, Trash2, Trophy, UserMinus, UserPlus, Users,
} from 'lucide-react';
import ConfirmDialog from '@/components/ui/confirm-dialog';
import {
  DISMISSAL_LABELS, ballChip, commentary, currentInnings, economy, nameLookup, oversText, runRate, statusText, strikeRate,
  teamNameLookup, teamSquadPlayer, tryReplay,
  type BallRecord, type BatterState, type Extra, type InningsState, type MatchState, type ScoringEvent,
} from '@/lib/scoring';
import type { MatchScorecard, Player } from '@/lib/types';
import { cn, copyToClipboard, whatsappShareLink } from '@/lib/utils';
import { useScorecardSync, eventId, type SyncStatus } from './useScorecardSync';
import MatchAwards from './MatchAwards';
import ScorerKeypad from './ScorerKeypad';
import { BallChip, Commentary, InningsCard, TeamDot, currentStand } from './ScorecardParts';
import {
  AddPlayerSheet, BowlerPicker, EditBallSheet, EndMatchSheet, ExtraSheet, MoreRunsSheet, PenaltySheet, PotmSheet, ReviseSheet,
  Sheet, StartInningsPanel, WicketSheet, type Draft, type NbRunsAs, type Preview, type Send,
} from './ScorerDialogs';

type SheetState =
  | null
  | { kind: 'menu' }
  | { kind: 'runs'; extra: Extra | null; nbRunsAs: NbRunsAs }
  | { kind: 'extra'; extra: Extra }
  | { kind: 'wicket'; mode: 'delivery' | 'crease'; extra: Extra | null }
  | { kind: 'bowler' }
  | { kind: 'revise' }
  | { kind: 'penalty' }
  | { kind: 'endMatch' }
  | { kind: 'addPlayer' }
  | { kind: 'potm' }
  | { kind: 'editBall' }
  | { kind: 'scorecard' };

/** The big word over the scoreboard after a boundary or a wicket. */
interface Flash { key: number; text: string; tone: 'four' | 'six' | 'out' }

const FLASH_TONE: Record<Flash['tone'], string> = {
  four: 'bg-emerald-600/92',
  six: 'bg-violet-600/92',
  out: 'bg-red-600/92',
};

function flashFor(d: Draft): Omit<Flash, 'key'> | null {
  if (d.type === 'dismiss') return d.kind === 'retired_hurt' ? null : { text: 'OUT', tone: 'out' };
  if (d.type !== 'ball') return null;
  if (d.wicket) return { text: 'OUT', tone: 'out' };
  // Four byes to the rope aren't a FOUR to celebrate
  const offBat = d.extra === null || (d.extra === 'nb' && (d.nbRunsAs ?? 'bat') === 'bat');
  if (d.boundary && offBat && d.runs === 6) return { text: 'SIX', tone: 'six' };
  if (d.boundary && offBat && d.runs === 4) return { text: 'FOUR', tone: 'four' };
  return null;
}

function findBall(state: MatchState, id: string): BallRecord | null {
  for (const inn of state.innings) {
    for (const o of inn.overs) {
      const b = o.balls.find((x) => x.eventId === id);
      if (b) return b;
    }
  }
  return null;
}

/** "11.4 FOUR"-style label for the undo toast and menu. */
function describeEvent(state: MatchState, e: ScoringEvent): string {
  const nameOf = nameLookup(state);
  switch (e.type) {
    case 'ball': {
      const b = findBall(state, e.id);
      return b ? `ball ${b.label} (${ballChip(b)})` : 'the last ball';
    }
    case 'start_innings': return 'the start of the innings';
    case 'bowler': return `${nameOf(e.bowlerId)} coming on to bowl`;
    case 'dismiss': return `${nameOf(e.batterId)} ${DISMISSAL_LABELS[e.kind].toLowerCase()}`;
    case 'next_batter': return `${nameOf(e.batterId)} coming in`;
    case 'swap': return 'the strike change';
    case 'penalty': return `${e.runs} penalty runs`;
    case 'add_player': return `adding ${e.player.name}`;
    case 'revise': return 'the revision';
    case 'end_innings': return 'the end of the innings';
    case 'super_over': return 'the super over';
    case 'end_match': return 'the end of the match';
    case 'potm': return 'player of the match';
  }
}

/** The last event in a few characters, for the caption under the undo key. */
function undoHint(state: MatchState, e: ScoringEvent): string {
  switch (e.type) {
    case 'ball': { const b = findBall(state, e.id); return b ? ballChip(b) : 'ball'; }
    case 'start_innings': return 'start';
    case 'bowler': return 'bowler';
    case 'dismiss': return 'wicket';
    case 'next_batter': return 'batter';
    case 'swap': return 'swap';
    case 'penalty': return 'penalty';
    case 'add_player': return 'player';
    default: return 'last';
  }
}

// ── Header ───────────────────────────────────────────────────────────────────

/** Save state, drawn on the green score band. */
function SyncPill({ status, pending, errorText, done, onRetry }: {
  status: SyncStatus; pending: number; errorText: string | null; done: boolean; onRetry: () => void;
}) {
  if (status === 'error') {
    return (
      <p className="flex items-center gap-1.5 text-[11px] font-semibold text-red-300 truncate">
        <span className="w-1.5 h-1.5 rounded-full bg-red-400 shrink-0" />{errorText}
      </p>
    );
  }
  if (status === 'offline') {
    return (
      <button type="button" onClick={onRetry} className="flex items-center gap-1.5 text-[11px] font-semibold text-amber-300">
        <CloudOff className="w-3 h-3" />Offline · {pending} queued · retry
      </button>
    );
  }
  if (status === 'saving') {
    return (
      <p className="flex items-center gap-1.5 text-[11px] font-medium text-emerald-100/75">
        <span className="w-2.5 h-2.5 border-[1.5px] border-current/30 border-t-current rounded-full animate-spin" />Saving…
      </p>
    );
  }
  return (
    <p className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-300">
      <span className="relative flex w-1.5 h-1.5">
        {!done && <span className="absolute inset-0 rounded-full bg-emerald-400 opacity-60 motion-safe:animate-ping" />}
        <span className="relative w-1.5 h-1.5 rounded-full bg-emerald-400" />
      </span>
      {done ? 'Saved' : 'Live · saved'}
    </p>
  );
}

const iconButton = 'w-10 h-10 shrink-0 inline-flex items-center justify-center rounded-xl bg-white/10 text-white hover:bg-white/20 transition-colors';

// ── Live panels ──────────────────────────────────────────────────────────────

/** The score on the green band: runs, overs, run rates and the chase. */
function ScoreLine({ state, inn, flash }: { state: MatchState; inn: InningsState; flash: Flash | null }) {
  const bpo = state.setup.rules.ballsPerOver;
  const side = state.setup.sides.find((s) => s.teamId === inn.battingTeamId);
  const ballsLeft = Math.max(0, inn.maxOvers * bpo - inn.legalBalls);
  const target = inn.target;
  const need = target !== null ? Math.max(0, target - inn.runs) : 0;
  const projected = target === null && !inn.superOver && inn.legalBalls >= bpo
    ? Math.round(inn.runs + (inn.runs / inn.legalBalls) * ballsLeft)
    : null;
  const label = inn.superOver ? 'Super Over' : inn.index === 0 ? '1st innings' : '2nd innings';

  return (
    <section className="relative mt-3" aria-label="Score">
      <p className="flex items-center gap-2 min-w-0 text-[11px] font-semibold uppercase tracking-wider text-emerald-300">
        <TeamDot color={side?.color ?? '#64748b'} className="ring-1 ring-white/40" />
        <span className="truncate">{side?.name ?? 'Batting'} · {label}</span>
        {inn.freeHit && (
          <span className="shrink-0 rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-black tracking-wider text-amber-950 motion-safe:animate-pulse">
            FREE HIT
          </span>
        )}
      </p>
      <div className="mt-1 flex items-end justify-between gap-3">
        <p className="flex items-baseline gap-2 leading-none tabular-nums" aria-label={`${inn.runs} for ${inn.wickets} in ${oversText(inn.legalBalls, bpo)} overs`}>
          <span className="text-[3.25rem] sm:text-6xl font-black tracking-tight">
            {inn.runs}<span className="text-emerald-300">/{inn.wickets}</span>
          </span>
          <span className="text-2xl font-bold text-emerald-100/85">
            ({oversText(inn.legalBalls, bpo)}<span className="text-base">/{inn.maxOvers}</span>)
          </span>
        </p>
        <dl className="shrink-0 pb-1 text-right text-xs leading-relaxed text-emerald-100/85 tabular-nums">
          <div>CRR <b className="text-sm text-white">{runRate(inn.runs, inn.legalBalls, bpo)}</b></div>
          {target !== null
            ? <div>RRR <b className="text-sm text-amber-300">{ballsLeft > 0 ? runRate(need, ballsLeft, bpo) : '—'}</b></div>
            : projected !== null && <div>Proj <b className="text-sm text-white">{projected}</b></div>}
        </dl>
      </div>
      {target !== null && (
        <p className="mt-2.5 rounded-lg bg-white/10 px-3 py-1.5 text-sm font-semibold tabular-nums">
          {need > 0
            ? <>Need <b className="text-amber-300">{need}</b> from <b>{ballsLeft}</b> ball{ballsLeft === 1 ? '' : 's'}</>
            : 'Target reached'}
          <span className="text-emerald-100/75"> · {inn.targetRevised ? 'Revised target' : 'Target'} {target}</span>
        </p>
      )}

      {flash && (
        <div key={flash.key} aria-hidden
          className={cn('scorer-flash pointer-events-none absolute -inset-2 rounded-2xl flex items-center justify-center', FLASH_TONE[flash.tone])}>
          <span className="scorer-flash-word text-6xl sm:text-7xl font-black tracking-[0.12em] text-white drop-shadow-lg">{flash.text}</span>
        </div>
      )}
    </section>
  );
}

const TABLE_COLS = 'grid grid-cols-[minmax(0,1fr)_2.25rem_2.25rem_1.75rem_1.75rem_3rem] gap-1 items-center';

/** Batters and bowler as one compact scorecard table, the way CricHeroes shows them. */
function CreaseTable({ state, inn, canBowl, onSwap, onChangeBowler }: {
  state: MatchState; inn: InningsState; canBowl: boolean; onSwap: () => void; onChangeBowler: () => void;
}) {
  const bpo = state.setup.rules.ballsPerOver;
  const batters = [inn.strikerId, inn.nonStrikerId]
    .map((id) => inn.batters.find((b) => b.id === id) ?? null)
    .filter((b): b is BatterState => b !== null);
  const bowler = inn.bowlers.find((b) => b.id === inn.bowlerId) ?? null;
  const stand = currentStand(inn);
  const head = 'text-[11px] font-semibold text-muted-foreground';
  return (
    <section className="rounded-2xl border border-border bg-card px-3 sm:px-4 text-sm" aria-label="At the crease">
      <div className={cn(TABLE_COLS, 'py-2 border-b border-border/70', head)}>
        <span className="flex items-center gap-2">
          Batter
          {inn.strikerId && inn.nonStrikerId && (
            <button type="button" onClick={onSwap} aria-label="Swap strike" title="Swap strike"
              className="h-6 px-2 inline-flex items-center gap-1 rounded-full bg-muted text-[11px] font-semibold text-foreground hover:bg-muted/70">
              <ArrowLeftRight className="w-3 h-3" />Swap
            </button>
          )}
        </span>
        <span className="text-right">R</span><span className="text-right">B</span><span className="text-right">4s</span><span className="text-right">6s</span><span className="text-right">SR</span>
      </div>
      {batters.map((b) => {
        const onStrike = b.id === inn.strikerId;
        return (
          <div key={b.id} className={cn(TABLE_COLS, 'py-2 border-b border-border/70 tabular-nums')}>
            <span className={cn('truncate', onStrike ? 'font-bold text-primary' : 'font-semibold')}>{b.name}{onStrike ? ' *' : ''}</span>
            <b className="text-right">{b.runs}</b>
            <span className="text-right">{b.balls}</span>
            <span className="text-right">{b.fours}</span>
            <span className="text-right">{b.sixes}</span>
            <span className="text-right text-muted-foreground">{strikeRate(b.runs, b.balls)}</span>
          </div>
        );
      })}
      {batters.length === 1 && (
        <p className="py-2 border-b border-border/70 text-xs text-muted-foreground">Last man standing — batting alone</p>
      )}
      <div className={cn(TABLE_COLS, 'pt-2 pb-1', head)}>
        <span>Bowler</span>
        <span className="text-right">O</span><span className="text-right">M</span><span className="text-right">R</span><span className="text-right">W</span><span className="text-right">Econ</span>
      </div>
      {bowler ? (
        <div className={cn(TABLE_COLS, 'pb-2.5 tabular-nums')}>
          <span className="flex items-center gap-2 min-w-0">
            <span className="truncate font-semibold">{bowler.name}</span>
            {canBowl && (
              <button type="button" onClick={onChangeBowler}
                className="shrink-0 h-6 px-2 rounded-full bg-muted text-[11px] font-semibold hover:bg-muted/70">
                Change
              </button>
            )}
          </span>
          <span className="text-right">{oversText(bowler.balls, bpo)}</span>
          <span className="text-right">{bowler.maidens}</span>
          <span className="text-right">{bowler.runs}</span>
          <b className="text-right">{bowler.wickets}</b>
          <span className="text-right text-muted-foreground">{economy(bowler.runs, bowler.balls, bpo)}</span>
        </div>
      ) : <p className="pb-2.5 text-xs text-muted-foreground">Choose the next bowler</p>}
      {stand && (
        <p className="border-t border-border/70 py-1.5 text-[11px] text-muted-foreground tabular-nums">
          Partnership <b className="text-foreground">{stand.runs}</b> ({stand.balls})
        </p>
      )}
    </section>
  );
}

/** The over in progress, with an empty slot for every legal ball still to come. */
function ThisOver({ state, inn }: { state: MatchState; inn: InningsState }) {
  const bpo = state.setup.rules.ballsPerOver;
  const last = inn.overs[inn.overs.length - 1];
  const current = last && (state.awaiting === 'bowler' || last.index === Math.floor(inn.legalBalls / bpo)) ? last : null;
  const overNo = current ? current.index + 1 : Math.floor(inn.legalBalls / bpo) + 1;
  const remaining = Math.max(0, bpo - (current?.legal ?? 0));
  const runs = current?.runs ?? 0;
  return (
    <section className="flex items-center gap-2 rounded-2xl border border-border bg-card px-3 py-2" aria-label={`Over ${overNo}`}>
      <p className="shrink-0 text-[11px] font-bold text-muted-foreground">Over {overNo}</p>
      <div className="flex-1 min-w-0 flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none]">
        {current?.balls.map((b, i) => (
          <BallChip key={b.eventId} ball={b} className={i === current.balls.length - 1 ? 'animate-ball-pop' : undefined} />
        ))}
        {Array.from({ length: remaining }, (_, i) => (
          <span key={`slot-${i}`} aria-hidden className="h-8 w-8 shrink-0 rounded-full border-2 border-dashed border-border" />
        ))}
      </div>
      <p className="shrink-0 text-xs font-bold tabular-nums">{runs} run{runs === 1 ? '' : 's'}</p>
    </section>
  );
}


// ── Menu ─────────────────────────────────────────────────────────────────────

function MenuItem({ icon: Icon, label, hint, onClick, tone, disabled }: {
  icon: typeof Flag; label: string; hint?: string; onClick: () => void; tone?: 'danger'; disabled?: boolean;
}) {
  return (
    <button type="button" onClick={onClick} disabled={disabled}
      className={cn('w-full flex items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-muted disabled:opacity-40',
        tone === 'danger' && 'text-red-600 dark:text-red-400 hover:bg-red-500/10')}>
      <span className={cn('w-8 h-8 shrink-0 rounded-lg inline-flex items-center justify-center', tone === 'danger' ? 'bg-red-500/10' : 'bg-muted')}>
        <Icon className="w-4 h-4" />
      </span>
      <span className="min-w-0">
        <span className="block text-sm font-semibold">{label}</span>
        {hint && <span className="block text-xs text-muted-foreground truncate">{hint}</span>}
      </span>
    </button>
  );
}

function MenuGroup({ label, children }: { label: string; children: ReactNode }) {
  const items = Children.toArray(children);
  if (items.length === 0) return null;
  return (
    <div>
      <p className="px-2.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{label}</p>
      <div className="flex flex-col">{items}</div>
    </div>
  );
}

// ── Console ──────────────────────────────────────────────────────────────────

export default function ScorerConsole({ leagueId, card, players, onEditSetup }: {
  leagueId: string;
  card: MatchScorecard;
  /** The league roster, for late arrivals. */
  players: Player[];
  /** Back to the setup form; only offered before the first ball. */
  onEditSetup: (version: number) => void;
}) {
  const router = useRouter();
  const { state, events, setup, record, undo, replace, status, errorText, pending, version, retry } = useScorecardSync(leagueId, card);
  const [sheet, setSheet] = useState<SheetState>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [flash, setFlash] = useState<Flash | null>(null);
  const close = useCallback(() => setSheet(null), []);

  // How long the log is right now, for a Redo pressed after something else was recorded
  const countRef = useRef(events.length);
  useEffect(() => { countRef.current = events.length; }, [events.length]);

  useEffect(() => {
    if (!flash) return;
    const t = setTimeout(() => setFlash(null), 1300);
    return () => clearTimeout(t);
  }, [flash]);

  const send: Send = useCallback((d: Draft) => {
    if (setup.squadOnly && d.type === 'add_player') {
      try {
        d.player = teamSquadPlayer(d.player.id, d.teamId, players);
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Could not add this player';
        toast.error(message);
        return message;
      }
    }
    const err = record({ ...d, id: eventId(), at: Date.now() } as ScoringEvent);
    if (err) {
      toast.error(err);
      return err;
    }
    const f = flashFor(d);
    if (f) setFlash({ ...f, key: Date.now() });
    return null;
  }, [record, setup.squadOnly, players]);

  const preview: Preview = useCallback((d: Draft) => {
    const r = tryReplay(setup, [...events, { ...d, id: '__preview__', at: 0 } as ScoringEvent]);
    return r.ok ? null : r.error;
  }, [setup, events]);

  const bpo = setup.rules.ballsPerOver;
  const inn = currentInnings(state);
  const teamName = teamNameLookup(state);
  const [sideA, sideB] = setup.sides;
  const centreHref = `/leagues/${leagueId}/matches/${card.matchId}`;
  const lastEvent = events[events.length - 1] ?? null;
  const canBowl = state.awaiting === 'ball';
  const tied = state.phase === 'completed' && state.result?.kind === 'tie';
  // Revisions are for the regulation innings only, live or about to start
  const canRevise = inn ? !inn.superOver : (state.phase === 'pre' || state.phase === 'break') && state.innings.length < 2;
  const lastBall = lastEvent?.type === 'ball' ? findBall(state, lastEvent.id) : null;

  function doUndo() {
    if (!lastEvent) return;
    const what = describeEvent(state, lastEvent);
    const at = events.length - 1;
    const undone = undo();
    setFlash(null);
    toast(`Undid ${what}`, undone ? {
      action: {
        label: 'Redo',
        onClick: () => {
          if (countRef.current !== at) { toast.error('More has been recorded since — enter it again instead'); return; }
          const err = record(undone);
          if (err) toast.error(err);
        },
      },
    } : undefined);
  }

  async function share() {
    const url = `${window.location.origin}${centreHref}`;
    const text = state.phase === 'completed'
      ? `🏏 ${sideA.name} vs ${sideB.name}: ${statusText(state)}\n${url}`
      : `🏏 Follow ${sideA.name} vs ${sideB.name} live, ball by ball:\n${url}`;
    if (navigator.share) {
      try { await navigator.share({ text }); return; } catch { /* cancelled — fall through to copy */ }
    }
    if (await copyToClipboard(text)) toast.success('Link copied');
    else window.open(whatsappShareLink(text), '_blank', 'noopener');
  }

  async function deleteScorecard() {
    try {
      const res = await fetch(`/api/leagues/${leagueId}/matches/${card.matchId}/score`, { method: 'DELETE' });
      if (!res.ok) throw new Error();
      try { localStorage.removeItem(`pickbid_scoring_${card.matchId}`); } catch { /* fine */ }
      toast.success('Scorecard deleted');
      router.push(centreHref);
    } catch {
      toast.error('Could not delete the scorecard');
    }
  }

  const header = (
    <header className="bg-emerald-950 text-white">
      <div className={cn('mx-auto px-3 sm:px-4 pt-2.5 pb-3.5', inn ? 'max-w-xl lg:max-w-5xl' : 'max-w-xl')}>
        <div className="flex items-center gap-2">
          <Link href={centreHref} aria-label="Back to the match centre" className={iconButton}>
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div className="flex-1 min-w-0 px-0.5">
            <p className="flex items-center gap-1.5 text-sm font-bold min-w-0">
              <span className="truncate min-w-0">{sideA.name}</span>
              <span className="shrink-0 text-xs font-medium text-emerald-100/70">v</span>
              <span className="truncate min-w-0">{sideB.name}</span>
            </p>
            <SyncPill status={status} pending={pending} errorText={errorText} done={state.phase === 'completed'} onRetry={() => { void retry(); }} />
          </div>
          <button type="button" onClick={() => setSheet({ kind: 'scorecard' })} title="Full scorecard"
            className="h-9 px-3 shrink-0 inline-flex items-center gap-1.5 rounded-full bg-white/10 text-xs font-semibold hover:bg-white/20 transition-colors">
            <ListOrdered className="w-4 h-4" /><span className="hidden min-[380px]:inline">Scorecard</span>
          </button>
          <button type="button" onClick={() => setSheet({ kind: 'menu' })} aria-label="Match options" title="Match options" className={iconButton}>
            <MoreHorizontal className="w-5 h-5" />
          </button>
        </div>
        {inn && <ScoreLine state={state} inn={inn} flash={flash} />}
      </div>
    </header>
  );

  const lastInnings = state.innings[state.innings.length - 1] ?? null;
  const finishedOver = inn && state.awaiting === 'bowler' ? inn.overs[inn.overs.length - 1] ?? null : null;

  return (
    <div className="min-h-dvh flex flex-col bg-background">
      {header}
      {/* Screen readers hear each ball as it's recorded */}
      <p className="sr-only" aria-live="polite">{lastBall ? commentary(lastBall, nameLookup(state)) : ''}</p>

      {inn ? (
        <main className="flex-1 w-full max-w-xl lg:max-w-5xl mx-auto px-3 sm:px-4 pt-3 lg:pt-5 flex flex-col lg:grid lg:grid-cols-[minmax(0,1fr)_420px] lg:gap-6 lg:items-start">
          <div className="space-y-2.5 pb-3 lg:pb-6">
            <CreaseTable state={state} inn={inn} canBowl={canBowl}
              onSwap={() => { send({ type: 'swap' }); }}
              onChangeBowler={() => setSheet({ kind: 'bowler' })} />
            <ThisOver state={state} inn={inn} />
            {/* A laptop has room for the story so far; a phone keeps it for the keypad */}
            <section className="hidden lg:block rounded-2xl border border-border bg-card px-4 py-3" aria-label="Recent balls">
              <p className="mb-1 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Recent</p>
              <Commentary state={state} inn={inn} limit={8} />
            </section>
          </div>

          {state.awaiting === 'bowler' ? (
            <section className="mb-6 rounded-3xl border border-border bg-card p-3 sm:p-4 lg:sticky lg:top-6">
              <div className="mb-3 text-center">
                <p className="text-[11px] font-bold uppercase tracking-wider text-primary tabular-nums">
                  End of over {Math.floor(inn.legalBalls / bpo)}
                  {finishedOver ? ` · ${finishedOver.runs} run${finishedOver.runs === 1 ? '' : 's'}${finishedOver.wickets ? `, ${finishedOver.wickets} wkt` : ''}` : ''}
                </p>
                {finishedOver && (
                  <div className="mt-2 flex flex-wrap justify-center gap-1.5">
                    {finishedOver.balls.map((b) => <BallChip key={b.eventId} ball={b} size="sm" />)}
                  </div>
                )}
                <h2 className="mt-2 text-xl font-black tracking-tight">Who bowls over {Math.floor(inn.legalBalls / bpo) + 1}?</h2>
              </div>
              <BowlerPicker state={state} players={players} send={send} />
              {lastEvent && (
                <div className="mt-3 flex justify-center">
                  <button type="button" onClick={doUndo}
                    className="h-9 px-4 inline-flex items-center gap-1.5 rounded-full bg-muted text-xs font-semibold hover:bg-muted/70">
                    <RotateCcw className="w-3.5 h-3.5" />Undo {describeEvent(state, lastEvent)}
                  </button>
                </div>
              )}
            </section>
          ) : (
            <div className={cn(
              'mt-auto sticky bottom-0 z-20 -mx-3 sm:-mx-4 px-3 sm:px-4 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))]',
              'border-t border-border/60 bg-background/95 backdrop-blur-xl',
              'lg:mt-0 lg:top-6 lg:bottom-auto lg:mx-0 lg:p-4 lg:rounded-3xl lg:border lg:bg-card lg:backdrop-blur-none',
            )}>
              <ScorerKeypad
                enabled={canBowl}
                keyboard={sheet === null && !deleteOpen}
                undoHint={lastEvent ? undoHint(state, lastEvent) : null}
                onRuns={(runs) => send({ type: 'ball', runs, extra: null, ...(runs === 4 || runs === 6 ? { boundary: true } : {}) })}
                onMore={() => setSheet({ kind: 'runs', extra: null, nbRunsAs: 'bat' })}
                onExtra={(extra) => setSheet({ kind: 'extra', extra })}
                onOut={() => setSheet({ kind: 'wicket', mode: 'delivery', extra: null })}
                onUndo={doUndo}
              />
            </div>
          )}
        </main>
      ) : (
        <main className={cn('flex-1 w-full max-w-xl mx-auto px-3 sm:px-4 pt-3 space-y-3', state.awaiting !== 'start_innings' && 'pb-8')}>
          {/* Before the first ball: the toss, with a way back to the setup */}
          {state.phase === 'pre' && (
            <section className="flex items-center gap-3 rounded-2xl border border-border bg-card px-4 py-3">
              <span className="w-9 h-9 shrink-0 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 inline-flex items-center justify-center">
                <Coins className="w-4 h-4" />
              </span>
              <p className="flex-1 min-w-0 text-sm font-semibold">{statusText(state)}</p>
              {events.length === 0 && (
                <button type="button" onClick={() => onEditSetup(version)} disabled={status !== 'saved'}
                  className="shrink-0 h-8 px-3 inline-flex items-center gap-1.5 rounded-full border border-border text-xs font-semibold hover:bg-muted disabled:opacity-40">
                  <Pencil className="w-3 h-3" />Setup
                </button>
              )}
            </section>
          )}

          {/* Between innings: what just happened, then who's next */}
          {state.awaiting === 'start_innings' && lastInnings && (
            <section className="relative overflow-hidden rounded-3xl border border-border bg-card p-5 text-center">
              <span aria-hidden className="absolute inset-x-0 top-0 h-1"
                style={{ background: setup.sides.find((s) => s.teamId === lastInnings.battingTeamId)?.color }} />
              <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Innings break</p>
              <p className="mt-2 flex items-center justify-center gap-2 text-sm font-semibold">
                <TeamDot color={setup.sides.find((s) => s.teamId === lastInnings.battingTeamId)?.color ?? '#64748b'} />
                {teamName(lastInnings.battingTeamId)}
              </p>
              <p className="mt-1 text-4xl font-black tabular-nums tracking-tight">
                {lastInnings.runs}/{lastInnings.wickets}
                <span className="ml-2 text-base font-semibold text-muted-foreground">({oversText(lastInnings.legalBalls, bpo)} ov)</span>
              </p>
              <p className="mt-2 text-sm font-bold text-primary">{statusText(state)}</p>
              {lastEvent && (
                <button type="button" onClick={doUndo} className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground">
                  <RotateCcw className="w-3 h-3" />Undo {describeEvent(state, lastEvent)}
                </button>
              )}
            </section>
          )}
          {state.awaiting === 'start_innings' && <StartInningsPanel state={state} players={players} send={send} />}

          {state.phase === 'completed' && (() => {
            const result = state.result;
            const winnerId = result && (result.kind === 'won' || result.kind === 'awarded') ? result.winnerTeamId : null;
            const winner = setup.sides.find((s) => s.teamId === winnerId);
            return (
              <>
                <section className="relative overflow-hidden rounded-3xl border border-amber-500/30 bg-card p-5 sm:p-6 text-center">
                  <div aria-hidden className="pointer-events-none absolute inset-0"
                    style={{ background: `radial-gradient(90% 70% at 50% 0%, color-mix(in oklab, ${winner?.color ?? '#f59e0b'} 22%, transparent), transparent 70%)` }} />
                  <div className="relative">
                    <span className="mx-auto w-14 h-14 rounded-2xl bg-amber-500 text-white inline-flex items-center justify-center shadow-lg shadow-amber-500/30">
                      <Trophy className="w-7 h-7" />
                    </span>
                    <p className="mt-3 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Match complete</p>
                    <h2 className="mt-1 text-2xl font-black tracking-tight text-balance">{statusText(state)}</h2>
                    <ul className="mt-4 space-y-1.5 text-left">
                      {state.innings.map((i) => (
                        <li key={i.index}
                          className={cn('flex items-center justify-between gap-3 rounded-xl border px-3 py-2',
                            i.battingTeamId === winnerId ? 'border-amber-500/30 bg-amber-500/6' : 'border-border bg-background/60')}>
                          <span className="flex items-center gap-2 min-w-0">
                            <TeamDot color={setup.sides.find((s) => s.teamId === i.battingTeamId)?.color ?? '#64748b'} />
                            <span className="truncate text-sm font-semibold">{teamName(i.battingTeamId)}{i.superOver ? ' · Super Over' : ''}</span>
                          </span>
                          <span className="shrink-0 tabular-nums font-black">
                            {i.runs}/{i.wickets} <span className="text-xs font-medium text-muted-foreground">({oversText(i.legalBalls, bpo)} ov)</span>
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </section>

                <MatchAwards state={state} />

                <div className="grid grid-cols-2 gap-2">
                  {tied && (
                    <button type="button" onClick={() => send({ type: 'super_over' })} className="col-span-2 btn-premium h-12 rounded-2xl font-bold">
                      Play a Super Over
                    </button>
                  )}
                  {tied && (
                    <button type="button" onClick={() => setSheet({ kind: 'endMatch' })}
                      className="col-span-2 h-11 rounded-2xl border border-border bg-card text-sm font-semibold hover:bg-muted">
                      Settle the tie another way
                    </button>
                  )}
                  <button type="button" onClick={share}
                    className={cn('col-span-2 h-12 rounded-2xl font-bold inline-flex items-center justify-center gap-2',
                      tied ? 'border border-border bg-card text-sm hover:bg-muted' : 'btn-premium')}>
                    <Share2 className="w-4 h-4" />Share the result
                  </button>
                  <Link href={centreHref}
                    className="h-11 rounded-2xl border border-border bg-card text-sm font-semibold inline-flex items-center justify-center gap-2 hover:bg-muted">
                    <Radio className="w-4 h-4" />Match centre
                  </Link>
                  <button type="button" onClick={() => setSheet({ kind: 'potm' })}
                    className="h-11 rounded-2xl border border-border bg-card text-sm font-semibold inline-flex items-center justify-center gap-2 hover:bg-muted">
                    <Award className="w-4 h-4" />Player of match
                  </button>
                </div>
                {lastEvent && (
                  <p className="text-center">
                    <button type="button" onClick={doUndo} className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground">
                      <RotateCcw className="w-3 h-3" />Undo {describeEvent(state, lastEvent)}
                    </button>
                  </p>
                )}
              </>
            );
          })()}

          {state.phase !== 'pre' && state.phase !== 'completed' && state.awaiting !== 'start_innings' && (
            <p className="py-10 text-center text-sm text-muted-foreground">{statusText(state)}</p>
          )}
        </main>
      )}

      {/* Sheets */}
      {sheet?.kind === 'runs' && (
        <MoreRunsSheet extra={sheet.extra} nbRunsAs={sheet.nbRunsAs} state={state} send={send} onClose={close} />
      )}
      {sheet?.kind === 'extra' && (
        <ExtraSheet extra={sheet.extra} state={state} send={send} onClose={close}
          onMore={(nbRunsAs) => setSheet({ kind: 'runs', extra: sheet.extra, nbRunsAs })}
          onWicket={() => setSheet({ kind: 'wicket', mode: 'delivery', extra: sheet.extra })} />
      )}
      {sheet?.kind === 'wicket' && (
        <WicketSheet state={state} players={players} mode={sheet.mode} presetExtra={sheet.extra} send={send} preview={preview} onClose={close} />
      )}
      {sheet?.kind === 'bowler' && (
        <Sheet open onClose={close} title="Change bowler" description="Finishes the over — injury, or a change of mind before the first ball.">
          <BowlerPicker state={state} players={players} send={send} onDone={close} />
        </Sheet>
      )}
      {sheet?.kind === 'revise' && <ReviseSheet state={state} send={send} onClose={close} />}
      {sheet?.kind === 'penalty' && <PenaltySheet state={state} send={send} onClose={close} />}
      {sheet?.kind === 'endMatch' && <EndMatchSheet state={state} send={send} onClose={close} />}
      {sheet?.kind === 'addPlayer' && <AddPlayerSheet state={state} players={players} send={send} onClose={close} />}
      {sheet?.kind === 'potm' && <PotmSheet state={state} send={send} onClose={close} />}
      {sheet?.kind === 'editBall' && (
        <EditBallSheet state={state} events={events} onClose={close}
          replace={(id, next) => { const err = replace(id, next); if (!err) toast.success('Ball corrected'); return err; }} />
      )}
      {sheet?.kind === 'scorecard' && (
        <Sheet open onClose={close} title="Scorecard" wide>
          {state.innings.length === 0
            ? <p className="text-sm text-muted-foreground">No innings yet.</p>
            : <div className="space-y-3 -mx-1">{state.innings.map((i) => <InningsCard key={i.index} state={state} inn={i} />)}</div>}
        </Sheet>
      )}

      {sheet?.kind === 'menu' && (
        <Sheet open onClose={close} title="Match options">
          <div className="-mx-2 space-y-3">
            <MenuGroup label="Fix a mistake">
              {lastEvent && <MenuItem icon={RotateCcw} label="Undo" hint={describeEvent(state, lastEvent)} onClick={() => { doUndo(); close(); }} />}
              {lastInnings?.overs.length ? (
                <MenuItem icon={Pencil} label="Edit a ball" hint="Fix the runs or extra of an earlier delivery" onClick={() => setSheet({ kind: 'editBall' })} />
              ) : null}
              {inn && inn.strikerId && inn.nonStrikerId && (
                <MenuItem icon={ArrowLeftRight} label="Swap strike" onClick={() => { if (!send({ type: 'swap' })) close(); }} />
              )}
            </MenuGroup>
            <MenuGroup label="Players">
              {inn && canBowl && <MenuItem icon={Gavel} label="Change bowler" hint="Mid-over — injury or a mistake" onClick={() => setSheet({ kind: 'bowler' })} />}
              {inn && <MenuItem icon={UserMinus} label="Retire a batter" hint="Retired hurt / out, timed out, run out backing up" onClick={() => setSheet({ kind: 'wicket', mode: 'crease', extra: null })} />}
              {state.phase !== 'completed' && <MenuItem icon={UserPlus} label="Add a late arrival" onClick={() => setSheet({ kind: 'addPlayer' })} />}
            </MenuGroup>
            <MenuGroup label="Match">
              {inn && <MenuItem icon={PlusCircle} label="Penalty runs" onClick={() => setSheet({ kind: 'penalty' })} />}
              {canRevise && (
                <MenuItem icon={CloudRain} label="Revise overs / target" hint="Rain, bad light, a late start" onClick={() => setSheet({ kind: 'revise' })} />
              )}
              {inn && <MenuItem icon={Flag} label={inn.index % 2 === 0 ? 'End innings / declare' : 'End innings'} onClick={() => { if (!send({ type: 'end_innings', reason: 'declared' })) close(); }} />}
              {(state.phase !== 'completed' || tied) && <MenuItem icon={CloudOff} label={tied ? 'Settle the tie' : 'End match'} hint="Abandoned, no result, walkover" onClick={() => setSheet({ kind: 'endMatch' })} />}
              {state.phase === 'completed' && <MenuItem icon={Award} label="Player of the match" onClick={() => setSheet({ kind: 'potm' })} />}
              {events.length === 0 && (
                <MenuItem icon={Pencil} label="Edit squads, rules or toss" disabled={status !== 'saved'} onClick={() => onEditSetup(version)} />
              )}
            </MenuGroup>
            <MenuGroup label="Share">
              <MenuItem icon={Users} label="Full scorecard" onClick={() => setSheet({ kind: 'scorecard' })} />
              <MenuItem icon={Share2} label="Share live link" onClick={() => { void share(); close(); }} />
              {status === 'offline' && <MenuItem icon={RefreshCw} label="Retry saving now" onClick={() => { void retry(); close(); }} />}
            </MenuGroup>
            <div className="border-t border-border pt-2">
              <MenuItem icon={Trash2} label="Delete scorecard" hint="Removes every ball and any result it recorded" tone="danger"
                onClick={() => { close(); setDeleteOpen(true); }} />
            </div>
          </div>
        </Sheet>
      )}

      <ConfirmDialog
        open={deleteOpen}
        title="Delete this scorecard?"
        description="Every ball recorded for this match is removed, and its result comes off the points table. This cannot be undone."
        confirmLabel="Delete scorecard"
        pendingLabel="Deleting…"
        onConfirm={deleteScorecard}
        onClose={() => setDeleteOpen(false)}
      />
    </div>
  );
}
