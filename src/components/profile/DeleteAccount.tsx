'use client';

import { useRef, useState } from 'react';
import { signOut } from 'next-auth/react';
import { toast } from 'sonner';
import { AlertTriangle, Trash2 } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { AccountDeletionPreview } from '@/lib/types';

/** Must match the word `DELETE /api/profile/account` checks. */
const CONFIRM_WORD = 'DELETE';

/**
 * The account panel's last row, and the dialog behind it. The dialog first
 * loads what the deletion would take (every league this account created is
 * deleted with it), and only enables the button once the user types the word.
 */
export default function DeleteAccount() {
  const [open, setOpen] = useState(false);
  const [preview, setPreview] = useState<AccountDeletionPreview | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [typed, setTyped] = useState('');
  const [pending, setPending] = useState(false);

  // Each opening loads afresh; a slower answer from an earlier opening is dropped
  const request = useRef(0);

  function openDialog() {
    const id = ++request.current;
    setPreview(null);
    setLoadFailed(false);
    setTyped('');
    setOpen(true);
    fetch('/api/profile/account')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error())))
      .then((d: AccountDeletionPreview) => { if (id === request.current) setPreview(d); })
      .catch(() => { if (id === request.current) setLoadFailed(true); });
  }

  async function handleDelete() {
    if (pending || typed !== CONFIRM_WORD) return;
    setPending(true);
    try {
      const res = await fetch('/api/profile/account', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ confirm: CONFIRM_WORD }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => null))?.error ?? 'Failed to delete account');
      toast.success('Your account has been deleted');
      // The session cookie still names the deleted account; end it here
      await signOut({ redirect: true, redirectTo: '/' });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to delete account');
      setPending(false);
    }
  }

  const leagues = preview?.leagues ?? [];
  const cards = preview?.otherLeagueCards ?? 0;

  return (
    <>
      <div className="flex items-center justify-between gap-3 p-4">
        <span className="flex min-w-0 items-start gap-2.5">
          <Trash2 className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
          <span className="min-w-0">
            <span className="block text-sm font-medium text-foreground">Delete account</span>
            <span className="mt-0.5 block text-xs text-muted-foreground">
              Permanently remove your account and the leagues you created.
            </span>
          </span>
        </span>
        <button
          type="button"
          onClick={openDialog}
          className="shrink-0 cursor-pointer text-sm font-semibold text-destructive hover:underline"
        >
          Delete
        </button>
      </div>

      <Dialog open={open} onOpenChange={(next) => { if (!next && !pending) setOpen(false); }}>
        <DialogContent showCloseButton={false} className="sm:max-w-md">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full bg-destructive/10 text-destructive">
              <AlertTriangle className="size-4.5" />
            </span>
            <div className="min-w-0 space-y-1.5">
              <DialogTitle>Delete your account?</DialogTitle>
              <DialogDescription render={<div />}>
                <p>
                  Your profile, identity proof, badges and Pickbid messages will be removed. This
                  cannot be undone.
                </p>
              </DialogDescription>
            </div>
          </div>

          {loadFailed ? (
            <p className="text-sm text-destructive">Couldn’t load your account details. Close and try again.</p>
          ) : !preview ? (
            <div className="space-y-2">
              <div className="h-4 w-3/4 rounded bg-muted shimmer" />
              <div className="h-4 w-1/2 rounded bg-muted shimmer" />
            </div>
          ) : (
            <div className="space-y-3 text-sm text-muted-foreground">
              {leagues.length > 0 && (
                <div>
                  <p>
                    {leagues.length === 1 ? 'This league you created' : `These ${leagues.length} leagues you created`}{' '}
                    will be deleted too, with their teams, cards, matches and ledgers:
                  </p>
                  <ul className="mt-2 max-h-40 space-y-1 overflow-y-auto rounded-lg border border-border p-2">
                    {leagues.map((l) => (
                      <li key={l.id} className="flex justify-between gap-3">
                        <span className="truncate font-medium text-foreground">{l.name}</span>
                        <span className="shrink-0 tabular-nums">
                          {l.playerCount} card{l.playerCount === 1 ? '' : 's'}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {cards > 0 && (
                <p>
                  Your {cards === 1 ? 'card' : `${cards} cards`} in other organizers’ leagues will stay with
                  those leagues, no longer linked to you.
                </p>
              )}
              <label className="block">
                <span className="text-foreground">
                  Type <strong>{CONFIRM_WORD}</strong> to confirm
                </span>
                <Input
                  value={typed}
                  onChange={(e) => setTyped(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') handleDelete(); }}
                  disabled={pending}
                  autoComplete="off"
                  autoCapitalize="characters"
                  spellCheck={false}
                  className="mt-1.5 h-10"
                />
              </label>
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" size="lg" disabled={pending} onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              size="lg"
              disabled={pending || !preview || typed !== CONFIRM_WORD}
              onClick={handleDelete}
            >
              {pending && <span className="size-3.5 rounded-full border-2 border-current/30 border-t-current animate-spin" />}
              {pending ? 'Deleting…' : 'Delete account'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
