import { SHORT_DESCRIPTION } from '@/lib/seo';
import { OG, OgBrand, OgEyebrow, OgFooter, OgFrame, ogResponse } from '@/lib/og';

// Image metadata
export const alt = 'Pickbid — Run cricket leagues like a pro';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function Image() {
  return ogResponse(
    <OgFrame>
      <OgBrand />
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        <OgEyebrow>The cricket league platform</OgEyebrow>
        <div style={{ display: 'flex', flexDirection: 'column', marginTop: 22, fontFamily: OG.serif, fontSize: 96, lineHeight: 0.98, letterSpacing: -1.5 }}>
          <span>Run cricket leagues</span>
          <span style={{ fontStyle: 'italic', color: OG.gold }}>like a pro.</span>
        </div>
        <span style={{ marginTop: 26, maxWidth: 820, fontSize: 27, lineHeight: 1.45, color: OG.muted }}>{SHORT_DESCRIPTION}</span>
      </div>
      <OgFooter facts={['Player cards', 'Live auctions', 'Live scoring', 'Leaderboards']} />
    </OgFrame>,
  );
}
