import type { ReactNode } from 'react';

/** One figure on a header's scoreboard strip. */
export default function Stat({ label, value, of, children }: {
  label: string;
  value: ReactNode;
  of?: string;
  children?: ReactNode;
}) {
  return (
    <div className="min-w-0 bg-card px-4 py-4 sm:px-6">
      <p className="text-xs font-medium text-muted-foreground sm:text-sm">{label}</p>
      <p className="mt-1.5 flex flex-wrap items-baseline gap-x-2">
        <span className="tm-display text-3xl tabular-nums sm:text-4xl">{value}</span>
        {of && <span className="text-xs text-muted-foreground tabular-nums sm:text-sm">{of}</span>}
      </p>
      {children}
    </div>
  );
}
