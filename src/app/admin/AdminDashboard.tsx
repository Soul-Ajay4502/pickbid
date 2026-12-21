'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import {
  LogOut, RefreshCw, Sun, Moon, LayoutDashboard, Trophy, Users, History, Megaphone, MessagesSquare,
  BarChart3, Search, MoreHorizontal,
} from 'lucide-react';
import type { AdminOverview, AdminLeagueRow } from '@/lib/types';
import ConfirmDialog from '@/components/ui/confirm-dialog';
import { useTheme } from '@/components/ThemeProvider';
import { cn } from '@/lib/utils';
import OverviewTab, { type Go } from './OverviewTab';
import ReportsTab from './ReportsTab';
import { LeaguesTab, UsersTab, ActivityTab, type LeagueAction, type ListPreset } from './ListTabs';
import SupportTab from './SupportTab';
import BroadcastTab from './BroadcastTab';
import { ago, dateTime, num } from './ui';

type Tab = 'overview' | 'leagues' | 'users' | 'activity' | 'reports' | 'support' | 'broadcast';
const TABS: Tab[] = ['overview', 'leagues', 'users', 'activity', 'reports', 'support', 'broadcast'];

const SECTIONS: Record<Tab, { label: string; blurb: string; icon: typeof LayoutDashboard }> = {
  overview: { label: 'Dashboard', blurb: 'How Pickbid is doing, and what needs you today.', icon: LayoutDashboard },
  leagues: { label: 'Leagues', blurb: 'Every league, its settings, and the owner controls for each.', icon: Trophy },
  users: { label: 'Users', blurb: 'Every account and what it has done across leagues.', icon: Users },
  activity: { label: 'Activity', blurb: 'Who is active, what they do, and the auction log from every league.', icon: History },
  reports: { label: 'Reports', blurb: 'Platform health, leaderboards and distributions in depth.', icon: BarChart3 },
  support: { label: 'Support', blurb: 'Conversations with users. You reply as Pickbid Support.', icon: MessagesSquare },
  broadcast: { label: 'Broadcast', blurb: 'Announcements to every account, sent as Pickbid.', icon: Megaphone },
};

/** The sidebar, grouped by what the owner came to do. */
const NAV: { heading?: string; tabs: Tab[] }[] = [
  { tabs: ['overview'] },
  { heading: 'Manage', tabs: ['leagues', 'users'] },
  { heading: 'Insights', tabs: ['activity', 'reports'] },
  { heading: 'Communicate', tabs: ['support', 'broadcast'] },
];

/** A phone's bottom bar holds four sections; the rest open from More. */
const PHONE_TABS: Tab[] = ['overview', 'leagues', 'users', 'support'];
const PHONE_MORE: Tab[] = ['activity', 'reports', 'broadcast'];

const ICON_BUTTON = 'inline-flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-foreground/5 hover:text-foreground disabled:opacity-60';

// The help desk's unread badge. The open inbox and thread poll faster themselves.
const SUPPORT_SYNC_MS = 20_000;

/** The console's mark: Pickbid's P and the console's name. */
function Brand() {
  return (
    <div className="flex items-center gap-2.5">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-(--lp-accent) text-sm font-bold text-white dark:text-[#0d1116]">P</span>
      <span className="min-w-0 leading-tight">
        <span className="block truncate text-sm font-semibold">Pickbid</span>
        <span className="block truncate text-xs text-muted-foreground">Owner console</span>
      </span>
    </div>
  );
}

function UnreadBadge({ count, className }: { count: number; className?: string }) {
  return (
    <span className={cn('min-w-5 rounded-full bg-(--lp-ball) px-1.5 text-center text-[11px] font-semibold leading-5 text-white', className)}>
      {count > 99 ? '99+' : count}
    </span>
  );
}

/**
 * One search for the whole console: type, then pick where to look. Enter
 * searches leagues. Ctrl/⌘ K focuses it from anywhere on the page.
 */
function GlobalSearch({ onSearch }: { onSearch: (tab: 'leagues' | 'users', query: string) => void }) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const q = query.trim();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); input.current?.focus(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  function run(tab: 'leagues' | 'users') {
    if (!q) return;
    onSearch(tab, q);
    setQuery('');
    setOpen(false);
    input.current?.blur();
  }

  return (
    <form
      role="search" className="relative w-full max-w-md"
      onSubmit={(e) => { e.preventDefault(); run('leagues'); }}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}
    >
      <label className="flex h-9 items-center gap-2 rounded-lg border border-border bg-background px-3 text-sm focus-within:ring-2 focus-within:ring-(--lp-accent)/30">
        <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
        <span className="sr-only">Search the console</span>
        <input
          ref={input} value={query} placeholder="Search leagues and users…"
          onChange={(e) => { setQuery(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)}
          onKeyDown={(e) => { if (e.key === 'Escape') { setOpen(false); input.current?.blur(); } }}
          className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted-foreground"
        />
        <kbd className="hidden rounded border border-border px-1.5 text-[10px] text-muted-foreground xl:inline">Ctrl K</kbd>
      </label>
      {open && q && (
        <div className="absolute inset-x-0 top-full z-40 mt-1 overflow-hidden rounded-lg border border-border bg-popover py-1 shadow-lg">
          {(['leagues', 'users'] as const).map((tab) => {
            const Icon = SECTIONS[tab].icon;
            return (
              <button
                key={tab} type="button" onClick={() => run(tab)}
                className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm hover:bg-foreground/5 focus-visible:bg-foreground/5 focus-visible:outline-none"
              >
                <Icon className="h-4 w-4 text-muted-foreground" />
                <span className="min-w-0 flex-1 truncate">Search {SECTIONS[tab].label.toLowerCase()} for <b className="font-semibold">“{q}”</b></span>
                {tab === 'leagues' && <span className="text-[11px] text-muted-foreground">Enter</span>}
              </button>
            );
          })}
        </div>
      )}
    </form>
  );
}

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
  // A list opened by search or a dashboard link; `n` remounts it when it is already open
  const [preset, setPreset] = useState<(ListPreset & { n: number }) | null>(null);
  const [moreOpen, setMoreOpen] = useState(false);
  const [busyId, setBusyId] = useState('');
  const [pending, setPending] = useState<Pending | null>(null);
  const [supportUnread, setSupportUnread] = useState(0);
  const [supportOpenId, setSupportOpenId] = useState<string | null>(null);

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
    setPreset(null);
    setMoreOpen(false);
  };
  const presetSeq = useRef(0);
  const go: Go = (t, p) => {
    setTab(t);
    if (p) setPreset({ ...p, n: ++presetSeq.current });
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

  const syncSupport = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/chat/sync', { method: 'POST' });
      if (res.ok) setSupportUnread(((await res.json()) as { unread: number }).unread);
    } catch { /* offline — the next beat retries */ }
  }, []);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const tick = async () => {
      if (document.visibilityState === 'visible') await syncSupport();
      timer = setTimeout(tick, SUPPORT_SYNC_MS);
    };
    tick();
    return () => clearTimeout(timer);
  }, [syncSupport]);

  /** "Message" on an account: open (or start) their support conversation. */
  async function messageUser(userId: string) {
    try {
      const res = await fetch('/api/admin/chat', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ userId }),
      });
      if (!res.ok) throw new Error();
      setSupportOpenId(((await res.json()) as { id: string }).id);
      setTab('support');
    } catch {
      toast.error('Couldn’t open a conversation with that account');
    }
  }

  async function refresh() {
    setRefreshing(true);
    setRevision((r) => r + 1);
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
        <Brand />
        <p className="animate-pulse text-sm text-muted-foreground">Loading the console…</p>
      </div>
    );
  }
  if (!data) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4">
        <p className="text-muted-foreground">Couldn&apos;t load admin data.</p>
        <button onClick={refresh} className="rounded-lg border border-border px-4 py-2 text-sm">Retry</button>
      </div>
    );
  }

  const overview = data;
  const t = overview.totals;
  const count: Partial<Record<Tab, number>> = { leagues: t.leagues, users: t.users };
  const current = SECTIONS[tab];
  const themeLabel = theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode';
  const ThemeIcon = theme === 'dark' ? Sun : Moon;
  const moreActive = PHONE_MORE.includes(tab);

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[15.5rem_minmax(0,1fr)]">
      {/* Desktop: the sections, grouped, and the session */}
      <aside className="sticky top-0 hidden h-screen flex-col border-r border-border bg-card px-3 py-5 lg:flex">
        <div className="px-2"><Brand /></div>
        <nav className="mt-7 space-y-5" aria-label="Console sections">
          {NAV.map((group, i) => (
            <div key={group.heading ?? i} className="space-y-0.5">
              {group.heading && <p className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{group.heading}</p>}
              {group.tabs.map((key) => {
                const { label, icon: Icon } = SECTIONS[key];
                const active = tab === key;
                return (
                  <button
                    key={key} onClick={() => setTab(key)} aria-current={active ? 'page' : undefined}
                    className={cn(
                      'flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors',
                      active ? 'bg-(--lp-accent)/10 font-semibold text-(--lp-accent)' : 'text-foreground/75 hover:bg-foreground/5 hover:text-foreground',
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="flex-1 text-left">{label}</span>
                    {key === 'support' && supportUnread > 0
                      ? <UnreadBadge count={supportUnread} />
                      : count[key] !== undefined && <span className="text-xs tabular-nums text-muted-foreground">{num(count[key]!)}</span>}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>
        <div className="mt-auto flex items-center gap-2 border-t border-border px-2 pt-4">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-foreground/7 text-xs font-semibold text-foreground/70">O</span>
          <span className="min-w-0 flex-1 truncate text-sm text-muted-foreground">Owner</span>
          <button onClick={toggle} aria-label={themeLabel} title={themeLabel} className={ICON_BUTTON}><ThemeIcon className="h-4 w-4" /></button>
          <button onClick={logout} aria-label="Sign out" title="Sign out" className={ICON_BUTTON}><LogOut className="h-4 w-4" /></button>
        </div>
      </aside>

      <div className="min-w-0">
        {/* Desktop: one search and the data's freshness */}
        <header className="sticky top-0 z-30 hidden h-15 items-center gap-4 border-b border-border bg-card/90 px-8 backdrop-blur-xl lg:flex">
          <GlobalSearch onSearch={(to, query) => go(to, { query })} />
          <div className="ml-auto flex items-center gap-3">
            <span className="text-xs text-muted-foreground" title={dateTime(overview.generatedAt)}>Updated {ago(overview.generatedAt)}</span>
            <button
              onClick={refresh} disabled={refreshing}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-sm font-medium hover:bg-foreground/4 disabled:opacity-60"
            >
              <RefreshCw className={cn('h-3.5 w-3.5', refreshing && 'animate-spin')} /> Refresh
            </button>
          </div>
        </header>

        {/* Phone: an app bar with the section's name and the session actions… */}
        <header className="sticky top-0 z-30 flex h-14 items-center gap-2.5 border-b border-border bg-card/90 pr-2 pl-4 backdrop-blur-xl lg:hidden">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-(--lp-accent) text-xs font-bold text-white dark:text-[#0d1116]">P</span>
          <h1 className="min-w-0 flex-1 truncate text-lg font-semibold">{current.label}</h1>
          <button onClick={refresh} disabled={refreshing} aria-label="Refresh" title={`Updated ${ago(overview.generatedAt)}`} className={ICON_BUTTON}>
            <RefreshCw className={cn('h-4 w-4', refreshing && 'animate-spin')} />
          </button>
          <button onClick={toggle} aria-label={themeLabel} className={ICON_BUTTON}><ThemeIcon className="h-4 w-4" /></button>
          <button onClick={logout} aria-label="Sign out" className={ICON_BUTTON}><LogOut className="h-4 w-4" /></button>
        </header>

        {/* …and the main sections as a bottom tab bar, within the thumb's reach */}
        {moreOpen && <button aria-label="Close menu" onClick={() => setMoreOpen(false)} className="fixed inset-0 z-30 bg-black/20 lg:hidden" />}
        <nav aria-label="Console sections" className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden">
          {moreOpen && (
            <div className="absolute inset-x-2 bottom-full mb-2 overflow-hidden rounded-xl border border-border bg-popover p-1 shadow-xl">
              {PHONE_MORE.map((key) => {
                const { label, blurb, icon: Icon } = SECTIONS[key];
                return (
                  <button
                    key={key} onClick={() => setTab(key)} aria-current={tab === key ? 'page' : undefined}
                    className={cn('flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left', tab === key ? 'bg-(--lp-accent)/10' : 'active:bg-foreground/5')}
                  >
                    <Icon className={cn('h-4.5 w-4.5 shrink-0', tab === key ? 'text-(--lp-accent)' : 'text-muted-foreground')} />
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold">{label}</span>
                      <span className="block truncate text-xs text-muted-foreground">{blurb}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          )}
          <div className="grid grid-cols-5">
            {[...PHONE_TABS, 'more' as const].map((key) => {
              const isMore = key === 'more';
              const { label, icon: Icon } = isMore ? { label: 'More', icon: MoreHorizontal } : SECTIONS[key];
              const active = isMore ? moreActive || moreOpen : tab === key;
              const badge = key === 'support' ? supportUnread : 0;
              return (
                <button
                  key={key} onClick={() => (isMore ? setMoreOpen((o) => !o) : setTab(key))}
                  aria-current={!isMore && active ? 'page' : undefined} aria-expanded={isMore ? moreOpen : undefined}
                  aria-label={badge ? `${label}, ${badge} unread` : label}
                  className={cn('flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium', active ? 'text-(--lp-accent)' : 'text-muted-foreground')}
                >
                  <span className="relative">
                    <Icon className="h-5 w-5" />
                    {badge > 0 && <UnreadBadge count={badge} className="absolute -top-1.5 -right-3 min-w-4.5 px-1 text-[10px] leading-4.5" />}
                  </span>
                  {label}
                </button>
              );
            })}
          </div>
        </nav>

        <main className={cn(
          'mx-auto max-w-[88rem] space-y-6 sm:px-6 lg:px-8 lg:py-7',
          // Clear the bottom tab bar on a phone; Support's chat fills the screen edge to edge
          tab === 'support' ? 'px-0 py-0 sm:py-4' : 'px-3 pt-4 pb-[calc(5.5rem+env(safe-area-inset-bottom))] sm:py-6',
        )}>
          <div className="hidden lg:block">
            <h2 className="text-2xl font-semibold tracking-tight">{current.label}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{current.blurb}</p>
          </div>

          {tab === 'overview' && (
            <OverviewTab overview={overview} supportUnread={supportUnread} revision={revision} busyId={busyId} onAction={onAction} go={go} />
          )}
          {tab === 'leagues' && <LeaguesTab key={preset?.n} preset={preset ?? undefined} busyId={busyId} onAction={onAction} revision={revision} />}
          {tab === 'users' && <UsersTab key={preset?.n} preset={preset ?? undefined} onMessage={messageUser} />}
          {tab === 'activity' && <ActivityTab revision={revision} />}
          {tab === 'reports' && <ReportsTab overview={overview} />}
          {tab === 'support' && <SupportTab openId={supportOpenId} onChanged={syncSupport} />}
          {tab === 'broadcast' && <BroadcastTab userCount={t.users} />}
        </main>
      </div>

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
