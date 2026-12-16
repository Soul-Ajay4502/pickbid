'use client';

import type { CSSProperties } from 'react';
import {
  CARD_H, CARD_W, FONT, ROLE_CODE, CardLogo, CardPhoto, CardSkills, CardStats, IconBadge,
  fitName, initials, isIconCard, rgba, roleText, seasonOf, shell, statEntries,
  type CardFaceProps,
} from './shared';

const MUTED = 'rgba(255,255,255,0.66)';
const small: CSSProperties = { fontSize: 12, fontWeight: 600, lineHeight: '14px', overflowWrap: 'anywhere' };
const leagueText: CSSProperties = { minWidth: 0, fontSize: 16, lineHeight: '18px', overflowWrap: 'anywhere' };
const upperName: CSSProperties = { fontWeight: 700, textTransform: 'uppercase', overflowWrap: 'anywhere' };
const antonName: CSSProperties = { ...upperName, fontFamily: FONT.anton, fontWeight: 400 };

/*
 * html2canvas paints a gradient as a repeating tile, so one edge bleeds into the
 * opposite one as a hairline across the photo. Scrims over a photo therefore
 * hang past the card and turn transparent out there, where the card clips them.
 */
const topScrim: CSSProperties = {
  position: 'absolute', top: -8, left: 0, right: 0, height: 104, pointerEvents: 'none',
  background: 'linear-gradient(to bottom, rgba(0,0,0,0) 0px, rgba(0,0,0,0.68) 8px, rgba(0,0,0,0) 104px)',
};
const bottomScrim = (bg: string) =>
  `linear-gradient(to bottom, ${bg}00 0px, ${bg}b8 64px, ${bg}f2 120px, ${bg} 98%, ${bg}00 100%)`;

/** Full-bleed photo, with the details over a fade in the template's colour. */
export function SpotlightFace({ player, t, leagueName, conductedBy, logoUrl, priority }: CardFaceProps) {
  const rule = `1px solid ${rgba(t.accentRgb, 0.32)}`;
  return (
    <div style={shell(t, { border: `3px solid ${t.borderColor}` })}>
      {player.photo ? <CardPhoto player={player} t={t} priority={priority} /> : (
        <div aria-hidden="true" style={{ position: 'absolute', top: 72, left: 0, right: 0, textAlign: 'center', color: rgba(t.accentRgb, 0.26), fontSize: 190, fontWeight: 700, lineHeight: '190px' }}>
          {initials(player.name)}
        </div>
      )}
      <div style={topScrim} />
      <div style={{ position: 'absolute', top: 14, left: 16, right: 54, display: 'flex', alignItems: 'center', gap: 10 }}>
        <CardLogo logoUrl={logoUrl} />
        <div style={leagueText}>{leagueName}</div>
      </div>
      <IconBadge player={player} />

      {/* The fade is padding on this block, so it starts just above the name
          however many lines and rows the card needs, and never covers more of
          the photo than it has to. */}
      <div style={{ boxSizing: 'border-box', position: 'absolute', bottom: -10, left: 0, right: 0, padding: '68px 20px 22px', background: bottomScrim(t.rootBg) }}>
        <div style={{ ...upperName, fontSize: fitName(player.name, { font: 'barlow', width: 300, max: 50, min: 24 }).size, lineHeight: 0.94 }}>
          {player.name}
        </div>
        <div style={{ color: t.awardColor, fontSize: 20, lineHeight: '24px', marginTop: 5 }}>{roleText(player)}</div>
        <CardSkills player={player} />
        <CardStats player={player} style={{ marginTop: 9, paddingTop: 9, borderTop: rule }} />
        <div style={{ ...small, color: MUTED, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 16, marginTop: 9, paddingTop: 8, borderTop: rule }}>
          <div style={{ minWidth: 0 }}>Conducted by {conductedBy}</div>
          <div style={{ flexShrink: 0 }}>Season {seasonOf(player)}</div>
        </div>
      </div>
    </div>
  );
}

/** Collector card: a metallic edge around a framed photo. */
export function FoilFace({ player, t, leagueName, conductedBy, logoUrl, priority }: CardFaceProps) {
  const metal = 'linear-gradient(135deg, rgba(255,255,255,0.42) 0%, rgba(255,255,255,0) 22%, rgba(0,0,0,0.32) 40%, rgba(255,255,255,0.46) 58%, rgba(255,255,255,0) 72%, rgba(0,0,0,0.4) 100%)';
  return (
    <div style={shell(t, { padding: 9, fontFamily: FONT.saira, textAlign: 'center', background: `${metal}, ${t.borderColor}` })}>
      <div style={{ boxSizing: 'border-box', height: '100%', borderRadius: 10, background: t.rootBg, padding: '12px 14px 9px', display: 'flex', flexDirection: 'column' }}>
        <div style={{ boxSizing: 'border-box', flex: 1, minHeight: 0, position: 'relative', border: `2px solid ${t.borderColor}`, borderRadius: 7, overflow: 'hidden' }}>
          <CardPhoto player={player} t={t} priority={priority} />
          <div style={{ position: 'absolute', top: 0, left: 0, background: t.borderColor, color: t.rootBg, fontSize: 28, fontWeight: 800, lineHeight: '28px', padding: '6px 11px 7px', borderBottomRightRadius: 8 }}>
            {ROLE_CODE[player.role]}
          </div>
          <CardLogo logoUrl={logoUrl} style={{ position: 'absolute', top: 6, right: isIconCard(player) ? 48 : 8 }} />
        </div>
        <div style={{ ...upperName, fontWeight: 800, color: t.awardColor, fontSize: fitName(player.name, { font: 'saira', width: 290, max: 42, min: 22 }).size, lineHeight: 1, marginTop: 9 }}>
          {player.name}
        </div>
        <div style={{ fontSize: 17, lineHeight: '20px', marginTop: 3 }}>{roleText(player)}</div>
        <CardSkills player={player} style={{ justifyContent: 'center', fontSize: 15, lineHeight: '19px', color: 'rgba(255,255,255,0.8)' }} />
        <CardStats player={player} labelColor={t.awardColor} style={{ fontWeight: 800, marginTop: 7, padding: '0 4px' }} />
        <div style={{ ...small, color: MUTED, display: 'flex', justifyContent: 'space-between', gap: 14, marginTop: 7, paddingTop: 6, borderTop: `1px solid ${rgba(t.accentRgb, 0.5)}` }}>
          <div style={{ minWidth: 0, textAlign: 'left' }}>{leagueName}</div>
          <div style={{ minWidth: 0, textAlign: 'right' }}>Conducted by {conductedBy}</div>
        </div>
      </div>
      <IconBadge player={player} top={30} right={32} />
    </div>
  );
}

/** Television graphic: an angled panel with a huge name. */
export function BroadcastFace({ player, t, leagueName, conductedBy, logoUrl, priority }: CardFaceProps) {
  const name = fitName(player.name, { font: 'anton', width: 300, max: 54, min: 24 });
  // The panel rises with what it holds, so the name never leaves it for the photo
  const panel = 124 + name.lines * name.size * 1.12 + (statEntries(player).length > 0 ? 46 : 0);
  const slab = (lift: number, background: string): CSSProperties => ({
    position: 'absolute', left: -40, width: CARD_W + 80, height: panel + 80, bottom: lift - 80,
    background, transform: 'rotate(-8deg)',
  });
  return (
    <div style={shell(t)}>
      <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: CARD_H - panel + 50 }}>
        <CardPhoto player={player} t={t} priority={priority} />
      </div>
      <div style={slab(10, t.borderColor)} />
      <div style={slab(0, t.rootBg)} />
      <div style={slab(0, rgba(t.accentRgb, 0.12))} />

      <div style={{ position: 'absolute', top: 0, left: 0, maxWidth: CARD_W - 60, boxSizing: 'border-box', display: 'flex', alignItems: 'center', gap: 8, background: t.rootBg, borderBottom: `3px solid ${t.borderColor}`, padding: '8px 16px 8px 14px' }}>
        <CardLogo logoUrl={logoUrl} size={30} />
        <div style={leagueText}>{leagueName}</div>
      </div>
      <IconBadge player={player} />

      <div style={{ position: 'absolute', left: 20, right: 20, bottom: 13 }}>
        <div style={{ ...antonName, fontSize: name.size, lineHeight: 1.12 }}>{player.name}</div>
        <div style={{ display: 'flex', marginTop: 5 }}>
          <div style={{ background: t.borderColor, color: t.rootBg, fontSize: 18, fontWeight: 700, lineHeight: '20px', padding: '3px 10px 4px' }}>{roleText(player)}</div>
        </div>
        <CardSkills player={player} style={{ marginTop: 5 }} />
        <CardStats player={player} labelColor={t.awardColor} style={{ marginTop: 7 }} />
        <div style={{ ...small, color: MUTED, marginTop: 6 }}>Conducted by {conductedBy}</div>
      </div>
    </div>
  );
}

/** A printed card on ivory stock, inked in the template's dark colour. */
export function IvoryFace({ player, t, leagueName, conductedBy, logoUrl, priority }: CardFaceProps) {
  const rule = `1px solid ${t.rootBg}33`;
  const soft = `${t.rootBg}c0`;
  return (
    <div style={shell(t, { background: '#f5efe1', color: t.rootBg, fontFamily: FONT.serif, fontWeight: 400, textAlign: 'center', padding: '13px 16px 11px', display: 'flex', flexDirection: 'column' })}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, fontSize: 17, lineHeight: '20px', marginBottom: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0, textAlign: 'left' }}>
          <CardLogo logoUrl={logoUrl} size={26} />
          <div style={{ minWidth: 0, overflowWrap: 'anywhere' }}>{leagueName}</div>
        </div>
        <div>{seasonOf(player)}</div>
      </div>
      <div style={{ boxSizing: 'border-box', flex: 1, minHeight: 0, position: 'relative', border: `5px solid ${t.rootBg}` }}>
        <div style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, overflow: 'hidden' }}>
          <CardPhoto player={player} t={t} priority={priority} />
        </div>
        <div style={{ position: 'absolute', top: 4, left: 4, right: 4, bottom: 4, border: `1px solid ${t.borderColor}`, pointerEvents: 'none' }} />
        <IconBadge player={player} top={10} right={10} />
      </div>
      <div style={{ fontSize: fitName(player.name, { font: 'serif', width: 304, max: 42, min: 24 }).size, lineHeight: 1, marginTop: 11, overflowWrap: 'anywhere' }}>{player.name}</div>
      <div style={{ fontStyle: 'italic', fontSize: 21, lineHeight: '25px', color: soft }}>{roleText(player)}</div>
      <CardSkills player={player} style={{ justifyContent: 'center', fontSize: 18, lineHeight: '22px', marginTop: 5, paddingTop: 5, borderTop: rule }} />
      <CardStats player={player} labelColor={soft} valueSize={26} style={{ fontWeight: 400, marginTop: 5, padding: '6px 4px 0', borderTop: rule }} />
      <div style={{ fontSize: 14, lineHeight: '17px', marginTop: 5, color: soft, overflowWrap: 'anywhere' }}>Conducted by {conductedBy}</div>
    </div>
  );
}

/** The name runs up a solid spine, leaving the photo clear. */
export function SpineFace({ player, t, leagueName, conductedBy, logoUrl, priority }: CardFaceProps) {
  const spine = 76;
  const run = CARD_H - 32;
  const oneLine = fitName(player.name, { font: 'anton', width: run, max: 58, min: 32, lines: 1 });
  const nameSize = (oneLine.fits ? oneLine : fitName(player.name, { font: 'anton', width: run, max: 30, min: 18 })).size;
  return (
    <div style={shell(t, { background: t.borderColor })}>
      <div style={{
        position: 'absolute', left: 0, top: CARD_H - 16, width: run, height: spine,
        display: 'flex', alignItems: 'center',
        transform: 'rotate(-90deg)', transformOrigin: '0 0',
      }}>
        <div style={{ ...antonName, color: t.rootBg, fontSize: nameSize, lineHeight: 1.14 }}>{player.name}</div>
      </div>
      <div style={{ position: 'absolute', top: 0, left: spine, right: 0, bottom: 0, background: t.rootBg, overflow: 'hidden' }}>
        <CardPhoto player={player} t={t} priority={priority} initialsSize={130} />
        <div style={topScrim} />
        <div style={{ position: 'absolute', top: 13, left: 14, right: isIconCard(player) ? 52 : 14, display: 'flex', alignItems: 'center', gap: 8 }}>
          <CardLogo logoUrl={logoUrl} size={34} />
          <div style={leagueText}>{leagueName}</div>
        </div>
        <div style={{ boxSizing: 'border-box', position: 'absolute', left: 0, right: 0, bottom: -10, padding: '62px 14px 22px', background: bottomScrim(t.rootBg) }}>
          <div style={{ color: t.awardColor, fontSize: 25, fontWeight: 700, lineHeight: '27px' }}>{roleText(player)}</div>
          <CardSkills player={player} />
          <CardStats player={player} valueSize={22} style={{ marginTop: 8 }} />
          <div style={{ ...small, color: MUTED, marginTop: 7 }}>Conducted by {conductedBy}</div>
        </div>
      </div>
      <IconBadge player={player} top={14} />
    </div>
  );
}

/** Poster: the name shouts from a block of solid colour above the photo. */
export function HeadlineFace({ player, t, leagueName, conductedBy, logoUrl, priority }: CardFaceProps) {
  const oneLine = fitName(player.name, { font: 'anton', width: 304, max: 62, min: 44, lines: 1 });
  const nameSize = (oneLine.fits ? oneLine : fitName(player.name, { font: 'anton', width: 304, max: 44, min: 24 })).size;
  return (
    <div style={shell(t, { background: t.borderColor, color: t.rootBg, display: 'flex', flexDirection: 'column' })}>
      <div style={{ padding: '13px 18px 9px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, minHeight: 32, paddingRight: isIconCard(player) ? 40 : 0 }}>
          <CardLogo logoUrl={logoUrl} size={32} />
          <div style={{ ...leagueText, fontWeight: 700 }}>{leagueName}</div>
        </div>
        <div style={{ ...antonName, fontSize: nameSize, lineHeight: 1.1, marginTop: 4 }}>
          {player.name}
        </div>
      </div>
      <IconBadge player={player} top={13} />
      <div style={{ flex: 1, minHeight: 0, position: 'relative', overflow: 'hidden' }}>
        <CardPhoto player={player} t={t} priority={priority} />
      </div>
      <div style={{ background: t.rootBg, color: '#ffffff', padding: '9px 18px 11px' }}>
        <div style={{ color: t.awardColor, fontSize: 21, fontWeight: 700, lineHeight: '24px' }}>{roleText(player)}</div>
        <CardSkills player={player} />
        <CardStats player={player} valueSize={23} style={{ marginTop: 6 }} />
        <div style={{ ...small, color: MUTED, marginTop: 5 }}>Conducted by {conductedBy}</div>
      </div>
    </div>
  );
}

/** A round portrait over the template's colour, everything centred. */
export function MedallionFace({ player, t, leagueName, conductedBy, logoUrl, priority }: CardFaceProps) {
  const name = fitName(player.name, { font: 'saira', width: 298, max: 40, min: 20 });
  const spare = 258 - (statEntries(player).length > 0 ? 34 : 0);
  // A long name takes its room from the portrait rather than running off the card
  const size = Math.max(130, spare - Math.max(0, name.lines * name.size - 40));
  return (
    <div style={shell(t, { border: `3px solid ${t.borderColor}`, fontFamily: FONT.saira, textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '13px 18px 10px' })}>
      <div style={{ position: 'absolute', top: -230, left: -70, width: CARD_W + 134, height: 430, borderRadius: '50%', background: rgba(t.accentRgb, 0.2) }} />
      <div style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 34, maxWidth: isIconCard(player) ? 222 : 298 }}>
        <CardLogo logoUrl={logoUrl} size={34} />
        <div style={leagueText}>{leagueName}</div>
      </div>
      <IconBadge player={player} top={14} />
      <div style={{ boxSizing: 'border-box', position: 'relative', flexShrink: 0, width: size, height: size, marginTop: 9, borderRadius: '50%', border: `5px solid ${t.borderColor}`, overflow: 'hidden' }}>
        <CardPhoto player={player} t={t} priority={priority} initialsSize={size * 0.44} />
      </div>
      <div style={{ position: 'relative', width: '100%', flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end' }}>
        <div style={{ ...upperName, fontWeight: 800, fontSize: name.size, lineHeight: 1 }}>{player.name}</div>
        <div style={{ color: t.awardColor, fontSize: 19, lineHeight: '23px', marginTop: 4 }}>{roleText(player)}</div>
        <CardSkills player={player} style={{ justifyContent: 'center', fontSize: 16, lineHeight: '20px' }} />
        <CardStats player={player} labelColor={t.awardColor} style={{ fontWeight: 800, marginTop: 7 }} />
        <div style={{ ...small, color: MUTED, marginTop: 8, paddingTop: 7, borderTop: `1px solid ${rgba(t.accentRgb, 0.35)}` }}>Conducted by {conductedBy}</div>
      </div>
    </div>
  );
}

/** The ground's scoreboard: details in ruled rows, numbers on tiles. */
export function ScoreboardFace({ player, t, leagueName, conductedBy, logoUrl, priority }: CardFaceProps) {
  const stats = statEntries(player);
  const rows = [
    { label: 'Role', value: roleText(player) },
    { label: 'Batting', value: player.battingType },
    { label: 'Bowling', value: player.bowlingType },
  ].filter((row) => row.value !== 'N/A');
  return (
    <div style={shell(t, { border: `3px solid ${t.borderColor}`, display: 'flex', flexDirection: 'column' })}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, minHeight: 32, padding: `7px ${isIconCard(player) ? 54 : 14}px 7px 14px` }}>
        <CardLogo logoUrl={logoUrl} size={32} />
        <div style={{ ...leagueText, flex: 1 }}>{leagueName}</div>
        <div style={{ color: t.awardColor, fontSize: 16, fontWeight: 700 }}>{seasonOf(player)}</div>
      </div>
      <IconBadge player={player} top={7} right={12} />
      <div style={{ flex: 1, minHeight: 0, position: 'relative', overflow: 'hidden' }}>
        <CardPhoto player={player} t={t} priority={priority} />
      </div>
      <div style={{ background: t.borderColor, color: t.rootBg, padding: '5px 14px 7px' }}>
        <div style={{ ...upperName, fontSize: fitName(player.name, { font: 'barlow', width: 306, max: 40, min: 22 }).size, lineHeight: 1 }}>{player.name}</div>
      </div>
      <div style={{ padding: '3px 14px 9px' }}>
        {rows.map(({ label, value }, i) => (
          <div key={label} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, fontSize: 17, lineHeight: '25px', borderTop: i ? `1px solid ${rgba(t.accentRgb, 0.28)}` : 'none' }}>
            <div style={{ color: t.awardColor }}>{label}</div>
            <div>{value}</div>
          </div>
        ))}
        {stats.length > 0 && (
          <div style={{ display: 'flex', gap: 5, marginTop: 4 }}>
            {stats.map(({ label, value }) => (
              <div key={label} style={{ flex: '1 1 0', minWidth: 0, textAlign: 'center', background: rgba(t.accentRgb, 0.16), borderRadius: 4, padding: '5px 0 4px' }}>
                <div style={{ fontSize: 22, fontWeight: 700, lineHeight: '22px' }}>{value}</div>
                <div style={{ ...small, color: t.awardColor }}>{label}</div>
              </div>
            ))}
          </div>
        )}
        <div style={{ ...small, color: MUTED, marginTop: 6 }}>Conducted by {conductedBy}</div>
      </div>
    </div>
  );
}
