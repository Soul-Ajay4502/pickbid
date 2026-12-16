'use client';

import { useEffect, useState, type ReactNode } from 'react';
import type { AdminPage } from '@/lib/types';
import { ArrowDownRight, ArrowUpRight, ChevronLeft, ChevronRight, Minus, X } from 'lucide-react';
import { Dialog as DialogPrimitive } from '@base-ui/react/dialog';
import { cn, cloudinaryImage } from '@/lib/utils';

/**
 * Shared pieces of the owner console. One series colour for every chart, by
 * mode: pavilion green on ivory, antique gold on green-black. Both were run
 * through the data-viz palette validator against the console's card surface
 * (#fbf8f1 light, #121915 dark): lightness band, chroma floor and 3:1 contrast
 * all pass. Each chart is a single series, so there is nothing to tell apart.
 */
const SERIES_FILL = 'fill-[#1f8a5b] dark:fill-[#bf9536]';
const SERIES_BG = 'bg-[#1f8a5b] dark:bg-[#bf9536]';

// ── Formatters ──────────────────────────────────────────────────────────────
const nf = new Intl.NumberFormat('en-IN');
export const num = (v: number) => nf.format(v);

/** ₹ in Indian units, compact past a lakh: ₹14.6 L, ₹65.5 Cr. */
export function inr(v: number, compact = false): string {
  if (compact && Math.abs(v) >= 1e7) return `₹${(v / 1e7).toFixed(v >= 1e9 ? 0 : 1)} Cr`;
  if (compact && Math.abs(v) >= 1e5) return `₹${(v / 1e5).toFixed(1)} L`;
  return `₹${nf.format(Math.round(v))}`;
}

export function pct(part: number, whole: number, digits = 0): string {
  if (!whole) return '—';
  return `${((part / whole) * 100).toFixed(digits)}%`;
}

export function fullDate(iso: string | null): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function dateTime(iso: string | null): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('en-IN', {
    day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit',
  });
}

/** "4m ago", "3h ago", "12d ago", then a date. */
export function ago(iso: string | null): string {
  if (!iso) return '—';
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 86400 * 45) return `${Math.floor(s / 86400)}d ago`;
  return fullDate(iso);
}

function shortDay(day: string): string {
  return new Date(day + 'T00:00:00Z').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' });
}

/** Turns rows into a CSV download — every column, nothing filtered. */
export function downloadCsv<T extends object>(filename: string, items: T[]) {
  if (items.length === 0) return;
  const rows = items as Record<string, unknown>[];
  const cols = Object.keys(rows[0]);
  const cell = (v: unknown) => {
    let s = v === null || v === undefined ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v);
    // Names and emails are typed by users, and a spreadsheet runs a cell that
    // starts like a formula (`=HYPERLINK(…)`). A leading quote keeps it text.
    if (typeof v !== 'number' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csv = [cols.join(','), ...rows.map((r) => cols.map((c) => cell(r[c])).join(','))].join('\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: filename });
  a.click();
  URL.revokeObjectURL(url);
}

// ── Layout ──────────────────────────────────────────────────────────────────
export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p className={cn('text-[10.5px] font-semibold uppercase tracking-[0.2em] text-(--lp-gold)', className)}>
      {children}
    </p>
  );
}

export function Panel({ title, eyebrow, action, children, className }: {
  title?: ReactNode; eyebrow?: string; action?: ReactNode; children: ReactNode; className?: string;
}) {
  return (
    <section className={cn('min-w-0 rounded-2xl border border-border bg-card p-5 shadow-(--lp-shadow)', className)}>
      {(title || eyebrow || action) && (
        <header className="mb-4 flex items-start justify-between gap-3">
          <div className="min-w-0">
            {eyebrow && <Eyebrow className="mb-1">{eyebrow}</Eyebrow>}
            {title && <h3 className="lp-display text-[1.45rem]">{title}</h3>}
          </div>
          {action}
        </header>
      )}
      {children}
    </section>
  );
}

/** label · value · optional context line. Values use proportional figures. */
export function StatTile({ label, value, sub }: { label: string; value: ReactNode; sub?: ReactNode }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-4 shadow-(--lp-shadow)">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1.5 text-[1.75rem] font-semibold leading-none tracking-tight">{value}</p>
      {sub && <p className="mt-2 text-xs text-muted-foreground">{sub}</p>}
    </div>
  );
}

export type MetricRow = { label: string; value: number | string; of?: number; hint?: string };

/**
 * A statement-style list: label, figure, and — when a row is a share of a
 * whole — a thin meter plus the percentage, so proportions read at a glance.
 */
export function MetricList({ rows }: { rows: MetricRow[] }) {
  return (
    <dl className="divide-y divide-border">
      {rows.map((r) => {
        const share = typeof r.value === 'number' && r.of ? r.value / r.of : null;
        return (
          <div key={r.label} className="py-2.5 first:pt-0 last:pb-0">
            <div className="flex items-baseline justify-between gap-3">
              <dt className="text-sm text-foreground/75">
                {r.label}
                {r.hint && <span className="ml-1.5 text-xs text-muted-foreground">{r.hint}</span>}
              </dt>
              <dd className="shrink-0 text-sm font-semibold tabular-nums">
                {typeof r.value === 'number' ? num(r.value) : r.value}
                {share !== null && (
                  <span className="ml-2 inline-block w-10 text-right text-xs font-normal text-muted-foreground">
                    {pct(r.value as number, r.of!)}
                  </span>
                )}
              </dd>
            </div>
            {share !== null && (
              <div className="mt-1.5 h-1 rounded-full bg-foreground/8" aria-hidden>
                <div className={cn('h-full rounded-full', SERIES_BG)} style={{ width: `${Math.min(100, share * 100)}%` }} />
              </div>
            )}
          </div>
        );
      })}
    </dl>
  );
}

/**
 * Horizontal bars for one distribution, one colour, the tail folded into
 * "Other". Pass `fold={false}` when the counts overlap (one person holds many
 * badges) — there a summed "Other" would be meaningless, so it shows a top N.
 */
export function BarList({ items, limit = 7, fold = true }: {
  items: { label: string; count: number }[]; limit?: number; fold?: boolean;
}) {
  const shown = items.length <= limit ? items
    : fold ? [...items.slice(0, limit - 1), { label: 'Other', count: items.slice(limit - 1).reduce((s, i) => s + i.count, 0) }]
    : items.slice(0, limit);
  const max = Math.max(...shown.map((i) => i.count), 1);
  const total = items.reduce((s, i) => s + i.count, 0);
  return (
    <ul className="space-y-2.5">
      {shown.map((i) => (
        <li key={i.label} className="grid grid-cols-[minmax(0,8.5rem)_1fr_auto] items-center gap-3" title={`${i.label}: ${num(i.count)} (${pct(i.count, total, 1)})`}>
          <span className="truncate text-sm text-foreground/75">{i.label}</span>
          <span className="h-2 overflow-hidden rounded-full bg-foreground/8">
            <span className={cn('block h-full rounded-full', SERIES_BG)} style={{ width: `${(i.count / max) * 100}%` }} />
          </span>
          <span className="text-right text-sm tabular-nums text-foreground/70">{num(i.count)}</span>
        </li>
      ))}
    </ul>
  );
}

export function Pill({ children, tone = 'neutral', className }: {
  children: ReactNode; tone?: 'neutral' | 'good' | 'live' | 'muted'; className?: string;
}) {
  return (
    <span className={cn(
      'inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap',
      tone === 'live' ? 'border-(--lp-ball)/30 text-foreground'
        : tone === 'good' ? 'border-(--lp-accent)/30 text-foreground'
        : tone === 'muted' ? 'border-border text-muted-foreground'
        : 'border-border text-foreground/80',
      className,
    )}>
      {tone === 'live' && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-(--lp-ball)" />}
      {tone === 'good' && <span className="h-1.5 w-1.5 rounded-full bg-(--lp-accent)" />}
      {children}
    </span>
  );
}

export function Segmented<T extends string>({ options, value, onChange, className }: {
  options: { value: T; label: string }[]; value: T; onChange: (v: T) => void; className?: string;
}) {
  return (
    <div role="tablist" className={cn('inline-flex rounded-full border border-border bg-foreground/3 p-0.5', className)}>
      {options.map((o) => (
        <button
          key={o.value} role="tab" aria-selected={value === o.value} onClick={() => onChange(o.value)}
          className={cn(
            'rounded-full px-3 py-1 text-xs font-medium whitespace-nowrap transition-colors',
            value === o.value ? 'bg-(--lp-cta) text-(--lp-cta-fg)' : 'text-muted-foreground hover:text-foreground',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Avatar({ src, name, size = 32 }: { src?: string; name: string; size?: number }) {
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('') || '·';
  return src ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={cloudinaryImage(src, { w: size * 2, h: size * 2 })} alt="" width={size} height={size}
      loading="lazy" referrerPolicy="no-referrer"
      className="shrink-0 rounded-full border border-border object-cover" style={{ width: size, height: size }}
    />
  ) : (
    <span
      className="flex shrink-0 items-center justify-center rounded-full border border-border bg-foreground/5 text-[11px] font-semibold text-muted-foreground"
      style={{ width: size, height: size }}
    >
      {initials}
    </span>
  );
}

/** A label/value pair inside a detail drawer. */
export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-1.5 text-sm">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 truncate text-right font-medium tabular-nums">{children}</dd>
    </div>
  );
}

// ── Server-side lists & pagination ──────────────────────────────────────────
// The console never holds a whole table. Each list asks its endpoint for one
// page (`?page&size&q&filter&sort`); the database filters, sorts and counts.
const PAGE_SIZES = [25, 50, 100];

export type Pager = {
  page: number; pages: number; size: number; total: number;
  setPage: (p: number) => void; setSize: (s: number) => void;
};

/** The search box's value, settled for `ms` so typing doesn't fire a request per key. */
export function useDebounced<T>(value: T, ms = 300): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return settled;
}

/**
 * Page number and size for one list. `resetKey` is the search, filter and sort
 * folded into a string; when it changes the list goes back to page 1, adjusted
 * during render (React's sanctioned reset-on-change) rather than in an effect.
 */
export function usePageState(resetKey: string) {
  const [size, setSizeState] = useState(PAGE_SIZES[0]);
  const [page, setPage] = useState(1);
  const [key, setKey] = useState(resetKey);
  if (key !== resetKey) {
    setKey(resetKey);
    setPage(1);
  }
  return { page, size, setPage, setSize: (s: number) => { setSizeState(s); setPage(1); } };
}

/**
 * Fetches one page from a console list endpoint. `loading` is derived — the
 * last response answered a different request — so the effect only sets state
 * once a fetch settles, and a stale response can never overwrite a newer one
 * (its request is aborted). `revision` refetches the same page after an edit.
 */
export function useAdminList<T, F extends string>(
  endpoint: string, params: Record<string, string | number>, revision = 0,
) {
  const url = `${endpoint}?${new URLSearchParams(Object.entries(params).map(([k, v]) => [k, String(v)]))}`;
  const key = `${url}#${revision}`;
  const [state, setState] = useState<{ key: string; data: AdminPage<T, F> | null; failed: boolean } | null>(null);

  useEffect(() => {
    const ctrl = new AbortController();
    fetch(url, { cache: 'no-store', signal: ctrl.signal })
      .then(async (res) => {
        if (res.status === 401) { window.location.assign('/admin/login'); return; }
        if (!res.ok) throw new Error(String(res.status));
        const data = (await res.json()) as AdminPage<T, F>;
        setState({ key, data, failed: false });
      })
      .catch((err: Error) => {
        if (err.name === 'AbortError') return;
        setState((prev) => ({ key, data: prev?.data ?? null, failed: true }));
      });
    return () => ctrl.abort();
  }, [url, key]);

  return { data: state?.data ?? null, loading: state?.key !== key, failed: state?.key === key && state.failed };
}

/** Builds the pager from a server page; clamps a stale page number after rows vanish. */
export function serverPager(
  data: { total: number } | null, page: number, size: number,
  setPage: (p: number) => void, setSize: (s: number) => void,
): Pager {
  const total = data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / size));
  // Called during the owning list's render, so this is a guarded own-state
  // update — e.g. a delete emptied the last page; step back to the new last one.
  if (data && page > pages) setPage(pages);
  return { page: Math.min(page, pages), size, total, pages, setPage, setSize };
}

/** Pulls every row matching the current search and filter, for a CSV download. */
export async function exportList<T>(endpoint: string, params: Record<string, string | number>, filename: string) {
  const qs = new URLSearchParams({ ...Object.fromEntries(Object.entries(params).map(([k, v]) => [k, String(v)])), export: '1' });
  const res = await fetch(`${endpoint}?${qs}`, { cache: 'no-store' });
  if (!res.ok) throw new Error(String(res.status));
  const { rows } = (await res.json()) as { rows: T[] };
  downloadCsv(filename, rows as object[]);
}

export function Pagination({ pager: { page, pages, size, total, setPage, setSize } }: { pager: Pager }) {
  if (total === 0) return null;
  const from = (page - 1) * size + 1;
  const to = Math.min(total, page * size);
  // First, last, and the current page's neighbours; gaps become an ellipsis.
  const nums = [...new Set([1, page - 1, page, page + 1, pages])]
    .filter((n) => n >= 1 && n <= pages)
    .sort((a, b) => a - b);
  const btn = 'inline-flex h-8 min-w-8 items-center justify-center rounded-full px-2.5 text-xs font-medium tabular-nums transition-colors disabled:pointer-events-none disabled:opacity-40';

  return (
    <nav aria-label="Pagination" className="flex flex-col items-center justify-between gap-3 sm:flex-row">
      <p className="text-xs text-muted-foreground">
        <span className="font-medium text-foreground tabular-nums">{num(from)}–{num(to)}</span> of {num(total)}
      </p>
      <div className="flex items-center gap-1">
        <button className={cn(btn, 'border border-border text-muted-foreground hover:text-foreground')} disabled={page === 1} onClick={() => setPage(page - 1)} aria-label="Previous page">
          <ChevronLeft className="h-3.5 w-3.5" />
        </button>
        {nums.map((n, i) => (
          <span key={n} className="flex items-center gap-1">
            {i > 0 && n - nums[i - 1] > 1 && <span className="px-1 text-xs text-muted-foreground">…</span>}
            <button
              onClick={() => setPage(n)} aria-current={n === page ? 'page' : undefined}
              className={cn(btn, n === page ? 'bg-(--lp-cta) text-(--lp-cta-fg)' : 'text-muted-foreground hover:bg-foreground/5 hover:text-foreground')}
            >
              {n}
            </button>
          </span>
        ))}
        <button className={cn(btn, 'border border-border text-muted-foreground hover:text-foreground')} disabled={page === pages} onClick={() => setPage(page + 1)} aria-label="Next page">
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
      <label className="flex items-center gap-2 text-xs text-muted-foreground">
        Rows per page
        <select
          value={size} onChange={(e) => setSize(Number(e.target.value))}
          className="h-8 rounded-full border border-border bg-card px-3 text-xs font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-(--lp-gold)/40"
        >
          {PAGE_SIZES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      </label>
    </nav>
  );
}

// ── Headline figures ────────────────────────────────────────────────────────

/** Sums the last `weeks × 7` daily values into weekly buckets, oldest first. */
export function weeklyTotals(values: number[], weeks = 12): number[] {
  const days = values.slice(-weeks * 7);
  const out: number[] = [];
  for (let i = days.length; i > 0; i -= 7) out.unshift(days.slice(Math.max(0, i - 7), i).reduce((s, v) => s + v, 0));
  return out;
}

/** The last 7 days against the 7 before them. */
export function weekOverWeek(values: number[]): { current: number; previous: number } {
  const sum = (a: number[]) => a.reduce((s, v) => s + v, 0);
  return { current: sum(values.slice(-7)), previous: sum(values.slice(-14, -7)) };
}

/**
 * A 12-week column sparkline: past weeks in the de-emphasis ink, this week in
 * the series colour. Decorative beside its tile's figures, so hidden from
 * assistive tech; the tile's text carries the same numbers.
 */
function Sparkline({ values }: { values: number[] }) {
  const max = Math.max(...values, 1);
  const W = 96, H = 32, GAP = 2;
  const slot = W / values.length;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} aria-hidden className="shrink-0">
      {values.map((v, i) => {
        const h = v === 0 ? 1 : Math.max(2, (v / max) * H);
        const last = i === values.length - 1;
        return (
          <path
            key={i} d={barPath(i * slot, H - h, slot - GAP, h, 2)}
            className={last ? SERIES_FILL : 'fill-foreground/15'}
          />
        );
      })}
    </svg>
  );
}

/**
 * A headline tile: label, figure, and optionally this week against last week
 * plus a 12-week sparkline. The figure keeps proportional digits; the change
 * carries an arrow and words, so its direction never rests on colour alone.
 */
export function KpiTile({ label, value, change, spark, sub, icon: Icon }: {
  label: string; value: ReactNode; sub?: ReactNode; icon?: typeof ChevronLeft;
  change?: { current: number; previous: number; unit: string };
  spark?: number[];
}) {
  const diff = change ? change.current - change.previous : 0;
  const Arrow = diff > 0 ? ArrowUpRight : diff < 0 ? ArrowDownRight : Minus;
  return (
    <div className="flex min-w-0 flex-col justify-between gap-3 rounded-2xl border border-border bg-card p-4 shadow-(--lp-shadow) sm:gap-4 sm:p-5">
      <div className="flex items-center justify-between gap-3">
        <p className="truncate text-xs text-muted-foreground sm:text-sm">{label}</p>
        {Icon && (
          <span className="hidden h-8 w-8 items-center justify-center rounded-full bg-foreground/5 text-(--lp-gold) sm:flex">
            <Icon className="h-4 w-4" />
          </span>
        )}
      </div>
      <div>
        <div className="flex items-end justify-between gap-3">
          <p className="text-[1.6rem] font-semibold leading-none tracking-tight sm:text-[2rem]">{value}</p>
          {spark && <span className="hidden sm:block"><Sparkline values={spark} /></span>}
        </div>
        {change ? (
          <p className="mt-3 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-muted-foreground">
            <span className={cn(
              'inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 font-semibold',
              diff > 0 ? 'bg-(--lp-accent)/12 text-foreground' : diff < 0 ? 'bg-(--lp-ball)/10 text-foreground' : 'bg-foreground/5',
            )}>
              <Arrow className={cn('h-3 w-3', diff > 0 ? 'text-(--lp-accent)' : diff < 0 ? 'text-(--lp-ball)' : '')} />
              {num(change.current)}
            </span>
            <span>{change.unit} this week</span>
            <span aria-hidden className="hidden sm:inline">·</span>
            <span className="hidden sm:inline">{num(change.previous)} the week before</span>
          </p>
        ) : sub ? (
          <p className="mt-3 text-xs text-muted-foreground">{sub}</p>
        ) : null}
      </div>
    </div>
  );
}

// ── Activity chart ──────────────────────────────────────────────────────────
// One series at a time with its own y-scale. Leagues, cards and sales differ
// by an order of magnitude, so the panel switches between them rather than
// sharing an axis — a second y-scale on one chart would make the slopes lie.
function barPath(x: number, y: number, w: number, h: number, r = 3): string {
  const rr = Math.max(0, Math.min(r, w / 2, h));
  return `M${x},${y + h} L${x},${y + rr} Q${x},${y} ${x + rr},${y} L${x + w - rr},${y} Q${x + w},${y} ${x + w},${y + rr} L${x + w},${y + h} Z`;
}

/** Round, readable gridline values for a max: 0 and two steps above it. */
function ticks(max: number): number[] {
  const raw = max / 2;
  const mag = 10 ** Math.floor(Math.log10(Math.max(raw, 1)));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? raw;
  return [0, step, step * 2];
}

export function ActivityChart({ title, points, values, unit, height = 200, summary }: {
  title: string; points: { date: string }[]; values: number[]; unit: string; height?: number;
  /** The chart in words, for values where the default, their sum, means nothing. */
  summary?: string;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 900, H = height, GAP = 2;
  const slot = W / values.length;
  const barW = Math.max(1, Math.min(24, slot - GAP));
  const [, , top] = ticks(Math.max(...values, 1));
  const total = values.reduce((s, v) => s + v, 0);

  return (
    <div>
      <div className="relative">
        {/* Gridlines and their values in HTML, so a stretched viewBox can't distort the text */}
        <div className="pointer-events-none absolute inset-x-0 top-0" style={{ height: H }} aria-hidden>
          {ticks(top).map((t) => (
            <div key={t} className="absolute inset-x-0 flex -translate-y-1/2 items-center gap-2" style={{ top: H - (t / top) * H }}>
              <span className={cn('w-full border-t', t === 0 ? 'border-foreground/15' : 'border-foreground/8')} />
              <span className="w-10 shrink-0 text-right text-[11px] tabular-nums text-muted-foreground">{num(t)}</span>
            </div>
          ))}
        </div>
        <svg
          viewBox={`0 0 ${W} ${H}`} width="100%" height={H} preserveAspectRatio="none"
          role="img" aria-label={summary ?? `${title}: ${num(total)} ${unit} over the last ${values.length} days`}
          className="relative overflow-visible pr-12" onMouseLeave={() => setHover(null)}
        >
          {values.map((v, i) => {
            const h = v === 0 ? 0 : Math.max(3, (v / top) * H);
            const x = i * slot + (slot - barW) / 2;
            return (
              <g key={points[i].date}>
                {h > 0 && (
                  <path d={barPath(x, H - h, barW, h)} className={SERIES_FILL} opacity={hover === null || hover === i ? 1 : 0.35} />
                )}
                <rect x={i * slot} y={0} width={slot} height={H} fill="transparent" onMouseEnter={() => setHover(i)} />
              </g>
            );
          })}
        </svg>
        {hover !== null && (() => {
          const at = ((hover + 0.5) / values.length) * 100;
          const anchor = at < 15 ? 'left-0' : at > 85 ? 'right-12' : '-translate-x-1/2';
          return (
            <div
              className={cn('pointer-events-none absolute top-2 z-10 whitespace-nowrap rounded-lg border border-border bg-popover px-2.5 py-1.5 shadow-lg', anchor)}
              // The bars stop short of the tick gutter, so place against their width
              style={anchor === '-translate-x-1/2' ? { left: `calc((100% - 3rem) * ${at / 100})` } : undefined}
            >
              <p className="text-sm font-semibold tabular-nums">{num(values[hover])} {unit}</p>
              <p className="text-[11px] text-muted-foreground">{shortDay(points[hover].date)}</p>
            </div>
          );
        })()}
      </div>
      <div className="mt-2 flex justify-between pr-12 text-[11px] text-muted-foreground" aria-hidden>
        <span>{shortDay(points[0].date)}</span>
        <span>{shortDay(points[Math.floor(points.length / 2)].date)}</span>
        <span>{shortDay(points[points.length - 1].date)}</span>
      </div>
      {/* The table view: every bar's value without needing to hover. Hidden by a
          wrapper, because a table ignores sr-only's 1px height and its rows
          would stretch the page */}
      <div className="sr-only">
        <table>
          <caption>{title}, per day</caption>
          <thead><tr><th>Day</th><th>{unit}</th></tr></thead>
          <tbody>{values.map((v, i) => <tr key={points[i].date}><td>{shortDay(points[i].date)}</td><td>{v}</td></tr>)}</tbody>
        </table>
      </div>
    </div>
  );
}

// ── Detail drawer ───────────────────────────────────────────────────────────

/**
 * A panel that slides in from the right for one row's details and controls.
 * Its own Base UI dialog root, so it traps focus and closes on Escape. Open
 * one confirm dialog at a time over it: callers close the drawer first.
 */
export function Drawer({ open, onClose, header, footer, children }: {
  open: boolean; onClose: () => void; header: ReactNode; footer?: ReactNode; children: ReactNode;
}) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={(next) => { if (!next) onClose(); }}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Backdrop className="fixed inset-0 z-50 bg-black/25 supports-backdrop-filter:backdrop-blur-[2px] data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0" />
        {/* A bottom sheet on a phone, a side panel from `sm` up */}
        <DialogPrimitive.Popup className="fixed inset-x-0 bottom-0 z-50 flex max-h-[92dvh] w-full flex-col rounded-t-3xl border-t border-border bg-background text-foreground shadow-2xl outline-none duration-200 data-open:animate-in data-open:slide-in-from-bottom data-closed:animate-out data-closed:slide-out-to-bottom sm:inset-y-0 sm:left-auto sm:max-h-none sm:max-w-xl sm:rounded-none sm:border-t-0 sm:border-l sm:data-open:slide-in-from-right sm:data-open:slide-in-from-top-0 sm:data-closed:slide-out-to-right sm:data-closed:slide-out-to-top-0">
          <span aria-hidden className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-foreground/20 sm:hidden" />
          <div className="flex items-start justify-between gap-3 border-b border-border px-4 py-4 sm:px-6 sm:py-5">
            <DialogPrimitive.Title render={<div className="min-w-0 flex-1" />}>{header}</DialogPrimitive.Title>
            <DialogPrimitive.Close
              aria-label="Close details"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border text-muted-foreground hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </DialogPrimitive.Close>
          </div>
          <div className="flex-1 overflow-y-auto overscroll-contain px-4 py-5 sm:px-6">{children}</div>
          {footer && <div className="border-t border-border bg-card px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:px-6 sm:py-4">{footer}</div>}
        </DialogPrimitive.Popup>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
