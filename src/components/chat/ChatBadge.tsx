'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { MessageCircle } from 'lucide-react';

/** Fired by chat screens after a send or a read, so the badge recounts at once. */
export const CHAT_CHANGED_EVENT = 'pickbid:chat-changed';

// A badge, not a conversation: a slow beat is plenty, and the inbox and open
// thread poll faster on their own. Hidden tabs don't ask at all.
const SYNC_MS = 45_000;

/**
 * The nav's Messages icon with its unread count. Rides on `NavBar`, so like
 * the rewards check-in it never runs on the immersive screens a whole hall
 * loads at once.
 */
export default function ChatBadge({ active }: { active: boolean }) {
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    let stopped = false;
    const sync = async () => {
      clearTimeout(timer);
      if (document.visibilityState === 'visible') {
        try {
          const res = await fetch('/api/chat/sync', { method: 'POST' });
          if (res.ok && !stopped) setUnread(((await res.json()) as { unread: number }).unread);
        } catch { /* offline — try again on the next beat */ }
      }
      if (!stopped) timer = setTimeout(sync, SYNC_MS);
    };
    sync();
    const onVisible = () => { if (document.visibilityState === 'visible') sync(); };
    window.addEventListener(CHAT_CHANGED_EVENT, sync);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      stopped = true;
      clearTimeout(timer);
      window.removeEventListener(CHAT_CHANGED_EVENT, sync);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  const label = unread ? `Messages, ${unread} unread` : 'Messages';
  return (
    <Link
      href="/messages" aria-label={label} title="Messages" aria-current={active ? 'page' : undefined}
      className="relative inline-flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground aria-[current=page]:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
    >
      <MessageCircle className="h-4.5 w-4.5" />
      {unread > 0 && (
        <span className="absolute -top-0.5 -right-0.5 min-w-4.5 rounded-full bg-green-600 px-1 text-center text-[10px] font-bold leading-4.5 text-white ring-2 ring-background">
          {unread > 99 ? '99+' : unread}
        </span>
      )}
    </Link>
  );
}
