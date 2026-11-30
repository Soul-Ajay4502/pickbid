'use client';

import { useSyncExternalStore } from 'react';

function subscribe(onTick: () => void) {
  const id = setInterval(onTick, 1000);
  return () => clearInterval(id);
}

const pad = (n: number) => String(n).padStart(2, '0');

/**
 * Days / hours / minutes / seconds to `target`. The server renders `fallback`
 * (the formatted date), and the ticking numbers take over after hydration, so
 * the cached HTML never carries a countdown frozen at render time.
 */
export default function Countdown({ target, fallback, doneLabel }: { target: string; fallback: string; doneLabel: string }) {
  const now = useSyncExternalStore(subscribe, () => Math.floor(Date.now() / 1000), () => null);
  if (now === null) return <p className="text-sm font-semibold text-foreground">{fallback}</p>;
  const left = Math.floor(new Date(target).getTime() / 1000) - now;
  if (!(left > 0)) return <p className="text-sm font-semibold text-primary">{doneLabel}</p>;
  const parts = [
    { value: Math.floor(left / 86400), label: 'Days' },
    { value: Math.floor((left % 86400) / 3600), label: 'Hours' },
    { value: Math.floor((left % 3600) / 60), label: 'Mins' },
    { value: left % 60, label: 'Secs' },
  ];
  return (
    <div className="flex gap-2" role="timer" aria-label={fallback}>
      {parts.map((p) => (
        <div key={p.label} className="min-w-14 rounded-xl border border-border bg-background/70 px-2 py-2 text-center">
          <p className="text-2xl font-black tabular-nums text-foreground">{p.label === 'Days' ? p.value : pad(p.value)}</p>
          <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{p.label}</p>
        </div>
      ))}
    </div>
  );
}
