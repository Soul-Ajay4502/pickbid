'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { ArrowLeft, CheckCircle2, Inbox, Loader2, RotateCcw, Search, SquarePen, X } from 'lucide-react';
import type { AdminUserRow, ConversationSummary } from '@/lib/types';
import { cn } from '@/lib/utils';
import ChatThread from '@/components/chat/ChatThread';
import ConversationList, { ChatAvatar } from '@/components/chat/ConversationList';
import type { ChatEndpoints } from '@/components/chat/useChatThread';
import { Avatar, Pill, Segmented } from './ui';

type Filter = 'open' | 'unread' | 'resolved' | 'all' | 'updates';
const FILTERS: { value: Filter; label: string }[] = [
  { value: 'open', label: 'Open' }, { value: 'unread', label: 'Unread' },
  { value: 'resolved', label: 'Resolved' }, { value: 'all', label: 'All' },
  { value: 'updates', label: 'Pickbid' },
];
const LIST_POLL_MS = 10_000;

/**
 * "New message": find any account and open its support conversation — the
 * owner can start a chat, not just answer one. Searches the same paginated
 * users endpoint as the Users tab.
 */
function NewMessage({ onPick, onClose }: { onPick: (userId: string) => void; onClose: () => void }) {
  const [query, setQuery] = useState('');
  const [rows, setRows] = useState<AdminUserRow[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    const t = setTimeout(async () => {
      try {
        const params = new URLSearchParams({ size: '20', sort: 'recent' });
        if (query.trim()) params.set('q', query.trim());
        const res = await fetch(`/api/admin/users?${params}`, { cache: 'no-store' });
        if (!res.ok) throw new Error();
        const page = (await res.json()) as { rows: AdminUserRow[] };
        if (!cancelled) setRows(page.rows);
      } catch {
        if (!cancelled) setRows([]);
      }
    }, 250);
    return () => { cancelled = true; clearTimeout(t); };
  }, [query]);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="space-y-3 border-b border-border p-4">
        <div className="flex items-center justify-between">
          <p className="font-semibold">New message</p>
          <button onClick={onClose} aria-label="Close" className="rounded-full p-1 text-muted-foreground hover:bg-foreground/5 hover:text-foreground">
            <X className="h-4 w-4" />
          </button>
        </div>
        <label className="flex h-9 items-center gap-2 rounded-full border border-border bg-background px-3 text-sm">
          <Search className="h-4 w-4 text-muted-foreground" />
          <input
            autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Find an account: name, email, phone"
            className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted-foreground"
          />
        </label>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {rows === null ? (
          <div className="flex justify-center py-10 text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin" /></div>
        ) : rows.length === 0 ? (
          <p className="px-6 py-10 text-center text-sm text-muted-foreground">No accounts match.</p>
        ) : (
          <ul className="divide-y divide-border/60">
            {rows.map((u) => (
              <li key={u.id}>
                <button onClick={() => onPick(u.id)} className="flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-foreground/4">
                  <Avatar src={u.photo} name={u.name || u.email} size={36} />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{u.name || '—'}</p>
                    <p className="truncate text-xs text-muted-foreground">{u.email}</p>
                  </div>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

/**
 * The help desk: every user's support conversation, answered as Pickbid
 * Support. Same thread component as the user's side; only the endpoints differ.
 * The Pickbid filter shows what each user was sent automatically or by
 * broadcast: read-only here, since those threads take no replies.
 */
export default function SupportTab({ openId, onChanged }: {
  /** A conversation to open, e.g. after "Message" on an account */
  openId: string | null;
  /** Something changed that the console's unread badge should recount */
  onChanged: () => void;
}) {
  const [filter, setFilter] = useState<Filter>('open');
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  const [pages, setPages] = useState(1);
  const [list, setList] = useState<{ rows: ConversationSummary[]; hasMore: boolean } | null>(null);
  const [activeId, setActiveId] = useState<string | null>(openId);
  const [busy, setBusy] = useState(false);
  const [composing, setComposing] = useState(false);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- following a prop the parent changes
  useEffect(() => { if (openId) setActiveId(openId); }, [openId]);
  useEffect(() => {
    const t = setTimeout(() => { setDebounced(query.trim()); setPages(1); }, 250);
    return () => clearTimeout(t);
  }, [query]);

  const load = useCallback(async () => {
    try {
      // Every page loaded so far, refreshed together so polling keeps them current
      const results = await Promise.all(Array.from({ length: pages }, async (_, i) => {
        const params = new URLSearchParams({ filter, page: String(i + 1) });
        if (debounced) params.set('q', debounced);
        const res = await fetch(`/api/admin/chat?${params}`, { cache: 'no-store' });
        if (!res.ok) throw new Error();
        return (await res.json()) as { rows: ConversationSummary[]; hasMore: boolean };
      }));
      setList({ rows: results.flatMap((r) => r.rows), hasMore: results.at(-1)?.hasMore ?? false });
    } catch {
      setList((l) => l ?? { rows: [], hasMore: false });
    }
  }, [filter, debounced, pages]);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const tick = async () => {
      if (document.visibilityState === 'visible') await load();
      timer = setTimeout(tick, LIST_POLL_MS);
    };
    tick();
    return () => clearTimeout(timer);
  }, [load]);

  const endpoints = useMemo<ChatEndpoints | null>(() => activeId ? {
    thread: `/api/admin/chat/${encodeURIComponent(activeId)}`,
    markRead: (upTo) => fetch(`/api/admin/chat/${encodeURIComponent(activeId)}`, {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ readUpTo: upTo }),
    }),
  } : null, [activeId]);

  const onActivity = useCallback(() => { load(); onChanged(); }, [load, onChanged]);

  async function startWith(userId: string) {
    try {
      const res = await fetch('/api/admin/chat', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ userId }),
      });
      if (!res.ok) throw new Error();
      setActiveId(((await res.json()) as { id: string }).id);
      setComposing(false);
    } catch {
      toast.error('Couldn’t open a conversation with that account');
    }
  }

  async function setStatus(id: string, status: 'open' | 'resolved', apply: (s: 'open' | 'resolved') => void) {
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/chat/${encodeURIComponent(id)}`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status }),
      });
      if (!res.ok) throw new Error();
      apply(status);
      toast.success(status === 'resolved' ? 'Marked resolved' : 'Reopened');
      load();
    } catch {
      toast.error('Couldn’t update the conversation');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid h-[calc(100dvh-7.5rem-env(safe-area-inset-bottom))] grid-cols-1 overflow-hidden bg-card sm:rounded-2xl sm:border sm:border-border sm:shadow-(--lp-shadow) lg:h-[calc(100dvh-13rem)] lg:min-h-[34rem] lg:grid-cols-[22rem_minmax(0,1fr)]">
      <aside className={cn('flex min-h-0 min-w-0 flex-col border-border lg:border-r', activeId && 'hidden lg:flex')}>
        {composing ? <NewMessage onPick={startWith} onClose={() => setComposing(false)} /> : <>
        <div className="space-y-3 border-b border-border p-4">
          <div className="flex items-center gap-2">
            <label className="flex h-9 min-w-0 flex-1 items-center gap-2 rounded-full border border-border bg-background px-3 text-sm">
              <Search className="h-4 w-4 text-muted-foreground" />
              <input
                value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search name or email"
                className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted-foreground"
              />
            </label>
            <button
              onClick={() => setComposing(true)} aria-label="New message" title="Message any account"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-(--lp-cta) text-(--lp-cta-fg)"
            >
              <SquarePen className="h-4 w-4" />
            </button>
          </div>
          <Segmented options={FILTERS} value={filter} onChange={(f) => { setFilter(f); setPages(1); }} className="w-full justify-between" />
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">
          {list === null ? (
            <div className="flex justify-center py-10 text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin" /></div>
          ) : (
            <>
              <ConversationList
                conversations={list.rows} activeId={activeId} onSelect={(c) => setActiveId(c.id)}
                isSupport={() => false}
                badge={(c) => c.status === 'resolved' && filter !== 'resolved' ? <Pill tone="muted">Resolved</Pill> : null}
                empty={
                  <div className="flex flex-col items-center gap-2 px-6 py-14 text-center text-sm text-muted-foreground">
                    <Inbox className="h-6 w-6" />
                    {debounced ? 'No conversations match.' : filter === 'open' ? 'No open conversations. Inbox zero.' : filter === 'updates' ? 'Pickbid hasn’t sent anything yet.' : 'Nothing here.'}
                  </div>
                }
              />
              {list.hasMore && (
                <div className="p-3">
                  <button onClick={() => setPages((p) => p + 1)} className="w-full rounded-full border border-border py-2 text-xs font-medium text-muted-foreground hover:text-foreground">
                    Load more
                  </button>
                </div>
              )}
            </>
          )}
        </div>
        </>}
      </aside>

      <section className={cn('min-h-0 min-w-0', !activeId && 'hidden lg:block')}>
        {endpoints && activeId ? (
          <ChatThread
            key={activeId}
            endpoints={endpoints}
            uploadFolder="chat/support"
            onActivity={onActivity}
            placeholder="Reply as Pickbid Support"
            emptyHint={<>No messages yet. Your reply appears to them as <b>Pickbid Support</b>.</>}
            readOnly={(t) => t.conversation?.kind === 'updates' ? (
              <p className="border-t border-border bg-card px-4 py-3 text-center text-sm text-muted-foreground">
                Sent as Pickbid. Use Broadcast to announce, or New message to talk to this user.
              </p>
            ) : null}
            header={(t) => {
              const c = t.conversation;
              const updates = c?.kind === 'updates';
              const resolved = t.status === 'resolved';
              return (
                <header className="flex items-center gap-3 border-b border-border bg-card px-3 py-2.5">
                  <button onClick={() => setActiveId(null)} aria-label="Back to inbox" className="rounded-full p-1.5 hover:bg-foreground/5 lg:hidden">
                    <ArrowLeft className="h-5 w-5" />
                  </button>
                  {c && <ChatAvatar conversation={c} size={40} />}
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-2 truncate font-semibold">
                      <span className="truncate">{c?.title ?? ' '}</span>
                      {updates ? <Pill tone="muted">From Pickbid</Pill> : <Pill tone={resolved ? 'muted' : 'good'}>{resolved ? 'Resolved' : 'Open'}</Pill>}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">{c?.peer?.email ?? ''}</p>
                  </div>
                  {!updates && <button
                    aria-label={resolved ? 'Reopen' : 'Resolve'}
                    disabled={busy || t.state !== 'ready'}
                    onClick={() => setStatus(activeId, resolved ? 'open' : 'resolved', t.setStatus)}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground disabled:opacity-50"
                  >
                    {resolved ? <RotateCcw className="h-3.5 w-3.5" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                    <span className="hidden sm:inline">{resolved ? 'Reopen' : 'Resolve'}</span>
                  </button>}
                </header>
              );
            }}
          />
        ) : (
          <div className="chat-scope chat-wallpaper flex h-full flex-col items-center justify-center gap-2 px-8 text-center">
            <Inbox className="h-8 w-8 text-muted-foreground" />
            <p className="font-semibold">Help desk</p>
            <p className="max-w-xs text-sm text-muted-foreground">Pick a conversation to reply. Users write in from Messages → Pickbid Support.</p>
          </div>
        )}
      </section>
    </div>
  );
}
