'use client';

import { useLayoutEffect } from 'react';
import { usePathname } from 'next/navigation';
import { isAdFreePath } from '@/lib/adFree';

type AdsQueue = unknown[] & { pauseAdRequests?: 0 | 1 };

/**
 * Keeps the ad-free screens ([adFree.ts](../lib/adFree.ts)) ad-free across
 * client-side navigation. The `<head>` script only runs on a hard load, and the
 * auction and watch screens are usually reached by a `<Link>` from a page where
 * Auto ads have already placed an anchor or side rail — which outlive the
 * navigation. So on every route change this pauses or resumes ad requests and
 * sets the `<html>` mark that hides what is already on the page. A layout
 * effect, so a stale anchor never paints over the first frame of the auction.
 */
export default function AdFreeGuard() {
  const pathname = usePathname();

  useLayoutEffect(() => {
    const adFree = isAdFreePath(pathname);
    document.documentElement.toggleAttribute('data-ad-free', adFree);
    const w = window as typeof window & { adsbygoogle?: AdsQueue };
    (w.adsbygoogle ??= []).pauseAdRequests = adFree ? 1 : 0;
  }, [pathname]);

  return null;
}
