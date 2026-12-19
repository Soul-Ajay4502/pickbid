// The shareable "SOLD" poster: one player's auction result as a 4:5 PNG in the
// broadcast look, sized for a WhatsApp status or an Instagram story. Rendered
// on the server for the same reason as the Wrapped poster — identical on every
// device, so nobody has to screenshot the auction screen.

import type { ImageResponse } from 'next/og';
import { OG, OgBrand, OgCrest, OgEyebrow, OgPlayerPoster, OgStage, OgStrap, OgTag, inlineImage, inlinePhoto, ogResponse } from '@/lib/og';
import type { League, Player, Team } from '@/lib/types';
import { cleanPlayerName, formatINR } from '@/lib/utils';

export const SOLD_CARD_SIZE = { width: 1080, height: 1350 };

const POSTER = { width: 540, height: 660 };

/** Team name on one or two lines beside its crest, shrinking rather than overflowing. */
function teamNameSize(name: string): number {
  if (name.length > 28) return 54;
  if (name.length > 18) return 66;
  return 84;
}

export async function renderSoldCard(league: League, player: Player, team: Team): Promise<ImageResponse> {
  const [photo, logo] = await Promise.all([
    inlinePhoto(player.photo, POSTER.width, POSTER.height),
    inlineImage(team.logoUrl),
  ]);
  // An icon is placed before the auction without a bid, so it gets no price
  const price = player.soldPrice ? formatINR(player.soldPrice) : null;
  const stamp = price ? { label: 'SOLD', bg: '#16a34a', ink: '#ffffff' } : { label: 'ICON', bg: OG.gold, ink: OG.goldInk };

  return ogResponse(
    <OgStage accent={team.colorHex}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 24 }}>
        <OgBrand />
        <OgTag label={league.name} />
      </div>

      <div style={{ display: 'flex', justifyContent: 'center' }}>
        <div style={{ position: 'relative', display: 'flex', padding: '18px 40px 0' }}>
          <OgPlayerPoster photo={photo} name={cleanPlayerName(player.name)} caption={player.role} accent={team.colorHex}
            width={POSTER.width} height={POSTER.height} tilt={-2} />
          {/* Painted after the poster: satori has no z-index */}
          <div style={{
            position: 'absolute', top: 0, right: 0, display: 'flex', padding: '10px 30px', borderRadius: 14,
            backgroundColor: stamp.bg, transform: 'rotate(10deg)', border: '4px solid rgba(255,255,255,0.85)',
            boxShadow: '0 18px 40px -10px rgba(0,0,0,0.8)',
          }}>
            <span style={{ fontFamily: OG.display, fontSize: 64, fontWeight: 800, letterSpacing: 4, color: stamp.ink, lineHeight: 1 }}>{stamp.label}</span>
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
        <OgEyebrow>{price ? 'Sold to' : 'Icon player of'}</OgEyebrow>
        <div style={{ display: 'flex', alignItems: 'center', gap: 28 }}>
          <OgCrest src={logo} name={team.name} size={112} accent={team.colorHex} />
          <span style={{
            fontFamily: OG.display, fontSize: teamNameSize(team.name), fontWeight: 800, lineHeight: 1,
            textTransform: 'uppercase', color: OG.ink, flexShrink: 1, overflow: 'hidden',
          }}>
            {team.name}
          </span>
        </div>
        {price ? (
          <span style={{ fontFamily: OG.display, fontSize: 128, fontWeight: 800, lineHeight: 1, color: OG.gold, marginTop: 4 }}>{price}</span>
        ) : null}
      </div>

      <OgStrap lead="Auction" facts={league.conductedBy ? [`By ${league.conductedBy}`] : []} />
    </OgStage>,
    SOLD_CARD_SIZE,
    // A price correction should reach the next share within a minute
    { 'Cache-Control': 'public, max-age=60, s-maxage=60' },
  );
}
