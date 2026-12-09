// The look every link preview (Open Graph image) shares: the landing's
// "premium classic" palette and type — Instrument Serif display, Geist body,
// green-black, ivory and antique gold — drawn by satori via ImageResponse.
//
// Satori quirks this file works around, so the cards don't have to:
// - a React fragment is laid out as one flex *row*, so a card passes its rows
//   to <OgFrame> as separate children and never wraps them in <>…</>;
// - with no font supplied it has a single weight, so headings came out thin —
//   the faces are fetched once per instance by `loadFont`.

import { ImageResponse } from 'next/og';
import type { ReactElement, ReactNode } from 'react';
import { loadFont } from '@/lib/googleFonts';
import { SITE_HOST } from '@/lib/seo';

export const OG_SIZE = { width: 1200, height: 630 };

export const OG = {
  bg: '#0b100d',
  ivory: '#efe9db',
  muted: '#9aa29c',
  gold: '#d1ad5a',
  green: '#1d4a35',
  live: '#f05252',
  rule: 'rgba(239,233,219,0.14)',
  serif: 'Instrument Serif',
  sans: 'Geist',
} as const;

type FontEntry = { name: string; data: ArrayBuffer; weight: 400 | 500 | 600; style: 'normal' | 'italic' };

async function ogFonts(): Promise<FontEntry[]> {
  const wanted: Omit<FontEntry, 'data'>[] = [
    { name: OG.serif, weight: 400, style: 'normal' },
    { name: OG.serif, weight: 400, style: 'italic' },
    { name: OG.sans, weight: 500, style: 'normal' },
    { name: OG.sans, weight: 600, style: 'normal' },
  ];
  const loaded = await Promise.all(wanted.map((f) => loadFont(f.name, f.weight, f.style === 'italic')));
  // A face that failed to load is simply left out; satori then draws that
  // text in the faces it does have rather than failing the image.
  return wanted.flatMap((f, i) => (loaded[i] ? [{ ...f, data: loaded[i] }] : []));
}

/** An OG card at the standard 1200×630, with the shared fonts loaded. */
export async function ogResponse(card: ReactElement): Promise<ImageResponse> {
  const fonts = await ogFonts();
  return new ImageResponse(card, { ...OG_SIZE, ...(fonts.length ? { fonts } : {}) });
}

/**
 * Inline a remote logo as a data URI so satori never fetches (or throws)
 * mid-render. Cloudinary uploads are asked for a small PNG — originals can be
 * megabytes, and satori can't draw SVG from a data URI reliably.
 */
export async function inlineImage(url?: string | null): Promise<string | null> {
  if (!url || !/^https?:\/\//.test(url)) return null;
  try {
    const sized = url.includes('/upload/') && !/\/upload\/(f_|q_|w_|h_|c_)/.test(url)
      ? url.replace('/upload/', '/upload/f_png,w_360,h_360,c_fit/')
      : url;
    const res = await fetch(sized, { signal: AbortSignal.timeout(5000) });
    if (!res.ok) return null;
    const type = res.headers.get('content-type') || 'image/png';
    if (!type.startsWith('image/') || type.includes('svg')) return null;
    return `data:${type};base64,${Buffer.from(await res.arrayBuffer()).toString('base64')}`;
  } catch {
    return null;
  }
}

/** The page: green-black with one soft pavilion-green light and a gold hairline frame. */
export function OgFrame({ children }: { children: ReactNode }) {
  return (
    <div style={{
      position: 'relative', width: '100%', height: '100%', display: 'flex',
      backgroundColor: OG.bg, color: OG.ivory, fontFamily: OG.sans, overflow: 'hidden',
    }}>
      <div style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', backgroundImage: 'radial-gradient(ellipse at 0% 0%, rgba(29,74,53,0.55), transparent 60%)' }} />
      <div style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', backgroundImage: 'radial-gradient(ellipse at 100% 100%, rgba(209,173,90,0.08), transparent 50%)' }} />
      <div style={{ position: 'absolute', top: 22, left: 22, right: 22, bottom: 22, border: '1px solid rgba(209,173,90,0.28)', borderRadius: 6 }} />
      <div style={{
        position: 'relative', display: 'flex', flexDirection: 'column', justifyContent: 'space-between',
        flexGrow: 1, padding: '62px 76px 58px',
      }}>
        {children}
      </div>
    </div>
  );
}

/** The app icon's gavel on a pavilion-green tile, and the wordmark. */
export function OgBrand() {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'center', width: 52, height: 52, borderRadius: 14,
        backgroundColor: OG.green, border: '1px solid rgba(209,173,90,0.45)',
      }}>
        <svg width={28} height={28} viewBox="0 0 24 24" fill="none" stroke={OG.ivory} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
          <path d="m14.5 12.5-8 8a2.119 2.119 0 1 1-3-3l8-8" />
          <path d="m16 16 6-6" />
          <path d="m8 8 6-6" />
          <path d="m9 7 8 8" />
          <path d="m21 11-8-8" />
        </svg>
      </div>
      <span style={{ fontFamily: OG.serif, fontSize: 40, letterSpacing: -0.5, color: OG.ivory }}>Pickbid</span>
    </div>
  );
}

/** A small uppercase label in a hairline pill; `live` adds the red dot. */
export function OgTag({ label, tone = 'plain' }: { label: string; tone?: 'plain' | 'gold' | 'live' }) {
  const gold = tone === 'gold';
  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: 12, padding: '10px 22px', borderRadius: 9999, maxWidth: 700,
      border: `1px solid ${gold ? 'rgba(209,173,90,0.6)' : tone === 'live' ? 'rgba(240,82,82,0.55)' : OG.rule}`,
      backgroundColor: gold ? 'rgba(209,173,90,0.1)' : tone === 'live' ? 'rgba(240,82,82,0.12)' : 'rgba(239,233,219,0.04)',
    }}>
      {tone === 'live' ? <div style={{ width: 10, height: 10, borderRadius: 9999, backgroundColor: OG.live }} /> : null}
      <span style={{
        fontSize: 18, fontWeight: 600, letterSpacing: 3, textTransform: 'uppercase', color: gold ? OG.gold : OG.ivory,
        overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis',
      }}>
        {label}
      </span>
    </div>
  );
}

/** A gold rule and a letter-spaced line above a headline. */
export function OgEyebrow({ children }: { children: ReactNode }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
      <div style={{ width: 44, height: 1, backgroundColor: OG.gold }} />
      <span style={{ fontSize: 20, fontWeight: 600, letterSpacing: 5, textTransform: 'uppercase', color: OG.gold }}>{children}</span>
    </div>
  );
}

/**
 * The footer: a hairline rule, then facts separated by gold dots, and the
 * host on the right. Plain text rather than chips so a long date can't push
 * anything off the canvas; the host never shrinks.
 */
export function OgFooter({ facts }: { facts: string[] }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 26 }}>
      <div style={{ height: 1, backgroundColor: OG.rule }} />
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 32 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 18, flexShrink: 1, overflow: 'hidden' }}>
          {facts.flatMap((fact, i) => [
            i > 0 ? <div key={`dot-${i}`} style={{ width: 5, height: 5, borderRadius: 9999, backgroundColor: OG.gold, flexShrink: 0 }} /> : null,
            <span key={fact} style={{ fontSize: 25, fontWeight: 500, color: OG.ivory, whiteSpace: 'nowrap' }}>{fact}</span>,
          ])}
        </div>
        <span style={{ fontSize: 21, fontWeight: 500, color: OG.muted, flexShrink: 0 }}>{SITE_HOST}</span>
      </div>
    </div>
  );
}

/** A league or tournament logo in a gold-ringed tile, or its initial in serif when there is none. */
export function OgCrest({ src, name, size = 176 }: { src: string | null; name: string; size?: number }) {
  const tile = {
    display: 'flex', alignItems: 'center', justifyContent: 'center', width: size, height: size, flexShrink: 0,
    borderRadius: 28, border: '1px solid rgba(209,173,90,0.5)', backgroundColor: 'rgba(239,233,219,0.05)',
  } as const;
  if (src) {
    return (
      <div style={tile}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} width={size - 28} height={size - 28} alt="" style={{ objectFit: 'contain', borderRadius: 18 }} />
      </div>
    );
  }
  return (
    <div style={{ ...tile, backgroundColor: OG.green }}>
      <span style={{ fontFamily: OG.serif, fontSize: size * 0.58, color: OG.gold, lineHeight: 1 }}>
        {(name.trim()[0] || 'P').toUpperCase()}
      </span>
    </div>
  );
}

/** Serif headline size for a league or tournament name: up to two lines in the space beside the crest. */
export function ogNameSize(name: string): number {
  if (name.length > 44) return 58;
  if (name.length > 30) return 68;
  if (name.length > 18) return 84;
  return 100;
}
