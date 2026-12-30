'use client';

import { Suspense, useEffect, useState } from 'react';
import { useSession, signIn } from 'next-auth/react';
import { useRouter, useSearchParams } from 'next/navigation';
import PlayerForm, { type PlayerFormData } from '@/components/PlayerForm';
import MyCertificates from '@/components/MyCertificates';
import DeleteAccount from '@/components/profile/DeleteAccount';
import { PlayerPoster, SeasonSheet, SeasonStrap } from '@/components/profile/SoldSheet';
import { displayBroadcast } from '@/components/broadcast/font';
import '@/components/broadcast/broadcast.css';
import { uploadFile } from '@/lib/utils';
import type { ProfileSeason, UserProfile } from '@/lib/types';
import { toast } from 'sonner';
import { ArrowLeft, Globe, Lock, Pencil, IdCard } from 'lucide-react';

const SkeletonFallback = () => (
  <div className="max-w-lg mx-auto px-4 py-10">
    <div className="space-y-3">
      <div className="h-5 bg-muted rounded-lg w-16 shimmer" />
      <div className="h-10 bg-muted rounded-xl w-1/2 shimmer" />
      <div className="h-4 bg-muted rounded-lg w-3/4 shimmer" />
    </div>
    <div className="mt-8 rounded-2xl border border-border bg-card overflow-hidden">
      <div className="h-20 bg-muted shimmer" />
      <div className="p-6 space-y-4">
        {[1, 2, 3, 4].map((n) => (
          <div key={n} className="h-10 bg-muted rounded-xl shimmer" />
        ))}
      </div>
    </div>
  </div>
);

/**
 * Whether organizers can find this account in *Add from Accounts* and the Add
 * Player search. Saves on tap, apart from the profile form above it.
 */
function AccountVisibilityToggle({ value, onChange }: {
  value: boolean;
  onChange: (profilePublic: boolean) => void;
}) {
  const [saving, setSaving] = useState(false);

  async function toggle() {
    const next = !value;
    setSaving(true);
    try {
      const res = await fetch('/api/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ profilePublic: next }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => null))?.error ?? 'Failed to update visibility');
      onChange(next);
      toast.success(next ? 'Your account is public' : 'Your account is private');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update visibility');
    } finally {
      setSaving(false);
    }
  }

  const Icon = value ? Globe : Lock;
  return (
    <div className="p-4">
      <button
        type="button"
        role="switch"
        aria-checked={value}
        disabled={saving}
        onClick={toggle}
        className="w-full flex items-center justify-between gap-3 text-left cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
      >
        <span className="flex items-start gap-2.5 min-w-0">
          <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${value ? 'text-green-600 dark:text-green-400' : 'text-amber-600 dark:text-amber-400'}`} />
          <span className="min-w-0">
            <span className="block text-sm font-medium text-foreground">
              {value ? 'Public account' : 'Private account'}
            </span>
            <span className="block text-xs text-muted-foreground mt-0.5">
              {value
                ? 'League organizers can find you by name, email or phone and add you to their league.'
                : 'Organizers can’t find you in account search. You can still join leagues yourself.'}
            </span>
          </span>
        </span>
        {saving ? (
          <span className="w-4 h-4 shrink-0 border-2 border-current/30 border-t-current rounded-full animate-spin" />
        ) : (
          <span
            aria-hidden="true"
            className={`relative inline-flex h-5.5 w-10 shrink-0 items-center rounded-full transition-colors duration-200 ${
              value ? 'bg-green-600' : 'bg-muted-foreground/25'
            }`}
          >
            <span className={`inline-block h-4 w-4 rounded-full bg-white shadow transform transition-transform duration-200 ${value ? 'translate-x-5' : 'translate-x-1'}`} />
          </span>
        )}
      </button>
    </div>
  );
}

function ProfilePageInner() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectTo = searchParams.get('redirect');

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(true);
  const [editing, setEditing] = useState(false);
  // null while loading; a failed fetch shows the empty sheet rather than an error
  const [seasons, setSeasons] = useState<ProfileSeason[] | null>(null);

  useEffect(() => {
    if (status === 'unauthenticated') {
      const callbackUrl = redirectTo
        ? `/profile?redirect=${encodeURIComponent(redirectTo)}`
        : '/profile';
      signIn('google', { callbackUrl });
      return;
    }
    if (status !== 'authenticated') return;

    fetch('/api/profile')
      .then((r) => r.json())
      .then((data) => setProfile(data))
      .catch(() => {})
      .finally(() => setFetching(false));
    fetch('/api/profile/seasons')
      .then((r) => (r.ok ? r.json() : { seasons: [] }))
      .then((d) => setSeasons(Array.isArray(d.seasons) ? d.seasons : []))
      .catch(() => setSeasons([]));
  }, [status, redirectTo]);

  async function handleSubmit(data: PlayerFormData) {
    setLoading(true);
    try {
      let photoUrl = data.photo;
      if (data.photoFile) {
        photoUrl = await uploadFile(data.photoFile, 'profiles');
      }
      // Identity documents go to their own Cloudinary folder — they are never
      // served alongside the public card photos.
      let idProofUrl = data.idProofUrl;
      if (data.idProofFile) {
        idProofUrl = await uploadFile(data.idProofFile, 'identity-proofs');
      }

      const res = await fetch('/api/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: data.name,
          photo: photoUrl,
          contactNumber: data.contactNumber,
          battingType: data.battingType,
          bowlingType: data.bowlingType,
          role: data.role,
          isWicketKeeper: data.isWicketKeeper,
          idProofType: data.idProofType,
          idProofUrl,
        }),
      });

      if (!res.ok) throw new Error('Failed to save profile');

      const updated: UserProfile = await res.json();
      setProfile(updated);
      toast.success('Profile saved!');

      if (redirectTo) router.push(redirectTo);
      else setEditing(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setLoading(false);
    }
  }

  if (status === 'loading' || fetching) return <SkeletonFallback />;

  const isSetup = !profile;

  if (profile && !redirectTo && !editing) {
    return (
      <ProfileSheet
        profile={profile}
        seasons={seasons}
        onEdit={() => { setEditing(true); window.scrollTo({ top: 0 }); }}
        onProfileChange={setProfile}
      />
    );
  }

  const submitLabel = redirectTo ? 'Save & Join League' : profile ? 'Update Profile' : 'Save Profile';

  const initial = profile
    ? {
        name: profile.name,
        photo: profile.photo,
        contactNumber: profile.contactNumber ?? '',
        battingType: profile.battingType,
        bowlingType: profile.bowlingType,
        role: profile.role,
        isWicketKeeper: profile.isWicketKeeper,
        idProofType: profile.idProofType ?? null,
        idProofUrl: profile.idProofUrl ?? '',
      }
    : {
        name: session?.user?.name ?? '',
        photo: session?.user?.image ?? '',
      };

  const accent = posterAccent(seasons);
  // Leaving an edit returns to the sheet; setup and the join redirect have no sheet to return to
  const cancelButton = editing && (
    <button
      type="button"
      onClick={() => { setEditing(false); window.scrollTo({ top: 0 }); }}
      disabled={loading}
      className="inline-flex h-11 cursor-pointer items-center justify-center rounded-lg border border-border bg-card px-5 text-sm font-semibold transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-60"
    >
      Cancel
    </button>
  );
  const saveButton = (wide: string) => (
    <button
      type="submit"
      form={PROFILE_FORM_ID}
      disabled={loading}
      className={`tm-gold-btn inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-lg px-6 text-sm font-bold disabled:cursor-wait disabled:opacity-70 ${wide}`}
    >
      {loading && <span className="size-4 rounded-full border-2 border-current/30 border-t-current animate-spin" />}
      {loading ? 'Saving…' : submitLabel}
    </button>
  );

  return (
    <div className={`broadcast-scope ${displayBroadcast.variable} pb-28 lg:pb-12`}>
      <div className="mx-auto max-w-6xl px-4 pt-6 sm:px-6 lg:pt-8 animate-rise-in">
        <div className="mb-5 flex items-end justify-between gap-4">
          <div className="min-w-0">
            <button
              onClick={() => (editing ? setEditing(false) : router.back())}
              className="group mb-3 inline-flex min-h-11 items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-0.5" />
              {editing ? 'Back to profile' : 'Back'}
            </button>
            <p className="tm-display text-sm uppercase tracking-[0.2em] text-primary">
              {isSetup ? 'Set up your profile' : 'Edit profile'}
            </p>
            <p className="mt-1.5 text-sm text-muted-foreground">
              {redirectTo
                ? 'Complete your profile to join the league — you only need to do this once.'
                : isSetup
                ? 'Set up your profile once and it auto-fills when you join any league.'
                : 'Your cricket details auto-fill when you join a league.'}
            </p>
          </div>
          <div className="hidden shrink-0 gap-2 lg:flex">
            {cancelButton}
            {saveButton('')}
          </div>
        </div>

        <PlayerForm
          initial={initial}
          onSubmit={handleSubmit}
          submitLabel={submitLabel}
          loading={loading}
          showIdProof
          layout="poster"
          formId={PROFILE_FORM_ID}
          hideSubmit
          renderPreview={(draft) => (
            <PlayerPoster
              name={draft.name.trim() || 'Your Name'}
              photo={draft.photo || null}
              details={posterDetails(draft)}
              accent={accent}
            />
          )}
        />
      </div>

      {/* Pinned to the bottom of a phone, so saving is never a long scroll away */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-background/95 px-4 pt-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] backdrop-blur lg:hidden">
        <div className="flex gap-2">
          {cancelButton}
          {saveButton('flex-1')}
        </div>
      </div>
    </div>
  );
}

const PROFILE_FORM_ID = 'profile-form';

/** The poster's line under the name: what a card prints about how they play. */
function posterDetails(p: Pick<UserProfile, 'role' | 'battingType' | 'bowlingType' | 'isWicketKeeper'>): string {
  return [p.role, p.battingType, p.bowlingType, p.isWicketKeeper ? 'Wicket-keeper' : '']
    .filter(Boolean)
    .join(' · ');
}

/** Seasons come newest first, so this is the colour of their current side. */
function posterAccent(seasons: ProfileSeason[] | null): string {
  return seasons?.find((s) => s.teamColorHex)?.teamColorHex ?? '#16a34a';
}

/**
 * The profile once it is set up: the player's poster and account on the left,
 * every league they've played on the right. The form above is reached through
 * "Edit profile", and stays the whole page during setup and the join redirect.
 */
function ProfileSheet({ profile, seasons, onEdit, onProfileChange }: {
  profile: UserProfile;
  seasons: ProfileSeason[] | null;
  onEdit: () => void;
  onProfileChange: (profile: UserProfile) => void;
}) {
  const router = useRouter();
  const details = posterDetails(profile);
  const accent = posterAccent(seasons);

  return (
    <div className={`broadcast-scope ${displayBroadcast.variable}`}>
      <div className="mx-auto max-w-7xl px-4 pb-12 pt-6 sm:px-6 lg:pt-8 animate-rise-in">
        <button
          onClick={() => router.back()}
          className="group mb-4 inline-flex min-h-11 items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-0.5" />
          Back
        </button>

        <div className="lg:flex lg:items-start lg:gap-9">
          <aside className="shrink-0 lg:sticky lg:top-20 lg:w-80">
            <PlayerPoster name={profile.name} photo={profile.photo || null} details={details} accent={accent} />
            {seasons && seasons.length > 0 && <SeasonStrap seasons={seasons} />}
            <button
              type="button"
              onClick={onEdit}
              className="tm-gold-btn mt-3 inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-lg text-sm font-bold"
            >
              <Pencil className="h-4 w-4" />
              Edit profile
            </button>

            <div className="mt-3 divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
              {/* Saved on its own, apart from the profile form */}
              <AccountVisibilityToggle
                value={profile.profilePublic}
                onChange={(profilePublic) => onProfileChange({ ...profile, profilePublic })}
              />
              <div className="flex items-center justify-between gap-3 p-4">
                <span className="flex min-w-0 items-start gap-2.5">
                  <IdCard className={`mt-0.5 h-4 w-4 shrink-0 ${profile.idProofUrl ? 'text-green-600 dark:text-green-400' : 'text-muted-foreground'}`} />
                  <span className="min-w-0">
                    <span className="block text-sm font-medium text-foreground">Identity proof</span>
                    <span className="mt-0.5 block text-xs text-muted-foreground">
                      {profile.idProofUrl
                        ? `${profile.idProofType ?? 'Document'} on file · only organizers see it`
                        : 'Not added. Some leagues ask for it when you join.'}
                    </span>
                  </span>
                </span>
                <button
                  type="button"
                  onClick={onEdit}
                  className="shrink-0 cursor-pointer text-sm font-semibold text-primary hover:underline"
                >
                  {profile.idProofUrl ? 'Replace' : 'Add'}
                </button>
              </div>
              <DeleteAccount />
            </div>
          </aside>

          <main className="mt-8 min-w-0 flex-1 lg:mt-0">
            <SeasonSheet seasons={seasons} />
            {/* Participation certificates released by the leagues this user played in */}
            <MyCertificates />
          </main>
        </div>
      </div>
    </div>
  );
}

export default function ProfilePage() {
  return (
    <Suspense fallback={<SkeletonFallback />}>
      <ProfilePageInner />
    </Suspense>
  );
}
