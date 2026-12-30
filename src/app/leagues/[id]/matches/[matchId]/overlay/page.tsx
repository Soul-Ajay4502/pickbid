import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getMatchCentre } from '@/lib/store';
import StreamOverlay from '@/components/broadcast/StreamOverlay';

// The live-stream overlay for one match: added to OBS as a Browser Source (or
// to a phone streaming app as a web widget) and laid over the camera picture.
// Public like the match centre it mirrors (see `isPublicPath`), immersive (see
// `isImmersiveLeaguePath`) and transparent, so only the graphics reach the
// stream. Server-rendered with the score in it, so the source has a picture on
// its first paint; after that it follows the edge-cached score feed.

export const metadata: Metadata = {
  title: 'Live stream overlay',
  robots: { index: false, follow: false },
};

export default async function StreamOverlayPage(
  { params }: { params: Promise<{ id: string; matchId: string }> },
) {
  const { id, matchId } = await params;
  const centre = await getMatchCentre(id, matchId).catch(() => null);
  if (!centre) notFound();
  return (
    <>
      {/* The app paints its theme's background on <body>; a streaming app
          only keys out a page that paints nothing. And the site's
          `color-scheme: dark light` makes Chrome fill an empty canvas with
          its dark grey, so this page is pinned to light ("normal" would only
          defer to that meta tag again). */}
      <style>{'html,body{background:transparent!important}:root{color-scheme:light}'}</style>
      {/* No ads here: this path is in `AD_FREE_PATH` (src/lib/adFree.ts). */}

      <StreamOverlay leagueId={id} initial={centre} />
    </>
  );
}
