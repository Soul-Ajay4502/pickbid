'use client';

import { useEffect, useState, type ReactNode } from 'react';
import type { AdminPage, AdminTrendPoint } from '@/lib/types';
import { ChevronLeft, ChevronRight } from 'lucide-react';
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
    const s = v === null || v === undefined ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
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
    <section className={cn('rounded-2xl border border-border bg-card p-5 shadow-(--lp-shadow)', className)}>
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

// ── Growth facet ────────────────────────────────────────────────────────────
// One series per facet with its own y-scale. Leagues, cards and sales differ
// by an order of magnitude, so they are small multiples rather than series
// sharing an axis — a second y-scale on one chart would make the slopes lie.
function barPath(x: number, y: number, w: number, h: number, r = 3): string {
  const rr = Math.max(0, Math.min(r, w / 2, h));
  return `M${x},${y + h} L${x},${y + rr} Q${x},${y} ${x + rr},${y} L${x + w - rr},${y} Q${x + w},${y} ${x + w},${y + rr} L${x + w},${y + h} Z`;
}

export function GrowthFacet({ title, points, values, unit }: {
  title: string; points: AdminTrendPoint[]; values: number[]; unit: string;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 900, H = 96, AXIS = 18, GAP = 2;
  const slot = W / values.length;
  const barW = Math.max(1, slot - GAP);
  const max = Math.max(...values, 1);
  const total = values.reduce((s, v) => s + v, 0);
  const peak = values.indexOf(Math.max(...values));

  return (
    <div>
      <div className="mb-3 flex items-baseline justify-between gap-4">
        <h4 className="text-sm font-medium text-foreground/80">{title}</h4>
        <p className="text-sm text-muted-foreground">
          <span className="text-base font-semibold text-foreground">{num(total)}</span> in {values.length} days
        </p>
      </div>
      <div className="relative">
        <svg
          viewBox={`0 0 ${W} ${H + AXIS}`} width="100%" height={H + AXIS} preserveAspectRatio="none"
          role="img" aria-label={`${title}: ${total} over the last ${values.length} days`}
          className="overflow-visible" onMouseLeave={() => setHover(null)}
        >
          <line x1={0} y1={H} x2={W} y2={H} stroke="currentColor" strokeWidth={1} className="text-foreground/15" vectorEffect="non-scaling-stroke" />
          {values.map((v, i) => {
            const h = v === 0 ? 0 : Math.max(3, (v / max) * (H - 14));
            const x = i * slot;
            return (
              <g key={points[i].date}>
                {h > 0 && (
                  <path d={barPath(x, H - h, barW, h)} className={SERIES_FILL} opacity={hover === null || hover === i ? 1 : 0.35} />
                )}
                <rect x={x} y={0} width={slot} height={H + AXIS} fill="transparent" onMouseEnter={() => setHover(i)} />
              </g>
            );
          })}
        </svg>
        {/* Axis text in HTML so a stretched viewBox can't distort it */}
        <div className="pointer-events-none -mt-3.5 flex justify-between text-[11px] text-muted-foreground">
          <span>{shortDay(points[0].date)}</span>
          <span>{shortDay(points[points.length - 1].date)}</span>
        </div>
        {total > 0 && (
          <span
            className="pointer-events-none absolute -top-1 -translate-x-1/2 text-[11px] font-semibold text-foreground/60"
            style={{ left: `${Math.min(97, Math.max(3, ((peak + 0.5) / values.length) * 100))}%` }}
          >
            {max}
          </span>
        )}
        {hover !== null && (() => {
          const at = ((hover + 0.5) / values.length) * 100;
          const anchor = at < 15 ? 'left-0' : at > 85 ? 'right-0' : '-translate-x-1/2';
          return (
            <div
              className={cn('pointer-events-none absolute top-3 z-10 whitespace-nowrap rounded-lg border border-border bg-popover px-2.5 py-1.5 shadow-lg', anchor)}
              style={anchor === '-translate-x-1/2' ? { left: `${at}%` } : undefined}
            >
              <p className="text-[11px] text-muted-foreground">{shortDay(points[hover].date)}</p>
              <p className="text-sm font-semibold tabular-nums">{values[hover]} {unit}</p>
            </div>
          );
        })()}
      </div>
    </div>
  );
}
