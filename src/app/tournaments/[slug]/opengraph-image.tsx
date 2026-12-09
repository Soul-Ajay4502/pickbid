import { TOURNAMENT_STATUS_LABEL, formatDateRange } from '@/lib/tournament';
import { loadTournament } from '@/lib/tournamentHub';
import { OG, OgBrand, OgCrest, OgEyebrow, OgFooter, OgFrame, OgTag, inlineImage, ogNameSize, ogResponse } from '@/lib/og';

export const runtime = 'nodejs';
export const alt = 'Cricket tournament on Pickbid';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';
// The card names the status and the champion, so it can't be cached forever —
// but a crawler fetching it twice a minute doesn't need a fresh render either.
export const revalidate = 300;

/**
 * The link preview WhatsApp, X, LinkedIn and Facebook show for a tournament:
 * its name, season, team count, format and dates — only the facts the
 * organizers entered — with the champion once there is one. A private or
 * unknown slug gets the plain brand card, so the image never confirms a
 * private tournament exists.
 */
export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const hub = await loadTournament(slug).catch(() => null);

  if (!hub) {
    return ogResponse(
      <OgFrame>
        <OgBrand />
        <div style={{ display: 'flex', flexDirection: 'column', fontFamily: OG.serif, fontSize: 104, lineHeight: 0.98, letterSpacing: -1.5 }}>
          <span>Cricket tournaments,</span>
          <span style={{ fontStyle: 'italic', color: OG.gold }}>live.</span>
        </div>
        <OgFooter facts={['Fixtures', 'Live scores', 'Standings']} />
      </OgFrame>,
    );
  }

  const { league } = hub;
  const logo = await inlineImage(league.logoUrl);
  const eyebrow = [league.shortName, league.season].filter(Boolean).join(' · ') || 'Cricket tournament';
  const dates = formatDateRange(league.startDate, league.endDate);
  const facts = [
    hub.teams.length > 0 ? `${hub.teams.length} teams` : null,
    league.overs ? `${league.overs} overs` : null,
    dates || null,
  ].filter((f): f is string => f !== null);
  const live = hub.status === 'auction-live' || hub.matches.some((m) => m.status === 'live');
  const tag = hub.champion
    ? <OgTag label={`Champions · ${hub.champion.name}`} tone="gold" />
    : <OgTag label={TOURNAMENT_STATUS_LABEL[hub.status]} tone={live ? 'live' : 'plain'} />;

  return ogResponse(
    <OgFrame>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <OgBrand />
        {tag}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 44 }}>
        <OgCrest src={logo} name={league.name} />
        <div style={{ display: 'flex', flexDirection: 'column', maxWidth: 820 }}>
          <OgEyebrow>{eyebrow}</OgEyebrow>
          <span style={{ marginTop: 16, fontFamily: OG.serif, fontSize: ogNameSize(league.name), lineHeight: 1, letterSpacing: -1 }}>
            {league.name}
          </span>
          {league.venue ? <span style={{ marginTop: 18, fontSize: 26, color: OG.muted }}>{league.venue}</span> : null}
        </div>
      </div>

      <OgFooter facts={facts.length ? facts : ['Fixtures', 'Live scores', 'Standings']} />
    </OgFrame>,
  );
}
