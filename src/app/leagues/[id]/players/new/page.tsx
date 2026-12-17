'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useParams, useSearchParams } from 'next/navigation';
import { useSession } from 'next-auth/react';
import PlayerForm, { type CardDraft, type PlayerFormData } from '@/components/PlayerForm';
import PlayerCard from '@/components/PlayerCard';
import { CARD_H, CARD_W } from '@/components/player-card/shared';
import { displayBroadcast } from '@/components/broadcast/font';
import PlayerSearchPicker, { type SearchPick } from '@/components/PlayerSearchPicker';
import { generateToken, sanitizeFolder, uploadFile } from '@/lib/utils';
import type { LeagueWithPlayers, UserProfile, Player } from '@/lib/types';
import { toast } from 'sonner';
import { useLeagueScroller } from '@/components/league/LeagueChrome';
import ConfirmDialog from '@/components/ui/confirm-dialog';
import { requestRewardsCheck } from '@/components/rewards/rewardsStore';
import { ArrowLeft, Check, ShieldCheck } from 'lucide-react';
import '@/components/broadcast/broadcast.css';

/** Lets the header's action button submit the form it sits outside of. */
const FORM_ID = 'player-card-form';

const SkeletonFallback = () => (
  <div className="mx-auto max-w-5xl px-4 py-5 sm:px-6">
    <div className="mb-3 h-4 w-40 rounded-lg bg-muted shimmer" />
    <div className="mb-5 h-10 w-56 rounded-xl bg-muted shimmer" />
    <div className="grid gap-5 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-6">
      <div className="h-40 w-28 rounded-xl bg-muted shimmer lg:h-[21rem] lg:w-60" />
      <div className="h-80 rounded-2xl bg-muted shimmer" />
    </div>
  </div>
);

function NewPlayerPageInner() {
  const router = useRouter();
  // The league chrome's inset panel on desktop, the window on a phone.
  const getScroller = useLeagueScroller();
  const { id } = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const { status } = useSession();
  const [loading, setLoading] = useState(false);
  const [league, setLeague] = useState<LeagueWithPlayers | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [fetching, setFetching] = useState(true);
  // Bumped after each creator-mode add so the form remounts blank
  const [formKey, setFormKey] = useState(0);
  const [addedCount, setAddedCount] = useState(0);
  // Player picked from search — prefills the form below instead of a blank one
  const [searchSelection, setSearchSelection] = useState<SearchPick | null>(null);
  // A card the API held back as a likely duplicate, waiting on "add anyway".
  // It keeps the finished request — photo and receipt already uploaded — so
  // confirming re-sends that instead of uploading everything a second time.
  const [duplicate, setDuplicate] = useState<{ message: string; payload: Record<string, unknown>; name: string } | null>(null);

  useEffect(() => {
    if (status === 'loading') return;
    const leagueReq = fetch(`/api/leagues/${id}`).then((r) => (r.ok ? r.json() : null));
    const profileReq = status === 'authenticated'
      ? fetch('/api/profile').then((r) => (r.ok ? r.json() : null)).catch(() => null)
      : Promise.resolve(null);

    Promise.all([leagueReq, profileReq])
      .then(([lg, prof]) => {
        setLeague(lg);
        if (prof) setProfile(prof);
      })
      .catch(() => {/* non-critical — form still usable, folder falls back to league id */})
      .finally(() => setFetching(false));
  }, [id, status]);

  const isManager = !!league?.canManage;
  // `?self=1` — the league page's Join button, i.e. this person is registering
  // themselves. Organizers play in their own leagues too, so "can manage this
  // league" answers a different question from "whose card is this": without the
  // flag an organizer who tapped Join League got the blank on-behalf-of form
  // instead of their own details.
  const selfRegister = searchParams.get('self') === '1';
  const isCreatorMode = isManager && !selfRegister;
  // Registering *yourself* means the league's document requirements apply,
  // whoever you are — an organizer who set "receipt mandatory" and then joins
  // as a player is holding their own card to their own rule. Only adding
  // *someone else's* card is exempt, which is the line the players POST draws
  // too (it exempts organizers outright, so for them this is the only gate —
  // they can still bypass it via Add Player, which is exactly on-behalf-of).
  const heldToRequirements = selfRegister || !isManager;
  // This league wants an ID and the person registering doesn't have one on
  // file. Catching it here means they don't fill the whole form before finding
  // out — see the players POST handler.
  const needsIdProof = !!league?.idProofRequired && heldToRequirements && !profile?.idProofUrl;

  async function handleSubmit(data: PlayerFormData) {
    setLoading(true);
    const creatorToken = generateToken();

    try {
      // Upload photo to Cloudinary if a new file was selected
      let photoUrl = data.photo;
      if (data.photoFile) {
        const leagueName = league?.name ?? id;
        const folder = `${sanitizeFolder(leagueName)}/players`;
        photoUrl = await uploadFile(data.photoFile, folder);
      }
      // Receipts go to their own folder — they are never served next to the
      // public card photos.
      let paymentProofUrl = data.paymentProofUrl;
      if (data.paymentProofFile) {
        paymentProofUrl = await uploadFile(data.paymentProofFile, `${sanitizeFolder(league?.name ?? id)}/payments`);
      }

      await savePlayer({
          name: data.name,
          photo: photoUrl,
          battingType: data.battingType,
          bowlingType: data.bowlingType,
          role: data.role,
          isWicketKeeper: data.isWicketKeeper,
          contactNumber: data.contactNumber.trim() || null,
          paymentProofUrl: paymentProofUrl || null,
          creatorToken,
          // An earlier card reuses its account — don't also send an email. An
          // account pick carries its email in the field, which links the card to it.
          ...(searchSelection?.kind === 'card' ? { sourcePlayerId: searchSelection.player.id } : { email: data.email }),
      }, data.name, false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setLoading(false);
    }
  }

  /**
   * Posts a finished card. A 409 naming a duplicate isn't an error to toast —
   * it parks the request behind the confirm dialog, which calls back in with
   * `confirmDuplicate` set. Throws for every other failure.
   */
  async function savePlayer(payload: Record<string, unknown>, name: string, confirmDuplicate: boolean) {
    const creatorToken = String(payload.creatorToken);
    {
      const res = await fetch(`/api/leagues/${id}/players`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...payload, confirmDuplicate }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        if (res.status === 409 && err.duplicate && !confirmDuplicate) {
          setDuplicate({ message: err.error, payload, name });
          return;
        }
        throw new Error(err.error ?? 'Failed to add player');
      }
      setDuplicate(null);

      const player = await res.json();
      if (typeof window !== 'undefined') {
        localStorage.setItem(`creator_player_${player.id}`, creatorToken);
      }

      if (isCreatorMode) {
        // Stay on the page so the creator can keep adding players
        toast.success(`${name} added — add the next player or go back when done`);
        setLeague((prev) => prev ? { ...prev, players: [...prev.players, player] } : prev);
        setAddedCount((c) => c + 1);
        setSearchSelection(null);
        setFormKey((k) => k + 1);
        getScroller().scrollTo({ top: 0, behavior: 'smooth' });
        // The card that fills the league is the organizer's Full House badge
        if (league && league.players.length + 1 === league.totalPlayers) requestRewardsCheck();
      } else {
        toast.success('Player card added!');
        // Their own card may be a Debut or a Journeyman tier — check in now
        requestRewardsCheck();
        router.push(`/leagues/${id}`);
      }
    }
  }

  function handleSelectExisting(pick: SearchPick) {
    setSearchSelection(pick);
    setFormKey((k) => k + 1);
  }

  /** The form's starting values: a search pick, else the joiner's own profile, else blank. */
  function initialValues() {
    if (searchSelection) {
      const src = searchSelection.kind === 'card' ? searchSelection.player : searchSelection.account;
      return {
        name: src.name,
        photo: src.photo,
        battingType: src.battingType,
        bowlingType: src.bowlingType,
        role: src.role,
        isWicketKeeper: src.isWicketKeeper,
        contactNumber: src.contactNumber ?? '',
        email: searchSelection.kind === 'account' ? searchSelection.account.email : '',
      };
    }
    if (!isCreatorMode && profile) {
      return {
        name: profile.name,
        photo: profile.photo,
        battingType: profile.battingType,
        bowlingType: profile.bowlingType,
        role: profile.role,
        isWicketKeeper: profile.isWicketKeeper,
        // The phone is a required field, so leaving it out of the
        // prefill made every joiner retype what their profile already has
        contactNumber: profile.contactNumber ?? '',
      };
    }
    return undefined;
  }

  function handleStartBlank() {
    setSearchSelection(null);
    setFormKey((k) => k + 1);
  }

  if (fetching || status === 'loading') return <SkeletonFallback />;

  if (needsIdProof) {
    // Keep the self-register flag across the trip to /profile and back
    const back = `/leagues/${id}/players/new${selfRegister ? '?self=1' : ''}`;
    return (
      <div className={`broadcast-scope ${displayBroadcast.variable} mx-auto max-w-lg px-4 py-8 animate-fade-in-up`}>
        <BackLink leagueId={id} />
        <div className="mt-6 rounded-2xl border border-border bg-card p-8 text-center">
          <span className="mx-auto flex size-12 -skew-x-6 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/25">
            <ShieldCheck className="size-5 skew-x-6" />
          </span>
          <h1 className="tm-display mt-4 text-3xl">{league?.name} needs an identity proof</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Add a photo of your ID to your profile once and every league you join can use it.
            Only a league&apos;s organizers can open it — it never appears on your player card.
          </p>
          <button
            onClick={() => router.push(`/profile?redirect=${encodeURIComponent(back)}`)}
            className="tm-gold-btn mt-6 inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-lg px-5 text-sm font-semibold"
          >
            <ShieldCheck className="size-4" />Add identity proof
          </button>
        </div>
      </div>
    );
  }

  const submitLabel = isCreatorMode ? 'Add Player' : 'Add Card';
  const filled = league?.players.length ?? 0;
  const capacity = league?.totalPlayers ?? 0;

  return (
    <div className={`broadcast-scope ${displayBroadcast.variable}`}>
      {/* Phones can't see the form's own submit button without scrolling past
          every field, so the action rides along in a bar that sticks to the
          top. From `lg` the card column keeps the button in view anyway. */}
      <div className="sticky top-16 z-30 flex items-center justify-between gap-3 border-b border-border/60 bg-background/90 px-4 py-2 backdrop-blur-xl lg:hidden">
        <BackLink leagueId={id} />
        <button
          type="submit"
          form={FORM_ID}
          disabled={loading}
          className="btn-premium inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold"
        >
          {loading
            ? <span className="size-3.5 animate-spin rounded-full border-2 border-white/30 border-t-white" />
            : <Check className="size-3.5" />}
          {loading ? 'Saving…' : submitLabel}
        </button>
      </div>

      <header className="tm-header">
        <div className="mx-auto max-w-5xl px-4 pb-4 pt-4 sm:px-6 lg:pt-5">
          <div className="hidden lg:block"><BackLink leagueId={id} /></div>
          <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2 lg:mt-3">
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-muted-foreground">{league?.name ?? 'Player card'}</p>
              <h1 className="tm-display mt-1 text-4xl">
                {isCreatorMode ? 'Add a player' : 'Your player card'}
              </h1>
            </div>
            {isCreatorMode && league && (
              <p className="flex items-center gap-2 text-sm text-muted-foreground tabular-nums">
                <span><span className="font-semibold text-foreground">{filled}</span>{capacity > 0 && ` / ${capacity}`} cards</span>
                {addedCount > 0 && (
                  <span key={addedCount} className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary animate-badge-pop">
                    +{addedCount} now
                  </span>
                )}
              </p>
            )}
          </div>

          {isCreatorMode && (
            <div className="mt-4 space-y-2">
              <PlayerSearchPicker leagueId={id} onSelect={handleSelectExisting} />
              {searchSelection && (
                <div className="flex items-center justify-between gap-3 rounded-lg border border-primary/25 bg-primary/8 px-3 py-2 text-xs">
                  <span className="text-foreground">
                    {searchSelection.kind === 'card' ? (
                      <>Prefilled from <span className="font-semibold">{searchSelection.player.name}</span>&apos;s earlier card — review and add.</>
                    ) : (
                      <>Prefilled from <span className="font-semibold">{searchSelection.account.name}</span>&apos;s Pickbid profile — the card will be linked to their account.</>
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={handleStartBlank}
                    className="shrink-0 text-muted-foreground underline underline-offset-2 hover:text-foreground"
                  >
                    Start blank
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </header>

      <ConfirmDialog
        open={!!duplicate}
        title="Already in this league?"
        description={
          <>
            {duplicate?.message}{' '}
            {isCreatorMode
              ? 'Add this card anyway only if it is a different person.'
              : 'If you have already registered, you don\u2019t need a second card. Add this one only if it is a different person.'}
          </>
        }
        confirmLabel="Add anyway"
        pendingLabel="Adding…"
        cancelLabel="Don\u2019t add"
        destructive={false}
        onConfirm={async () => {
          if (!duplicate) return;
          try {
            await savePlayer(duplicate.payload, duplicate.name, true);
          } catch (err) {
            toast.error(err instanceof Error ? err.message : 'Something went wrong');
          }
        }}
        onClose={() => setDuplicate(null)}
      />

      <div className="mx-auto max-w-5xl px-4 pb-10 pt-1 sm:px-6">
        <PlayerForm
          key={formKey}
          layout="grid"
          formId={FORM_ID}
          renderPreview={(draft) => (
            <CardPreview draft={draft} league={league} placeholderName={isCreatorMode ? 'Player Name' : profile?.name || 'Your Name'} />
          )}
          initial={initialValues()}
          showPaymentProof={!!league?.paymentProofRequired}
          requirePaymentProof={!!league?.paymentProofRequired && heldToRequirements}
          // Every card needs a face, whoever is adding it — unlike the document
          // requirements this one has no on-behalf-of exemption.
          requirePhoto
          onSubmit={handleSubmit}
          submitLabel={submitLabel}
          loading={loading}
          // An earlier card already knows its account; an account pick shows the email it links by
          showEmailField={isCreatorMode && searchSelection?.kind !== 'card'}
        />
      </div>
    </div>
  );
}

function BackLink({ leagueId }: { leagueId: string }) {
  return (
    <Link href={`/leagues/${leagueId}`}
      className="group inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground">
      <ArrowLeft className="size-4 transition-transform group-hover:-translate-x-0.5" />Back to League
    </Link>
  );
}

/**
 * The league's own card — its style and colours — drawn from the form as it
 * stands, so what you see is what goes in the grid. Scaled from the card's
 * fixed 340px to fit the column.
 */
function CardPreview({ draft, league, placeholderName }: { draft: CardDraft; league: LeagueWithPlayers | null; placeholderName: string }) {
  const player: Player = {
    id: 'preview',
    leagueId: league?.id ?? 'preview',
    name: draft.name.trim() || placeholderName,
    photo: draft.photo,
    battingType: draft.battingType,
    bowlingType: draft.bowlingType,
    role: draft.role,
    isWicketKeeper: draft.isWicketKeeper,
    creatorTokenHash: '',
    // The card prints its season from this, so a new card reads as this year's
    createdAt: new Date().toISOString(),
  };
  return (
    <figure aria-label="Card preview" className="shrink-0 self-start lg:self-center">
      <div className="[--s:0.32] sm:[--s:0.38] lg:[--s:0.705]"
        style={{ width: `calc(${CARD_W}px * var(--s))`, height: `calc(${CARD_H}px * var(--s))` }}>
        <div className="drop-shadow-[0_24px_40px_rgb(0_0_0/0.35)]"
          style={{ width: CARD_W, height: CARD_H, transform: 'scale(var(--s))', transformOrigin: 'top left' }}>
          <PlayerCard
            player={player}
            templateId={league?.templateId}
            cardStyle={league?.cardStyle}
            leagueName={league?.name}
            conductedBy={league?.conductedBy}
            logoUrl={league?.logoUrl}
            pdfMode
          />
        </div>
      </div>
    </figure>
  );
}

/**
 * The registration form. Two modes, decided by `?self=1` rather than by who
 * can manage the league: an organizer adding other people's cards gets a blank
 * form that clears after each save, while anyone registering *themselves* —
 * organizers included — gets theirs prefilled from their cricket profile.
 */
export default function NewPlayerPage() {
  return (
    <Suspense fallback={<SkeletonFallback />}>
      <NewPlayerPageInner />
    </Suspense>
  );
}
