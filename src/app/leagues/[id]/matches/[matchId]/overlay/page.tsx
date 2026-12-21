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
      {/* The root layout loads AdSense on every page, and Auto ads would place
          an anchor or a vignette on top of the broadcast. `pauseAdRequests`
          is AdSense's own switch for holding every request on a page. */}
      <script dangerouslySetInnerHTML={{ __html: '(window.adsbygoogle=window.adsbygoogle||[]).pauseAdRequests=1' }} />

      <StreamOverlay leagueId={id} initial={centre} />
    </>
  );
}
