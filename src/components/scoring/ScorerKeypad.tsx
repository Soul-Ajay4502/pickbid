'use client';

import { useEffect, useEffectEvent, type ReactNode } from 'react';
import { RotateCcw } from 'lucide-react';
import type { Extra } from '@/lib/scoring';
import { cn } from '@/lib/utils';

const EXTRAS: { extra: Extra; label: string; key: string }[] = [
  { extra: 'wd', label: 'Wide', key: 'w' },
  { extra: 'nb', label: 'No ball', key: 'n' },
  { extra: 'b', label: 'Bye', key: 'b' },
  { extra: 'lb', label: 'Leg bye', key: 'l' },
];

function Key({ children, onClick, disabled, className, label, caption }: {
  children: ReactNode;
  onClick: () => void;
  disabled?: boolean;
  className?: string;
  label?: string;
  caption?: string | null;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className={cn(
        'relative flex flex-col items-center justify-center min-w-0 px-1 rounded-xl font-black leading-none',
        'select-none touch-manipulation transition-[transform,background-color] duration-100',
        'active:scale-[0.95] disabled:opacity-30 disabled:active:scale-100',
        className,
      )}
    >
      {children}
      {caption && <span className="mt-1 max-w-full truncate text-[10px] font-semibold opacity-70">{caption}</span>}
    </button>
  );
}

/**
 * The scorer's keypad, CricHeroes-style: every run is one tap. An extra opens
 * its own small sheet that asks for the runs on top, so there is no mode to
 * arm and forget. *OUT* opens the wicket steps. Keyboard shortcuts mirror the
 * keys for anyone scoring on a laptop.
 */
export default function ScorerKeypad({ enabled, keyboard, undoHint, onRuns, onMore, onExtra, onOut, onUndo }: {
  /** A ball can be bowled right now. */
  enabled: boolean;
  /** Listen for keyboard shortcuts — off while a sheet is open. */
  keyboard: boolean;
  /** The last event in a few characters ("4", "Wd+1", "bowler"); null when there's nothing to undo. */
  undoHint: string | null;
  /** A legal ball off the bat: 0–4 or 6. */
  onRuns: (runs: number) => void;
  /** Fives, sevens, all-run fours and overthrows. */
  onMore: () => void;
  onExtra: (extra: Extra) => void;
  onOut: () => void;
  onUndo: () => void;
}) {
  function runs(n: number) { if (enabled) onRuns(n); }
  function more() { if (enabled) onMore(); }
  function extra(x: Extra) { if (enabled) onExtra(x); }
  function out() { if (enabled) onOut(); }
  function undo() { if (undoHint) onUndo(); }

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    const t = e.target as HTMLElement | null;
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
    const k = e.key.toLowerCase();
    if ((e.metaKey || e.ctrlKey) && k === 'z') { e.preventDefault(); undo(); return; }
    if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
    if (/^[012346]$/.test(k)) { e.preventDefault(); runs(Number(k)); return; }
    if (k === '5') { e.preventDefault(); more(); return; }
    const x = EXTRAS.find((o) => o.key === k);
    if (x) { e.preventDefault(); extra(x.extra); return; }
    if (k === 'x' || k === 'o') { e.preventDefault(); out(); return; }
    if (k === 'u') { e.preventDefault(); undo(); }
  });
  useEffect(() => {
    if (!keyboard) return;
    const handler = (e: KeyboardEvent) => onKey(e);
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [keyboard]);

  const plain = 'bg-muted/70 text-foreground hover:bg-muted';
  const extraKey = 'h-12 sm:h-14 text-sm font-bold bg-amber-500/12 text-amber-900 dark:text-amber-200 hover:bg-amber-500/20';

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-4 gap-2">
        {[0, 1, 2, 3].map((n) => (
          <Key key={n} onClick={() => runs(n)} disabled={!enabled} label={n === 0 ? 'Dot ball' : `${n} run${n === 1 ? '' : 's'}`}
            className={cn('h-14 sm:h-16 text-2xl', plain)}>
            {n}
          </Key>
        ))}
        <Key onClick={() => runs(4)} disabled={!enabled} label="Four"
          className="h-14 sm:h-16 text-2xl bg-emerald-600 text-white hover:bg-emerald-700">
          4
        </Key>
        <Key onClick={() => runs(6)} disabled={!enabled} label="Six"
          className="h-14 sm:h-16 text-2xl bg-violet-600 text-white hover:bg-violet-700">
          6
        </Key>
        <Key onClick={more} disabled={!enabled} label="Other runs — fives, all-run fours, overthrows"
          className={cn('h-14 sm:h-16 text-base font-bold', plain)}>
          5, 7…
        </Key>
        <Key onClick={undo} disabled={!undoHint} label={undoHint ? `Undo ${undoHint}` : 'Undo'} caption={undoHint ? `undo ${undoHint}` : 'undo'}
          className={cn('h-14 sm:h-16 text-sm', plain)}>
          <RotateCcw className="w-5 h-5" />
        </Key>
        {EXTRAS.map((x) => (
          <Key key={x.extra} onClick={() => extra(x.extra)} disabled={!enabled} label={x.label} className={extraKey}>
            {x.label}
          </Key>
        ))}
        <Key onClick={out} disabled={!enabled} label="Wicket"
          className="col-span-4 h-14 sm:h-15 text-xl tracking-[0.3em] bg-red-600 text-white hover:bg-red-700">
          OUT
        </Key>
      </div>

      <p className="hidden lg:flex flex-wrap items-center justify-center gap-x-3 gap-y-1 pt-1 text-[11px] text-muted-foreground">
        <span><Kbd>0</Kbd>–<Kbd>6</Kbd> runs</span>
        <span><Kbd>W</Kbd> <Kbd>N</Kbd> <Kbd>B</Kbd> <Kbd>L</Kbd> extras</span>
        <span><Kbd>X</Kbd> out</span>
        <span><Kbd>U</Kbd> undo</span>
      </p>
    </div>
  );
}

function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="inline-flex min-w-5 h-5 items-center justify-center rounded border border-border bg-muted px-1 font-mono text-[10px] font-semibold text-foreground">{children}</kbd>;
}
