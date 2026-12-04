'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { LogOut, RefreshCw, Sun, Moon } from 'lucide-react';
import type { AdminOverview, AdminLeagueRow } from '@/lib/types';
import ConfirmDialog from '@/components/ui/confirm-dialog';
import { useTheme } from '@/components/ThemeProvider';
import { cn } from '@/lib/utils';
import OverviewTab from './OverviewTab';
import { LeaguesTab, UsersTab, ActivityTab, type LeagueAction } from './ListTabs';
import { dateTime } from './ui';

type Tab = 'overview' | 'leagues' | 'users' | 'activity';
const TABS: Tab[] = ['overview', 'leagues', 'users', 'activity'];

/** A destructive owner action awaiting confirmation. */
type Pending = { league: AdminLeagueRow; kind: 'reset' | 'clear-live' | 'delete' };

const CONFIRM: Record<Pending['kind'], {
  title: string; label: string; pending: string; body: (l: AdminLeagueRow) => React.ReactNode;
}> = {
  delete: {
    title: 'Delete this league permanently?', label: 'Delete league', pending: 'Deleting…',
    body: (l) => (
      <><strong className="text-foreground">{l.name}</strong>: {l.playerCount} player card{l.playerCount === 1 ? '' : 's'},{' '}
        {l.teamCount} team{l.teamCount === 1 ? '' : 's'} and all its matches, officials, sponsors and ledger entries go with it.
        This cannot be undone.</>
    ),
  },
  reset: {
    title: 'Reset this auction?', label: 'Reset auction', pending: 'Resetting…',
    body: (l) => <>Every sale and unsold flag in <strong className="text-foreground">{l.name}</strong> is cleared ({l.soldCount} sold, {l.unsoldCount} unsold), and the live board is dropped.</>,
  },
  'clear-live': {
    title: 'Clear the live board?', label: 'Clear board', pending: 'Clearing…',
    body: (l) => <>Spectators of <strong className="text-foreground">{l.name}</strong> will no longer see its current auction board. Sales are kept.</>,
  },
};

function readHash(): Tab {
  const h = typeof window === 'undefined' ? '' : window.location.hash.slice(1);
  return (TABS as string[]).includes(h) ? (h as Tab) : 'overview';
}

export default function AdminDashboard() {
  const router = useRouter();
  const { theme, toggle } = useTheme();
  const [data, setData] = useState<AdminOverview | null>(null);
  // Bumped after every owner action so the open list refetches its page.
  const [revision, setRevision] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [tab, setTabState] = useState<Tab>('overview');
  const [busyId, setBusyId] = useState('');
  const [pending, setPending] = useState<Pending | null>(null);

  // The tab lives in the hash, so a refresh or a shared link keeps the view.
  useEffect(() => {
    const sync = () => setTabState(readHash());
    sync();
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, []);
  const setTab = (t: Tab) => {
    history.replaceState(null, '', t === 'overview' ? location.pathname : `#${t}`);
    setTabState(t);
  };

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/overview', { cache: 'no-store' });
      if (res.status === 401) { router.replace('/admin/login'); return; }
      if (!res.ok) throw new Error();
      setData(await res.json());
    } catch {
      toast.error('Failed to load admin data');
    } finally {
      setLoading(false);
    }
  }, [router]);

  // Every setState in `load` runs after its fetch resolves, not during the effect.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { load(); }, [load]);

  async function refresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  async function logout() {
    await fetch('/api/admin/logout', { method: 'POST' });
    router.replace('/admin/login');
    router.refresh();
  }

  /** Every league control funnels through here so one refresh keeps totals honest. */
  async function run(league: AdminLeagueRow, request: RequestInit, message: string): Promise<boolean> {
    setBusyId(league.id);
    try {
      const res = await fetch(`/api/admin/leagues/${league.id}`, {
        headers: { 'Content-Type': 'application/json' }, ...request,
      });
      if (!res.ok) throw new Error();
      toast.success(message);
      setRevision((r) => r + 1);
      await load();
      return true;
    } catch {
      toast.error('Action failed');
      return false;
    } finally {
      setBusyId('');
    }
  }

  function onAction(league: AdminLeagueRow, action: LeagueAction) {
    if (action.kind === 'patch') {
      run(league, { method: 'PATCH', body: JSON.stringify(action.body) }, action.message);
    } else {
      setPending({ league, kind: action.kind });
    }
  }

  async function confirmPending() {
    if (!pending) return;
    const { league, kind } = pending;
    const ok = kind === 'delete'
      ? await run(league, { method: 'DELETE' }, `"${league.name}" deleted`)
      : await run(league, { method: 'PATCH', body: JSON.stringify({ action: kind === 'reset' ? 'reset-auction' : 'clear-live' }) },
          kind === 'reset' ? 'Auction reset' : 'Live board cleared');
    // On failure the dialog stays open so the action can be retried.
    if (ok) setPending(null);
  }

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3">
        <p className="lp-display text-3xl">Owner Console</p>
        <p className="animate-pulse text-sm text-muted-foreground">Reading the whole platform…</p>
      </div>
    );
  }
  if (!data) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4">
        <p className="text-muted-foreground">Couldn&apos;t load admin data.</p>
        <button onClick={refresh} className="rounded-full border border-border px-4 py-2 text-sm">Retry</button>
      </div>
    );
  }

  const overview = data;
  const t = overview.totals;
  const tabLabel: Record<Tab, string> = {
    overview: 'Overview',
    leagues: `Leagues ${t.leagues.toLocaleString('en-IN')}`,
    users: `Users ${t.users.toLocaleString('en-IN')}`,
    activity: `Activity ${t.changes.toLocaleString('en-IN')}`,
  };
  const headline: Record<Tab, [string, string]> = {
    overview: ['The platform,', 'at a glance'],
    leagues: ['Every league,', 'every setting'],
    users: ['Every account,', 'every footprint'],
    activity: ['The auction log,', 'platform-wide'],
  };

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 border-b border-border bg-background/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 pt-4 pb-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-(--lp-gold)/50 bg-card shadow-(--lp-shadow)">
              <span className="lp-display text-xl text-(--lp-gold)">P</span>
            </div>
            <div className="min-w-0">
              <p className="lp-display truncate text-[1.35rem] leading-none">Owner Console</p>
              <p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.22em] text-muted-foreground">Pickbid · platform oversight</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="mr-2 hidden text-xs text-muted-foreground md:inline">Updated {dateTime(overview.generatedAt)}</span>
            <button
              onClick={refresh} disabled={refreshing} aria-label="Refresh"
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border px-3 text-xs font-medium text-muted-foreground hover:text-foreground disabled:opacity-60"
            >
              <RefreshCw className={cn('h-3.5 w-3.5', refreshing && 'animate-spin')} />
              <span className="hidden sm:inline">Refresh</span>
            </button>
            <button
              onClick={toggle} aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border text-muted-foreground hover:text-foreground"
            >
              {theme === 'dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            </button>
            <button
              onClick={logout}
              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-(--lp-cta) px-3.5 text-xs font-medium text-(--lp-cta-fg) hover:opacity-90"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sign out</span>
            </button>
          </div>
        </div>
        <nav className="mx-auto flex max-w-7xl gap-5 overflow-x-auto px-5" aria-label="Console sections">
          {TABS.map((key) => (
            <button
              key={key} onClick={() => setTab(key)} aria-current={tab === key ? 'page' : undefined}
              className={cn(
                '-mb-px whitespace-nowrap border-b-2 pb-2.5 pt-1 text-sm transition-colors',
                tab === key ? 'border-(--lp-gold) font-semibold text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground',
              )}
            >
              {tabLabel[key]}
            </button>
          ))}
        </nav>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-5 py-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h1 className="lp-display text-4xl sm:text-5xl">
            {headline[tab][0]} <em>{headline[tab][1]}</em>
          </h1>
          <p className="text-sm text-muted-foreground">
            {t.leagues} leagues · {t.users} accounts · {t.players.toLocaleString('en-IN')} cards
          </p>
        </div>

        {tab === 'overview' && <OverviewTab overview={overview} />}
        {tab === 'leagues' && <LeaguesTab busyId={busyId} onAction={onAction} revision={revision} />}
        {tab === 'users' && <UsersTab />}
        {tab === 'activity' && <ActivityTab revision={revision} />}
      </main>

      <ConfirmDialog
        open={!!pending}
        title={pending ? CONFIRM[pending.kind].title : ''}
        description={pending ? CONFIRM[pending.kind].body(pending.league) : undefined}
        confirmLabel={pending ? CONFIRM[pending.kind].label : ''}
        pendingLabel={pending ? CONFIRM[pending.kind].pending : undefined}
        destructive={pending?.kind !== 'clear-live'}
        onConfirm={confirmPending}
        onClose={() => setPending(null)}
      />
    </div>
  );
}
