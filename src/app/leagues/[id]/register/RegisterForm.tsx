'use client';

import { useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import { ArrowLeft } from 'lucide-react';
import PlayerForm, { type CardDraft, type PlayerFormData } from '@/components/PlayerForm';
import CardDraftPreview, { type CardPreviewLeague } from '@/components/CardDraftPreview';
import ConfirmDialog from '@/components/ui/confirm-dialog';
import { displayBroadcast } from '@/components/broadcast/font';
import { generateToken, sanitizeFolder, uploadFile } from '@/lib/utils';
import '@/components/broadcast/broadcast.css';

interface RegisterFormProps {
  /** The league's own scalars: its name, and the design its cards are drawn in. */
  league: CardPreviewLeague;
  paymentProofRequired: boolean;
  /** Whether the league page will open for this visitor — see the page. */
  canViewLeague: boolean;
}

/** A card the API held back as a likely duplicate, waiting on "register anyway". */
interface HeldCard {
  message: string;
  /** The finished request, photo and receipt already uploaded, so confirming doesn't upload twice. */
  payload: Record<string, unknown>;
  card: CardDraft;
}

/** Lets the pinned Register button submit the form it sits outside of. */
const FORM_ID = 'register-form';

const BACK_LINK = 'group inline-flex items-center gap-1.5 text-sm font-medium text-white/65 transition-colors hover:text-white';
const GOLD_BUTTON = 'tm-plate tm-plate-gold mx-1.5 inline-flex h-12 cursor-pointer items-center justify-center gap-2 whitespace-nowrap px-8 font-(family-name:--font-display) text-base font-bold uppercase tracking-[0.06em] disabled:cursor-wait disabled:opacity-70';

/**
 * The anonymous half of the public registration form. Identity-proof and
 * closed leagues never reach it (the page answers those), so the only document
 * it can be asked for is this league's entry-fee receipt.
 *
 * The player's card is drawn live beside the fields in the league's own
 * design, and on a phone the Register button stays pinned to the bottom of
 * the screen, however far down the form they are.
 */
export default function RegisterForm({ league, paymentProofRequired, canViewLeague }: RegisterFormProps) {
  const [loading, setLoading] = useState(false);
  const [registered, setRegistered] = useState<CardDraft | null>(null);
  const [held, setHeld] = useState<HeldCard | null>(null);
  // A fresh form for "register another player"
  const [formKey, setFormKey] = useState(0);

  async function handleSubmit(data: PlayerFormData) {
    setLoading(true);
    try {
      const folder = sanitizeFolder(league.name);
      const photo = data.photoFile ? await uploadFile(data.photoFile, `${folder}/players`) : data.photo;
      // Receipts go to their own folder — never served next to the public card photos.
      const paymentProofUrl = data.paymentProofFile
        ? await uploadFile(data.paymentProofFile, `${folder}/payments`)
        : data.paymentProofUrl;

      const card: CardDraft = {
        name: data.name.trim(),
        photo,
        battingType: data.battingType,
        bowlingType: data.bowlingType,
        role: data.role,
        isWicketKeeper: data.isWicketKeeper,
      };
      await savePlayer({
        ...card,
        contactNumber: data.contactNumber.trim() || null,
        paymentProofUrl: paymentProofUrl || null,
        creatorToken: generateToken(),
      }, card, false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setLoading(false);
    }
  }

  /**
   * Posts a finished card. A 409 naming a duplicate isn't an error to toast:
   * it parks the request behind the confirm dialog, which calls back in with
   * `confirmDuplicate` set. Throws for every other failure.
   */
  async function savePlayer(payload: Record<string, unknown>, card: CardDraft, confirmDuplicate: boolean) {
    const res = await fetch(`/api/leagues/${league.id}/players`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...payload, confirmDuplicate }),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      if (res.status === 409 && err.duplicate && !confirmDuplicate) {
        setHeld({ message: err.error, payload, card });
        return;
      }
      throw new Error(err.error ?? 'Failed to register player');
    }

    setHeld(null);
    const player = await res.json();
    // The token is what lets this browser edit the card later. Storage can
    // throw in a private window; the card is saved either way.
    try {
      localStorage.setItem(`creator_player_${player.id}`, String(payload.creatorToken));
    } catch { /* not fatal */ }

    setRegistered(card);
    toast.success(`${card.name} registered successfully!`);
    // The form was long and the confirmation is short — on a phone the
    // visitor would otherwise be left looking at empty space below it.
    window.scrollTo({ top: 0 });
  }

  const scope = `broadcast-scope ${displayBroadcast.variable}`;

  if (registered) {
    return (
      <div className={`${scope} night-stage min-h-[calc(100dvh-4rem)]`}>
        <div className="relative mx-auto flex max-w-md flex-col items-center px-6 pb-10 pt-12 text-center animate-rise-in">
          <p className="tm-display text-sm uppercase tracking-[0.2em] text-(--tm-gold)">{league.name}</p>
          <h1 className="tm-display mt-3 text-5xl uppercase text-white">You&apos;re in the pool</h1>
          <div className="mt-8 -rotate-2">
            <CardDraftPreview draft={registered} league={league} placeholderName={registered.name} scale="[--s:0.6]" />
          </div>
          <p className="mt-8 max-w-xs text-[15px] leading-relaxed text-white/75">
            {registered.name}&apos;s card is in {league.name}. You can close this page now and wait for the auction to begin.
          </p>
          <div className="mt-8 flex w-full flex-col gap-3">
            {canViewLeague && (
              <Link href={`/leagues/${league.id}`} className={GOLD_BUTTON}>View the league</Link>
            )}
            <button
              type="button"
              onClick={() => { setRegistered(null); setFormKey((k) => k + 1); }}
              className="inline-flex h-12 cursor-pointer items-center justify-center rounded-lg border border-white/20 text-sm font-semibold text-white transition-colors hover:border-white/40 hover:bg-white/5"
            >
              Register another player
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`${scope} pb-28 lg:pb-12`}>
      {/* `rise-in`, not a fade: this header is server-rendered and above the
          fold, and an opacity-0 start would hold back LCP. */}
      <header className="night-stage">
        <div className="relative mx-auto max-w-5xl px-4 pb-7 pt-5 sm:px-6 sm:pb-9 animate-rise-in">
          {canViewLeague && (
            <Link href={`/leagues/${league.id}`} className={BACK_LINK}>
              <ArrowLeft className="size-4 transition-transform group-hover:-translate-x-0.5" />Back to league
            </Link>
          )}
          <p className={`tm-display text-sm uppercase tracking-[0.2em] text-(--tm-gold) ${canViewLeague ? 'mt-4' : ''}`}>
            Player registration
          </p>
          <h1 className="tm-display mt-2 text-4xl uppercase text-white sm:text-5xl">Join {league.name}</h1>
          <p className="mt-2 max-w-lg text-sm text-white/75 sm:text-[15px]">
            Your card goes into the auction pool, and teams bid on it live. No account needed.
          </p>
        </div>
      </header>

      {/* A modal, not a banner above the form: on a phone the submit button is
          a long scroll below the top, and a banner up there went unseen. The
          dialog also holds itself disabled while the retry is in flight, so a
          double tap can't send two confirmed cards. */}
      <ConfirmDialog
        open={!!held}
        title="Already registered?"
        description={
          <>
            {held?.message}{' '}
            If you have already registered, you don&apos;t need a second card. Register this one only if it is a different person.
          </>
        }
        confirmLabel="Register anyway"
        pendingLabel="Registering…"
        cancelLabel="Don't register"
        destructive={false}
        onConfirm={async () => {
          if (!held) return;
          try {
            await savePlayer(held.payload, held.card, true);
          } catch (err) {
            toast.error(err instanceof Error ? err.message : 'Something went wrong');
          }
        }}
        onClose={() => setHeld(null)}
      />

      <div className="mx-auto max-w-5xl px-4 pt-5 sm:px-6 sm:pt-7">
        <PlayerForm
          key={formKey}
          layout="grid"
          formId={FORM_ID}
          hideSubmit
          renderPreview={(draft) => <CardDraftPreview draft={draft} league={league} placeholderName="Your Name" />}
          onSubmit={handleSubmit}
          loading={loading}
          // Same rule the players POST enforces, caught before the upload.
          requirePhoto
          showPaymentProof={paymentProofRequired}
          requirePaymentProof={paymentProofRequired}
        />
      </div>

      {/* Pinned to the bottom of a phone, so Register is never a long scroll
          away; on a wide screen it sits under the fields. */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-background/95 px-4 pt-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] backdrop-blur lg:static lg:border-0 lg:bg-transparent lg:p-0 lg:backdrop-blur-none">
        <div className="mx-auto flex max-w-5xl lg:justify-end lg:px-6 lg:pt-6">
          <button type="submit" form={FORM_ID} disabled={loading} className={`${GOLD_BUTTON} flex-1 lg:flex-none`}>
            {loading && <span className="size-4 rounded-full border-2 border-current/30 border-t-current animate-spin" />}
            {loading ? 'Registering…' : 'Register for the auction'}
          </button>
        </div>
      </div>
    </div>
  );
}
