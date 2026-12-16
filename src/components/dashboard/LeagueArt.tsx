'use client';

import { useState } from 'react';
import { CARD_TEMPLATES } from '@/lib/templates';
import type { League } from '@/lib/types';
import { cloudinaryImage, cn } from '@/lib/utils';

/**
 * A league's backdrop: its uploaded cover, or one drawn in its card template's
 * colours. Always dark, so text over it is white in both themes. Fills its
 * positioned parent.
 */
export function LeagueCover({ league, width }: { league: League; width: number }) {
  const template = CARD_TEMPLATES.find((t) => t.id === league.templateId) ?? CARD_TEMPLATES[0];

  return (
    <div aria-hidden="true" className="absolute inset-0 overflow-hidden" style={{ background: template.previewGradient }}>
      {league.coverUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={cloudinaryImage(league.coverUrl, { w: width })} alt="" className="size-full object-cover" />
      ) : (
        <>
          <div
            className="absolute inset-0"
            style={{ background: `radial-gradient(90% 160% at 88% 0%, rgba(${template.accentRgb},0.5), transparent 70%)` }}
          />
          {/* A cricket ball's seam, cropped by the right edge */}
          <svg viewBox="0 0 120 120" fill="none" className="absolute -right-6 -top-10 h-[190%] opacity-60" style={{ color: template.borderColor }}>
            <circle cx="60" cy="60" r="56" stroke="currentColor" />
            <path d="M38 9c17 31 17 71 0 102M82 9c-17 31-17 71 0 102" stroke="currentColor" />
            <path d="M44 9c17 31 17 71 0 102M76 9c-17 31-17 71 0 102" stroke="currentColor" strokeWidth="3" strokeDasharray="1.5 4" />
          </svg>
        </>
      )}
    </div>
  );
}

/** The league's logo, or its initial when it has none or the logo fails to load. */
export function LeagueMark({ league, className }: { league: League; className?: string }) {
  const [logoFailed, setLogoFailed] = useState(false);
  const hasLogo = Boolean(league.logoUrl) && !logoFailed;

  return (
    <div
      className={cn(
        'grid size-14 shrink-0 select-none place-items-center overflow-hidden rounded-2xl text-xl font-black',
        hasLogo ? 'border border-border bg-white' : 'bg-linear-to-br from-emerald-500 to-green-700 text-white',
        className,
      )}
    >
      {hasLogo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={cloudinaryImage(league.logoUrl, { w: 112, h: 112, mode: 'fit' })}
          alt=""
          className="size-full object-contain p-1"
          onError={() => setLogoFailed(true)}
        />
      ) : (
        league.name.charAt(0).toUpperCase()
      )}
    </div>
  );
}
