// The share images — a sale, a result, a team, an award — rendered server-side with
// satori, for the same reason as the Wrapped and fixture posters: a server
// render is identical on every phone, where a screenshot or html2canvas picks
// up each device's fonts and crops. Satori lays out flexbox only, so every box
// with more than one child says `display: flex`.

import type { ReactElement, ReactNode } from 'react';
import { ImageResponse } from 'next/og';
import { loadFont } from '@/lib/googleFonts';
import { fetchImageDataUri } from '@/lib/remoteImage';
import { SITE_HOST } from '@/lib/seo';
import { SHARE_FORMATS, type ShareFormat } from '@/lib/shareImage';
import { OWNER_ROLE, cloudinaryImage } from '@/lib/utils';
import { inkOn } from '@/components/broadcast/inkOn';
import { teamInitials } from '@/components/tournament/HubUi';

const NIGHT = '#05091c';
const GOLD = '#ffc94d';
const GOLD_INK = '#221703';
const MUTED = 'rgba(255,255,255,0.72)';
const DISPLAY = 'Saira Condensed';
const BODY = 'Inter';

type FontEntry = { name: string; data: ArrayBuffer; weight: 500 | 700 | 800; style: 'normal' };

async function fonts(): Promise<FontEntry[]> {
  const wanted: [string, FontEntry['weight']][] = [[DISPLAY, 800], [BODY, 500], [BODY, 700]];
  const loaded = await Promise.all(wanted.map(([family, weight]) => loadFont(family, weight)));
  // A face that failed to load is left out; satori then falls back to its bundled one
  return wanted.flatMap(([name, weight], i) => {
    const data = loaded[i];
    return data ? [{ name, data, weight, style: 'normal' as const }] : [];
  });
}

export function rupees(n: number): string {
  return `₹${Math.round(n).toLocaleString('en-IN')}`;
}

/**
 * A price in the display face. The condensed face has no ₹, and a glyph satori
 * finds in another font is measured at the wrong width, which clipped the box
 * around it; so the sign is drawn in the body face, which has it.
 */
function Price({ amount, size }: { amount: number; size: number }) {
  return (
    <div style={{ display: 'flex', alignItems: 'baseline', lineHeight: 1 }}>
      <span style={{ fontFamily: BODY, fontWeight: 700, fontSize: size * 0.78, marginRight: size * 0.06 }}>₹</span>
      <span style={{ fontFamily: DISPLAY, fontSize: size }}>{Math.round(amount).toLocaleString('en-IN')}</span>
    </div>
  );
}

/** Display text sized down as it gets longer, so a long name stays on two lines. */
function fit(text: string, base: number, from: number): number {
  return text.length <= from ? base : Math.max(Math.round(base * 0.5), Math.round(base * from / text.length));
}

/** A stored photo or logo, inlined at the size it's drawn so satori never fetches. */
function loadImage(url: string | null | undefined, w: number, h: number, mode: 'fill' | 'fit' = 'fill') {
  return fetchImageDataUri(url ? cloudinaryImage(url, { w, h, mode }) : null);
}

export interface ShareTeam { name: string; colorHex: string; logoUrl: string }

function Crest({ team, logo, size }: { team: ShareTeam; logo: string | null; size: number }) {
  if (logo) {
    return (
      <div style={{ display: 'flex', width: size, height: size, borderRadius: size * 0.22, background: '#ffffff', alignItems: 'center', justifyContent: 'center', boxShadow: `0 12px 40px -10px ${team.colorHex}` }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={logo} width={size * 0.86} height={size * 0.86} style={{ objectFit: 'contain' }} alt="" />
      </div>
    );
  }
  return (
    <div style={{
      display: 'flex', width: size, height: size, borderRadius: size * 0.22, alignItems: 'center', justifyContent: 'center',
      background: `linear-gradient(145deg, ${team.colorHex}, ${NIGHT})`, color: '#ffffff',
      fontFamily: DISPLAY, fontSize: size * 0.4, boxShadow: `0 12px 40px -10px ${team.colorHex}`,
    }}>
      {teamInitials(team.name)}
    </div>
  );
}

function Frame({ leagueName, tag, tagColor, footer, glow, children }: {
  leagueName: string; tag: string; tagColor: string; footer: string; glow: string; children: ReactNode;
}) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', width: '100%', height: '100%', position: 'relative', background: NIGHT, color: '#ffffff', fontFamily: BODY }}>
      <div style={{ display: 'flex', position: 'absolute', left: 0, right: 0, bottom: 0, height: 900, backgroundImage: `radial-gradient(ellipse at 50% 100%, ${glow}66, transparent 70%)` }} />
      {children}
      <div style={{ display: 'flex', position: 'absolute', top: 56, left: 64, right: 64, justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', maxWidth: 760, fontSize: 28, fontWeight: 700, letterSpacing: 4, textTransform: 'uppercase' }}>{leagueName}</div>
        <div style={{ display: 'flex', fontSize: 24, fontWeight: 700, letterSpacing: 4, padding: '10px 18px', borderRadius: 10, background: tagColor, color: tagColor === '#ffffff' ? NIGHT : '#ffffff' }}>{tag}</div>
      </div>
      <div style={{ display: 'flex', position: 'absolute', left: 64, right: 64, bottom: 56, paddingTop: 28, borderTop: '2px solid rgba(255,255,255,0.18)', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', fontSize: 26, color: MUTED }}>{footer} · {SITE_HOST}</div>
        <div style={{ display: 'flex', fontFamily: DISPLAY, fontSize: 40, letterSpacing: 4 }}>PICKBID</div>
      </div>
    </div>
  );
}

async function respond(node: ReactElement, format: ShareFormat, cacheControl: string): Promise<ImageResponse> {
  const { width, height } = SHARE_FORMATS[format];
  return new ImageResponse(node, { width, height, fonts: await fonts(), headers: { 'Cache-Control': cacheControl } });
}

// ── Sold ──────────────────────────────────────────────────────────────────────

export interface SoldShare {
  leagueName: string;
  name: string;
  role: string;
  photo: string;
  team: ShareTeam;
  /** Null for a pre-assigned pick, who joins without a bid. */
  price: number | null;
  /** The pick's role when there is no price: null for an icon. */
  preAssignedRole: string | null;
}

/** The stamp across a pick without a bid: ICON PLAYER, OWNER PLAYER, or the custom role. */
function pickStamp(role: string | null): string {
  return (role === null ? 'Icon player' : role === OWNER_ROLE ? 'Owner player' : role).toUpperCase();
}

export async function renderSold(s: SoldShare, format: ShareFormat, cacheControl: string) {
  const { height } = SHARE_FORMATS[format];
  const photoH = Math.round(height * (format === 'story' ? 0.66 : 0.6));
  const photo = await loadImage(s.photo, 1080, photoH);
  const strapInk = inkOn(s.team.colorHex);
  return respond(
    <Frame leagueName={s.leagueName} tag="AUCTION" tagColor="#d81e3c" footer="Follow the league" glow={s.team.colorHex}>
      {photo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={photo} width={1080} height={photoH} style={{ position: 'absolute', top: 0, left: 0, objectFit: 'cover' }} alt="" />
      ) : (
        <div style={{ display: 'flex', position: 'absolute', top: 0, left: 0, width: 1080, height: photoH, alignItems: 'center', justifyContent: 'center', fontFamily: DISPLAY, fontSize: 380, color: 'rgba(255,255,255,0.08)', background: `linear-gradient(160deg, ${s.team.colorHex}, ${NIGHT})` }}>
          {teamInitials(s.name)}
        </div>
      )}
      <div style={{ display: 'flex', position: 'absolute', top: 0, left: 0, width: 1080, height: photoH + 2, backgroundImage: `linear-gradient(to bottom, rgba(5,9,28,0.6) 0%, rgba(5,9,28,0) 18%, rgba(5,9,28,0) 52%, ${NIGHT} 100%)` }} />

      <div style={{ display: 'flex', flexDirection: 'column', position: 'absolute', left: 64, right: 64, bottom: 170 }}>
        <div style={{ display: 'flex', fontFamily: DISPLAY, fontSize: s.price === null ? fit(pickStamp(s.preAssignedRole), 150, 12) : 250, lineHeight: 0.9, color: GOLD, transform: 'rotate(-4deg)', marginBottom: 24 }}>
          {s.price === null ? pickStamp(s.preAssignedRole) : 'SOLD'}
        </div>
        <div style={{ display: 'flex', fontFamily: DISPLAY, fontSize: fit(s.name, 116, 16), lineHeight: 0.95, textTransform: 'uppercase' }}>{s.name}</div>
        <div style={{ display: 'flex', fontSize: 32, fontWeight: 500, color: MUTED, marginTop: 14 }}>{s.role}</div>
        {/* The strap spans the column: the price keeps its width and a long team name shrinks or wraps, never the other way round */}
        <div style={{ display: 'flex', width: '100%', marginTop: 36 }}>
          <div style={{ display: 'flex', flexDirection: 'column', flexGrow: 1, flexShrink: 1, minWidth: 0, padding: '20px 36px 20px 28px', background: s.team.colorHex, color: strapInk, borderRadius: s.price === null ? 14 : '14px 0 0 14px' }}>
            <div style={{ display: 'flex', fontSize: 22, fontWeight: 700, letterSpacing: 4, opacity: 0.85 }}>{s.price === null ? 'PICKED BY' : 'TO'}</div>
            <div style={{ display: 'flex', fontFamily: DISPLAY, fontSize: fit(s.team.name, 58, 15), lineHeight: 1, marginTop: 4, textTransform: 'uppercase' }}>{s.team.name}</div>
          </div>
          {s.price !== null && (
            <div style={{ display: 'flex', flexDirection: 'column', flexShrink: 0, padding: '20px 40px 20px 32px', background: GOLD, color: GOLD_INK, borderRadius: '0 14px 14px 0' }}>
              <div style={{ display: 'flex', fontSize: 22, fontWeight: 700, letterSpacing: 4 }}>FOR</div>
              <div style={{ display: 'flex', marginTop: 4 }}><Price amount={s.price} size={58} /></div>
            </div>
          )}
        </div>
      </div>
    </Frame>,
    format,
    cacheControl,
  );
}

// ── Match result ──────────────────────────────────────────────────────────────

export interface MatchShare {
  leagueName: string;
  /** "Final", "Match 7" — whatever the match card calls it. */
  kicker: string;
  date: string | null;
  sides: { team: ShareTeam; score: string | null; won: boolean }[];
  result: string;
  awards: { label: string; name: string; detail: string }[];
}

export async function renderMatch(m: MatchShare, format: ShareFormat, cacheControl: string) {
  const story = format === 'story';
  const logos = await Promise.all(m.sides.map((s) => loadImage(s.team.logoUrl || null, 240, 240, 'fit')));
  const [a, b] = m.sides;
  return respond(
    <Frame leagueName={m.leagueName} tag="RESULT" tagColor="#ffffff" footer="Full scorecard" glow={(a.won ? a : b).team.colorHex}>
      <div style={{ display: 'flex', position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundImage: `radial-gradient(ellipse at 0% 40%, ${a.team.colorHex}88, transparent 60%)` }} />
      <div style={{ display: 'flex', position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundImage: `radial-gradient(ellipse at 100% 60%, ${b.team.colorHex}77, transparent 60%)` }} />
      {/* Centred between the header and the footer, so a story isn't all top and no bottom */}
      <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', position: 'absolute', left: 64, right: 64, top: 150, bottom: 160 }}>
        <div style={{ display: 'flex', fontSize: 28, fontWeight: 500, color: MUTED }}>{[m.kicker, m.date].filter(Boolean).join(' · ')}</div>
        <div style={{ display: 'flex', flexDirection: 'column', marginTop: story ? 70 : 40, gap: story ? 60 : 36 }}>
          {m.sides.map((s, i) => (
            <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 36, opacity: s.won || !m.sides.some((x) => x.won) ? 1 : 0.8 }}>
              <Crest team={s.team} logo={logos[i]} size={story ? 180 : 140} />
              <div style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
                <div style={{ display: 'flex', fontFamily: DISPLAY, fontSize: fit(s.team.name, 70, 14), lineHeight: 1, textTransform: 'uppercase' }}>{s.team.name}</div>
                <div style={{ display: 'flex', fontFamily: DISPLAY, fontSize: story ? 128 : 104, lineHeight: 1, marginTop: 8, color: s.won ? GOLD : '#ffffff' }}>{s.score ?? '—'}</div>
              </div>
            </div>
          ))}
        </div>
        <div style={{ display: 'flex', marginTop: story ? 80 : 44, padding: '26px 34px', borderRadius: 16, background: GOLD, color: GOLD_INK, fontFamily: DISPLAY, fontSize: fit(m.result, 60, 30), lineHeight: 1.05, textTransform: 'uppercase' }}>
          {m.result}
        </div>
        {m.awards.length > 0 && (
          <div style={{ display: 'flex', flexDirection: story ? 'column' : 'row', gap: 18, marginTop: 32 }}>
            {m.awards.slice(0, story ? 3 : 2).map((aw) => (
              <div key={aw.label} style={{ display: 'flex', flexDirection: 'column', flexGrow: story ? 0 : 1, flexShrink: 0, flexBasis: story ? 'auto' : 0, padding: '20px 26px', borderRadius: 16, background: 'rgba(255,255,255,0.08)', border: '2px solid rgba(255,255,255,0.12)' }}>
                <div style={{ display: 'flex', fontSize: 22, fontWeight: 700, letterSpacing: 4, color: GOLD }}>{aw.label}</div>
                <div style={{ display: 'flex', fontSize: 36, fontWeight: 700, marginTop: 8 }}>{aw.name}</div>
                <div style={{ display: 'flex', fontSize: 28, color: MUTED, marginTop: 4 }}>{aw.detail}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    </Frame>,
    format,
    cacheControl,
  );
}

// ── Team ──────────────────────────────────────────────────────────────────────

export interface TeamShare {
  leagueName: string;
  team: ShareTeam;
  /** Icons first, then by price. */
  /** `tag` marks a pre-assigned player: ICON, OWNER or their custom role. */
  squad: { name: string; price: number | null; tag: string | null }[];
  leadPhoto: string | null;
  /** "2nd in the table · 4 played", or null before the team has a result. */
  standing: string | null;
}

export async function renderTeam(t: TeamShare, format: ShareFormat, cacheControl: string) {
  const story = format === 'story';
  const [logo, lead] = await Promise.all([
    loadImage(t.team.logoUrl || null, 360, 360, 'fit'),
    loadImage(t.leadPhoto, 720, 1000),
  ]);
  const rows = story ? 10 : 6;
  const shown = t.squad.slice(0, rows * 2);
  const more = t.squad.length - shown.length;
  return respond(
    <Frame leagueName={t.leagueName} tag="SQUAD" tagColor={t.team.colorHex} footer="Fixtures & results" glow={t.team.colorHex}>
      {lead && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={lead} width={720} height={1000} style={{ position: 'absolute', right: -80, top: 120, objectFit: 'cover', opacity: 0.9 }} alt="" />
      )}
      {/* One gradient per layer: satori draws only the first of a stacked list */}
      <div style={{ display: 'flex', position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundImage: `linear-gradient(to right, ${NIGHT} 40%, rgba(5,9,28,0.1) 85%)` }} />
      <div style={{ display: 'flex', position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundImage: `linear-gradient(to bottom, ${NIGHT} 4%, rgba(5,9,28,0) 14%, rgba(5,9,28,0) 42%, ${NIGHT} ${story ? 58 : 72}%)` }} />

      <div style={{ display: 'flex', flexDirection: 'column', position: 'absolute', left: 64, top: story ? 210 : 170, maxWidth: 600 }}>
        <Crest team={t.team} logo={logo} size={story ? 200 : 150} />
        <div style={{ display: 'flex', fontFamily: DISPLAY, fontSize: fit(t.team.name, 170, 8), lineHeight: 0.92, marginTop: 36, textTransform: 'uppercase' }}>{t.team.name}</div>
        <div style={{ display: 'flex', gap: 14, marginTop: 28 }}>
          <div style={{ display: 'flex', padding: '10px 18px', borderRadius: 10, background: t.team.colorHex, color: inkOn(t.team.colorHex), fontSize: 24, fontWeight: 700, letterSpacing: 3 }}>
            {t.squad.length} {t.squad.length === 1 ? 'PLAYER' : 'PLAYERS'}
          </div>
          {t.standing && (
            <div style={{ display: 'flex', padding: '10px 18px', borderRadius: 10, background: GOLD, color: GOLD_INK, fontSize: 24, fontWeight: 700, letterSpacing: 2 }}>{t.standing.toUpperCase()}</div>
          )}
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', position: 'absolute', left: 64, right: 64, bottom: 170 }}>
        <div style={{ display: 'flex', fontSize: 24, fontWeight: 700, letterSpacing: 5, color: GOLD, marginBottom: 20 }}>SQUAD</div>
        <div style={{ display: 'flex', flexWrap: 'wrap', columnGap: 40, rowGap: 16 }}>
          {shown.map((p, i) => (
            <div key={i} style={{ display: 'flex', width: 456, justifyContent: 'space-between', gap: 16, fontSize: 32 }}>
              <div style={{ display: 'flex', fontWeight: 700, overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis', maxWidth: p.tag || p.price ? 300 : 456 }}>{p.name}</div>
              {p.tag ? <div style={{ display: 'flex', color: GOLD, fontWeight: 700, fontSize: 24, maxWidth: 140, overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }}>{p.tag}</div>
                : p.price ? <div style={{ display: 'flex', color: MUTED }}>{rupees(p.price)}</div> : null}
            </div>
          ))}
        </div>
        {more > 0 && <div style={{ display: 'flex', fontSize: 28, color: MUTED, marginTop: 18 }}>+{more} more</div>}
      </div>
    </Frame>,
    format,
    cacheControl,
  );
}

// ── Award ─────────────────────────────────────────────────────────────────────

export interface AwardShare {
  leagueName: string;
  title: string;
  recipient: string;
  /** The winner's card photo, for an award to a player. */
  photo: string | null;
  /** The team it went to, or the winner's team; drawn as the crest when there's no photo. */
  team: ShareTeam | null;
  /** "412 runs in 9 matches", "₹25,000 + trophy". */
  details: string | null;
}

function TrophyIcon({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={GOLD} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
      <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" /><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" /><path d="M4 22h16" />
      <path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" /><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" />
      <path d="M18 2H6v7a6 6 0 0 0 12 0V2Z" />
    </svg>
  );
}

/** An award title as one or two lines for the stacked headline, broken where the longer line is shortest. */
function stackTitle(title: string): string[] {
  const words = title.trim().split(/\s+/);
  if (words.length < 2) return words;
  let split = 1;
  let longest = Infinity;
  for (let i = 1; i < words.length; i++) {
    const len = Math.max(words.slice(0, i).join(' ').length, words.slice(i).join(' ').length);
    if (len < longest) { split = i; longest = len; }
  }
  return [words.slice(0, split).join(' '), words.slice(split).join(' ')];
}

/** An award with no team is set on a neutral indigo rather than gold, which would swallow the gold headline. */
const AWARD_NEUTRAL = '#3a3cb0';
const AWARD_INK = '#10123d';

export async function renderAward(a: AwardShare, format: ShareFormat, cacheControl: string) {
  const story = format === 'story';
  const { height } = SHARE_FORMATS[format];
  const side = story ? 84 : 64;
  const bottom = story ? 170 : 136;

  const lines = stackTitle(a.title);
  const titleSize = fit(lines.reduce((x, y) => (y.length > x.length ? y : x)), story ? 230 : 170, story ? 8 : 10);
  const nameSize = fit(a.recipient, story ? 104 : 84, story ? 17 : 20);
  // A team award names the team in the bar already; a player's shows the team beneath
  const showTeam = a.team !== null && a.team.name !== a.recipient;
  const bar = { minHeight: story ? 150 : 120, pad: story ? 22 : 16, gap: story ? 40 : 28 };
  const teamRow = { size: story ? 66 : 56, gap: story ? 36 : 24 };
  const detailsRow = { size: story ? 34 : 30, gap: story ? 20 : 14 };

  // The panel runs down into the headline's first line however tall the text below it is,
  // so a one-line title or a team award with no team row doesn't leave a gap between them
  const lineHeight = titleSize * 0.82;
  const textBlock = lines.length * lineHeight
    + bar.gap + Math.max(bar.minHeight, nameSize + bar.pad * 2)
    + (showTeam ? teamRow.gap + teamRow.size : 0)
    + (a.details ? detailsRow.gap + detailsRow.size * 1.25 : 0);
  const panelTop = story ? 200 : 136;
  const panel = {
    top: panelTop, left: story ? 240 : 300, w: story ? 724 : 680, offset: story ? 32 : 26,
    h: Math.round(Math.max(story ? 720 : 480, height - bottom - textBlock + lineHeight * 0.75 - panelTop)),
  };

  const [photo, logo] = await Promise.all([
    loadImage(a.photo, panel.w, panel.h),
    loadImage(a.team?.logoUrl || null, 400, 400, 'fit'),
  ]);

  const accent = a.team?.colorHex ?? AWARD_NEUTRAL;
  // A pale team colour (yellow, white) under white type turns muddy when dimmed, so it
  // becomes a glow on the night ground instead of the ground itself
  const pale = inkOn(accent) !== '#ffffff';
  const ghost = (a.team?.name ?? a.leagueName).toUpperCase();
  // The faint vertical name stays beside the panel, above the headline that crosses its foot
  const ghostRoom = panel.h - lineHeight;
  const ghostSize = Math.min(fit(ghost, story ? 300 : 240, 8), Math.round(ghostRoom / (ghost.length * 0.5)));
  const ghostCentreY = panel.top + ghostRoom / 2;

  return respond(
    <div style={{ display: 'flex', width: '100%', height: '100%', position: 'relative', overflow: 'hidden', background: pale ? AWARD_INK : accent, color: '#ffffff', fontFamily: BODY }}>
      {pale ? (
        <div style={{ display: 'flex', position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundImage: `radial-gradient(ellipse at 20% 10%, ${accent}66, transparent 65%)` }} />
      ) : (
        <div style={{ display: 'flex', position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundImage: `linear-gradient(160deg, rgba(5,9,28,0) 0%, rgba(5,9,28,0.45) 45%, ${NIGHT} 100%)` }} />
      )}
      <div style={{ display: 'flex', position: 'absolute', top: -300, left: 520, width: 260, height: height + 800, background: 'rgba(255,255,255,0.07)', transform: 'rotate(24deg)' }} />
      <div style={{ display: 'flex', position: 'absolute', top: -300, left: 840, width: 90, height: height + 800, background: 'rgba(255,201,77,0.18)', transform: 'rotate(24deg)' }} />
      <div style={{
        display: 'flex', position: 'absolute', left: 140 - height / 2, top: ghostCentreY - ghostSize / 2, width: height, height: ghostSize,
        justifyContent: 'center', fontFamily: DISPLAY, fontSize: ghostSize, lineHeight: 1, whiteSpace: 'nowrap', color: 'rgba(255,255,255,0.07)', transform: 'rotate(-90deg)',
      }}>
        {ghost}
      </div>

      {/* Offset up and right, never down: the headline crosses the panel's foot and would vanish on gold */}
      <div style={{ display: 'flex', position: 'absolute', top: panel.top - panel.offset, left: panel.left + panel.offset, width: panel.w, height: panel.h, borderRadius: 26, background: GOLD }} />
      <div style={{ display: 'flex', position: 'absolute', top: panel.top, left: panel.left, width: panel.w, height: panel.h, borderRadius: 26, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', background: `linear-gradient(160deg, ${accent} 0%, ${accent} 55%, ${AWARD_INK} 100%)`, boxShadow: '0 40px 90px -30px rgba(0,0,0,0.7)' }}>
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photo} width={panel.w} height={panel.h} style={{ objectFit: 'cover' }} alt="" />
        ) : logo ? (
          <div style={{ display: 'flex', width: panel.w * 0.6, height: panel.w * 0.6, borderRadius: 36, background: '#ffffff', alignItems: 'center', justifyContent: 'center' }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={logo} width={panel.w * 0.5} height={panel.w * 0.5} style={{ objectFit: 'contain' }} alt="" />
          </div>
        ) : a.team ? (
          <div style={{ display: 'flex', fontFamily: DISPLAY, fontSize: panel.w * 0.42, color: inkOn(accent) }}>{teamInitials(a.team.name)}</div>
        ) : (
          <TrophyIcon size={panel.w * 0.5} />
        )}
        <div style={{ display: 'flex', position: 'absolute', left: 0, right: 0, bottom: 0, height: panel.h * 0.4, backgroundImage: 'linear-gradient(to bottom, rgba(16,18,61,0), rgba(16,18,61,0.8))' }} />
      </div>

      <div style={{ display: 'flex', position: 'absolute', top: story ? 76 : 56, left: side, right: side, justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', maxWidth: 720, fontSize: 28, fontWeight: 700, letterSpacing: 5, textTransform: 'uppercase' }}>{a.leagueName}</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 22, fontWeight: 700, letterSpacing: 5, color: GOLD }}>
          <TrophyIcon size={30} />
          HONOURS
        </div>
      </div>

      {/* Anchored at the foot, so however many lines the headline and name take, it grows up over the panel and never into the footer */}
      <div style={{ display: 'flex', flexDirection: 'column', position: 'absolute', left: 0, right: 0, bottom }}>
        <div style={{ display: 'flex', flexDirection: 'column', paddingLeft: side, paddingRight: side }}>
          {lines.map((line, i) => (
            <div key={i} style={{ display: 'flex', fontFamily: DISPLAY, fontSize: titleSize, lineHeight: 0.82, color: i === 0 ? GOLD : '#ffffff', textTransform: 'uppercase', textShadow: '0 12px 40px rgba(0,0,0,0.45)' }}>
              {line}
            </div>
          ))}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', width: story ? 940 : 900, minHeight: bar.minHeight, marginTop: bar.gap, padding: `${bar.pad}px 48px ${bar.pad}px ${side}px`, background: '#ffffff', color: AWARD_INK, borderRadius: '0 20px 20px 0' }}>
          <div style={{ display: 'flex', fontFamily: DISPLAY, fontSize: nameSize, lineHeight: 1, textTransform: 'uppercase' }}>{a.recipient}</div>
        </div>
        {showTeam && a.team && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 18, marginTop: teamRow.gap, paddingLeft: side, paddingRight: side }}>
            <Crest team={a.team} logo={logo} size={teamRow.size} />
            <div style={{ display: 'flex', fontFamily: DISPLAY, fontSize: fit(a.team.name, story ? 52 : 44, 22), letterSpacing: 2, textTransform: 'uppercase' }}>{a.team.name}</div>
          </div>
        )}
        {a.details && (
          <div style={{ display: 'flex', fontSize: detailsRow.size, fontWeight: 500, color: 'rgba(255,255,255,0.82)', marginTop: detailsRow.gap, paddingLeft: side, paddingRight: side }}>{a.details}</div>
        )}
      </div>

      <div style={{ display: 'flex', position: 'absolute', left: side, right: side, bottom: story ? 76 : 52, justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', fontSize: 26, color: 'rgba(255,255,255,0.75)' }}>{SITE_HOST}</div>
        <div style={{ display: 'flex', fontFamily: DISPLAY, fontSize: 42, letterSpacing: 4 }}>PICKBID</div>
      </div>
    </div>,
    format,
    cacheControl,
  );
}
