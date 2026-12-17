import { getLandingShowcase } from '@/lib/landingShowcase';
import { getTemplate } from '@/lib/templates';
import { formatINR } from '@/lib/utils';
import { OG, OgBrand, OgEyebrow, OgPosterFan, OgStage, OgStrap, inlinePhoto, ogResponse } from '@/lib/og';

// Image metadata
export const runtime = 'nodejs';
export const alt = 'Pickbid — Run cricket leagues like a pro';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';
// It shows real cards from public leagues, which change as auctions run, but a
// share preview needn't be fresher than hourly.
export const revalidate = 3600;

const POSTER = { w: 196, h: 280 };

/**
 * Up to three real cards from the landing's showcase — the same sanitized
 * public-league source the home page draws from — or none if the database
 * can't be reached, in which case the card draws the auction emblem instead.
 */
async function showcasePosters() {
  try {
    const cards = (await getLandingShowcase())?.cards.slice(0, 3) ?? [];
    if (cards.length < 3) return [];
    const photos = await Promise.all(cards.map((c) => inlinePhoto(c.player.photo, POSTER.w * 2, POSTER.h * 2)));
    if (photos.some((p) => !p)) return [];
    return cards.map((c, i) => ({
      photo: photos[i],
      name: c.player.name,
      caption: c.teamName ?? c.leagueName,
      price: c.soldPrice ? formatINR(c.soldPrice) : null,
      accent: getTemplate(c.templateId).borderColor,
    }));
  } catch {
    return [];
  }
}

/** The fallback art: the gavel struck under a gold SOLD stamp. */
function AuctionEmblem() {
  return (
    <div style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center', width: 400, height: 380 }}>
      <div style={{ position: 'absolute', width: 340, height: 340, borderRadius: 9999, border: `3px solid ${OG.gold}`, boxShadow: '0 0 80px -6px rgba(255,201,77,0.6), inset 0 0 60px -10px rgba(255,201,77,0.5)' }} />
      <svg width={200} height={200} viewBox="0 0 24 24" fill="none" stroke={OG.ink} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
        <path d="m14.5 12.5-8 8a2.119 2.119 0 1 1-3-3l8-8" />
        <path d="m16 16 6-6" />
        <path d="m8 8 6-6" />
        <path d="m9 7 8 8" />
        <path d="m21 11-8-8" />
      </svg>
      <div style={{ position: 'absolute', bottom: 34, display: 'flex', padding: '8px 34px', backgroundColor: OG.red, transform: 'rotate(-8deg)', borderRadius: 6, boxShadow: '0 10px 30px -6px rgba(216,30,60,0.8)' }}>
        <span style={{ fontFamily: OG.display, fontSize: 52, fontWeight: 800, letterSpacing: 6, color: '#fff' }}>SOLD</span>
      </div>
    </div>
  );
}

export default async function Image() {
  const posters = await showcasePosters();
  return ogResponse(
    <OgStage accent={OG.blue}>
      <OgBrand />
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', flexDirection: 'column', maxWidth: 520 }}>
          <OgEyebrow>The cricket league platform</OgEyebrow>
          <div style={{ display: 'flex', flexDirection: 'column', marginTop: 18, fontFamily: OG.display, fontWeight: 800, fontSize: 92, lineHeight: 0.92, textTransform: 'uppercase', letterSpacing: -1 }}>
            <span>Run cricket</span>
            <span>leagues</span>
            <span style={{ color: OG.gold }}>like a pro.</span>
          </div>
        </div>
        {posters.length ? <OgPosterFan posters={posters} width={POSTER.w} height={POSTER.h} /> : <AuctionEmblem />}
      </div>
      <OgStrap lead="Live auctions" facts={['Player cards', 'Live scoring', 'Leaderboards']} />
    </OgStage>,
  );
}
