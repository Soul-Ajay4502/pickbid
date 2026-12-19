// The look every link preview (Open Graph image) shares: the app's night
// broadcast — a floodlit stage, narrow Saira lettering, slanted lower-third
// straps and gold for money — drawn by satori via ImageResponse.
//
// Satori quirks this file works around, so the cards don't have to:
// - a React fragment is laid out as one flex *row*, so a card passes its rows
//   as separate children and never wraps them in <>…</>;
// - every element with more than one child needs `display: flex`;
// - it can't read WebP or AVIF, so photos are asked of Cloudinary as JPEG;
// - with no font supplied it has a single weight, so the faces are fetched
//   once per instance by `loadFont`.

import { ImageResponse } from 'next/og';
import type { CSSProperties, ReactElement, ReactNode } from 'react';
import { loadFont } from '@/lib/googleFonts';
import { fetchImageDataUri } from '@/lib/remoteImage';
import { SITE_HOST } from '@/lib/seo';

export const OG_SIZE = { width: 1200, height: 630 };

export const OG = {
  night: '#05091c',
  ink: '#f1f4ff',
  muted: '#aab5d8',
  gold: '#ffc94d',
  goldInk: '#221703',
  red: '#d81e3c',
  blue: '#2450d8',
  panel: '#0d1640',
  line: 'rgba(190,208,255,0.22)',
  display: 'Saira Semi Condensed',
  sans: 'Saira',
} as const;

type FontEntry = { name: string; data: ArrayBuffer; weight: 500 | 600 | 700 | 800; style: 'normal' };

async function ogFonts(): Promise<FontEntry[]> {
  const wanted: Omit<FontEntry, 'data'>[] = [
    { name: OG.display, weight: 700, style: 'normal' },
    { name: OG.display, weight: 800, style: 'normal' },
    { name: OG.sans, weight: 500, style: 'normal' },
    { name: OG.sans, weight: 600, style: 'normal' },
  ];
  const loaded = await Promise.all(wanted.map((f) => loadFont(f.name, f.weight)));
  // A face that failed to load is simply left out; satori then draws that
  // text in the faces it does have rather than failing the image.
  return wanted.flatMap((f, i) => (loaded[i] ? [{ ...f, data: loaded[i] }] : []));
}

/** An OG card at the standard 1200×630 (or `size`), with the shared fonts loaded. */
export async function ogResponse(card: ReactElement, size: { width: number; height: number } = OG_SIZE, headers?: HeadersInit): Promise<ImageResponse> {
  const fonts = await ogFonts();
  return new ImageResponse(card, { ...size, ...(fonts.length ? { fonts } : {}), ...(headers ? { headers } : {}) });
}

/**
 * Inline a remote logo as a data URI so satori never fetches (or throws)
 * mid-render. Cloudinary uploads are asked for a small PNG — originals can be
 * megabytes, and satori can't draw SVG from a data URI reliably.
 */
export async function inlineImage(url?: string | null): Promise<string | null> {
  if (!url) return null;
  const sized = url.includes('/upload/') && !/\/upload\/(f_|q_|w_|h_|c_)/.test(url)
    ? url.replace('/upload/', '/upload/f_png,w_360,h_360,c_fit/')
    : url;
  return fetchImageDataUri(sized, { allowSvg: false });
}

/**
 * Inline a player photo cropped to the poster it fills. JPEG, because satori
 * can't decode the WebP/AVIF `cloudinaryImage` would ask for; a Google avatar's
 * `=s96-c` suffix is raised to the drawn size the same way that helper does.
 */
export async function inlinePhoto(url: string | null | undefined, w: number, h: number): Promise<string | null> {
  if (!url) return null;
  let sized = url;
  if (url.includes('/upload/') && !/\/upload\/(f_|q_|w_|h_|c_)/.test(url)) {
    sized = url.replace('/upload/', `/upload/f_jpg,q_80,w_${w},h_${h},c_fill,g_auto/`);
  } else if (/=s\d+(-c)?$/.test(url)) {
    sized = url.replace(/=s\d+(-c)?$/, `=s${Math.max(w, h)}-c`);
  }
  return fetchImageDataUri(sized, { allowSvg: false });
}

const fill: CSSProperties = { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' };

/** `#rrggbb` → `r,g,b`, for the translucent washes. Anything else reads as gold. */
function rgb(hex: string): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return '255,201,77';
  const n = parseInt(m[1], 16);
  return `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`;
}

/** A bank of floodlights on its mast, with the haze it throws. */
function Floodlight({ side }: { side: 'left' | 'right' }) {
  const x = side === 'left' ? { left: 40 } : { right: 40 };
  return (
    <div style={{ position: 'absolute', top: 8, ...x, display: 'flex', flexDirection: 'column', gap: 4, padding: 5, borderRadius: 4, backgroundColor: 'rgba(10,17,46,0.9)', boxShadow: '0 0 60px 26px rgba(214,228,255,0.32)' }}>
      {[0, 1].map((row) => (
        <div key={row} style={{ display: 'flex', gap: 4 }}>
          {[0, 1, 2, 3].map((c) => (
            <div key={c} style={{ width: 8, height: 8, borderRadius: 9999, backgroundColor: '#f4f8ff', boxShadow: '0 0 8px 2px rgba(255,255,255,0.9)' }} />
          ))}
        </div>
      ))}
    </div>
  );
}

/**
 * The page: a night stage under floodlights, lit from below in `accent` (a
 * team or the league's card colour), with the light falling as beams from the
 * two masts. Children are laid out as a column between the brand and the strap.
 */
export function OgStage({ accent = OG.blue, children }: { accent?: string; children: ReactNode }) {
  const a = rgb(accent);
  return (
    <div style={{
      position: 'relative', width: '100%', height: '100%', display: 'flex',
      backgroundColor: OG.night, color: OG.ink, fontFamily: OG.sans, overflow: 'hidden',
    }}>
      <div style={{ ...fill, backgroundImage: `radial-gradient(70% 70% at 70% 108%, rgba(${a},0.62), transparent)` }} />
      <div style={{ ...fill, backgroundImage: 'radial-gradient(55% 60% at 0% 0%, rgba(80,125,255,0.32), transparent)' }} />
      <div style={{ ...fill, backgroundImage: 'radial-gradient(55% 60% at 100% 0%, rgba(80,125,255,0.32), transparent)' }} />
      {/* Beams, each a long soft wedge hung from a mast */}
      <div style={{ position: 'absolute', top: -40, left: 40, width: 240, height: 900, transformOrigin: '50% 0%', transform: 'rotate(-32deg)', backgroundImage: 'linear-gradient(to bottom, rgba(220,232,255,0.22), transparent 75%)' }} />
      <div style={{ position: 'absolute', top: -40, left: 40, width: 140, height: 900, transformOrigin: '50% 0%', transform: 'rotate(-58deg)', backgroundImage: 'linear-gradient(to bottom, rgba(220,232,255,0.14), transparent 70%)' }} />
      <div style={{ position: 'absolute', top: -40, right: 40, width: 240, height: 900, transformOrigin: '50% 0%', transform: 'rotate(32deg)', backgroundImage: 'linear-gradient(to bottom, rgba(220,232,255,0.22), transparent 75%)' }} />
      <div style={{ position: 'absolute', top: -40, right: 40, width: 140, height: 900, transformOrigin: '50% 0%', transform: 'rotate(58deg)', backgroundImage: 'linear-gradient(to bottom, rgba(220,232,255,0.14), transparent 70%)' }} />
      {/* The broadcast's speed lines across the lower half */}
      <div style={{ ...fill, backgroundImage: `repeating-linear-gradient(115deg, transparent 0px, transparent 46px, rgba(${a},0.07) 46px, rgba(${a},0.07) 48px)` }} />
      <div style={{ ...fill, backgroundImage: 'linear-gradient(to bottom, transparent 55%, rgba(5,9,28,0.75))' }} />
      <Floodlight side="left" />
      <Floodlight side="right" />
      {/* Gold edge on top, the accent on the bottom */}
      <div style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: 6, backgroundImage: `linear-gradient(90deg, ${OG.gold}, rgba(255,201,77,0.2) 60%, transparent)` }} />
      <div style={{ position: 'absolute', bottom: 0, left: 0, width: '100%', height: 6, backgroundImage: `linear-gradient(90deg, rgba(${a},0.1), ${accent} 50%, rgba(${a},0.1))` }} />
      <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', flexGrow: 1, padding: '48px 64px 46px' }}>
        {children}
      </div>
    </div>
  );
}

/** The gavel on a gold tile, and the wordmark in the display face. */
export function OgBrand() {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'center', width: 50, height: 50, borderRadius: 12,
        backgroundColor: OG.gold, boxShadow: '0 0 34px -2px rgba(255,201,77,0.55)',
      }}>
        <svg width={28} height={28} viewBox="0 0 24 24" fill="none" stroke={OG.goldInk} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
          <path d="m14.5 12.5-8 8a2.119 2.119 0 1 1-3-3l8-8" />
          <path d="m16 16 6-6" />
          <path d="m8 8 6-6" />
          <path d="m9 7 8 8" />
          <path d="m21 11-8-8" />
        </svg>
      </div>
      <span style={{ fontFamily: OG.display, fontWeight: 800, fontSize: 38, letterSpacing: 1, textTransform: 'uppercase', color: OG.ink }}>Pickbid</span>
    </div>
  );
}

/**
 * A slanted match-graphic tag. `gold` for a headline fact, `live` with the red
 * dot, `plain` glass for everything else.
 */
export function OgTag({ label, tone = 'plain' }: { label: string; tone?: 'plain' | 'gold' | 'live' }) {
  const bg = tone === 'gold' ? OG.gold : tone === 'live' ? OG.red : 'rgba(13,22,64,0.92)';
  const color = tone === 'gold' ? OG.goldInk : OG.ink;
  return (
    <div style={{ display: 'flex', position: 'relative', maxWidth: 620 }}>
      <div style={{ ...fill, backgroundColor: bg, transform: 'skewX(-14deg)', border: tone === 'plain' ? `1px solid ${OG.line}` : 'none', borderRadius: 3 }} />
      <div style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 12, padding: '10px 26px' }}>
        {tone === 'live' ? <div style={{ width: 12, height: 12, borderRadius: 9999, backgroundColor: '#fff', boxShadow: '0 0 10px 2px rgba(255,255,255,0.8)' }} /> : null}
        <span style={{
          fontFamily: OG.display, fontSize: 22, fontWeight: 800, letterSpacing: 2.5, textTransform: 'uppercase', color,
          overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis',
        }}>
          {label}
        </span>
      </div>
    </div>
  );
}

/** A gold bar and a letter-spaced line above a headline. */
export function OgEyebrow({ children }: { children: ReactNode }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 14, minWidth: 0, overflow: 'hidden' }}>
      <div style={{ width: 34, height: 6, backgroundColor: OG.gold, transform: 'skewX(-24deg)' }} />
      <span style={{ fontFamily: OG.display, fontSize: 24, fontWeight: 700, letterSpacing: 4, textTransform: 'uppercase', color: OG.gold, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: 640 }}>
        {children}
      </span>
    </div>
  );
}

/**
 * The lower third: a gold `lead` block butted against glass blocks of facts,
 * with the host on the right. Facts that would run off the canvas are dropped
 * by the caller keeping the list short; the host never shrinks.
 */
export function OgStrap({ lead, facts }: { lead: string; facts: string[] }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 24 }}>
      <div style={{ display: 'flex', alignItems: 'stretch', flexShrink: 1, overflow: 'hidden' }}>
        <div style={{ display: 'flex', position: 'relative', flexShrink: 0 }}>
          <div style={{ ...fill, backgroundColor: OG.gold, transform: 'skewX(-14deg)' }} />
          <span style={{ position: 'relative', padding: '12px 26px', fontFamily: OG.display, fontSize: 24, fontWeight: 800, letterSpacing: 2, textTransform: 'uppercase', color: OG.goldInk, whiteSpace: 'nowrap' }}>{lead}</span>
        </div>
        {facts.map((fact) => (
          <div key={fact} style={{ display: 'flex', position: 'relative', marginLeft: 6, flexShrink: 1, overflow: 'hidden' }}>
            <div style={{ ...fill, backgroundColor: 'rgba(13,22,64,0.94)', borderTop: `1px solid ${OG.line}`, transform: 'skewX(-14deg)' }} />
            <span style={{ position: 'relative', padding: '12px 24px', fontSize: 23, fontWeight: 600, color: OG.ink, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{fact}</span>
          </div>
        ))}
      </div>
      <span style={{ fontSize: 21, fontWeight: 600, letterSpacing: 1, color: OG.muted, flexShrink: 0 }}>{SITE_HOST}</span>
    </div>
  );
}

/** A league or tournament logo on a lit tile, or its initial when there is none. */
export function OgCrest({ src, name, size = 150, accent = OG.gold }: { src: string | null; name: string; size?: number; accent?: string }) {
  const tile = {
    display: 'flex', alignItems: 'center', justifyContent: 'center', width: size, height: size, flexShrink: 0,
    borderRadius: 26, border: `3px solid ${accent}`, boxShadow: `0 0 50px -6px rgba(${rgb(accent)},0.7)`,
    backgroundImage: 'linear-gradient(160deg, #111c4a, #0a1130 70%)',
  } as const;
  if (src) {
    return (
      <div style={tile}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} width={size - 30} height={size - 30} alt="" style={{ objectFit: 'contain', borderRadius: 16 }} />
      </div>
    );
  }
  return (
    <div style={tile}>
      <span style={{ fontFamily: OG.display, fontWeight: 800, fontSize: size * 0.56, color: accent, lineHeight: 1 }}>
        {(name.trim()[0] || 'P').toUpperCase()}
      </span>
    </div>
  );
}

/** Display headline size for a league or tournament name: up to two lines beside the crest. */
export function ogNameSize(name: string, roomy = false): number {
  const n = name.length;
  if (roomy) {
    if (n > 44) return 60;
    if (n > 30) return 72;
    if (n > 18) return 88;
    return 106;
  }
  if (n > 40) return 50;
  if (n > 28) return 58;
  if (n > 16) return 70;
  return 84;
}

/** A player's name line for a poster: shrinks rather than wrapping. */
function posterNameSize(name: string, width: number): number {
  const base = width >= 260 ? 34 : 28;
  return name.length > 16 ? base - 8 : name.length > 11 ? base - 4 : base;
}

/**
 * A player on a poster: their photo lit in `accent`, the name strap below and
 * the winning bid in gold when there is one. `price` is pre-formatted so the
 * card owns the currency.
 */
export function OgPlayerPoster({ photo, name, caption, price, accent, width, height, tilt = 0, align = 'left' }: {
  photo: string | null; name: string; caption?: string | null; price?: string | null; accent: string;
  width: number; height: number; tilt?: number;
  /** Which edge the name strap hugs: a poster tucked behind its right-hand neighbour reads from the right. */
  align?: 'left' | 'right';
}) {
  const a = rgb(accent);
  return (
    <div style={{
      position: 'relative', display: 'flex', width, height, flexShrink: 0, borderRadius: 18, overflow: 'hidden',
      border: `3px solid ${accent}`, transform: `rotate(${tilt}deg)`,
      boxShadow: `0 24px 60px -12px rgba(0,0,0,0.85), 0 0 46px -8px rgba(${a},0.75)`,
      backgroundImage: `radial-gradient(110% 70% at 50% 100%, rgba(${a},0.85), transparent), linear-gradient(160deg, #111c4a, #05091c)`,
    }}>
      {photo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={photo} width={width} height={height} alt="" style={{ position: 'absolute', top: 0, left: 0, objectFit: 'cover' }} />
      ) : (
        <div style={{ ...fill, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <span style={{ fontFamily: OG.display, fontWeight: 800, fontSize: width * 0.5, color: `rgba(${a},0.9)` }}>{(name.trim()[0] || '?').toUpperCase()}</span>
        </div>
      )}
      <div style={{ ...fill, backgroundImage: `linear-gradient(to top, rgba(5,9,28,0.96) 6%, rgba(5,9,28,0.55) 34%, transparent 58%)` }} />
      {price ? (
        <div style={{ position: 'absolute', top: 14, ...(align === 'right' ? { right: 14 } : { left: 14 }), display: 'flex' }}>
          <div style={{ display: 'flex', padding: '5px 14px', borderRadius: 6, backgroundColor: OG.gold, boxShadow: '0 0 22px -2px rgba(255,201,77,0.7)' }}>
            <span style={{ fontFamily: OG.display, fontSize: width >= 260 ? 28 : 23, fontWeight: 800, color: OG.goldInk }}>{price}</span>
          </div>
        </div>
      ) : null}
      <div style={{ position: 'absolute', left: 0, bottom: 0, width: '100%', display: 'flex', flexDirection: 'column', alignItems: align === 'right' ? 'flex-end' : 'flex-start', padding: '0 16px 16px' }}>
        <div style={{ width: 30, height: 5, marginBottom: 9, backgroundColor: accent, transform: 'skewX(-24deg)' }} />
        <span style={{ fontFamily: OG.display, fontSize: posterNameSize(name, width), fontWeight: 800, lineHeight: 1, textTransform: 'uppercase', color: OG.ink, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {name}
        </span>
        {caption ? (
          <span style={{ marginTop: 6, fontSize: 18, fontWeight: 600, color: OG.muted, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{caption}</span>
        ) : null}
      </div>
    </div>
  );
}

/**
 * Three posters fanned like a hand of cards, the middle one forward; fewer
 * stand side by side untilted. Satori has no z-index, so the fan is laid out
 * absolutely and the middle poster is painted last.
 */
export function OgPosterFan({ posters, width = 230, height = 320 }: {
  posters: Omit<Parameters<typeof OgPlayerPoster>[0], 'width' | 'height' | 'tilt' | 'align'>[];
  width?: number; height?: number;
}) {
  if (posters.length !== 3) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: 20, flexShrink: 0 }}>
        {posters.map((p, i) => <OgPlayerPoster key={i} {...p} width={width} height={height} />)}
      </div>
    );
  }
  const overlap = 56;
  const mid = { w: width + 26, h: height + 36 };
  const boxH = mid.h + 30;
  const side = (i: 0 | 2) => (
    <div style={{ position: 'absolute', top: (boxH - height) / 2 + 12, left: i === 0 ? 0 : width + mid.w - overlap * 2, display: 'flex' }}>
      <OgPlayerPoster {...posters[i]} width={width} height={height} tilt={i === 0 ? -8 : 8} align={i === 0 ? 'left' : 'right'} />
    </div>
  );
  return (
    <div style={{ position: 'relative', display: 'flex', width: width * 2 + mid.w - overlap * 2, height: boxH, flexShrink: 0 }}>
      {side(0)}
      {side(2)}
      <div style={{ position: 'absolute', top: (boxH - mid.h) / 2, left: width - overlap, display: 'flex' }}>
        <OgPlayerPoster {...posters[1]} width={mid.w} height={mid.h} />
      </div>
    </div>
  );
}
