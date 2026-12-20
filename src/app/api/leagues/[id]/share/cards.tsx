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
import { cloudinaryImage } from '@/lib/utils';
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
  /** Null for an icon pick, who joins without a bid. */
  price: number | null;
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
        <div style={{ display: 'flex', fontFamily: DISPLAY, fontSize: s.price === null ? 150 : 250, lineHeight: 0.9, color: GOLD, transform: 'rotate(-4deg)', marginBottom: 24 }}>
          {s.price === null ? 'ICON PLAYER' : 'SOLD'}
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
  squad: { name: string; price: number | null; isIcon: boolean }[];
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
              <div style={{ display: 'flex', fontWeight: 700, overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis', maxWidth: p.isIcon || p.price ? 300 : 456 }}>{p.name}</div>
              {p.isIcon ? <div style={{ display: 'flex', color: GOLD, fontWeight: 700 }}>ICON</div>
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

export async function renderAward(a: AwardShare, format: ShareFormat, cacheControl: string) {
  const story = format === 'story';
  const portrait = story ? 640 : 460;
  const [photo, logo] = await Promise.all([
    loadImage(a.photo, portrait, portrait),
    a.photo ? Promise.resolve(null) : loadImage(a.team?.logoUrl || null, 400, 400, 'fit'),
  ]);
  const accent = a.team?.colorHex ?? GOLD;
  return respond(
    <Frame leagueName={a.leagueName} tag="AWARD" tagColor="#b8860b" footer="Honours board" glow={accent}>
      <div style={{ display: 'flex', position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundImage: `radial-gradient(ellipse at 50% 30%, rgba(255,201,77,0.28), transparent 60%)` }} />
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', position: 'absolute', left: 64, right: 64, top: 150, bottom: 160 }}>
        <TrophyIcon size={story ? 120 : 84} />
        <div style={{ display: 'flex', fontFamily: DISPLAY, fontSize: fit(a.title, story ? 120 : 96, 14), lineHeight: 0.95, color: GOLD, textAlign: 'center', justifyContent: 'center', marginTop: 24, textTransform: 'uppercase' }}>
          {a.title}
        </div>
        <div style={{ display: 'flex', marginTop: story ? 56 : 36 }}>
          {photo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={photo} width={portrait} height={portrait} alt=""
              style={{ borderRadius: portrait / 2, objectFit: 'cover', border: `10px solid ${GOLD}`, boxShadow: `0 30px 80px -20px ${accent}` }} />
          ) : a.team ? (
            <Crest team={a.team} logo={logo} size={story ? 360 : 260} />
          ) : null}
        </div>
        <div style={{ display: 'flex', fontFamily: DISPLAY, fontSize: fit(a.recipient, story ? 112 : 92, 15), lineHeight: 0.95, textAlign: 'center', justifyContent: 'center', marginTop: story ? 48 : 32, textTransform: 'uppercase' }}>
          {a.recipient}
        </div>
        {a.photo && a.team && (
          <div style={{ display: 'flex', marginTop: 20, padding: '10px 20px', borderRadius: 10, background: a.team.colorHex, color: inkOn(a.team.colorHex), fontSize: 26, fontWeight: 700, letterSpacing: 3, textTransform: 'uppercase' }}>
            {a.team.name}
          </div>
        )}
        {a.details && (
          <div style={{ display: 'flex', fontSize: 34, fontWeight: 500, color: MUTED, marginTop: 24, textAlign: 'center', justifyContent: 'center' }}>{a.details}</div>
        )}
      </div>
    </Frame>,
    format,
    cacheControl,
  );
}
