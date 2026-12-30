'use client';

import { useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import PlayerForm, { type PlayerFormData } from '@/components/PlayerForm';
import { displayBroadcast } from '@/components/broadcast/font';
import '@/components/broadcast/broadcast.css';
import CardBanner from './CardBanner';
import { sanitizeFolder, uploadFile, hashCardToken } from '@/lib/utils';
import type { Player, LeagueWithPlayers } from '@/lib/types';
import { toast } from 'sonner';

export default function EditPlayerPage() {
  const router = useRouter();
  const { id, playerId } = useParams<{ id: string; playerId: string }>();
  const [player, setPlayer] = useState<Player | null>(null);
  const [league, setLeague] = useState<LeagueWithPlayers | null>(null);
  const [loading, setLoading] = useState(false);
  const [fetchLoading, setFetchLoading] = useState(true);
  const [hasPermission, setHasPermission] = useState(false);

  useEffect(() => {
    async function load() {
      try {
        // Pass the owner token so the API returns this card's records-only phone number
        const token = typeof window !== 'undefined'
          ? localStorage.getItem(`creator_player_${playerId}`)
          : null;
        const [playerRes, leagueRes] = await Promise.all([
          fetch(`/api/leagues/${id}/players/${playerId}`, { headers: token ? { 'X-Card-Token': token } : undefined }),
          fetch(`/api/leagues/${id}`),
        ]);

        if (!playerRes.ok) {
          toast.error('Player not found');
          router.push(`/leagues/${id}`);
          return;
        }

        const p: Player = await playerRes.json();
        setPlayer(p);

        if (leagueRes.ok) {
          const lg: LeagueWithPlayers = await leagueRes.json();
          setLeague(lg);

          const playerToken = typeof window !== 'undefined'
            ? localStorage.getItem(`creator_player_${playerId}`)
            : null;
          const isLeagueCreator = lg.canManage;
          const isPlayerCreator = !!playerToken && (await hashCardToken(playerToken)) === p.creatorTokenHash;

          if (!isLeagueCreator && !isPlayerCreator) {
            toast.error('You do not have permission to edit this card');
            router.push(`/leagues/${id}`);
            return;
          }
          setHasPermission(true);
        }
      } catch {
        toast.error('Failed to load player');
        router.push(`/leagues/${id}`);
      } finally {
        setFetchLoading(false);
      }
    }
    load();
  }, [id, playerId, router]);

  async function handleSubmit(data: PlayerFormData) {
    setLoading(true);
    try {
      // Upload new photo to Cloudinary if user selected one
      let photoUrl = data.photo;
      if (data.photoFile) {
        const leagueName = league?.name ?? id;
        const folder = `${sanitizeFolder(leagueName)}/players`;
        photoUrl = await uploadFile(data.photoFile, folder);
      }
      let paymentProofUrl = data.paymentProofUrl;
      if (data.paymentProofFile) {
        paymentProofUrl = await uploadFile(data.paymentProofFile, `${sanitizeFolder(league?.name ?? id)}/payments`);
      }

      const res = await fetch(`/api/leagues/${id}/players/${playerId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: data.name,
          photo: photoUrl,
          battingType: data.battingType,
          bowlingType: data.bowlingType,
          role: data.role,
          isWicketKeeper: data.isWicketKeeper,
          contactNumber: data.contactNumber.trim() || null,
          paymentProofUrl: paymentProofUrl || null,
          // Proves card ownership to the API when the editor isn't the league creator
          creatorToken: localStorage.getItem(`creator_player_${playerId}`) ?? undefined,
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error ?? 'Failed to update player');
      }

      toast.success('Player card updated!');
      router.push(`/leagues/${id}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setLoading(false);
    }
  }

  if (fetchLoading) {
    return (
      <div>
        <div className="h-96 bg-muted shimmer lg:h-[26rem]" />
        <div className="mx-auto grid max-w-6xl gap-5 px-4 pt-5 sm:px-6 lg:grid-cols-2 lg:pt-7">
          <div className="h-64 rounded-2xl bg-muted shimmer" />
          <div className="h-96 rounded-2xl bg-muted shimmer" />
        </div>
      </div>
    );
  }

  if (!player || !hasPermission) return null;

  // A sold card's band carries its team's colour
  const teamColor = league?.teams.find((t) => t.id === player.teamId)?.colorHex;

  const cancelButton = (
    <button
      type="button"
      onClick={() => router.back()}
      disabled={loading}
      className="inline-flex h-11 cursor-pointer items-center justify-center rounded-full border border-white/25 px-5 text-sm font-semibold text-white transition-colors hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-60"
    >
      Cancel
    </button>
  );
  const saveButton = (wide: string) => (
    <button
      type="submit"
      form={FORM_ID}
      disabled={loading}
      className={`tm-gold-btn inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-full px-6 text-sm font-bold disabled:cursor-wait disabled:opacity-70 ${wide}`}
    >
      {loading && <span className="size-4 rounded-full border-2 border-current/30 border-t-current animate-spin" />}
      {loading ? 'Saving…' : 'Save Changes'}
    </button>
  );

  return (
    <div className={`broadcast-scope ${displayBroadcast.variable} pb-28 animate-rise-in lg:pb-12`}>
      <PlayerForm
        initial={{
          name: player.name,
          contactNumber: player.contactNumber ?? '',
          photo: player.photo,
          battingType: player.battingType,
          bowlingType: player.bowlingType,
          role: player.role,
          isWicketKeeper: player.isWicketKeeper,
          paymentProofUrl: player.paymentProofUrl ?? '',
        }}
        showPaymentProof={!!league?.paymentProofRequired}
        onSubmit={handleSubmit}
        submitLabel="Save Changes"
        loading={loading}
        layout="banner"
        formId={FORM_ID}
        hideSubmit
        renderPreview={(draft, photoButton) => (
          <CardBanner
            draft={draft}
            placeholderName={player.name}
            leagueName={league?.name}
            teamColor={teamColor}
            photoButton={photoButton}
            onBack={() => router.back()}
            actions={<>{cancelButton}{saveButton('')}</>}
          />
        )}
      />

      {/* Pinned to the bottom of a phone, so saving is never a long scroll away */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-white/10 bg-(--tm-night) px-4 pt-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] lg:hidden">
        <div className="flex gap-2">
          {cancelButton}
          {saveButton('flex-1')}
        </div>
      </div>
    </div>
  );
}

const FORM_ID = 'edit-player-form';
