'use client';

import { useState, type ReactNode } from 'react';
import { initials } from '@/components/chat/format';
import { cloudinaryImage, cn } from '@/lib/utils';

/**
 * The picture filling a `.tm-poster`, or the name's initials when there is no
 * photo or it won't load (Google rate-limits the avatars it serves).
 */
export default function PosterPhoto({ photo, name, width, height, initialsClassName, fallback }: {
  photo?: string | null;
  name: string;
  /** Device pixels to ask the image host for. */
  width: number;
  height: number;
  initialsClassName?: string;
  /** Drawn instead of the initials. */
  fallback?: ReactNode;
}) {
  const [failedPhoto, setFailedPhoto] = useState('');

  if (!photo || photo === failedPhoto) {
    if (fallback) return fallback;
    return (
      <span aria-hidden="true" className={cn('tm-display self-start justify-self-center text-white/90', initialsClassName)}>
        {initials(name)}
      </span>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element -- sized by cloudinaryImage
    <img
      src={cloudinaryImage(photo, { w: width, h: height })}
      alt=""
      className="tm-photo size-full min-h-0 object-cover object-[center_15%]"
      onError={() => setFailedPhoto(photo)}
      // A server-rendered image can fail before hydration attaches onError
      ref={el => { if (el?.complete && el.naturalWidth === 0) setFailedPhoto(photo); }}
    />
  );
}
