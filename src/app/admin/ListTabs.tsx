'use client';

import { useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import {
  Search, Download, ChevronRight, Globe, Lock, DoorOpen, DoorClosed, Award, RadioTower,
  RotateCcw, Trash2, ExternalLink, MessageCircle,
} from 'lucide-react';
import type {
  AdminLeagueRow, AdminUserRow, AdminActivityRow, AdminLeagueFilter, AdminLeagueSort,
  AdminUserFilter, AdminUserSort, AdminActivityFilter, AdminUserActivityRow, AdminUserActivityFilter,
} from '@/lib/types';
import { ADMIN_LEAGUE_FILTERS, ADMIN_USER_FILTERS } from '@/lib/types';
import { activityText } from '@/lib/activity';
import { CARD_TEMPLATES } from '@/lib/templates';
import { cn } from '@/lib/utils';
import {
  Avatar, Drawer, Field, Pagination, Pill, Segmented, type PillTone, ago, dateTime, exportList, fullDate, inr, num, pct,
  serverPager, useAdminList, useDebounced, usePageState,
} from './ui';
import EngagementPanel from './EngagementPanel';

// ── Shared toolbar & table chrome ───────────────────────────────────────────
function Toolbar({ query, onQuery, placeholder, filters, sort, onExport, shown, total }: {
  query: string; onQuery: (q: string) => void; placeholder: string;
  filters: ReactNode; sort?: ReactNode; onExport?: () => void; shown: number; total: number;
}) {
  return (
    <div className="space-y-3 border-b border-border p-4">
      {/* With a sort menu the controls take their own row on a phone; without one, CSV sits beside the search */}
      <div className={cn('flex gap-2', sort ? 'flex-col sm:flex-row' : 'flex-row')}>
        <label className="relative min-w-0 flex-1">
          <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            value={query} onChange={(e) => onQuery(e.target.value)} placeholder={placeholder}
            className="h-10 w-full rounded-lg border border-border bg-background pl-10 pr-4 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-(--lp-gold)/40"
          />
        </label>
        <div className="flex gap-2 [&>select]:min-w-0 [&>select]:flex-1 sm:[&>select]:flex-none">
          {sort}
          {onExport && (
            <button
              onClick={onExport}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-border bg-background px-4 text-xs font-medium text-muted-foreground hover:text-foreground"
            >
              <Download className="h-3.5 w-3.5" /> CSV
            </button>
          )}
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="-mx-4 max-w-[calc(100%+2rem)] overflow-x-auto px-4 sm:mx-0 sm:max-w-full sm:px-0 [scrollbar-width:none]">{filters}</div>
        <p className="text-xs text-muted-foreground">
          {shown === total ? `${num(total)} in all` : `${num(shown)} of ${num(total)} match`}
        </p>
      </div>
    </div>
  );
}

/** One list's frame: toolbar, table and pagination in a single card. */
function ListCard({ toolbar, table, pager }: { toolbar: ReactNode; table: ReactNode; pager: ReactNode }) {
  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card shadow-(--lp-shadow)">
      {toolbar}
      {table}
      <div className="border-t border-border p-4 empty:hidden">{pager}</div>
    </div>
  );
}

/** A table row that opens its drawer by click, Enter or Space. */
function rowProps(onOpen: () => void) {
  return {
    tabIndex: 0,
    onClick: onOpen,
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpen(); }
    },
    className: 'cursor-pointer border-b border-border transition-colors last:border-0 hover:bg-foreground/3 focus-visible:bg-foreground/4 focus-visible:outline-none',
  };
}

/**
 * The row a drawer shows: the fresh copy from the current page when it is
 * there (so a toggle shows its new state), the snapshot while a reload is in
 * flight, and nothing once a settled page no longer has it (deleted, or
 * filtered out by the change).
 */
export function useOpenRow<T extends { id: string }>(rows: T[], loading: boolean) {
  const [snapshot, setSnapshot] = useState<T | null>(null);
  const fresh = snapshot ? rows.find((r) => r.id === snapshot.id) : undefined;
  const row = fresh ?? (loading ? snapshot : null);
  return { row, open: (r: T) => setSnapshot(r), close: () => setSnapshot(null) };
}

function SortSelect<T extends string>({ value, onChange, options }: {
  value: T; onChange: (v: T) => void; options: { value: T; label: string }[];
}) {
  return (
    <select
      value={value} onChange={(e) => onChange(e.target.value as T)} aria-label="Sort"
      className="h-10 rounded-lg border border-border bg-background px-4 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-(--lp-gold)/40"
    >
      {options.map((o) => <option key={o.value} value={o.value}>Sort: {o.label}</option>)}
    </select>
  );
}

const TH = 'px-3 py-2.5 text-left text-xs font-medium text-muted-foreground';
const TD = 'px-3 py-3 align-middle';

/**
 * A list's body: the table from `lg` up, and below it `cards` — the same
 * rows as tappable cards, because a phone can't show a table's columns.
 */
function TableShell({ minWidth, head, children, cards, rows, loading, failed }: {
  minWidth: number; head: ReactNode; children: ReactNode; cards: ReactNode; rows: number; loading: boolean; failed: boolean;
}) {
  const note = failed ? 'Couldn’t load this page. Try Refresh.' : loading && rows === 0 ? 'Loading…' : rows === 0 ? 'Nothing matches.' : null;
  return (
    <>
    <div className="lg:hidden" aria-busy={loading}>
      <ul className={cn('divide-y divide-border transition-opacity', loading && rows > 0 && 'opacity-50')}>{cards}</ul>
      {note && <p className={cn('px-4 py-10 text-center text-sm text-muted-foreground', loading && 'animate-pulse')}>{note}</p>}
    </div>
    <div className="hidden overflow-x-auto lg:block">
      <table className="w-full text-sm" style={{ minWidth }} aria-busy={loading}>
        <thead className="border-b border-border bg-muted/60">{head}</thead>
        {/* The previous page stays readable, dimmed, while the next one loads */}
        <tbody className={cn('transition-opacity', loading && rows > 0 && 'opacity-50')}>
          {children}
          {note && <tr><td colSpan={20} className={cn('px-4 py-10 text-center text-muted-foreground', loading && 'animate-pulse')}>{note}</td></tr>}
        </tbody>
      </table>
    </div>
    </>
  );
}

/** One phone card: a whole-width button that opens the row's details. */
function CardRow({ onOpen, label, children }: { onOpen: () => void; label: string; children: ReactNode }) {
  return (
    <li>
      <button onClick={onOpen} aria-label={label} className="flex w-full items-start gap-3 px-4 py-3.5 text-left active:bg-foreground/5">
        {children}
        <ChevronRight className="mt-2.5 h-4 w-4 shrink-0 text-muted-foreground" />
      </button>
    </li>
  );
}

/** "value label" pairs under a card's title — the figures a table would put in columns. */
function Facts({ items }: { items: (ReactNode | false | null)[] }) {
  return (
    <p className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
      {items.filter(Boolean).map((item, i) => <span key={i}>{item}</span>)}
    </p>
  );
}
const strong = (v: ReactNode) => <b className="font-semibold text-foreground tabular-nums">{v}</b>;

/**
 * Search, filter, sort and page for one console list, all answered by the
 * server. The search is debounced; any change of search, filter or sort goes
 * back to page 1. `revision` refetches the current page after an edit.
 */
function useConsoleList<T, F extends string, S extends string>(
  endpoint: string, initial: { filter: F; sort: S; query?: string }, revision = 0,
) {
  const [query, setQuery] = useState(initial.query ?? '');
  const [filter, setFilter] = useState<F>(initial.filter);
  const [sort, setSort] = useState<S>(initial.sort);
  const q = useDebounced(query.trim());
  const { page, size, setPage, setSize } = usePageState(`${q}|${filter}|${sort}`);
  const { data, loading, failed } = useAdminList<T, F>(endpoint, { q, filter, sort, page, size }, revision);
  const pager = serverPager(data, page, size, setPage, setSize);
  const exportCsv = (filename: string) =>
    exportList<T>(endpoint, { q, filter, sort }, filename).catch(() => toast.error('Export failed'));
  return {
    query, setQuery, filter, setFilter, sort, setSort, pager, exportCsv, loading, failed,
    rows: data?.rows ?? [], matching: data?.total ?? 0, counts: data?.counts,
  };
}

/** A filter chip's label with its server-side count, once the first page has arrived. */
const chip = (label: string, count: number | undefined) => (count === undefined ? label : `${label} ${num(count)}`);

function DetailGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <p className="mb-1.5 text-xs font-semibold text-muted-foreground">{title}</p>
      <dl className="divide-y divide-border">{children}</dl>
    </div>
  );
}

const yes = (v: boolean) => (v ? 'Yes' : 'No');
const orDash = (v: string | number | null | undefined) => (v === null || v === undefined || v === '' ? '—' : v);

// ── Leagues ─────────────────────────────────────────────────────────────────
export type LeagueAction =
  | { kind: 'patch'; body: Record<string, unknown>; message: string }
  | { kind: 'reset' | 'clear-live' | 'delete' };

function ControlButton({ on, onLabel, offLabel, icon: Icon, onClick, busy }: {
  on: boolean; onLabel: string; offLabel: string; icon: typeof Globe; onClick: () => void; busy: boolean;
}) {
  return (
    <button
      onClick={onClick} disabled={busy}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors disabled:opacity-50',
        on ? 'border-(--lp-accent)/35 bg-(--lp-accent)/10 text-foreground' : 'border-border text-muted-foreground hover:text-foreground',
      )}
    >
      <Icon className="h-3.5 w-3.5" />{on ? onLabel : offLabel}
    </button>
  );
}

/**
 * Where a league is in its season, as one label: what's happening now first,
 * then how far it got. The overview's recent list and the Leagues table share it.
 */
export function leagueStage(l: AdminLeagueRow): { label: string; tone: PillTone } {
  if (l.live) return { label: 'Auction live', tone: 'live' };
  if (l.liveMatches > 0) return { label: 'Match live', tone: 'live' };
  if (l.matchesPlayed > 0) return { label: 'Playing matches', tone: 'good' };
  if (l.soldCount > 0) return { label: 'Auctioned', tone: 'good' };
  if (l.playerCount === 0) return { label: 'No cards yet', tone: 'warn' };
  if (!l.registrationClosed) return { label: 'Registering', tone: 'neutral' };
  return { label: 'Registration closed', tone: 'muted' };
}

export function StagePill({ league }: { league: AdminLeagueRow }) {
  const { label, tone } = leagueStage(league);
  return <Pill tone={tone}>{label}</Pill>;
}

/** A list opened from elsewhere in the console (search, a dashboard link) starts filtered. */
export type ListPreset = { query?: string; filter?: string };

/** The preset's filter when the list knows it, else 'all' (every list's first filter). */
function presetFilter<F extends string>(filters: readonly F[], preset?: ListPreset): F {
  return filters.find((f) => f === preset?.filter) ?? filters[0];
}

export function LeaguesTab({ busyId, onAction, revision, preset }: {
  busyId: string; onAction: (league: AdminLeagueRow, action: LeagueAction) => void; revision: number;
  preset?: ListPreset;
}) {
  const list = useConsoleList<AdminLeagueRow, AdminLeagueFilter, AdminLeagueSort>(
    '/api/admin/leagues', { filter: presetFilter(ADMIN_LEAGUE_FILTERS, preset), sort: 'newest', query: preset?.query }, revision,
  );
  const { rows: slice, pager, counts } = list;
  const drawer = useOpenRow(slice, list.loading);
  const opened = drawer.row;

  return (
    <>
    <ListCard pager={<Pagination pager={pager} />} toolbar={
      <Toolbar
        query={list.query} onQuery={list.setQuery} placeholder="Search league, organizer, email, slug, join code or venue…"
        shown={list.matching} total={counts?.all ?? list.matching}
        onExport={() => list.exportCsv('pickbid-leagues.csv')}
        sort={<SortSelect value={list.sort} onChange={list.setSort} options={[
          { value: 'newest', label: 'Newest' }, { value: 'activity', label: 'Recent activity' },
          { value: 'cards', label: 'Most cards' }, { value: 'value', label: 'Auction value' }, { value: 'name', label: 'Name' },
        ]} />}
        filters={<Segmented value={list.filter} onChange={list.setFilter} options={([
          ['all', 'All'], ['live', 'Live'], ['public', 'Public'], ['private', 'Private'], ['open', 'Registration open'],
          ['auctioned', 'Auctioned'], ['matches', 'Has matches'], ['empty', 'No cards'],
        ] as [AdminLeagueFilter, string][]).map(([value, label]) => ({ value, label: chip(label, counts?.[value]) }))} />}
      />
    } table={
      <TableShell minWidth={980} rows={slice.length} loading={list.loading} failed={list.failed} cards={slice.map((l) => (
        <CardRow key={l.id} onOpen={() => drawer.open(l)} label={`${l.name}: open details`}>
          <Avatar src={l.logoUrl} name={l.name} size={40} />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <p className="truncate font-semibold">{l.name}</p>
              {(l.live || l.liveMatches > 0) && <Pill tone="live">Live</Pill>}
            </div>
            <p className="truncate text-xs text-muted-foreground">{l.creatorName}{l.season ? ` · ${l.season}` : ''}</p>
            <Facts items={[
              <>{strong(num(l.playerCount))}/{num(l.totalPlayers)} cards</>,
              <>{strong(l.teamCount)} teams</>,
              l.auctionValue > 0 && strong(inr(l.auctionValue, true)),
              l.matchCount > 0 && <>{strong(l.matchesPlayed)}/{l.matchCount} played</>,
              <>{l.isPublic ? 'Public' : 'Private'}{l.registrationClosed ? ' · closed' : ''}</>,
              l.lastActivityAt && ago(l.lastActivityAt),
            ]} />
          </div>
        </CardRow>
      ))} head={
        <tr>
          <th className={cn(TH, 'pl-5')}>League</th>
          <th className={TH}>Status</th>
          <th className={cn(TH, 'text-right')}>Cards</th>
          <th className={cn(TH, 'text-right')}>Teams</th>
          <th className={cn(TH, 'text-right')}>Sold</th>
          <th className={cn(TH, 'text-right')}>Auction value</th>
          <th className={cn(TH, 'text-right')}>Matches</th>
          <th className={TH}>Last activity</th>
          <th className={TH}><span className="sr-only">Details</span></th>
        </tr>
      }>
        {slice.map((l) => (
              <tr key={l.id} {...rowProps(() => drawer.open(l))} aria-label={`${l.name}: open details`}>
                <td className={cn(TD, 'pl-5')}>
                  <div className="flex items-center gap-3">
                    <Avatar src={l.logoUrl} name={l.name} size={34} />
                    <div className="min-w-0">
                      <p className="truncate font-semibold">{l.name}{l.season && <span className="ml-1.5 text-xs font-normal text-muted-foreground">{l.season}</span>}</p>
                      <p className="truncate text-xs text-muted-foreground">{l.creatorName} · {l.creatorEmail}</p>
                    </div>
                  </div>
                </td>
                <td className={TD}>
                  <div className="flex flex-wrap gap-1">
                    <StagePill league={l} />
                    <Pill tone="muted">{l.isPublic ? 'Public' : 'Private'}</Pill>
                  </div>
                </td>
                <td className={cn(TD, 'text-right tabular-nums')}>
                  {num(l.playerCount)}<span className="text-muted-foreground">/{num(l.totalPlayers)}</span>
                  <span className="ml-auto mt-1.5 block h-1 w-16 rounded-full bg-foreground/8" aria-hidden>
                    <span className="block h-full rounded-full bg-[#1f8a5b] dark:bg-[#3fb27f]" style={{ width: `${l.totalPlayers ? Math.min(100, (l.playerCount / l.totalPlayers) * 100) : 0}%` }} />
                  </span>
                </td>
                <td className={cn(TD, 'text-right tabular-nums text-foreground/75')}>{l.teamCount}</td>
                <td className={cn(TD, 'text-right tabular-nums text-foreground/75')}>{l.soldCount || '—'}</td>
                <td className={cn(TD, 'text-right tabular-nums')}>{l.auctionValue > 0 ? inr(l.auctionValue) : <span className="text-muted-foreground">—</span>}</td>
                <td className={cn(TD, 'text-right tabular-nums text-foreground/75')}>
                  {l.matchCount ? <>{l.matchesPlayed}<span className="text-muted-foreground">/{l.matchCount}</span></> : '—'}
                </td>
                <td className={cn(TD, 'whitespace-nowrap text-xs text-muted-foreground')} title={dateTime(l.lastActivityAt)}>{ago(l.lastActivityAt)}</td>
                <td className={cn(TD, 'pr-4')}>
                  <ChevronRight className="h-4 w-4 text-muted-foreground" />
                </td>
              </tr>
        ))}
      </TableShell>
    } />

    {opened && (
      <LeagueDrawer
        league={opened} busy={busyId === opened.id} onClose={drawer.close}
        onAction={(a) => {
          // A confirm dialog is its own modal; close the drawer before it opens
          if (a.kind !== 'patch') drawer.close();
          onAction(opened, a);
        }}
      />
    )}
    </>
  );
}

/** Four figures across the top of a drawer, before the full detail. */
function QuickStats({ items }: { items: [string, ReactNode][] }) {
  return (
    <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-border bg-border sm:grid-cols-4">
      {items.map(([label, value]) => (
        <div key={label} className="bg-card px-3 py-3">
          <dt className="text-[11px] text-muted-foreground">{label}</dt>
          <dd className="mt-1 text-lg font-semibold leading-none">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function LeagueDrawer({ league: l, busy, onAction, onClose }: {
  league: AdminLeagueRow; busy: boolean; onAction: (a: LeagueAction) => void; onClose: () => void;
}) {
  const template = CARD_TEMPLATES.find((t) => t.id === l.templateId)?.name ?? l.templateId;
  const links: [string, string][] = [
    ['Open league', `/leagues/${l.id}`],
    ['Players', `/leagues/${l.id}/players`],
    ['Teams', `/leagues/${l.id}/teams`],
    ['Matches', `/leagues/${l.id}/matches`],
    ['Documents', `/leagues/${l.id}/identity`],
    ['Ledger', `/leagues/${l.id}/ledger`],
    ['Watch board', `/leagues/${l.id}/watch`],
    ...(l.isPublic && l.slug ? [['Tournament hub', `/tournaments/${l.slug}`] as [string, string]] : []),
  ];

  return (
    <Drawer
      open onClose={onClose}
      header={
        <div className="flex items-center gap-3">
          <Avatar src={l.logoUrl} name={l.name} size={44} />
          <div className="min-w-0">
            <p className="truncate text-lg font-semibold">{l.name}</p>
            <p className="truncate text-xs text-muted-foreground">{l.creatorName} · {l.creatorEmail}</p>
            <div className="mt-2 flex flex-wrap gap-1">
              {(l.live || l.liveMatches > 0) && <Pill tone="live">Live</Pill>}
              <Pill tone={l.isPublic ? 'good' : 'muted'}>{l.isPublic ? 'Public' : 'Private'}</Pill>
              <Pill tone="muted">{l.registrationClosed ? 'Registration closed' : 'Registration open'}</Pill>
              {l.season && <Pill tone="muted">{l.season}</Pill>}
            </div>
          </div>
        </div>
      }
      footer={
        <div className="flex flex-wrap gap-1.5">
          <ControlButton
            on={l.isPublic} onLabel="Public" offLabel="Private" icon={l.isPublic ? Globe : Lock} busy={busy}
            onClick={() => onAction({ kind: 'patch', body: { isPublic: !l.isPublic }, message: l.isPublic ? 'League set to private' : 'League published' })}
          />
          <ControlButton
            on={!l.registrationClosed} onLabel="Registration open" offLabel="Registration closed" icon={l.registrationClosed ? DoorClosed : DoorOpen} busy={busy}
            onClick={() => onAction({ kind: 'patch', body: { registrationClosed: !l.registrationClosed }, message: l.registrationClosed ? 'Registration reopened' : 'Registration closed' })}
          />
          <ControlButton
            on={Boolean(l.certificatesReleasedAt)} onLabel="Certificates live" offLabel="Certificates held" icon={Award} busy={busy}
            onClick={() => onAction({ kind: 'patch', body: { certificatesReleased: !l.certificatesReleasedAt }, message: l.certificatesReleasedAt ? 'Certificates withdrawn' : 'Certificates released' })}
          />
          {l.hasLiveAuction && (
            <button onClick={() => onAction({ kind: 'clear-live' })} disabled={busy}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground disabled:opacity-50">
              <RadioTower className="h-3.5 w-3.5" />Clear live board
            </button>
          )}
          {(l.soldCount > 0 || l.unsoldCount > 0) && (
            <button onClick={() => onAction({ kind: 'reset' })} disabled={busy}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground disabled:opacity-50">
              <RotateCcw className="h-3.5 w-3.5" />Reset auction
            </button>
          )}
          <button onClick={() => onAction({ kind: 'delete' })} disabled={busy}
            className="ml-auto inline-flex items-center gap-1.5 rounded-lg border border-destructive/30 px-3 py-1.5 text-xs font-medium text-destructive hover:bg-destructive/10 disabled:opacity-50">
            <Trash2 className="h-3.5 w-3.5" />Delete
          </button>
        </div>
      }
    >
    <div className="space-y-6">
      <QuickStats items={[
        ['Cards', <>{num(l.playerCount)}<span className="text-sm font-normal text-muted-foreground">/{num(l.totalPlayers)}</span></>],
        ['Teams', num(l.teamCount)],
        ['Sold', num(l.soldCount)],
        ['Auction value', l.auctionValue ? inr(l.auctionValue, true) : '—'],
      ]} />

      <div className="flex flex-wrap gap-1.5">
        {links.map(([label, href]) => (
          <a
            key={href} href={href} target="_blank" rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-lg border border-border px-3 py-1.5 text-xs text-muted-foreground hover:bg-foreground/5 hover:text-foreground"
          >
            {label} <ExternalLink className="h-3 w-3" />
          </a>
        ))}
      </div>

      <div className="grid gap-6 sm:grid-cols-2">
        <DetailGroup title="Setup">
          <Field label="Conducted by">{orDash(l.conductedBy)}</Field>
          <Field label="Short name">{orDash(l.shortName)}</Field>
          <Field label="Venue">{orDash(l.venue)}</Field>
          <Field label="Dates">{l.startDate ? `${fullDate(l.startDate)} – ${fullDate(l.endDate)}` : '—'}</Field>
          <Field label="Auction at">{dateTime(l.auctionAt)}</Field>
          <Field label="Format">{l.overs ? `${l.overs} overs` : '—'}{l.ballType ? ` · ${l.ballType}` : ''}</Field>
          <Field label="Card template">{template}</Field>
          <Field label="Join code">{orDash(l.joinCode)}</Field>
          <Field label="Hub slug">{orDash(l.slug)}</Field>
          <Field label="Created">{dateTime(l.createdAt)}</Field>
        </DetailGroup>

        <DetailGroup title="Registration">
          <Field label="Cards / target">{num(l.playerCount)} / {num(l.totalPlayers)}</Field>
          <Field label="Linked to accounts">{num(l.linkedCount)} <span className="text-muted-foreground">({pct(l.linkedCount, l.playerCount)})</span></Field>
          <Field label="Registration">{l.registrationClosed ? 'Closed' : 'Open'}</Field>
          <Field label="ID proof required">{yes(l.idProofRequired)}</Field>
          <Field label="Receipt required">{yes(l.paymentProofRequired)}</Field>
          <Field label="Receipts uploaded">{num(l.receiptCount)}</Field>
          <Field label="Fees received">{num(l.paidCount)}</Field>
          <Field label="Roster visible to players">{yes(l.rosterVisibleToPlayers)}</Field>
          <Field label="Players can delete cards">{yes(l.playersCanDeleteCards)}</Field>
          <Field label="Certificates">{l.certificatesReleasedAt ? fullDate(l.certificatesReleasedAt) : 'Held'}</Field>
        </DetailGroup>

        <DetailGroup title="Auction">
          <Field label="Teams">{l.teamCount}</Field>
          <Field label="Total purse">{inr(l.totalPurse)}</Field>
          <Field label="Spent">{inr(l.auctionValue)} <span className="text-muted-foreground">({pct(l.auctionValue, l.totalPurse, 1)})</span></Field>
          <Field label="Highest sale">{l.topSale ? inr(l.topSale) : '—'}</Field>
          <Field label="Sold · unsold · icons">{l.soldCount} · {l.unsoldCount} · {l.iconCount}</Field>
          <Field label="Base price">{l.basePrice === null ? 'Rule off' : inr(l.basePrice)}</Field>
          <Field label="Squad size">{l.minSquadSize || l.maxSquadSize ? `${orDash(l.minSquadSize)}–${orDash(l.maxSquadSize)}` : 'Per team'}</Field>
          <Field label="Log entries">{num(l.changeCount)}</Field>
          <Field label="Live board">{l.live ? `${l.live.phase} · round ${l.live.round} · ${l.live.sold}/${l.live.total}` : l.hasLiveAuction ? 'Idle' : 'Never broadcast'}</Field>
        </DetailGroup>

        <DetailGroup title="Matches & people">
          <Field label="Fixtures">{l.matchCount}</Field>
          <Field label="Played">{l.matchesPlayed}</Field>
          <Field label="Knockouts">{l.knockoutCount}</Field>
          <Field label="Scored ball by ball">{l.scorecardCount}{l.liveMatches ? ` · ${l.liveMatches} live` : ''}</Field>
          <Field label="Co-organizers">{l.coOrganizerCount}</Field>
          <Field label="Team officials">{l.officialCount}</Field>
          <Field label="Sponsors">{l.sponsorCount}</Field>
          <Field label="Ledger">{l.ledger === 'none' ? 'Not started' : l.ledger === 'draft' ? 'Draft' : 'Published'}</Field>
          <Field label="Last activity">{dateTime(l.lastActivityAt)}</Field>
        </DetailGroup>
      </div>
    </div>
    </Drawer>
  );
}

// ── Users ───────────────────────────────────────────────────────────────────
export function UsersTab({ onMessage, preset }: { onMessage: (userId: string) => void; preset?: ListPreset }) {
  const list = useConsoleList<AdminUserRow, AdminUserFilter, AdminUserSort>(
    '/api/admin/users', { filter: presetFilter(ADMIN_USER_FILTERS, preset), sort: 'recent', query: preset?.query },
  );
  const { rows: slice, pager, counts } = list;
  const drawer = useOpenRow(slice, list.loading);
  const opened = drawer.row;

  return (
    <>
    <ListCard pager={<Pagination pager={pager} />} toolbar={
      <Toolbar
        query={list.query} onQuery={list.setQuery} placeholder="Search name, email, phone or role…"
        shown={list.matching} total={counts?.all ?? list.matching}
        onExport={() => list.exportCsv('pickbid-users.csv')}
        sort={<SortSelect value={list.sort} onChange={list.setSort} options={[
          { value: 'recent', label: 'Last sign-in' }, { value: 'cards', label: 'Most cards' },
          { value: 'earned', label: 'Most earned' }, { value: 'leagues', label: 'Leagues created' },
          { value: 'badges', label: 'Badges' }, { value: 'name', label: 'Name' },
        ]} />}
        filters={<Segmented value={list.filter} onChange={list.setFilter} options={([
          ['all', 'All'], ['organizers', 'Organizers'], ['co', 'Co-organizers'], ['players', 'Players'], ['sold', 'Sold at auction'],
          ['idProof', 'ID on file'], ['incomplete', 'Profile incomplete'], ['streak', 'Streak alive'],
        ] as [AdminUserFilter, string][]).map(([value, label]) => ({ value, label: chip(label, counts?.[value]) }))} />}
      />
    } table={
      <TableShell minWidth={960} rows={slice.length} loading={list.loading} failed={list.failed} cards={slice.map((u) => (
        <CardRow key={u.id} onOpen={() => drawer.open(u)} label={`${u.name || u.email}: open details`}>
          <Avatar src={u.photo} name={u.name || u.email} size={40} />
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold">{u.name || '—'}</p>
            <p className="truncate text-xs text-muted-foreground">{u.email}</p>
            <Facts items={[
              u.leaguesCreated > 0 && <>{strong(u.leaguesCreated)} leagues</>,
              u.playerCards > 0 && <>{strong(u.playerCards)} cards</>,
              u.timesSold > 0 && <>sold {strong(u.timesSold)}× · {inr(u.totalEarned, true)}</>,
              !u.profileCompleted && 'Profile incomplete',
              ago(u.updatedAt),
            ]} />
          </div>
        </CardRow>
      ))} head={
        <tr>
          <th className={cn(TH, 'pl-5')}>Account</th>
          <th className={TH}>Plays as</th>
          <th className={cn(TH, 'text-right')}>Leagues created</th>
          <th className={cn(TH, 'text-right')}>Cards</th>
          <th className={cn(TH, 'text-right')}>Sold · earned</th>
          <th className={cn(TH, 'text-right')}>Badges</th>
          <th className={cn(TH, 'text-right')}>Streak</th>
          <th className={TH}>Last sign-in</th>
          <th className={TH}><span className="sr-only">Details</span></th>
        </tr>
      }>
        {slice.map((u) => (
              <tr key={u.id} {...rowProps(() => drawer.open(u))} aria-label={`${u.name || u.email}: open details`}>
                <td className={cn(TD, 'pl-5')}>
                  <div className="flex items-center gap-3">
                    <Avatar src={u.photo} name={u.name || u.email} size={34} />
                    <div className="min-w-0">
                      <p className="truncate font-semibold">{u.name || '—'}</p>
                      <p className="truncate text-xs text-muted-foreground">{u.email}</p>
                    </div>
                  </div>
                </td>
                <td className={cn(TD, 'text-xs text-foreground/75')}>
                  {u.profileCompleted ? u.role : <Pill tone="muted">Profile incomplete</Pill>}
                </td>
                <td className={cn(TD, 'text-right tabular-nums text-foreground/75')}>{u.leaguesCreated || '—'}</td>
                <td className={cn(TD, 'text-right tabular-nums')}>
                  {u.playerCards ? <>{u.playerCards}<span className="text-xs text-muted-foreground"> in {u.leaguesJoined}</span></> : '—'}
                </td>
                <td className={cn(TD, 'text-right tabular-nums')}>
                  {u.timesSold ? <>{u.timesSold}<span className="text-muted-foreground"> · </span>{inr(u.totalEarned)}</> : <span className="text-muted-foreground">—</span>}
                </td>
                <td className={cn(TD, 'text-right tabular-nums text-foreground/75')}>{u.badges || '—'}</td>
                <td className={cn(TD, 'text-right tabular-nums text-foreground/75')}>{u.currentStreak ? `${u.currentStreak} wk` : '—'}</td>
                <td className={cn(TD, 'whitespace-nowrap text-xs text-muted-foreground')} title={dateTime(u.updatedAt)}>{ago(u.updatedAt)}</td>
                <td className={cn(TD, 'pr-4')}>
                  <ChevronRight className="h-4 w-4 text-muted-foreground" />
                </td>
              </tr>
        ))}
      </TableShell>
    } />

    {opened && (
      <Drawer
        open onClose={drawer.close}
        header={
          <div className="flex items-center gap-3">
            <Avatar src={opened.photo} name={opened.name || opened.email} size={44} />
            <div className="min-w-0">
              <p className="truncate text-lg font-semibold">{opened.name || '—'}</p>
              <p className="truncate text-xs text-muted-foreground">{opened.email}</p>
              <div className="mt-2 flex flex-wrap gap-1">
                {opened.leaguesCreated > 0 && <Pill tone="good">Organizer</Pill>}
                {opened.coOrganizing > 0 && <Pill>Co-organizer</Pill>}
                {opened.playerCards > 0 && <Pill>Player</Pill>}
                {!opened.profileCompleted && <Pill tone="muted">Profile incomplete</Pill>}
              </div>
            </div>
          </div>
        }
        footer={
          <button
            onClick={() => { drawer.close(); onMessage(opened.id); }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-(--lp-cta) px-4 py-2 text-xs font-semibold text-(--lp-cta-fg)"
          >
            <MessageCircle className="h-3.5 w-3.5" />Message as Pickbid Support
          </button>
        }
      >
        <div className="space-y-6">
          <QuickStats items={[
            ['Leagues created', num(opened.leaguesCreated)],
            ['Cards', num(opened.playerCards)],
            ['Times sold', num(opened.timesSold)],
            ['Earned', opened.totalEarned ? inr(opened.totalEarned, true) : '—'],
          ]} />
          <div className="grid gap-6 sm:grid-cols-2">
            <DetailGroup title="Profile">
              <Field label="Phone">{orDash(opened.contactNumber)}</Field>
              <Field label="Role">{orDash(opened.role)}{opened.isWicketKeeper ? ' · keeper' : ''}</Field>
              <Field label="Batting">{orDash(opened.battingType)}</Field>
              <Field label="Bowling">{orDash(opened.bowlingType)}</Field>
              <Field label="ID proof">{opened.idProofType ? `${opened.idProofType} on file` : 'None'}</Field>
              <Field label="Profile complete">{yes(opened.profileCompleted)}</Field>
            </DetailGroup>
            <DetailGroup title="Across leagues">
              <Field label="Leagues created">{opened.leaguesCreated}</Field>
              <Field label="Co-organizing">{opened.coOrganizing}</Field>
              <Field label="Cards · leagues joined">{opened.playerCards} · {opened.leaguesJoined}</Field>
              <Field label="Times sold">{opened.timesSold}</Field>
              <Field label="Total earned">{inr(opened.totalEarned)}</Field>
              <Field label="Best price">{opened.bestPrice ? inr(opened.bestPrice) : '—'}</Field>
            </DetailGroup>
            <DetailGroup title="Engagement">
              <Field label="Badges · tiers">{opened.badges} · {opened.badgeTiers}</Field>
              <Field label="Current streak">{opened.currentStreak} wk</Field>
              <Field label="Longest streak">{opened.longestStreak} wk</Field>
              <Field label="Last sign-in">{dateTime(opened.updatedAt)}</Field>
              <Field label="Account id"><span className="font-mono text-xs">{opened.id}</span></Field>
            </DetailGroup>
          </div>
        </div>
      </Drawer>
    )}
    </>
  );
}

// ── Activity ────────────────────────────────────────────────────────────────

export function ActivityTab({ revision }: { revision: number }) {
  const [view, setView] = useState<'users' | 'auction'>('users');
  return (
    <div className="space-y-6">
      <Segmented
        value={view} onChange={setView}
        options={[{ value: 'users', label: 'User activity' }, { value: 'auction', label: 'Auction log' }]}
      />
      {view === 'users' ? (
        <>
          <EngagementPanel revision={revision} />
          <UserActivityLog revision={revision} />
        </>
      ) : <AuctionLog revision={revision} />}
    </div>
  );
}

/** "Added a team · Royals" */
function ActivityLine({ row }: { row: AdminUserActivityRow }) {
  return (
    <>
      <span className="text-foreground/75">{activityText(row.action)}</span>
      {row.subject && <span className="font-medium"> · {row.subject}</span>}
    </>
  );
}

/** The league an entry happened in: a link while it exists, its old name after. */
function ActivityLeague({ row }: { row: AdminUserActivityRow }) {
  if (!row.leagueId) return row.leagueName;
  return (
    <a href={`/leagues/${row.leagueId}`} target="_blank" rel="noopener noreferrer" className="underline-offset-2 hover:underline">
      {row.leagueName}
    </a>
  );
}

function UserActivityLog({ revision }: { revision: number }) {
  const list = useConsoleList<AdminUserActivityRow, AdminUserActivityFilter, 'newest'>(
    '/api/admin/user-activity', { filter: 'all', sort: 'newest' }, revision,
  );
  const { rows: slice, pager, counts } = list;

  return (
    <ListCard pager={<Pagination pager={pager} />} toolbar={
      <Toolbar
        query={list.query} onQuery={list.setQuery} placeholder="Search name, email, league or player…"
        shown={list.matching} total={counts?.all ?? list.matching}
        onExport={() => list.exportCsv('pickbid-user-activity.csv')}
        filters={<Segmented value={list.filter} onChange={list.setFilter} options={([
          ['all', 'All'], ['account', 'Account'], ['league', 'Leagues'], ['player', 'Players'], ['auction', 'Auction'], ['match', 'Matches'],
        ] as [AdminUserActivityFilter, string][]).map(([value, label]) => ({ value, label: chip(label, counts?.[value]) }))} />}
      />
    } table={
      <TableShell minWidth={820} rows={slice.length} loading={list.loading} failed={list.failed} cards={slice.map((a) => (
        <li key={a.id} className="flex items-start gap-3 px-4 py-3">
          <Avatar src={a.userPhoto} name={a.userName || a.userEmail} size={34} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">{a.userName || a.userEmail}</p>
            <p className="mt-0.5 text-sm"><ActivityLine row={a} /></p>
            <p className="mt-1 truncate text-xs text-muted-foreground">
              {a.leagueName && <><ActivityLeague row={a} /> · </>}
              <span title={dateTime(a.createdAt)}>{ago(a.createdAt)}</span>
            </p>
          </div>
        </li>
      ))} head={
        <tr>
          <th className={cn(TH, 'pl-5')}>When</th>
          <th className={TH}>Account</th>
          <th className={TH}>What they did</th>
          <th className={TH}>League</th>
        </tr>
      }>
        {slice.map((a) => (
          <tr key={a.id} className="border-b border-border last:border-0">
            <td className={cn(TD, 'whitespace-nowrap pl-5 text-xs text-muted-foreground')} title={dateTime(a.createdAt)}>{ago(a.createdAt)}</td>
            <td className={TD}>
              <div className="flex items-center gap-3">
                <Avatar src={a.userPhoto} name={a.userName || a.userEmail} size={30} />
                <div className="min-w-0">
                  <p className="truncate font-medium">{a.userName || '—'}</p>
                  <p className="truncate text-xs text-muted-foreground">{a.userEmail}</p>
                </div>
              </div>
            </td>
            <td className={TD}><ActivityLine row={a} /></td>
            <td className={cn(TD, 'max-w-56 truncate text-foreground/75')}>{a.leagueName ? <ActivityLeague row={a} /> : '—'}</td>
          </tr>
        ))}
      </TableShell>
    } />
  );
}

function describe(c: AdminActivityRow): ReactNode {
  const price = (v: number | null) => (v === null ? '' : inr(v));
  switch (c.action) {
    case 'sold': return <>sold to <b className="font-semibold">{c.toTeamName}</b> for {price(c.toPrice)}</>;
    case 'unsold': return <>called unsold</>;
    case 'price': return <>price {price(c.fromPrice)} → {price(c.toPrice)}{c.toTeamName ? ` at ${c.toTeamName}` : ''}</>;
    case 'moved': return <>moved {c.fromTeamName} → <b className="font-semibold">{c.toTeamName}</b>{c.toPrice !== null ? ` at ${price(c.toPrice)}` : ''}</>;
    case 'added': return <>added to <b className="font-semibold">{c.toTeamName}</b>{c.toPrice ? ` for ${price(c.toPrice)}` : ''}</>;
    case 'removed': return <>removed from {c.fromTeamName}</>;
    case 'cleared': return <>unsold flag cleared</>;
    case 'icon': return <>pre-assigned to <b className="font-semibold">{c.toTeamName}</b></>;
    case 'owner': return <>made owner-player of <b className="font-semibold">{c.toTeamName}</b></>;
    case 'reset': return <>whole auction reset</>;
    default: return c.action;
  }
}

function AuctionLog({ revision }: { revision: number }) {
  const list = useConsoleList<AdminActivityRow, AdminActivityFilter, 'newest'>(
    '/api/admin/activity', { filter: 'all', sort: 'newest' }, revision,
  );
  const { rows: slice, pager, counts } = list;

  return (
    <ListCard pager={<Pagination pager={pager} />} toolbar={
      <Toolbar
        query={list.query} onQuery={list.setQuery} placeholder="Search player, league, team or organizer…"
        shown={list.matching} total={counts?.all ?? list.matching}
        onExport={() => list.exportCsv('pickbid-auction-log.csv')}
        filters={<Segmented value={list.filter} onChange={list.setFilter} options={([
          ['all', 'All'], ['sales', 'Sales'], ['unsold', 'Unsold'], ['corrections', 'Corrections'], ['resets', 'Resets'],
        ] as [AdminActivityFilter, string][]).map(([value, label]) => ({ value, label: chip(label, counts?.[value]) }))} />}
      />
    } table={
      <TableShell minWidth={820} rows={slice.length} loading={list.loading} failed={list.failed} cards={slice.map((c) => (
        <li key={c.id} className="px-4 py-3">
          <div className="flex items-start justify-between gap-3">
            <p className="min-w-0 text-sm">
              {c.action !== 'reset' && <span className="font-semibold">{c.playerName} </span>}
              <span className="text-foreground/75">{describe(c)}</span>
            </p>
            <Pill tone="muted" className="shrink-0">{c.source}</Pill>
          </div>
          <p className="mt-1 truncate text-xs text-muted-foreground">
            <a href={`/leagues/${c.leagueId}`} target="_blank" rel="noopener noreferrer" className="underline-offset-2 hover:underline">{c.leagueName}</a>
            {c.actorName ? ` · ${c.actorName}` : ''} · <span title={dateTime(c.createdAt)}>{ago(c.createdAt)}</span>
          </p>
        </li>
      ))} head={
        <tr>
          <th className={cn(TH, 'pl-5')}>When</th>
          <th className={TH}>League</th>
          <th className={TH}>What happened</th>
          <th className={TH}>Screen</th>
          <th className={TH}>By</th>
        </tr>
      }>
        {slice.map((c) => (
          <tr key={c.id} className="border-b border-border last:border-0">
            <td className={cn(TD, 'whitespace-nowrap pl-5 text-xs text-muted-foreground')} title={dateTime(c.createdAt)}>{ago(c.createdAt)}</td>
            <td className={cn(TD, 'max-w-56 truncate')}>
              <a href={`/leagues/${c.leagueId}`} target="_blank" rel="noopener noreferrer" className="hover:underline">{c.leagueName}</a>
            </td>
            <td className={TD}>
              {c.action !== 'reset' && <span className="font-medium">{c.playerName} </span>}
              <span className="text-foreground/75">{describe(c)}</span>
            </td>
            <td className={TD}><Pill tone="muted">{c.source}</Pill></td>
            <td className={cn(TD, 'text-xs text-muted-foreground')}>{c.actorName || '—'}</td>
          </tr>
        ))}
      </TableShell>
    } />
  );
}
