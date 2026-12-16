'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { LogOut, RefreshCw, Sun, Moon, LayoutDashboard, Trophy, Users, History, Megaphone, MessagesSquare } from 'lucide-react';
import type { AdminOverview, AdminLeagueRow } from '@/lib/types';
import ConfirmDialog from '@/components/ui/confirm-dialog';
import { useTheme } from '@/components/ThemeProvider';
import { cn } from '@/lib/utils';
import OverviewTab from './OverviewTab';
import { LeaguesTab, UsersTab, ActivityTab, type LeagueAction } from './ListTabs';
import SupportTab from './SupportTab';
import BroadcastTab from './BroadcastTab';
import { ago, dateTime, num } from './ui';

type Tab = 'overview' | 'leagues' | 'users' | 'activity' | 'support' | 'broadcast';
const TABS: Tab[] = ['overview', 'leagues', 'users', 'activity', 'support', 'broadcast'];

const SECTIONS: Record<Tab, { label: string; blurb: string; icon: typeof LayoutDashboard }> = {
  overview: { label: 'Overview', blurb: 'The whole platform at a glance, computed live.', icon: LayoutDashboard },
  leagues: { label: 'Leagues', blurb: 'Every league with its settings, and the owner controls for each.', icon: Trophy },
  users: { label: 'Users', blurb: 'Every account and what it has done across leagues.', icon: Users },
  activity: { label: 'Activity', blurb: 'Who is active, what they do, and the auction log from every league.', icon: History },
  support: { label: 'Support', blurb: 'Conversations with users. You reply as Pickbid Support.', icon: MessagesSquare },
  broadcast: { label: 'Broadcast', blurb: 'Announcements to every account, sent as Pickbid.', icon: Megaphone },
};

// Phone chrome heights: the top bar and the bottom tab bar. Support sizes its
// chat to the space between them, so keep these in step with that height.
const MOBILE_ICON_BUTTON = 'inline-flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground hover:bg-foreground/5 hover:text-foreground disabled:opacity-60';

// The help desk's unread badge. The open inbox and thread poll faster themselves.
const SUPPORT_SYNC_MS = 20_000;

/** The console's mark: the gold-ringed P and its name. */
function Crest() {
  return (
    <div className="flex items-center gap-3">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-(--lp-gold)/50 bg-card shadow-(--lp-shadow)">
        <span className="lp-display text-lg text-(--lp-gold)">P</span>
      </div>
      <div className="min-w-0">
        <p className="lp-display truncate text-[1.25rem] leading-none">Owner Console</p>
        <p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">Pickbid</p>
      </div>
    </div>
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
        <Crest />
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
  const count: Record<Tab, number | null> = {
    overview: null, leagues: t.leagues, users: t.users, activity: null, support: supportUnread || null, broadcast: null,
  };
  const current = SECTIONS[tab];

  const themeButton = (
    <button
      onClick={toggle} aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
      className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border text-muted-foreground hover:text-foreground"
    >
      {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
    </button>
  );

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[16rem_minmax(0,1fr)]">
      {/* Desktop: a quiet rail with the sections and the session */}
      <aside className="sticky top-0 hidden h-screen flex-col border-r border-border bg-card/60 px-4 py-6 lg:flex">
        <div className="px-2"><Crest /></div>
        <nav className="mt-8 space-y-1" aria-label="Console sections">
          {TABS.map((key) => {
            const { label, icon: Icon } = SECTIONS[key];
            const active = tab === key;
            return (
              <button
                key={key} onClick={() => setTab(key)} aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors',
                  active ? 'bg-(--lp-cta) font-semibold text-(--lp-cta-fg)' : 'text-foreground/70 hover:bg-foreground/5 hover:text-foreground',
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="flex-1 text-left">{label}</span>
                {count[key] !== null && (
                  <span className={cn('text-xs tabular-nums', active ? 'opacity-80' : 'text-muted-foreground')}>{num(count[key]!)}</span>
                )}
              </button>
            );
          })}
        </nav>
        <div className="mt-auto space-y-3 border-t border-border px-2 pt-4">
          <p className="text-[11px] leading-relaxed text-muted-foreground">
            {num(t.leagues)} leagues · {num(t.users)} accounts · {num(t.players)} cards
          </p>
          <div className="flex items-center gap-2">
            {themeButton}
            <button
              onClick={logout}
              className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-full border border-border text-xs font-medium text-muted-foreground hover:text-foreground"
            >
              <LogOut className="h-3.5 w-3.5" /> Sign out
            </button>
          </div>
        </div>
      </aside>

      <div className="min-w-0">
        {/* Phone: an app bar with the section's name and the session actions… */}
        <header className="sticky top-0 z-30 flex h-14 items-center gap-2.5 border-b border-border bg-background/90 pr-2 pl-4 backdrop-blur-xl lg:hidden">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-(--lp-gold)/50 bg-card">
            <span className="lp-display text-base text-(--lp-gold)">P</span>
          </span>
          <h1 className="lp-display min-w-0 flex-1 truncate text-[1.45rem] leading-none">{current.label}</h1>
          <button onClick={refresh} disabled={refreshing} aria-label="Refresh" title={`Updated ${ago(overview.generatedAt)}`} className={MOBILE_ICON_BUTTON}>
            <RefreshCw className={cn('h-4 w-4', refreshing && 'animate-spin')} />
          </button>
          <button onClick={toggle} aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'} className={MOBILE_ICON_BUTTON}>
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
          <button onClick={logout} aria-label="Sign out" className={MOBILE_ICON_BUTTON}>
            <LogOut className="h-4 w-4" />
          </button>
        </header>

        {/* …and the sections as a bottom tab bar, within the thumb's reach */}
        <nav
          aria-label="Console sections"
          className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-6 border-t border-border bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden"
        >
          {TABS.map((key) => {
            const { label, icon: Icon } = SECTIONS[key];
            const active = tab === key;
            const badge = key === 'support' && supportUnread > 0 ? supportUnread : 0;
            return (
              <button
                key={key} onClick={() => setTab(key)} aria-current={active ? 'page' : undefined}
                aria-label={badge ? `${label}, ${badge} unread` : label}
                className={cn('flex h-16 flex-col items-center justify-center gap-1 text-[10.5px] font-medium', active ? 'text-foreground' : 'text-muted-foreground')}
              >
                <span className={cn('relative flex h-7 w-12 items-center justify-center rounded-full transition-colors', active && 'bg-(--lp-cta) text-(--lp-cta-fg)')}>
                  <Icon className="h-4.5 w-4.5" />
                  {badge > 0 && (
                    <span className="absolute -top-1 right-1 min-w-4.5 rounded-full bg-(--lp-ball) px-1 text-center text-[10px] font-bold leading-4.5 text-white">
                      {badge > 99 ? '99+' : badge}
                    </span>
                  )}
                </span>
                {label}
              </button>
            );
          })}
        </nav>

        <main className={cn(
          'mx-auto max-w-[88rem] space-y-6 sm:px-6 lg:px-10 lg:py-9 lg:pb-9',
          // Clear the bottom tab bar on a phone; Support's chat fills the screen edge to edge
          tab === 'support' ? 'px-0 py-0 sm:py-4' : 'px-3 pt-4 pb-[calc(5.5rem+env(safe-area-inset-bottom))] sm:py-6',
        )}>
          <div className="hidden flex-wrap items-end justify-between gap-4 lg:flex">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-(--lp-gold)">Owner console</p>
              <h2 className="lp-display mt-1.5 text-4xl">{current.label}</h2>
              <p className="mt-1.5 text-sm text-muted-foreground">{current.blurb}</p>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-xs text-muted-foreground" title={dateTime(overview.generatedAt)}>Updated {ago(overview.generatedAt)}</span>
              <button
                onClick={refresh} disabled={refreshing}
                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border bg-card px-3.5 text-xs font-medium text-muted-foreground shadow-(--lp-shadow) hover:text-foreground disabled:opacity-60"
              >
                <RefreshCw className={cn('h-3.5 w-3.5', refreshing && 'animate-spin')} /> Refresh
              </button>
            </div>
          </div>

          {tab === 'overview' && <OverviewTab overview={overview} />}
          {tab === 'leagues' && <LeaguesTab busyId={busyId} onAction={onAction} revision={revision} />}
          {tab === 'users' && <UsersTab onMessage={messageUser} />}
          {tab === 'activity' && <ActivityTab revision={revision} />}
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
