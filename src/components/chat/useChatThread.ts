'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { ChatMessage, ChatThreadPage, ConversationStatus, ConversationSummary } from '@/lib/types';

/**
 * Where a thread lives. The user screens and the owner console differ only in
 * these, so one hook and one `ChatThread` serve both — and the direct and
 * group chats to come.
 */
export interface ChatEndpoints {
  /** GET a page (`?after`, `?before`) and POST a message */
  thread: string;
  /** Tell the server the viewer has read up to `upTo` */
  markRead: (upTo: string) => Promise<unknown>;
}

/** A message the server hasn't confirmed yet. */
export interface PendingMessage {
  clientId: string;
  body: string;
  attachmentUrl: string | null;
  createdAt: string;
  state: 'sending' | 'failed';
}

type ThreadResponse = ChatThreadPage & { conversation?: ConversationSummary | null };

// Polling is the transport: Vercel functions can't hold a socket. A thread
// that's being talked in checks often; one that's gone quiet backs off. Hidden
// tabs don't poll at all, and catch up the moment they're shown again.
const POLL_ACTIVE_MS = 3000;
const POLL_IDLE_MS = 8000;
const IDLE_AFTER_MS = 60_000;

const byId = (a: ChatMessage, b: ChatMessage) => Number(a.id) - Number(b.id);

/** Merge confirmed messages in, deduplicated by id and kept in id order. */
function merge(current: ChatMessage[], incoming: ChatMessage[]): ChatMessage[] {
  if (!incoming.length) return current;
  const seen = new Set(current.map((m) => m.id));
  const fresh = incoming.filter((m) => !seen.has(m.id));
  return fresh.length ? [...current, ...fresh].sort(byId) : current;
}

/** The key that makes a send safe to retry. */
export function newClientId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

export function useChatThread(endpoints: ChatEndpoints, onActivity?: () => void) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [pending, setPending] = useState<PendingMessage[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [receipts, setReceipts] = useState({ read: '0', delivered: '0' });
  const [status, setStatus] = useState<ConversationStatus>('open');
  const [conversation, setConversation] = useState<ConversationSummary | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'missing' | 'error'>('loading');
  const [loadingOlder, setLoadingOlder] = useState(false);

  // Read by the poll loop and the senders without re-subscribing them
  const latest = useRef({ messages, pending, endpoints, onActivity });
  useEffect(() => { latest.current = { messages, pending, endpoints, onActivity }; });
  const lastActivity = useRef(0);
  const markedUpTo = useRef('0');

  const absorb = useCallback((page: ThreadResponse) => {
    setMessages((m) => merge(m, page.messages));
    // A poll can carry back a message this tab sent and is still waiting on
    const confirmed = new Set(page.messages.map((m) => m.clientId));
    if (confirmed.size) setPending((p) => p.filter((x) => !confirmed.has(x.clientId)));
    setReceipts({ read: page.readUpTo, delivered: page.deliveredUpTo });
    setStatus(page.status);
    if (page.conversation) setConversation(page.conversation);
    if (page.messages.length) lastActivity.current = Date.now();
  }, []);

  // First page. Callers key the component by conversation, so switching
  // conversation mounts a fresh thread rather than reusing this state.
  useEffect(() => {
    let cancelled = false;
    markedUpTo.current = '0';
    lastActivity.current = Date.now();
    (async () => {
      try {
        const res = await fetch(endpoints.thread, { cache: 'no-store' });
        if (cancelled) return;
        if (res.status === 404 || res.status === 401) { setState('missing'); return; }
        if (!res.ok) throw new Error();
        const page = (await res.json()) as ThreadResponse;
        if (cancelled) return;
        setMessages(page.messages);
        setPending([]);
        setHasMore(page.hasMore);
        absorb(page);
        setState('ready');
      } catch {
        if (!cancelled) setState('error');
      }
    })();
    return () => { cancelled = true; };
  }, [endpoints.thread, absorb]);

  // The poll: newer than the last confirmed message, while the tab is visible
  useEffect(() => {
    if (state !== 'ready') return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;

    const tick = async () => {
      if (stopped) return;
      if (document.visibilityState === 'visible') {
        const { messages: current, endpoints: ep, onActivity: notify } = latest.current;
        const after = current.at(-1)?.id ?? '0';
        try {
          const res = await fetch(`${ep.thread}?after=${after}`, { cache: 'no-store' });
          if (res.ok && !stopped) {
            const page = (await res.json()) as ThreadResponse;
            absorb(page);
            if (page.messages.length) notify?.();
          }
        } catch { /* offline — the next tick retries */ }
      }
      if (stopped) return;
      const idle = Date.now() - lastActivity.current > IDLE_AFTER_MS;
      timer = setTimeout(tick, idle ? POLL_IDLE_MS : POLL_ACTIVE_MS);
    };
    timer = setTimeout(tick, POLL_ACTIVE_MS);

    // Coming back to the tab checks at once rather than waiting out the timer
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return;
      clearTimeout(timer);
      lastActivity.current = Date.now();
      tick();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [state, endpoints.thread, absorb]);

  // Read receipt: whenever the newest message from the other side is on a
  // visible screen. Sent once per new high-water mark, never backwards.
  useEffect(() => {
    const send = () => {
      if (document.visibilityState !== 'visible') return;
      const newest = latest.current.messages.at(-1);
      if (!newest || Number(newest.id) <= Number(markedUpTo.current)) return;
      markedUpTo.current = newest.id;
      latest.current.endpoints.markRead(newest.id)
        .then(() => latest.current.onActivity?.())
        .catch(() => { markedUpTo.current = '0'; });
    };
    send();
    document.addEventListener('visibilitychange', send);
    return () => document.removeEventListener('visibilitychange', send);
  }, [messages]);

  const post = useCallback(async (item: PendingMessage) => {
    const { endpoints: ep, onActivity: notify } = latest.current;
    try {
      const res = await fetch(ep.thread, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ body: item.body, attachmentUrl: item.attachmentUrl, clientId: item.clientId }),
      });
      if (!res.ok) throw new Error();
      const { message } = (await res.json()) as { message: ChatMessage };
      setMessages((m) => merge(m, [message]));
      setPending((p) => p.filter((x) => x.clientId !== item.clientId));
      setStatus('open');
      lastActivity.current = Date.now();
      notify?.();
    } catch {
      setPending((p) => p.map((x) => (x.clientId === item.clientId ? { ...x, state: 'failed' } : x)));
    }
  }, []);

  /** Show the message at once, then confirm it. A failure stays on screen to retry. */
  const send = useCallback((body: string, attachmentUrl: string | null = null) => {
    const item: PendingMessage = {
      clientId: newClientId(), body, attachmentUrl, createdAt: new Date().toISOString(), state: 'sending',
    };
    setPending((p) => [...p, item]);
    post(item);
  }, [post]);

  /** Retry a failed send under the same clientId, so it can't post twice. */
  const retry = useCallback((clientId: string) => {
    const failed = latest.current.pending.find((x) => x.clientId === clientId);
    if (!failed) return;
    const again: PendingMessage = { ...failed, state: 'sending' };
    setPending((p) => p.map((x) => (x.clientId === clientId ? again : x)));
    post(again);
  }, [post]);

  const discard = useCallback((clientId: string) => {
    setPending((p) => p.filter((x) => x.clientId !== clientId));
  }, []);

  const loadOlder = useCallback(async () => {
    const first = latest.current.messages[0];
    if (!first || loadingOlder) return;
    setLoadingOlder(true);
    try {
      const res = await fetch(`${latest.current.endpoints.thread}?before=${first.id}`, { cache: 'no-store' });
      if (!res.ok) throw new Error();
      const page = (await res.json()) as ThreadResponse;
      setMessages((m) => merge(m, page.messages));
      setHasMore(page.hasMore);
    } catch {
      /* the button stays, so it can be tried again */
    } finally {
      setLoadingOlder(false);
    }
  }, [loadingOlder]);

  return {
    state, messages, pending, hasMore, loadingOlder, receipts, status, conversation,
    setStatus, send, retry, discard, loadOlder,
  };
}
