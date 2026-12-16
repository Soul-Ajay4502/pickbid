'use client';

import type { ReactNode } from 'react';
import { Camera, Gavel, Headset, Users } from 'lucide-react';
import type { ConversationSummary } from '@/lib/types';
import { markdownPreview } from '@/lib/chatMarkdown';
import { cloudinaryImage, cn } from '@/lib/utils';
import { initials, listTime } from './format';

/** A conversation's picture: its photo, the support or Pickbid mark, a group mark, or initials. */
export function ChatAvatar({ conversation, size = 48, support = false }: {
  conversation: Pick<ConversationSummary, 'kind' | 'title' | 'photo' | 'peer'>; size?: number; support?: boolean;
}) {
  const box = { width: size, height: size };
  if (support) {
    return (
      <span style={box} className="flex shrink-0 items-center justify-center rounded-full bg-(--chat-accent) text-white">
        <Headset style={{ width: size * 0.46, height: size * 0.46 }} />
      </span>
    );
  }
  // The user's side of it: no peer, because Pickbid isn't an account
  if (conversation.kind === 'updates' && !conversation.peer) {
    return (
      <span style={box} className="flex shrink-0 items-center justify-center rounded-full bg-linear-135 from-green-600 via-emerald-600 to-teal-600 text-white">
        <Gavel style={{ width: size * 0.46, height: size * 0.46 }} />
      </span>
    );
  }
  if (conversation.photo) {
    // eslint-disable-next-line @next/next/no-img-element -- sized by cloudinaryImage
    return <img src={cloudinaryImage(conversation.photo, { w: size * 2, h: size * 2 })} alt="" style={box} className="shrink-0 rounded-full object-cover" />;
  }
  return (
    <span style={box} className="flex shrink-0 items-center justify-center rounded-full bg-foreground/10 text-sm font-semibold text-foreground/70">
      {conversation.kind === 'group' ? <Users className="h-5 w-5" /> : initials(conversation.title)}
    </span>
  );
}

/** The line under the title: who said what last, with a photo marker. */
function Preview({ c }: { c: ConversationSummary }) {
  if (!c.lastMessage) return <span className="italic">No messages yet</span>;
  const { body, hasAttachment, mine } = c.lastMessage;
  return (
    <>
      {mine && <span className="text-muted-foreground">You: </span>}
      {hasAttachment && <Camera className="mr-1 inline h-3.5 w-3.5 -translate-y-px" />}
      {markdownPreview(body) || (hasAttachment ? 'Photo' : '')}
    </>
  );
}

export default function ConversationList({
  conversations, activeId, onSelect, isSupport, badge, empty,
}: {
  conversations: ConversationSummary[];
  activeId: string | null;
  onSelect: (c: ConversationSummary) => void;
  /** Whether a row shows the support mark rather than its own picture */
  isSupport: (c: ConversationSummary) => boolean;
  /** Extra marker beside the title, e.g. a resolved pill in the console */
  badge?: (c: ConversationSummary) => ReactNode;
  empty?: ReactNode;
}) {
  if (!conversations.length) return <>{empty}</>;
  return (
    <ul className="chat-scope divide-y divide-border/60">
      {conversations.map((c) => {
        const active = c.id === activeId;
        return (
          <li key={c.id}>
            <button
              onClick={() => onSelect(c)} aria-current={active ? 'true' : undefined}
              className={cn('flex w-full items-center gap-3 px-3 py-3 text-left transition-colors', active ? 'bg-foreground/7' : 'hover:bg-foreground/4')}
            >
              <ChatAvatar conversation={c} support={isSupport(c)} />
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <p className="flex min-w-0 items-center gap-1.5 truncate font-semibold">
                    <span className="truncate">{c.title}</span>
                    {badge?.(c)}
                  </p>
                  {c.lastMessage && (
                    <span className={cn('shrink-0 text-[11px]', c.unread ? 'font-semibold text-(--chat-accent)' : 'text-muted-foreground')}>
                      {listTime(c.lastMessage.at)}
                    </span>
                  )}
                </div>
                <div className="mt-0.5 flex items-center justify-between gap-2">
                  <p className="truncate text-[13px] text-muted-foreground"><Preview c={c} /></p>
                  {c.unread > 0 && (
                    <span className="min-w-5 shrink-0 rounded-full bg-(--chat-accent) px-1.5 text-center text-[11px] font-semibold leading-5 text-white">
                      {c.unread > 99 ? '99+' : c.unread}
                    </span>
                  )}
                </div>
              </div>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
