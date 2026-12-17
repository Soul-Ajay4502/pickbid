// The participation certificate, rendered server-side with satori via
// ImageResponse — the same reasoning as the Auction Wrapped poster: rasterising
// on the client picks up whatever fonts the device happens to have and the
// layout falls apart on mobile. Rendering here makes every download identical,
// and it's what the profile page wraps into a PDF.
//
// Unlike the rest of the app this artwork is deliberately *light*: a certificate
// is meant to be printed and framed, and a dark full-bleed background is both
// wrong for the format and brutal on an inkjet. The league's card template only
// supplies the accent colour; the league's `certificateStyle` picks the design
// (see certificateStyles.ts). `classic` is the original artwork, unchanged, and
// uses the bundled face so certificates issued before styles existed redraw
// identically.

import type { CSSProperties, ReactElement } from 'react';
import { ImageResponse } from 'next/og';
import { getTemplate, type CardTemplate } from '@/lib/templates';
import { fetchImageDataUri } from '@/lib/remoteImage';
import { loadFont } from '@/lib/googleFonts';
import type { CertificateStyleId } from '@/lib/certificateStyles';
import type { LeagueCertificate } from '@/lib/types';

/** A4 landscape at 150 dpi — prints cleanly and stays a sane render cost. */
export const CERTIFICATE_SIZE = { width: 1754, height: 1240 };

const INK = '#1a2e22';
const MUTED = '#5b6b62';
const PAPER = '#fdfdfa';

/** Inline a stored image so satori never fetches at render time. */
const loadImage = (url?: string | null) => fetchImageDataUri(url);

/** Long names have to shrink or they collide with the frame. */
function nameSize(name: string): number {
  if (name.length > 34) return 78;
  if (name.length > 24) return 96;
  if (name.length > 16) return 116;
  return 132;
}

function leagueSize(name: string): number {
  if (name.length > 42) return 40;
  if (name.length > 28) return 50;
  return 60;
}

/**
 * Biggest size at which `text` fits `width` in at most `lines` lines. Satori
 * can't measure text, so this estimates from the face's average glyph width
 * (`charWidth`, as a fraction of the size) and errs small: an overestimate
 * would wrap a line more than planned and run into the footer.
 */
function fitSize(text: string, width: number, charWidth: number, max: number, lines = 2): number {
  const chars = Math.max(1, text.length);
  for (let n = 1; n <= lines; n++) {
    const size = Math.floor(width / (Math.ceil(chars / n) * charWidth));
    if (size >= max * 0.55 || n === lines) return Math.min(max, size);
  }
  return max;
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-GB', {
    day: 'numeric', month: 'long', year: 'numeric',
  });
}

/** Article that reads correctly before a role ("an All-Rounder", "a Batter"). */
function article(role: string): string {
  return /^[AEIOU]/i.test(role) ? 'an' : 'a';
}

/** "an All-Rounder for Chennai Kings" — the citation every design prints. */
function citation(cert: LeagueCertificate): string {
  return `${article(cert.role)} ${cert.role}${cert.teamName ? ` for ${cert.teamName}` : ''}`;
}

/**
 * The template's accent mixed toward ink. Several templates have pale accents
 * (steel, violet) that vanish as text on white paper or under white type, so
 * the designs that set text in the accent use this instead of the raw colour.
 */
function deepAccent(t: CardTemplate, toward = 0.45): string {
  const [r, g, b] = t.accentRgb.split(',').map(Number);
  const ink = [26, 46, 34];
  const mix = (c: number, i: number) => Math.round(c * (1 - toward) + i * toward);
  return `rgb(${mix(r, ink[0])},${mix(g, ink[1])},${mix(b, ink[2])})`;
}

/** Small diamond ornament used to break up the rules. */
function Diamond({ color, size = 14 }: { color: string; size?: number }) {
  return (
    <div
      style={{
        width: size,
        height: size,
        backgroundColor: color,
        transform: 'rotate(45deg)',
      }}
    />
  );
}

/** A horizontal rule with a diamond at its centre. */
function Rule({ color, width }: { color: string; width: number }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
      <div style={{ width, height: 2, backgroundColor: `${color}55` }} />
      <Diamond color={color} />
      <div style={{ width, height: 2, backgroundColor: `${color}55` }} />
    </div>
  );
}

/** The league logo, or its initial in a ring when there's no logo. */
function Crest({ logo, cert, size, ring, fill, text, font }: {
  logo: string | null; cert: LeagueCertificate; size: number;
  ring: string; fill: string; text: string; font?: string;
}) {
  if (logo) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={logo} width={size} height={size} style={{ width: size, height: size, objectFit: 'contain' }} alt="" />
    );
  }
  return (
    <div
      style={{
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        width: size, height: size, borderRadius: size / 2,
        backgroundColor: fill, border: `3px solid ${ring}`,
        fontSize: size * 0.47, fontWeight: 900, color: text,
        // Satori reads an undefined family as a value and fails; omit it instead
        ...(font ? { fontFamily: font } : {}),
      }}
    >
      {(cert.leagueName.trim()[0] || 'C').toUpperCase()}
    </div>
  );
}

/** A value over a rule over a small caps label — the date and organizer blocks. */
function Signature({ value, label, width, line, valueStyle, labelStyle }: {
  value: string; label: string; width: number; line: string;
  valueStyle: CSSProperties; labelStyle: CSSProperties;
}) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width }}>
      <div style={{ display: 'flex', textAlign: 'center', ...valueStyle }}>{value}</div>
      <div style={{ display: 'flex', width: '100%', height: 2, marginTop: 10, backgroundColor: line }} />
      <div style={{ display: 'flex', marginTop: 10, ...labelStyle }}>{label}</div>
    </div>
  );
}

interface ArtProps {
  cert: LeagueCertificate;
  t: CardTemplate;
  logo: string | null;
  /** Resolved font families for this style, by role. */
  f: Record<string, string>;
}

// ── Classic ───────────────────────────────────────────────────────────────────
// The original artwork. Keep it byte-for-byte in look: leagues that released
// before styles existed are on it, and a re-download must match the first.

function ClassicArt({ cert, t, logo }: ArtProps) {
  const accent = t.borderColor;
  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        padding: 26,
        backgroundColor: PAPER,
        // Faint tint of the league accent, so the paper still belongs to the league
        backgroundImage: `radial-gradient(circle at 50% 0%, rgba(${t.accentRgb},0.10), transparent 62%)`,
        fontFamily: 'sans-serif',
      }}
    >
      {/* Outer rule + inner frame — the classic double border */}
      <div style={{ display: 'flex', flex: 1, border: `6px solid ${accent}`, padding: 12 }}>
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            flex: 1,
            border: `2px solid ${accent}99`,
            padding: '44px 80px 44px',
          }}
        >
          {/* Everything above the footer is centred in the leftover space, so
              the fixed canvas stays balanced whether the name runs to one
              line or two */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', flex: 1, justifyContent: 'center' }}>
            <Crest logo={logo} cert={cert} size={132} ring={accent} fill={`rgba(${t.accentRgb},0.14)`} text={accent} />

            <div style={{ display: 'flex', marginTop: 30, fontSize: 56, fontWeight: 900, letterSpacing: 14, color: INK }}>
              CERTIFICATE
            </div>
            <div style={{ display: 'flex', marginTop: 10, fontSize: 26, fontWeight: 700, letterSpacing: 12, color: MUTED }}>
              OF PARTICIPATION
            </div>

            <div style={{ display: 'flex', marginTop: 26 }}>
              <Rule color={accent} width={210} />
            </div>

            <div style={{ display: 'flex', marginTop: 30, fontSize: 26, color: MUTED }}>
              This is to certify that
            </div>
            <div
              style={{
                display: 'flex', marginTop: 12, fontSize: nameSize(cert.playerName), fontWeight: 900,
                color: INK, lineHeight: 1.1, textAlign: 'center',
              }}
            >
              {cert.playerName}
            </div>
            <div style={{ display: 'flex', width: 640, height: 2, marginTop: 16, backgroundColor: `${accent}44` }} />

            <div style={{ display: 'flex', marginTop: 26, fontSize: 28, color: MUTED, textAlign: 'center' }}>
              participated as {citation(cert)} in
            </div>
            <div
              style={{
                display: 'flex', marginTop: 14, fontSize: leagueSize(cert.leagueName), fontWeight: 800,
                color: accent, lineHeight: 1.15, textAlign: 'center',
              }}
            >
              {cert.leagueName}
            </div>
          </div>

          {/* Footer: issue date and the organizing body, on a shared baseline */}
          <div style={{ display: 'flex', width: '100%', paddingTop: 30, alignItems: 'flex-end', justifyContent: 'space-between' }}>
            <Signature
              value={formatDate(cert.releasedAt)} label="DATE ISSUED" width={400} line={`${accent}66`}
              valueStyle={{ fontSize: 26, color: INK }}
              labelStyle={{ fontSize: 18, letterSpacing: 4, color: MUTED }}
            />
            <Diamond color={accent} size={18} />
            <Signature
              value={cert.conductedBy} label="CONDUCTED BY" width={400} line={`${accent}66`}
              valueStyle={{ fontSize: 26, fontWeight: 700, color: INK }}
              labelStyle={{ fontSize: 18, letterSpacing: 4, color: MUTED }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Heritage ──────────────────────────────────────────────────────────────────
// Parchment, engraved capitals and a seal: the diploma look.

const HERITAGE_PAPER = '#fbf6ea';
const HERITAGE_INK = '#2b2418';
const HERITAGE_MUTED = '#6f6553';

/** One L-shaped corner flourish; `h`/`v` say which edges it hugs. */
function Flourish({ color, h, v }: { color: string; h: 'left' | 'right'; v: 'top' | 'bottom' }) {
  /** Offset from the two edges this corner hugs. */
  const at = (o: number): CSSProperties => ({
    ...(v === 'top' ? { top: o } : { bottom: o }),
    ...(h === 'left' ? { left: o } : { right: o }),
  });
  /** Borders along those same two edges only — the L. */
  const ell = (border: string): CSSProperties => ({
    ...(v === 'top' ? { borderTop: border } : { borderBottom: border }),
    ...(h === 'left' ? { borderLeft: border } : { borderRight: border }),
  });
  return (
    <div style={{ position: 'absolute', display: 'flex', width: 120, height: 120, ...at(58) }}>
      <div style={{ position: 'absolute', display: 'flex', width: 120, height: 120, ...at(0), ...ell(`4px solid ${color}`) }} />
      <div style={{ position: 'absolute', display: 'flex', width: 70, height: 70, ...at(18), ...ell(`2px solid ${color}88`) }} />
      <div style={{ position: 'absolute', display: 'flex', ...at(36) }}>
        <Diamond color={color} size={16} />
      </div>
    </div>
  );
}

function HeritageArt({ cert, t, logo, f }: ArtProps) {
  const accent = t.borderColor;
  const deep = deepAccent(t, 0.4);
  const year = new Date(cert.releasedAt).getFullYear();
  return (
    <div
      style={{
        position: 'relative', width: '100%', height: '100%', display: 'flex',
        backgroundColor: HERITAGE_PAPER,
        backgroundImage: `radial-gradient(ellipse at 50% 45%, ${HERITAGE_PAPER} 55%, rgba(${t.accentRgb},0.12) 100%)`,
        fontFamily: f.body,
      }}
    >
      {/* Thin double rule just inside the edge */}
      <div style={{ position: 'absolute', display: 'flex', top: 34, left: 34, right: 34, bottom: 34, border: `2px solid ${accent}` }} />
      <div style={{ position: 'absolute', display: 'flex', top: 44, left: 44, right: 44, bottom: 44, border: `1px solid ${accent}77` }} />
      <Flourish color={accent} h="left" v="top" />
      <Flourish color={accent} h="right" v="top" />
      <Flourish color={accent} h="left" v="bottom" />
      <Flourish color={accent} h="right" v="bottom" />

      <div
        style={{
          display: 'flex', flexDirection: 'column', alignItems: 'center', flex: 1,
          padding: '96px 200px 92px',
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', flex: 1, justifyContent: 'center' }}>
          <Crest logo={logo} cert={cert} size={116} ring={accent} fill={`rgba(${t.accentRgb},0.12)`} text={deep} font={f.display} />

          <div style={{ display: 'flex', marginTop: 28, fontFamily: f.display, fontSize: 72, fontWeight: 700, letterSpacing: 12, color: HERITAGE_INK }}>
            CERTIFICATE
          </div>
          <div style={{ display: 'flex', marginTop: 4, fontFamily: f.script, fontSize: 40, color: deep }}>
            of Participation
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 18, marginTop: 26 }}>
            <div style={{ display: 'flex', width: 180, height: 1, backgroundColor: accent }} />
            <Diamond color={accent} size={10} />
            <Diamond color={accent} size={14} />
            <Diamond color={accent} size={10} />
            <div style={{ display: 'flex', width: 180, height: 1, backgroundColor: accent }} />
          </div>

          <div style={{ display: 'flex', marginTop: 30, fontSize: 28, color: HERITAGE_MUTED, letterSpacing: 1 }}>
            This certificate is proudly presented to
          </div>
          <div
            style={{
              display: 'flex', marginTop: 10, fontFamily: f.script, fontSize: fitSize(cert.playerName, 1240, 0.52, 128),
              color: HERITAGE_INK, lineHeight: 1.15, textAlign: 'center',
            }}
          >
            {cert.playerName}
          </div>
          <div style={{ display: 'flex', width: 720, height: 1, marginTop: 12, backgroundColor: `${accent}aa` }} />

          <div style={{ display: 'flex', marginTop: 26, fontSize: 30, color: HERITAGE_MUTED, textAlign: 'center' }}>
            in recognition of taking part as {citation(cert)} in
          </div>
          <div
            style={{
              display: 'flex', marginTop: 14, fontFamily: f.display, fontSize: fitSize(cert.leagueName, 1240, 0.72, 54),
              fontWeight: 700, letterSpacing: 3, color: deep, lineHeight: 1.2, textAlign: 'center',
            }}
          >
            {cert.leagueName.toUpperCase()}
          </div>
        </div>

        <div style={{ display: 'flex', width: '100%', alignItems: 'center', justifyContent: 'space-between' }}>
          <Signature
            value={formatDate(cert.releasedAt)} label="DATE ISSUED" width={380} line={`${accent}99`}
            valueStyle={{ fontSize: 28, color: HERITAGE_INK }}
            labelStyle={{ fontFamily: f.display, fontSize: 18, letterSpacing: 5, color: HERITAGE_MUTED }}
          />
          {/* The seal: concentric rings around the season's year */}
          <div
            style={{
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              width: 168, height: 168, borderRadius: 84, backgroundColor: accent,
            }}
          >
            <div
              style={{
                display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                width: 146, height: 146, borderRadius: 73, border: `2px solid ${HERITAGE_PAPER}`,
                backgroundColor: deep,
              }}
            >
              <div style={{ display: 'flex', fontFamily: f.display, fontSize: 15, letterSpacing: 4, color: HERITAGE_PAPER }}>SEASON</div>
              <div style={{ display: 'flex', fontFamily: f.display, fontSize: 42, fontWeight: 700, color: HERITAGE_PAPER }}>{year}</div>
              <div style={{ display: 'flex', width: 60, height: 1, marginTop: 4, backgroundColor: HERITAGE_PAPER }} />
            </div>
          </div>
          <Signature
            value={cert.conductedBy} label="CONDUCTED BY" width={380} line={`${accent}99`}
            valueStyle={{ fontSize: 28, fontWeight: 700, color: HERITAGE_INK }}
            labelStyle={{ fontFamily: f.display, fontSize: 18, letterSpacing: 5, color: HERITAGE_MUTED }}
          />
        </div>
      </div>
    </div>
  );
}

// ── Modern ────────────────────────────────────────────────────────────────────
// A deep accent band down the left, everything else left-aligned and bold.

const MODERN_BAND = 500;

function ModernArt({ cert, t, logo, f }: ArtProps) {
  const band = deepAccent(t, 0.5);
  const text = deepAccent(t, 0.35);
  const year = new Date(cert.releasedAt).getFullYear();
  const contentWidth = CERTIFICATE_SIZE.width - MODERN_BAND - 26 - 230;
  return (
    <div style={{ width: '100%', height: '100%', display: 'flex', backgroundColor: '#ffffff', fontFamily: f.body }}>
      <div
        style={{
          position: 'relative', display: 'flex', flexDirection: 'column', justifyContent: 'space-between',
          width: MODERN_BAND, padding: '90px 70px', overflow: 'hidden',
          backgroundImage: `linear-gradient(160deg, ${band} 0%, ${INK} 130%)`,
        }}
      >
        {/* Big soft rings for depth — decoration only */}
        <div style={{ position: 'absolute', display: 'flex', width: 620, height: 620, borderRadius: 310, top: -260, left: -220, border: `70px solid rgba(${t.accentRgb},0.18)` }} />
        <div style={{ position: 'absolute', display: 'flex', width: 420, height: 420, borderRadius: 210, bottom: -170, right: -190, border: `50px solid rgba(255,255,255,0.07)` }} />

        <div
          style={{
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            width: 176, height: 176, borderRadius: 32, backgroundColor: '#ffffff',
            boxShadow: '0 18px 40px rgba(0,0,0,0.25)',
          }}
        >
          <Crest logo={logo} cert={cert} size={132} ring={t.borderColor} fill={`rgba(${t.accentRgb},0.12)`} text={text} font={f.display} />
        </div>

        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ display: 'flex', fontFamily: f.display, fontSize: 150, fontWeight: 800, color: '#ffffff', lineHeight: 1, letterSpacing: -4 }}>
            {year}
          </div>
          <div style={{ display: 'flex', width: 90, height: 8, marginTop: 26, backgroundColor: t.borderColor }} />
          <div style={{ display: 'flex', marginTop: 26, fontSize: 24, fontWeight: 600, letterSpacing: 6, color: 'rgba(255,255,255,0.82)' }}>
            PARTICIPANT
          </div>
        </div>
      </div>

      {/* Hairline accent between band and page */}
      <div style={{ display: 'flex', width: 26, backgroundColor: t.borderColor }} />

      <div style={{ display: 'flex', flexDirection: 'column', flex: 1, padding: '110px 120px 100px 110px' }}>
        <div style={{ display: 'flex', flexDirection: 'column', flex: 1, justifyContent: 'center' }}>
          <div style={{ display: 'flex', fontSize: 26, fontWeight: 700, letterSpacing: 9, color: text }}>
            CERTIFICATE OF PARTICIPATION
          </div>
          <div style={{ display: 'flex', marginTop: 54, fontSize: 30, color: MUTED }}>Presented to</div>
          <div
            style={{
              display: 'flex', marginTop: 10, fontFamily: f.display, fontWeight: 800,
              fontSize: fitSize(cert.playerName, contentWidth, 0.66, 124), lineHeight: 1.05,
              color: INK, letterSpacing: -2,
            }}
          >
            {cert.playerName}
          </div>
          <div style={{ display: 'flex', width: 140, height: 10, marginTop: 34, borderRadius: 5, backgroundColor: t.borderColor }} />
          <div style={{ display: 'flex', marginTop: 34, fontSize: 32, lineHeight: 1.45, color: MUTED, maxWidth: contentWidth }}>
            for taking part as {citation(cert)} in
          </div>
          <div
            style={{
              display: 'flex', marginTop: 6, fontFamily: f.display, fontWeight: 800,
              fontSize: fitSize(cert.leagueName, contentWidth, 0.66, 60), lineHeight: 1.15, color: text,
            }}
          >
            {cert.leagueName}
          </div>
        </div>

        <div style={{ display: 'flex', gap: 90 }}>
          {[['DATE ISSUED', formatDate(cert.releasedAt)], ['CONDUCTED BY', cert.conductedBy]].map(([label, value]) => (
            <div key={label} style={{ display: 'flex', flexDirection: 'column', paddingLeft: 24, borderLeft: `4px solid ${t.borderColor}` }}>
              <div style={{ display: 'flex', fontSize: 18, fontWeight: 700, letterSpacing: 5, color: MUTED }}>{label}</div>
              <div style={{ display: 'flex', marginTop: 8, fontSize: 30, fontWeight: 700, color: INK }}>{value}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ── Stadium ───────────────────────────────────────────────────────────────────
// Broadcast-graphic energy: a striped header, condensed capitals, team chips.

function StadiumArt({ cert, t, logo, f }: ArtProps) {
  const deep = deepAccent(t, 0.55);
  const text = deepAccent(t, 0.35);
  const width = CERTIFICATE_SIZE.width;
  const teamColor = cert.teamColorHex && /^#[0-9a-f]{6}$/i.test(cert.teamColorHex) ? cert.teamColorHex : null;
  return (
    <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', backgroundColor: '#ffffff', fontFamily: f.body }}>
      {/* Header band, with skewed stripes running off its right edge */}
      <div
        style={{
          position: 'relative', display: 'flex', alignItems: 'center', height: 300, padding: '0 90px',
          overflow: 'hidden', backgroundImage: `linear-gradient(100deg, ${INK} 0%, ${deep} 70%)`,
        }}
      >
        {[0, 1, 2, 3, 4].map((i) => (
          <div
            key={i}
            style={{
              position: 'absolute', display: 'flex', top: -120, left: width - 620 + i * 120, width: 56, height: 560,
              transform: 'rotate(24deg)', backgroundColor: i % 2 ? `rgba(${t.accentRgb},0.55)` : 'rgba(255,255,255,0.10)',
            }}
          />
        ))}
        <div
          style={{
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            width: 180, height: 180, borderRadius: 90, backgroundColor: '#ffffff', border: `6px solid ${t.borderColor}`,
          }}
        >
          <Crest logo={logo} cert={cert} size={130} ring={t.borderColor} fill={`rgba(${t.accentRgb},0.12)`} text={text} font={f.display} />
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', marginLeft: 54 }}>
          <div style={{ display: 'flex', fontFamily: f.display, fontSize: 118, fontWeight: 700, letterSpacing: 4, color: '#ffffff', lineHeight: 1 }}>
            CERTIFICATE
          </div>
          <div style={{ display: 'flex', marginTop: 10, fontFamily: f.display, fontSize: 40, fontWeight: 700, letterSpacing: 14, color: t.borderColor }}>
            OF PARTICIPATION
          </div>
        </div>
      </div>
      <div style={{ display: 'flex', height: 14, backgroundColor: t.borderColor }} />

      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', flex: 1, padding: '0 120px' }}>
        <div style={{ display: 'flex', fontSize: 26, fontWeight: 600, letterSpacing: 8, color: MUTED }}>
          THIS IS TO CERTIFY THAT
        </div>
        <div
          style={{
            display: 'flex', marginTop: 16, fontFamily: f.display, fontWeight: 700,
            fontSize: fitSize(cert.playerName.toUpperCase(), width - 300, 0.5, 150), lineHeight: 1.05,
            letterSpacing: 2, color: INK, textAlign: 'center',
          }}
        >
          {cert.playerName.toUpperCase()}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 18, marginTop: 34 }}>
          <div style={{ display: 'flex', padding: '10px 26px', borderRadius: 8, backgroundColor: deep, color: '#ffffff', fontSize: 26, fontWeight: 600, letterSpacing: 3 }}>
            {cert.role.toUpperCase()}
          </div>
          {cert.teamName && (
            <div
              style={{
                display: 'flex', alignItems: 'center', gap: 14, padding: '10px 26px', borderRadius: 8,
                border: `3px solid ${teamColor ?? t.borderColor}`, color: INK, fontSize: 26, fontWeight: 600, letterSpacing: 3,
              }}
            >
              <div style={{ display: 'flex', width: 16, height: 16, borderRadius: 8, backgroundColor: teamColor ?? t.borderColor }} />
              {cert.teamName.toUpperCase()}
            </div>
          )}
        </div>

        <div style={{ display: 'flex', marginTop: 34, fontSize: 28, color: MUTED }}>took the field in</div>
        <div
          style={{
            display: 'flex', marginTop: 8, fontFamily: f.display, fontWeight: 700, letterSpacing: 2,
            fontSize: fitSize(cert.leagueName.toUpperCase(), width - 300, 0.5, 72), color: text, textAlign: 'center', lineHeight: 1.1,
          }}
        >
          {cert.leagueName.toUpperCase()}
        </div>
      </div>

      <div
        style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '30px 90px',
          backgroundColor: `rgba(${t.accentRgb},0.10)`, borderTop: `3px solid ${t.borderColor}`,
        }}
      >
        {([['DATE ISSUED', formatDate(cert.releasedAt), 'flex-start'], ['CONDUCTED BY', cert.conductedBy, 'flex-end']] as const).map(([label, value, align]) => (
          <div key={label} style={{ display: 'flex', flexDirection: 'column', alignItems: align }}>
            <div style={{ display: 'flex', fontSize: 18, fontWeight: 600, letterSpacing: 5, color: MUTED }}>{label}</div>
            <div style={{ display: 'flex', marginTop: 6, fontFamily: f.display, fontSize: 36, fontWeight: 700, letterSpacing: 1, color: INK }}>{value.toUpperCase()}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Minimal ───────────────────────────────────────────────────────────────────
// Lots of air, one hairline frame and an elegant serif name.

function MinimalArt({ cert, t, logo, f }: ArtProps) {
  const text = deepAccent(t, 0.35);
  return (
    <div style={{ position: 'relative', width: '100%', height: '100%', display: 'flex', backgroundColor: '#ffffff', fontFamily: f.body }}>
      <div style={{ position: 'absolute', display: 'flex', top: 60, left: 60, right: 60, bottom: 60, border: '1px solid #d9dcd9' }} />
      <div style={{ position: 'absolute', display: 'flex', top: 60, left: 60, width: 220, height: 4, backgroundColor: t.borderColor }} />

      <div style={{ display: 'flex', flexDirection: 'column', flex: 1, padding: '120px 150px 116px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 22 }}>
            <Crest logo={logo} cert={cert} size={72} ring={t.borderColor} fill="#ffffff" text={text} font={f.display} />
            <div style={{ display: 'flex', fontSize: 20, fontWeight: 600, letterSpacing: cert.leagueName.length > 36 ? 2 : 5, color: INK, maxWidth: 820 }}>
              {cert.leagueName.toUpperCase()}
            </div>
          </div>
          <div style={{ display: 'flex', fontSize: 20, letterSpacing: 3, color: MUTED }}>{formatDate(cert.releasedAt).toUpperCase()}</div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', flex: 1 }}>
          <div style={{ display: 'flex', fontSize: 24, fontWeight: 600, letterSpacing: 10, color: text }}>
            CERTIFICATE OF PARTICIPATION
          </div>
          <div
            style={{
              display: 'flex', marginTop: 36, fontFamily: f.display, fontWeight: 600,
              fontSize: fitSize(cert.playerName, 1360, 0.46, 150), lineHeight: 1.05, color: INK, textAlign: 'center',
            }}
          >
            {cert.playerName}
          </div>
          <div style={{ display: 'flex', width: 80, height: 3, marginTop: 36, backgroundColor: t.borderColor }} />
          <div style={{ display: 'flex', marginTop: 36, maxWidth: 1100, fontSize: 30, lineHeight: 1.55, color: MUTED, textAlign: 'center' }}>
            {`took part as ${citation(cert)} in ${cert.leagueName}.`}
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <div style={{ display: 'flex', fontSize: 16, letterSpacing: 5, color: MUTED }}>CONDUCTED BY</div>
            <div style={{ display: 'flex', marginTop: 8, fontSize: 28, fontWeight: 600, color: INK }}>{cert.conductedBy}</div>
          </div>
          <div style={{ display: 'flex', fontSize: 16, letterSpacing: 5, color: '#a3aaa5' }}>PICKBID</div>
        </div>
      </div>
    </div>
  );
}

// ── Fonts and dispatch ────────────────────────────────────────────────────────

type FontWeight = 400 | 500 | 600 | 700 | 800;
type FontEntry = { name: string; data: ArrayBuffer; weight: FontWeight; style: 'normal' };

/**
 * Each design's faces, by role. `classic` has none: it draws in the bundled
 * face, as it always has. The same family listed at several weights shares
 * one role name, so the renderer picks the weight with `fontWeight`.
 */
const STYLE_FONTS: Record<CertificateStyleId, { role: string; family: string; weight: FontWeight }[]> = {
  classic: [],
  heritage: [
    { role: 'display', family: 'Cinzel', weight: 700 },
    { role: 'script', family: 'Great Vibes', weight: 400 },
    { role: 'body', family: 'EB Garamond', weight: 400 },
    { role: 'body', family: 'EB Garamond', weight: 700 },
  ],
  modern: [
    { role: 'display', family: 'Montserrat', weight: 800 },
    { role: 'body', family: 'Montserrat', weight: 500 },
    { role: 'body', family: 'Montserrat', weight: 600 },
    { role: 'body', family: 'Montserrat', weight: 700 },
  ],
  stadium: [
    { role: 'display', family: 'Oswald', weight: 700 },
    { role: 'body', family: 'Barlow', weight: 500 },
    { role: 'body', family: 'Barlow', weight: 600 },
  ],
  minimal: [
    { role: 'display', family: 'Cormorant Garamond', weight: 600 },
    { role: 'body', family: 'Inter', weight: 400 },
    { role: 'body', family: 'Inter', weight: 600 },
  ],
};

/**
 * Load a design's faces. Passing any font to ImageResponse replaces the
 * bundled one, so a role whose face failed to load borrows another loaded
 * face, and when nothing loaded at all no fonts are passed and every role
 * falls back to the bundled face — a slow Google Fonts never fails the image.
 */
async function fontsFor(style: CertificateStyleId): Promise<{ fonts: FontEntry[]; f: Record<string, string> }> {
  const wanted = STYLE_FONTS[style];
  const loaded = await Promise.all(wanted.map((w) => loadFont(w.family, w.weight)));
  const fonts: FontEntry[] = wanted.flatMap((w, i) => {
    const data = loaded[i];
    return data ? [{ name: w.family, data, weight: w.weight, style: 'normal' as const }] : [];
  });
  const fallback = fonts[0]?.name ?? 'sans-serif';
  const f: Record<string, string> = { display: fallback, body: fallback, script: fallback };
  for (const w of wanted) {
    if (fonts.some((font) => font.name === w.family)) f[w.role] = w.family;
  }
  return { fonts, f };
}

const ART: Record<CertificateStyleId, (props: ArtProps) => ReactElement> = {
  classic: ClassicArt,
  heritage: HeritageArt,
  modern: ModernArt,
  stadium: StadiumArt,
  minimal: MinimalArt,
};

export async function renderCertificate(
  cert: LeagueCertificate,
  init?: { headers?: Record<string, string> },
): Promise<ImageResponse> {
  const t = getTemplate(cert.templateId);
  const [logo, { fonts, f }] = await Promise.all([loadImage(cert.logoUrl), fontsFor(cert.style)]);
  const Art = ART[cert.style];
  return new ImageResponse(<Art cert={cert} t={t} logo={logo} f={f} />, {
    ...CERTIFICATE_SIZE,
    ...(fonts.length ? { fonts } : {}),
    ...(init?.headers ? { headers: init.headers } : {}),
  });
}
