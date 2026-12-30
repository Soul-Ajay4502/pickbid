'use client';

import { createContext, useContext, useState, type CSSProperties, type ReactNode } from 'react';
import { initials } from '@/components/chat/format';
import { cloudinaryImage, cn } from '@/lib/utils';

// A scorecard carries names and card ids only, so the match centre and the
// scorer's screens hand the card photos down through this context instead of
// threading a map through every scorecard part and picker. Without a provider
// an avatar draws nothing (or its fallback).
const PlayerPhotosContext = createContext<Record<string, string> | null>(null);

export function PlayerPhotosProvider({ photos, children }: { photos: Record<string, string>; children: ReactNode }) {
  return <PlayerPhotosContext.Provider value={photos}>{children}</PlayerPhotosContext.Provider>;
}

/** A card's photo, or null when it has none or it failed to load — then `fail` was called. */
function usePlayerPhoto(id: string) {
  const photos = useContext(PlayerPhotosContext);
  const [failedPhoto, setFailedPhoto] = useState('');
  const photo = photos?.[id];
  const usable = photo && photo !== failedPhoto ? photo : null;
  const fail = () => { if (photo) setFailedPhoto(photo); };
  // A server-rendered image can fail before hydration attaches onError
  const ref = (el: HTMLImageElement | null) => { if (el?.complete && el.naturalWidth === 0) fail(); };
  return { hasProvider: photos !== null, photo: usable, fail, ref };
}

/**
 * A player's round card photo, or their initials when the card has none (a
 * guest, or no upload) or it won't load. `fallback` replaces both the initials
 * and the no-provider blank.
 *
 * The photo is fitted whole, never cropped: it is often a full-length shot with
 * the head at the very top edge, which any crop to a square cuts off (and
 * Cloudinary's face detection misses caps and beards). The spare space takes
 * the background tone.
 */
export function PlayerAvatar({ id, name, size = 28, className, style, fallback }: {
  id: string;
  name: string;
  /** CSS pixels; the image is requested at twice that for sharp phone screens. */
  size?: number;
  className?: string;
  style?: CSSProperties;
  fallback?: ReactNode;
}) {
  const { hasProvider, photo, fail, ref } = usePlayerPhoto(id);

  if (!photo) {
    if (fallback !== undefined) return fallback;
    if (!hasProvider) return null;
    return (
      <span aria-hidden="true"
        className={cn('inline-grid place-items-center shrink-0 rounded-full bg-muted text-muted-foreground font-bold', className)}
        style={{ ...style, width: size, height: size, fontSize: Math.round(size * 0.36) }}>
        {initials(name)}
      </span>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element -- sized by cloudinaryImage
    <img
      src={cloudinaryImage(photo, { w: size * 2, h: size * 2, mode: 'fit' })}
      alt=""
      width={size}
      height={size}
      decoding="async"
      className={cn('shrink-0 rounded-full bg-muted object-contain', className)}
      style={{ ...style, width: size, height: size }}
      onError={fail}
      ref={ref}
    />
  );
}

/**
 * A card photo at its own proportions, for a portrait panel rather than an
 * avatar: `w` is the device-pixel width to ask for, and the height follows
 * the photo. `fallback` stands in without one.
 */
export function PlayerPhoto({ id, w, className, fallback }: {
  id: string;
  w: number;
  className?: string;
  fallback: ReactNode;
}) {
  const { photo, fail, ref } = usePlayerPhoto(id);
  if (!photo) return fallback;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- sized by cloudinaryImage
    <img
      src={cloudinaryImage(photo, { w, mode: 'limit' })}
      alt=""
      decoding="async"
      className={cn('block w-full h-auto', className)}
      onError={fail}
      ref={ref}
    />
  );
}
