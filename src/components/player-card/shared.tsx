'use client';

import { useState, type CSSProperties } from 'react';
import { Anton, Barlow_Condensed, Instrument_Serif, Saira_Condensed } from 'next/font/google';
import type { Player, PlayerRole } from '@/lib/types';
import type { CardTemplate } from '@/lib/templates';
import { cloudinaryImage, preAssignedKind } from '@/lib/utils';

/*
 * Building blocks for the card faces. Everything is inline-styled, with
 * box-sizing and line-height spelled out: the PDF capture drops the app's
 * stylesheets, Tailwind's reset included.
 */

export const CARD_W = 340;
export const CARD_H = Math.round(CARD_W * 297 / 210);

/**
 * Density the card's artwork is requested at. It is tied to the `scale: 2` that
 * `DownloadPDFButton` rasterises these cards with — ask Cloudinary for less than
 * the PDF renders at and the exported card goes visibly soft. Bump both together.
 */
export const ART_DPR = 2;

/*
 * Not preloaded: the card's photo is usually the page's largest paint, and a
 * font preload would compete with it. A browser fetches only the fonts of the
 * style it draws. The PDF export copies them into its capture by name; see
 * `cardFontCss` in DownloadPDFButton.
 */
const barlow = Barlow_Condensed({ weight: ['600', '700'], subsets: ['latin'], preload: false });
const saira = Saira_Condensed({ weight: ['600', '800'], subsets: ['latin'], preload: false });
const anton = Anton({ weight: '400', subsets: ['latin'], preload: false });
const serif = Instrument_Serif({ weight: '400', style: ['normal', 'italic'], subsets: ['latin'], preload: false });

const CONDENSED_FALLBACK = "'Arial Narrow', Arial, sans-serif";
export const FONT = {
  barlow: `${barlow.style.fontFamily}, ${CONDENSED_FALLBACK}`,
  saira: `${saira.style.fontFamily}, ${CONDENSED_FALLBACK}`,
  anton: `${anton.style.fontFamily}, ${CONDENSED_FALLBACK}`,
  serif: `${serif.style.fontFamily}, Georgia, serif`,
};

/** What every face draws from. */
export interface CardFaceProps {
  player: Player;
  t: CardTemplate;
  leagueName: string;
  conductedBy: string;
  logoUrl: string;
  priority?: boolean;
}

/**
 * The card's photo, as the card requests it. Anything showing the same photo
 * beside a card (the league's phone gallery) uses this URL with the same
 * `crossOrigin`, so the browser downloads it once for both.
 */
export function cardPhotoUrl(photo: string) {
  return cloudinaryImage(photo, { w: CARD_W * ART_DPR, h: CARD_H * ART_DPR });
}

export function rgba(rgb: string, alpha: number) {
  return `rgba(${rgb}, ${alpha})`;
}

/** The outer box every face but the original shares. */
export function shell(t: CardTemplate, style?: CSSProperties): CSSProperties {
  return {
    boxSizing: 'border-box',
    width: CARD_W, height: CARD_H,
    background: t.rootBg,
    color: '#ffffff',
    borderRadius: 18,
    fontFamily: FONT.barlow,
    fontWeight: 600,
    lineHeight: 1.2,
    textAlign: 'left',
    position: 'relative',
    overflow: 'hidden',
    boxShadow: '0 12px 32px rgba(0,0,0,0.32)',
    flexShrink: 0,
    ...style,
  };
}

// ── What the card says ───────────────────────────────────────────────────────

export const ROLE_CODE: Record<PlayerRole, string> = {
  Batter: 'BAT', Bowler: 'BOWL', 'All-Rounder': 'AR', 'Wicket-Keeper Batter': 'WK',
};

export function roleText(p: Player) {
  return p.isWicketKeeper && p.role !== 'Wicket-Keeper Batter' ? `${p.role} / Wicket-Keeper` : p.role;
}

export function skillList(p: Player): string[] {
  return [p.battingType, p.bowlingType].filter((skill) => skill !== 'N/A');
}

export interface StatEntry { label: string; value: string }

/** The stats line, or nothing when the player gave no headline numbers. */
export function statEntries(p: Player): StatEntry[] {
  if (p.statsMatches == null && p.statsRuns == null && p.statsWickets == null) return [];
  return [
    { label: 'Mat', value: p.statsMatches?.toString() },
    { label: 'Runs', value: p.statsRuns?.toString() },
    { label: 'Wkts', value: p.statsWickets?.toString() },
    { label: 'Avg', value: p.statsAverage?.toFixed(1) },
    { label: 'SR', value: p.statsSR?.toFixed(0) },
  ].filter((s): s is StatEntry => s.value != null);
}

export const seasonOf = (p: Player) => new Date(p.createdAt).getFullYear();

/** Average character width in ems, per name face. Slightly generous, so a guess never overflows. */
const CHAR_EM = { barlow: 0.52, saira: 0.5, anton: 0.49, serif: 0.45 };

interface FitOptions { font: keyof typeof CHAR_EM; width: number; max: number; min: number; lines?: number }

/**
 * The largest size at which the name fits `width` in `lines` lines at most, and
 * how many lines it then takes. Estimated from its length rather than measured,
 * so the server, the browser and the PDF capture all agree. A name too long even
 * for `min` takes more lines, so a face must let its name block grow.
 */
export function fitName(name: string, { font, width, max, min, lines = 2 }: FitOptions) {
  const words = name.trim().split(/\s+/);
  for (let size = max; ; size -= 2) {
    const perLine = Math.floor(width / (size * CHAR_EM[font]));
    let needed = 1;
    let used = 0;
    for (const { length } of words) {
      if (used && used + 1 + length > perLine) { needed++; used = length; }
      else used += (used ? 1 : 0) + length;
    }
    const fits = needed <= lines && words.every((w) => w.length <= perLine);
    if (fits || size <= min) return { size, lines: needed, fits };
  }
}

export function initials(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const picked = words.length > 1 ? [words[0], words[words.length - 1]] : words;
  return picked.map((w) => Array.from(w)[0]).join('').toUpperCase();
}

// ── Pieces ───────────────────────────────────────────────────────────────────

/** Fills its positioned parent with the photo, or the player's initials without one. */
export function CardPhoto({ player, t, priority, initialsSize = 150 }: Pick<CardFaceProps, 'player' | 't' | 'priority'> & { initialsSize?: number }) {
  const fill: CSSProperties = { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' };
  if (!player.photo) {
    return (
      <div aria-hidden="true" style={{ ...fill, display: 'flex', alignItems: 'center', justifyContent: 'center', background: t.rootBg }}>
        <div style={{ ...fill, background: rgba(t.accentRgb, 0.16) }} />
        <div style={{ position: 'relative', color: t.borderColor, fontSize: initialsSize, fontWeight: 700, lineHeight: 1 }}>{initials(player.name)}</div>
      </div>
    );
  }
  return (
    // No `loading="lazy"`: DownloadPDFButton renders these cards in a container
    // parked off-screen, where a lazy image never loads and would rasterise
    // into a blank PDF.
    // eslint-disable-next-line @next/next/no-img-element
    <img src={cardPhotoUrl(player.photo)}
      alt={player.name} crossOrigin="anonymous" decoding="async"
      fetchPriority={priority ? 'high' : undefined}
      // Keeps the photo's own shape and lets the parent clip its foot, so a
      // short frame never cuts off the head. `object-position` would say the
      // same, but html2canvas ignores it and crops from the middle.
      style={{ ...fill, height: 'auto', minHeight: '100%', maxWidth: 'none', aspectRatio: `${CARD_W} / ${CARD_H}`, objectFit: 'cover' }} />
  );
}

/** The league's logo, or nothing: an empty slot shouldn't print on a finished card. */
export function CardLogo({ logoUrl, size = 40, style }: { logoUrl: string; size?: number; style?: CSSProperties }) {
  if (!logoUrl) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={cloudinaryImage(logoUrl, { w: 40 * ART_DPR, h: 40 * ART_DPR, mode: 'fit' })}
      alt="League Logo" crossOrigin="anonymous" decoding="async"
      style={{ display: 'block', width: size, height: size, objectFit: 'contain', borderRadius: 6, flexShrink: 0, ...style }} />
  );
}

export function CardSkills({ player, style }: { player: Player; style?: CSSProperties }) {
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', columnGap: 16, fontSize: 17, lineHeight: '21px', ...style }}>
      {skillList(player).map((skill) => <div key={skill}>{skill}</div>)}
    </div>
  );
}

export function CardStats({ player, valueSize = 25, labelColor = 'rgba(255,255,255,0.66)', style }: {
  player: Player; valueSize?: number; labelColor?: string; style?: CSSProperties;
}) {
  const stats = statEntries(player);
  if (stats.length === 0) return null;
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontWeight: 700, ...style }}>
      {stats.map(({ label, value }) => (
        <div key={label}>
          <div style={{ fontSize: valueSize, lineHeight: `${valueSize}px` }}>{value}</div>
          <div style={{ color: labelColor, fontSize: 12, fontWeight: 600, lineHeight: '14px' }}>{label}</div>
        </div>
      ))}
    </div>
  );
}

export const isIconCard = (p: Player) => !!(p.isIcon && p.iconOfTeam);

/** Star for an icon, crown for an owner, medal for a custom role; click to reveal the team. Draws nothing for anyone else. */
export function IconBadge({ player, top = 18, right = 14 }: { player: Player; top?: number; right?: number }) {
  const [open, setOpen] = useState(false);
  if (!player.isIcon || !player.iconOfTeam) return null;
  const { name, colorHex } = player.iconOfTeam;
  const kind = player.preAssignedRole ?? 'Icon player';
  const glyph = { icon: '⭐', owner: '👑', custom: '🎖️' }[preAssignedKind(player.preAssignedRole)];
  return (
    <div style={{ position: 'absolute', top, right, zIndex: 5, fontFamily: FONT.barlow, textAlign: 'left' }}>
      <button
        type="button"
        onClick={(e) => { e.stopPropagation(); setOpen((v) => !v); }}
        title={kind}
        aria-label={`${kind} of ${name}`}
        aria-expanded={open}
        style={{
          boxSizing: 'border-box',
          width: 32, height: 32, borderRadius: '50%', cursor: 'pointer',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          background: 'rgba(0,0,0,0.7)',
          border: `2px solid ${colorHex}`,
          padding: 0, lineHeight: 1, fontSize: 15,
        }}
      >
        {glyph}
      </button>
      {open && (
        <div style={{
          position: 'absolute', top: 40, right: 0, maxWidth: 270, width: 'max-content',
          boxSizing: 'border-box', padding: '7px 12px', borderRadius: 8,
          background: 'rgba(0,0,0,0.88)',
          border: `2px solid ${colorHex}`,
        }}>
          <div style={{ color: 'rgba(255,255,255,0.66)', fontSize: 12, fontWeight: 600, lineHeight: '14px' }}>{kind} of</div>
          <div style={{ color: '#ffffff', fontSize: 17, fontWeight: 700, lineHeight: '20px' }}>{name}</div>
        </div>
      )}
    </div>
  );
}
