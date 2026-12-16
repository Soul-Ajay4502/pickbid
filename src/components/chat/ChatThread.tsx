'use client';

import { Fragment, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { AlertCircle, Check, CheckCheck, ChevronDown, Clock3, ImagePlus, Loader2, SendHorizontal, X } from 'lucide-react';
import type { ChatMessage } from '@/lib/types';
import { CHAT_MESSAGE_MAX } from '@/lib/types';
import { checkImageFile, cloudinaryImage, cn, uploadFile } from '@/lib/utils';
import { useChatThread, type ChatEndpoints, type PendingMessage } from './useChatThread';
import ChatMarkdown from './ChatMarkdown';
import SoldCard from './SoldCard';
import { clockTime, dayLabel, sameDay } from './format';

type Thread = ReturnType<typeof useChatThread>;

interface Props {
  endpoints: ChatEndpoints;
  /** The bar above the messages; gets the live thread for its title and actions */
  header: (thread: Thread) => ReactNode;
  /** Shown in an empty thread */
  emptyHint?: ReactNode;
  /** A note above the composer, e.g. that a resolved conversation reopens */
  notice?: (thread: Thread) => ReactNode;
  /** Shown in place of the composer where the viewer can't write; null keeps the composer */
  readOnly?: (thread: Thread) => ReactNode;
  /** Cloudinary folder for attached images */
  uploadFolder: string;
  /** Called when the thread changes in a way the inbox should reflect */
  onActivity?: () => void;
  /** Placeholder in the message box */
  placeholder?: string;
}

/** A row on screen: a confirmed message, or one this tab is still sending. */
type Row =
  | { kind: 'message'; message: ChatMessage }
  | { kind: 'pending'; message: PendingMessage };

/** Consecutive rows grouped by calendar day. */
function byDay(rows: Row[]): Row[][] {
  const days: Row[][] = [];
  for (const row of rows) {
    const current = days.at(-1);
    if (current && sameDay(current[0].message.createdAt, row.message.createdAt)) current.push(row);
    else days.push([row]);
  }
  return days;
}

/** ✓ sent, ✓✓ delivered, blue ✓✓ read — or the clock and the warning while unconfirmed. */
function Ticks({ id, receipts }: { id: string; receipts: { read: string; delivered: string } }) {
  const n = Number(id);
  if (n <= Number(receipts.read)) return <CheckCheck aria-label="Read" className="h-3.75 w-3.75 text-(--chat-read)" />;
  if (n <= Number(receipts.delivered)) return <CheckCheck aria-label="Delivered" className="h-3.75 w-3.75" />;
  return <Check aria-label="Sent" className="h-3.75 w-3.75" />;
}

/** One message on the wallpaper. The console's broadcast preview draws with it too. */
export function Bubble({
  mine, first, body, attachmentUrl, time, status,
}: {
  mine: boolean; first: boolean; body: string; attachmentUrl: string | null; time: string; status?: ReactNode;
}) {
  return (
    <div className={cn('flex px-3 sm:px-[6%]', mine ? 'justify-end' : 'justify-start', first ? 'mt-2.5' : 'mt-0.5')}>
      <div
        className={cn(
          'relative max-w-[min(85%,34rem)] rounded-xl px-2 pt-1.5 pb-1 text-[14.5px] leading-snug text-(--chat-text) shadow-[0_1px_0.5px_oklch(0_0_0/0.13)]',
          mine ? 'bg-(--chat-out)' : 'bg-(--chat-in)',
          first && (mine ? 'rounded-tr-sm' : 'rounded-tl-sm'),
        )}
      >
        {attachmentUrl && (
          <a href={attachmentUrl} target="_blank" rel="noopener noreferrer" className="mb-1 block overflow-hidden rounded-lg">
            {/* eslint-disable-next-line @next/next/no-img-element -- Cloudinary-sized; next/image would re-proxy it */}
            <img
              src={cloudinaryImage(attachmentUrl, { w: 640, mode: 'limit' })}
              alt="Attached image" loading="lazy"
              className="max-h-80 w-full min-w-40 bg-black/5 object-cover"
            />
          </a>
        )}
        {/* Either way room is kept for the time, so it never sits on the last word:
            `.chat-md` reserves it after the text, the spacer under a bare image */}
        {body ? <ChatMarkdown text={body} /> : <span className="invisible inline-block w-18" aria-hidden />}
        <span className="absolute right-2 bottom-1 flex items-center gap-0.5 text-[11px] text-(--chat-meta)">
          {time}
          {status}
        </span>
      </div>
    </div>
  );
}

export default function ChatThread({ endpoints, header, emptyHint, notice, readOnly, uploadFolder, onActivity, placeholder = 'Type a message' }: Props) {
  const thread = useChatThread(endpoints, onActivity);
  const { state, messages, pending, hasMore, loadingOlder, receipts } = thread;

  const scroller = useRef<HTMLDivElement>(null);
  const atBottom = useRef(true);
  const [unseen, setUnseen] = useState(0);
  // Where the view was before older history was prepended, so it stays put
  const restoreFrom = useRef<number | null>(null);
  const lastKey = useRef('');
  const content = useRef<HTMLDivElement>(null);

  // Images load after the jump to the bottom and push it up; a reader who was
  // at the bottom stays there as the content grows
  useEffect(() => {
    const el = scroller.current;
    const inner = content.current;
    if (!el || !inner) return;
    const observer = new ResizeObserver(() => { if (atBottom.current) el.scrollTop = el.scrollHeight; });
    observer.observe(inner);
    return () => observer.disconnect();
  }, [state]);

  const rows: Row[] = [
    ...messages.map((message) => ({ kind: 'message', message }) as Row),
    ...pending.map((message) => ({ kind: 'pending', message }) as Row),
  ];
  const tail = rows.at(-1);
  const tailKey = tail ? (tail.kind === 'message' ? tail.message.id : tail.message.clientId) : '';
  const locked = readOnly?.(thread);
  const tailMine = tail ? (tail.kind === 'pending' || tail.message.mine) : false;

  // New at the bottom: follow it if the reader was there or sent it; else count it
  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el) return;
    if (restoreFrom.current !== null) {
      el.scrollTop = el.scrollHeight - restoreFrom.current;
      restoreFrom.current = null;
      return;
    }
    if (!tailKey || tailKey === lastKey.current) return;
    const firstPaint = lastKey.current === '';
    lastKey.current = tailKey;
    if (firstPaint || atBottom.current || tailMine) {
      el.scrollTop = el.scrollHeight;
      setUnseen(0);
    } else {
      setUnseen((n) => n + 1);
    }
  }, [tailKey, tailMine, messages.length]);

  function onScroll() {
    const el = scroller.current;
    if (!el) return;
    atBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
    if (atBottom.current && unseen) setUnseen(0);
  }

  function olderPage() {
    const el = scroller.current;
    if (el) restoreFrom.current = el.scrollHeight - el.scrollTop;
    thread.loadOlder();
  }

  function toBottom() {
    const el = scroller.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
    setUnseen(0);
  }

  return (
    <div className="chat-scope flex h-full min-h-0 flex-col">
      {header(thread)}

      <div className="relative min-h-0 flex-1">
        <div
          ref={scroller} onScroll={onScroll}
          className="chat-wallpaper absolute inset-0 overflow-y-auto overscroll-contain pb-3"
          role="log" aria-live="polite" aria-relevant="additions"
        >
          {state === 'loading' && (
            <div className="flex h-full items-center justify-center text-(--chat-meta)">
              <Loader2 className="h-5 w-5 animate-spin" />
            </div>
          )}
          {state === 'missing' && (
            <p className="p-8 text-center text-sm text-(--chat-meta)">This conversation isn&apos;t available.</p>
          )}
          {state === 'error' && (
            <p className="p-8 text-center text-sm text-(--chat-meta)">Couldn&apos;t load messages. Check your connection and reopen the chat.</p>
          )}

          {state === 'ready' && (
            <div ref={content}>
              {hasMore && (
                <div className="flex justify-center pt-3">
                  <button
                    onClick={olderPage} disabled={loadingOlder}
                    className="rounded-full bg-(--chat-chip) px-3 py-1 text-xs text-(--chat-meta) shadow-sm hover:text-(--chat-text) disabled:opacity-60"
                  >
                    {loadingOlder ? 'Loading…' : 'Load earlier messages'}
                  </button>
                </div>
              )}

              {rows.length === 0 && emptyHint && (
                <div className="mx-auto mt-10 max-w-sm rounded-xl bg-(--chat-chip) px-5 py-4 text-center text-sm text-(--chat-meta) shadow-sm">
                  {emptyHint}
                </div>
              )}

              {/* One section per day, so each day's chip floats only over its own day */}
              {byDay(rows).map((day) => (
                <section key={day[0].kind === 'message' ? day[0].message.id : day[0].message.clientId}>
                  <div className="sticky top-2 z-10 flex justify-center pt-3 pb-1">
                    <span className="rounded-lg bg-(--chat-chip) px-3 py-1 text-[12px] text-(--chat-meta) shadow-sm">{dayLabel(day[0].message.createdAt)}</span>
                  </div>
              {day.map((row, i) => {
                const prev = day[i - 1];
                const at = row.message.createdAt;
                const mine = row.kind === 'pending' || row.message.mine;
                const prevMine = prev ? prev.kind === 'pending' || prev.message.mine : null;
                const first = prevMine !== mine;

                const status = row.kind === 'pending'
                  ? row.message.state === 'sending'
                    ? <Clock3 aria-label="Sending" className="h-3 w-3" />
                    : <AlertCircle aria-label="Not sent" className="h-3.5 w-3.5 text-red-500" />
                  : row.message.mine ? <Ticks id={row.message.id} receipts={receipts} /> : null;

                return (
                  <Fragment key={row.kind === 'message' ? row.message.id : row.message.clientId}>
                    {row.kind === 'message' && row.message.card ? (
                      <SoldCard card={row.message.card} mine={mine} first={first} time={clockTime(at)} status={status} />
                    ) : (
                      <Bubble
                        mine={mine} first={first} body={row.message.body} attachmentUrl={row.message.attachmentUrl}
                        time={clockTime(at)} status={status}
                      />
                    )}
                    {row.kind === 'pending' && row.message.state === 'failed' && (
                      <div className="flex justify-end gap-3 px-3 pt-1 text-[11px] sm:px-[6%]">
                        <span className="text-red-500">Not sent.</span>
                        <button onClick={() => thread.retry(row.message.clientId)} className="font-semibold text-(--chat-accent) hover:underline">Retry</button>
                        <button onClick={() => thread.discard(row.message.clientId)} className="text-(--chat-meta) hover:underline">Discard</button>
                      </div>
                    )}
                  </Fragment>
                );
              })}
                </section>
              ))}
            </div>
          )}
        </div>

        {unseen > 0 && (
          <button
            onClick={toBottom} aria-label={`${unseen} new message${unseen === 1 ? '' : 's'}`}
            className="absolute right-4 bottom-3 flex h-10 w-10 items-center justify-center rounded-full bg-(--chat-chip) text-(--chat-meta) shadow-md"
          >
            <ChevronDown className="h-5 w-5" />
            <span className="absolute -top-1.5 -right-1 min-w-5 rounded-full bg-(--chat-accent) px-1 text-[11px] font-semibold leading-5 text-white">{unseen}</span>
          </button>
        )}
      </div>

      {notice?.(thread)}
      {locked ?? (
        <Composer
          disabled={state !== 'ready'} placeholder={placeholder} uploadFolder={uploadFolder}
          onSend={(body, url) => thread.send(body, url)}
        />
      )}
    </div>
  );
}

function Composer({
  onSend, disabled, placeholder, uploadFolder,
}: {
  onSend: (body: string, attachmentUrl: string | null) => void; disabled: boolean; placeholder: string; uploadFolder: string;
}) {
  const [text, setText] = useState('');
  const [attachment, setAttachment] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const box = useRef<HTMLTextAreaElement>(null);
  const file = useRef<HTMLInputElement>(null);

  // Grow with the text up to about six lines, then scroll inside
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 144)}px`;
  }, [text]);

  const body = text.trim();
  const canSend = !disabled && !uploading && (body.length > 0 || attachment !== null) && body.length <= CHAT_MESSAGE_MAX;

  function submit() {
    if (!canSend) return;
    onSend(body, attachment);
    setText('');
    setAttachment(null);
    box.current?.focus();
  }

  async function pick(f: File | undefined) {
    if (!f) return;
    const problem = checkImageFile(f);
    if (problem) { toast.error(problem); return; }
    setUploading(true);
    try {
      setAttachment(await uploadFile(f, uploadFolder));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Image upload failed');
    } finally {
      setUploading(false);
      if (file.current) file.current.value = '';
    }
  }

  return (
    <div className="border-t border-border bg-card px-2 py-2 sm:px-3">
      {attachment && (
        <div className="mb-2 ml-11 inline-flex items-start gap-1">
          {/* eslint-disable-next-line @next/next/no-img-element -- a just-uploaded preview */}
          <img src={cloudinaryImage(attachment, { w: 160, h: 160 })} alt="Image to send" className="h-20 w-20 rounded-lg object-cover" />
          <button onClick={() => setAttachment(null)} aria-label="Remove image" className="rounded-full bg-foreground/10 p-0.5 hover:bg-foreground/20">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
      <div className="flex items-end gap-1.5">
        <input ref={file} type="file" accept="image/*" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
        <button
          type="button" onClick={() => file.current?.click()} disabled={disabled || uploading}
          aria-label="Attach an image" title="Attach an image"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-foreground/5 hover:text-foreground disabled:opacity-50"
        >
          {uploading ? <Loader2 className="h-5 w-5 animate-spin" /> : <ImagePlus className="h-5 w-5" />}
        </button>
        <textarea
          ref={box} rows={1} value={text} disabled={disabled}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            // Enter sends on a keyboard; on a touch screen it's a new line, as on a phone
            const touch = window.matchMedia('(pointer: coarse)').matches;
            if (e.key === 'Enter' && !e.shiftKey && !touch && !e.nativeEvent.isComposing) {
              e.preventDefault();
              submit();
            }
          }}
          placeholder={placeholder} aria-label="Message"
          className="max-h-36 min-h-10 flex-1 resize-none rounded-3xl border border-border bg-background px-4 py-2.25 text-[15px] leading-snug outline-none placeholder:text-muted-foreground focus:border-(--chat-accent)/60"
        />
        <button
          type="button" onClick={submit} disabled={!canSend} aria-label="Send"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-(--chat-accent) text-white transition-opacity disabled:opacity-40"
        >
          <SendHorizontal className="h-4.5 w-4.5" />
        </button>
      </div>
      {body.length > CHAT_MESSAGE_MAX && (
        <p className="mt-1 ml-12 text-xs text-red-500">{body.length - CHAT_MESSAGE_MAX} characters over the limit</p>
      )}
    </div>
  );
}
