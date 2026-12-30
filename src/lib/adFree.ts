/**
 * Screens that never show ads: the auction console, the spectator watch board
 * and the live-stream overlay. They're projected to a hall, handed to a crowd
 * or laid over someone's video, and an Auto ad anchor or vignette would sit on
 * top of the bidding or the broadcast.
 *
 * The root layout loads AdSense on every page, so this one pattern is read
 * twice: inlined into the `<head>` script that pauses ad requests before the
 * loader runs on a hard load, and by `AdFreeGuard` on client-side navigation.
 * It is a regex rather than a function so the first of those can inline it.
 *
 * Pure string work, no server imports: safe for any client component.
 */
export const AD_FREE_PATH = /^\/leagues\/[^/]+\/(?:auction|watch|matches\/[^/]+\/overlay)$/;

export function isAdFreePath(pathname: string): boolean {
  return AD_FREE_PATH.test(pathname);
}

/**
 * Runs inline in `<head>` on a hard load: sets `pauseAdRequests`, AdSense's own
 * switch for holding every request on a page, while the async loader is still
 * downloading, and marks `<html>` so globals.css hides any ad regardless of
 * timing. The loader stays a static tag rather than being injected from here,
 * because AdSense's site review looks for it in the HTML.
 */
export const AD_FREE_HEAD_SCRIPT =
  `(function(){if(${AD_FREE_PATH}.test(location.pathname)){` +
  `document.documentElement.setAttribute('data-ad-free','');` +
  `(window.adsbygoogle=window.adsbygoogle||[]).pauseAdRequests=1}})()`;
