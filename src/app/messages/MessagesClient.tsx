'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { ArrowLeft, Headset, Loader2, MessageCircle, Search } from 'lucide-react';
import type { ConversationSummary } from '@/lib/types';
import { cn } from '@/lib/utils';
import ChatThread from '@/components/chat/ChatThread';
import ConversationList, { ChatAvatar } from '@/components/chat/ConversationList';
import { CHAT_CHANGED_EVENT } from '@/components/chat/ChatBadge';
import type { ChatEndpoints } from '@/components/chat/useChatThread';

const LIST_POLL_MS = 10_000;

/** Tell the nav badge to recount now rather than on its next beat. */
const announce = () => window.dispatchEvent(new Event(CHAT_CHANGED_EVENT));

function selectInUrl(id: string | null) {
  const url = new URL(window.location.href);
  if (id) url.searchParams.set('c', id); else url.searchParams.delete('c');
  history.replaceState(null, '', url);
}

export default function MessagesClient({ initial }: { initial: string | null }) {
  const [conversations, setConversations] = useState<ConversationSummary[] | null>(null);
  const [activeId, setActiveId] = useState<string | null>(initial === 'support' ? null : initial);
  const [openingSupport, setOpeningSupport] = useState(false);
  const [query, setQuery] = useState('');

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/chat/conversations', { cache: 'no-store' });
      if (!res.ok) throw new Error();
      setConversations(((await res.json()) as { conversations: ConversationSummary[] }).conversations);
    } catch {
      setConversations((c) => c ?? []);
    }
  }, []);

  // The list refreshes on a slow beat while visible; the open thread polls itself
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const tick = async () => {
      if (document.visibilityState === 'visible') await load();
      timer = setTimeout(tick, LIST_POLL_MS);
    };
    tick();
    return () => clearTimeout(timer);
  }, [load]);

  const select = useCallback((id: string | null) => {
    setActiveId(id);
    selectInUrl(id);
  }, []);

  const openSupport = useCallback(async () => {
    setOpeningSupport(true);
    try {
      const res = await fetch('/api/chat/support', { method: 'POST' });
      if (!res.ok) throw new Error();
      const { id } = (await res.json()) as { id: string };
      select(id);
      await load();
    } catch {
      toast.error('Couldn’t open support. Try again.');
    } finally {
      setOpeningSupport(false);
    }
  }, [load, select]);

  // `?c=support` — the "Help & support" link — opens the help desk directly.
  // The fetch resolves before any state is set.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { if (initial === 'support') openSupport(); }, [initial, openSupport]);

  const support = conversations?.find((c) => c.kind === 'support') ?? null;
  const active = conversations?.find((c) => c.id === activeId) ?? null;
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = conversations ?? [];
    return q ? list.filter((c) => c.title.toLowerCase().includes(q)) : list;
  }, [conversations, query]);

  const endpoints = useMemo<ChatEndpoints | null>(() => activeId ? {
    thread: `/api/chat/conversations/${encodeURIComponent(activeId)}/messages`,
    markRead: (upTo) => fetch(`/api/chat/conversations/${encodeURIComponent(activeId)}/read`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ upTo }),
    }),
  } : null, [activeId]);

  const onActivity = useCallback(() => { load(); announce(); }, [load]);

  return (
    <div className="chat-scope mx-auto h-[calc(100dvh-4rem-1px)] max-w-7xl md:px-4 md:py-4 lg:px-8">
      <div className="grid h-full grid-cols-1 overflow-hidden border-border bg-card md:grid-cols-[22rem_minmax(0,1fr)] md:rounded-2xl md:border md:shadow-sm">
        {/* Inbox */}
        <aside className={cn('flex min-h-0 min-w-0 flex-col border-border md:border-r', activeId && 'hidden md:flex')}>
          <div className="px-4 pt-4 pb-3">
            <h1 className="text-2xl font-bold tracking-tight">Chats</h1>
            <label className="mt-3 flex h-9 items-center gap-2 rounded-full bg-foreground/5 px-3 text-sm">
              <Search className="h-4 w-4 text-muted-foreground" />
              <input
                value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search chats"
                className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted-foreground"
              />
            </label>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto">
            {conversations === null ? (
              <div className="flex justify-center py-10 text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin" /></div>
            ) : (
              <>
                {/* Support is always one tap away, even before its first message */}
                {!support && !query && (
                  <button
                    onClick={openSupport} disabled={openingSupport}
                    className="flex w-full items-center gap-3 border-b border-border/60 px-3 py-3 text-left hover:bg-foreground/4 disabled:opacity-60"
                  >
                    <ChatAvatar conversation={{ kind: 'support', title: 'Pickbid Support', photo: null, peer: null }} support />
                    <div className="min-w-0">
                      <p className="font-semibold">Pickbid Support</p>
                      <p className="truncate text-[13px] text-muted-foreground">Questions, problems, feedback — ask us anything</p>
                    </div>
                    {openingSupport && <Loader2 className="ml-auto h-4 w-4 animate-spin text-muted-foreground" />}
                  </button>
                )}
                <ConversationList
                  conversations={shown} activeId={activeId} onSelect={(c) => select(c.id)}
                  isSupport={(c) => c.kind === 'support'}
                  empty={query ? <p className="px-4 py-8 text-center text-sm text-muted-foreground">No chats match “{query}”.</p> : null}
                />
              </>
            )}
          </div>
        </aside>

        {/* Thread */}
        <section className={cn('min-h-0 min-w-0', !activeId && 'hidden md:block')}>
          {endpoints && activeId ? (
            <ChatThread
              key={activeId}
              endpoints={endpoints}
              uploadFolder="chat"
              onActivity={onActivity}
              emptyHint={
                active?.kind === 'support'
                  ? <>Tell us what you need help with: a league, an auction, your account, anything. We usually reply within a day.</>
                  : <>Say hello 👋</>
              }
              notice={(t) => t.status === 'resolved' && t.conversation?.kind === 'support' ? (
                <p className="border-t border-border bg-card px-4 py-2 text-center text-xs text-muted-foreground">
                  This conversation was marked resolved. Send a message to reopen it.
                </p>
              ) : null}
              readOnly={(t) => (t.conversation ?? active)?.kind === 'updates' ? (
                <p className="border-t border-border bg-card px-4 py-3 text-center text-sm text-muted-foreground">
                  Only Pickbid can post here.{' '}
                  <button onClick={openSupport} disabled={openingSupport} className="font-semibold text-(--chat-accent) hover:underline disabled:opacity-60">
                    Message support
                  </button>
                </p>
              ) : null}
              header={(t) => {
                const c = t.conversation ?? active;
                const isSupport = c?.kind === 'support';
                return (
                  <header className="flex items-center gap-3 border-b border-border bg-card px-3 py-2.5">
                    <button onClick={() => select(null)} aria-label="Back to chats" className="rounded-full p-1.5 hover:bg-foreground/5 md:hidden">
                      <ArrowLeft className="h-5 w-5" />
                    </button>
                    {c && <ChatAvatar conversation={c} size={40} support={isSupport} />}
                    <div className="min-w-0">
                      <p className="truncate font-semibold">{c?.title ?? ' '}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {isSupport ? (t.status === 'resolved' ? 'Resolved' : 'The Pickbid team · usually replies within a day') : c?.kind === 'updates' ? 'Announcements and auction updates' : c?.kind === 'group' ? 'Group' : ''}
                      </p>
                    </div>
                  </header>
                );
              }}
            />
          ) : (
            <div className="chat-wallpaper flex h-full flex-col items-center justify-center gap-3 px-8 text-center">
              <span className="flex h-16 w-16 items-center justify-center rounded-full bg-card shadow-sm">
                <MessageCircle className="h-7 w-7 text-(--chat-accent)" />
              </span>
              <p className="text-lg font-semibold">Pickbid Messages</p>
              <p className="max-w-sm text-sm text-muted-foreground">
                Pick a chat to start messaging. Need a hand? Pickbid Support is at the top of your chats.
              </p>
              {!support && (
                <button
                  onClick={openSupport} disabled={openingSupport}
                  className="mt-2 inline-flex items-center gap-2 rounded-full bg-(--chat-accent) px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
                >
                  <Headset className="h-4 w-4" /> Contact support
                </button>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
