import { getLeague, getPlayers } from '@/lib/store';
import { OG, OgBrand, OgCrest, OgEyebrow, OgFooter, OgFrame, OgTag, inlineImage, ogNameSize, ogResponse } from '@/lib/og';

export const runtime = 'nodejs';
export const alt = 'Cricket league on Pickbid';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  let league: Awaited<ReturnType<typeof getLeague>> = null;
  let playerCount = 0;
  try {
    const { id } = await params;
    league = await getLeague(id);
    if (league) {
      try {
        // Before registration fills in, actual card rows can be 0 while the
        // league's declared size is what the OG description already quotes —
        // keep the card consistent with it rather than showing "0 players".
        playerCount = (await getPlayers(id)).length || (league.totalPlayers ?? 0);
      } catch {
        playerCount = league.totalPlayers ?? 0;
      }
    }
  } catch {
    league = null;
  }

  // Fallback to the brand card when the league can't be loaded.
  if (!league) {
    return ogResponse(
      <OgFrame>
        <OgBrand />
        <div style={{ display: 'flex', flexDirection: 'column', fontFamily: OG.serif, fontSize: 104, lineHeight: 0.98, letterSpacing: -1.5 }}>
          <span>Run cricket leagues</span>
          <span style={{ fontStyle: 'italic', color: OG.gold }}>like a pro.</span>
        </div>
        <OgFooter facts={['Player cards', 'Live auctions', 'Leaderboards']} />
      </OgFrame>,
    );
  }

  const logo = await inlineImage(league.logoUrl);
  const facts = [
    playerCount > 0 ? `${playerCount} player${playerCount === 1 ? '' : 's'}` : null,
    'Live auction',
    'Leaderboard',
  ].filter((f): f is string => f !== null);

  return ogResponse(
    <OgFrame>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <OgBrand />
        <OgTag label="Cricket league" tone="gold" />
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 44 }}>
        <OgCrest src={logo} name={league.name} />
        <div style={{ display: 'flex', flexDirection: 'column', maxWidth: 820 }}>
          <OgEyebrow>{[league.shortName, league.season].filter(Boolean).join(' · ') || 'Cricket league'}</OgEyebrow>
          <span style={{ marginTop: 16, fontFamily: OG.serif, fontSize: ogNameSize(league.name), lineHeight: 1, letterSpacing: -1 }}>
            {league.name}
          </span>
          {league.conductedBy ? (
            <span style={{ marginTop: 18, fontSize: 26, color: OG.muted }}>
              Conducted by <span style={{ marginLeft: 8, color: OG.ivory }}>{league.conductedBy}</span>
            </span>
          ) : null}
        </div>
      </div>

      <OgFooter facts={facts} />
    </OgFrame>,
  );
}
