'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { ImagePlus, Loader2, Megaphone, X } from 'lucide-react';
import { CHAT_MESSAGE_MAX, type Broadcast } from '@/lib/types';
import { checkImageFile, cloudinaryImage, uploadFile } from '@/lib/utils';
import ConfirmDialog from '@/components/ui/confirm-dialog';
import { Bubble } from '@/components/chat/ChatThread';
import { clockTime } from '@/components/chat/format';
import { newClientId } from '@/components/chat/useChatThread';
import { dateTime, num, Panel } from './ui';

// The endpoint's page size, which paging by the rows on screen depends on
const PAGE_SIZE = 10;

const accounts = (n: number) => `${num(n)} account${n === 1 ? '' : 's'}`;

/** One message to every account, sent as Pickbid, with a preview of what they'll see. */
export default function BroadcastTab({ userCount }: { userCount: number }) {
  const [text, setText] = useState('');
  const [attachment, setAttachment] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [history, setHistory] = useState<{ rows: Broadcast[]; hasMore: boolean } | null>(null);
  const [failed, setFailed] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  // Kept until a send succeeds, so retrying after a lost reply can't announce
  // twice; any edit makes it a different announcement and drops the key
  const clientId = useRef<string | null>(null);

  const body = text.trim();
  const over = body.length - CHAT_MESSAGE_MAX;
  const canSend = !uploading && (body.length > 0 || attachment !== null) && over <= 0;

  const loadPage = useCallback(async (page: number) => {
    const res = await fetch(`/api/admin/broadcasts?page=${page}`, { cache: 'no-store' });
    if (!res.ok) throw new Error();
    return (await res.json()) as { rows: Broadcast[]; hasMore: boolean };
  }, []);

  useEffect(() => {
    let cancelled = false;
    loadPage(1)
      .then((page) => { if (!cancelled) setHistory(page); })
      .catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; };
  }, [loadPage]);

  async function loadMore() {
    if (!history) return;
    setLoadingMore(true);
    try {
      const next = await loadPage(Math.floor(history.rows.length / PAGE_SIZE) + 1);
      const seen = new Set(history.rows.map((b) => b.id));
      setHistory({ rows: [...history.rows, ...next.rows.filter((b) => !seen.has(b.id))], hasMore: next.hasMore });
    } catch {
      toast.error('Couldn’t load earlier broadcasts');
    } finally {
      setLoadingMore(false);
    }
  }

  function edit(next: { text?: string; attachment?: string | null }) {
    clientId.current = null;
    if (next.text !== undefined) setText(next.text);
    if (next.attachment !== undefined) setAttachment(next.attachment);
  }

  async function pick(f: File | undefined) {
    if (!f) return;
    const problem = checkImageFile(f);
    if (problem) { toast.error(problem); return; }
    setUploading(true);
    try {
      edit({ attachment: await uploadFile(f, 'chat/broadcasts') });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Image upload failed');
    } finally {
      setUploading(false);
      if (file.current) file.current.value = '';
    }
  }

  async function send() {
    clientId.current ??= newClientId();
    try {
      const res = await fetch('/api/admin/broadcasts', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ body, attachmentUrl: attachment, clientId: clientId.current }),
      });
      if (!res.ok) throw new Error();
      const { broadcast } = (await res.json()) as { broadcast: Broadcast };
      setHistory((h) => ({ rows: [broadcast, ...(h?.rows ?? []).filter((b) => b.id !== broadcast.id)], hasMore: h?.hasMore ?? false }));
      setFailed(false);
      edit({ text: '', attachment: null });
      setConfirming(false);
      toast.success(`Sent to ${accounts(broadcast.recipientCount)}`);
    } catch {
      // The dialog stays open, and the same key is reused, so it can be retried
      toast.error('Couldn’t confirm the broadcast was sent. Try again; it won’t go out twice.');
    }
  }

  return (
    <div className="grid items-start gap-6 lg:grid-cols-2">
      <Panel eyebrow="New announcement" title="Message everyone">
        <textarea
          value={text} onChange={(e) => edit({ text: e.target.value })} rows={9} aria-label="Announcement"
          placeholder={'## What’s new\n\nWrite in **markdown**…'}
          className="w-full resize-y rounded-xl border border-border bg-background px-4 py-3 text-[15px] leading-relaxed outline-none placeholder:text-muted-foreground focus:border-(--lp-gold)/60"
        />
        <p className="mt-1.5 text-xs text-muted-foreground">
          {over > 0
            ? <span className="text-red-500">{num(over)} characters over the limit</span>
            : <>Supports **bold**, _italic_, # headings, - lists, tables and [links](https://…)</>}
        </p>

        {attachment && (
          <div className="mt-3 inline-flex items-start gap-1">
            {/* eslint-disable-next-line @next/next/no-img-element -- a just-uploaded preview */}
            <img src={cloudinaryImage(attachment, { w: 160, h: 160 })} alt="Image to send" className="h-20 w-20 rounded-lg object-cover" />
            <button onClick={() => edit({ attachment: null })} aria-label="Remove image" className="rounded-full bg-foreground/10 p-0.5 hover:bg-foreground/20">
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <input ref={file} type="file" accept="image/*" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
          <button
            onClick={() => file.current?.click()} disabled={uploading}
            className="inline-flex h-10 items-center gap-2 rounded-full border border-border px-4 text-sm text-muted-foreground hover:text-foreground disabled:opacity-50"
          >
            {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />} {attachment ? 'Replace image' : 'Add image'}
          </button>
          <button
            onClick={() => setConfirming(true)} disabled={!canSend}
            className="inline-flex h-10 items-center gap-2 rounded-full bg-(--lp-cta) px-5 text-sm font-semibold text-(--lp-cta-fg) disabled:opacity-40"
          >
            <Megaphone className="h-4 w-4" /> Send to {accounts(userCount)}
          </button>
        </div>

        <p className="mt-6 mb-2 text-xs font-medium text-muted-foreground">Preview</p>
        <div className="chat-scope chat-wallpaper min-h-24 rounded-xl py-3">
          {body || attachment
            ? <Bubble mine={false} first body={body} attachmentUrl={attachment} time={clockTime(new Date().toISOString())} />
            : <p className="px-4 py-6 text-center text-sm text-(--chat-meta)">What you write appears here as users will see it, from Pickbid.</p>}
        </div>
      </Panel>

      <Panel eyebrow="History" title="Sent announcements">
        {failed ? (
          <p className="py-8 text-center text-sm text-muted-foreground">Couldn’t load past announcements.</p>
        ) : history === null ? (
          <div className="flex justify-center py-8 text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin" /></div>
        ) : history.rows.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">Nothing sent yet.</p>
        ) : (
          <ul className="space-y-4">
            {history.rows.map((b) => (
              <li key={b.id}>
                <p className="mb-1.5 text-xs text-muted-foreground">{dateTime(b.createdAt)} · {accounts(b.recipientCount)}</p>
                <div className="chat-scope chat-wallpaper rounded-xl pt-0.5 pb-3">
                  <Bubble mine={false} first body={b.body} attachmentUrl={b.attachmentUrl} time={clockTime(b.createdAt)} />
                </div>
              </li>
            ))}
          </ul>
        )}
        {history?.hasMore && (
          <button
            onClick={loadMore} disabled={loadingMore}
            className="mt-4 w-full rounded-full border border-border py-2 text-xs font-medium text-muted-foreground hover:text-foreground disabled:opacity-60"
          >
            {loadingMore ? 'Loading…' : 'Load more'}
          </button>
        )}
      </Panel>

      <ConfirmDialog
        open={confirming}
        title={`Send to ${accounts(userCount)}?`}
        description="Everyone with an account gets this from Pickbid in their Messages. It can’t be edited or taken back."
        confirmLabel="Send announcement" pendingLabel="Sending…" destructive={false}
        onConfirm={send} onClose={() => setConfirming(false)}
      />
    </div>
  );
}
