import { getLeague, getPlayers, getPublicLeagueView } from '@/lib/store';
import { getTemplate } from '@/lib/templates';
import { cleanPlayerName, formatINR } from '@/lib/utils';
import type { PublicLeagueView, PublicPlayer } from '@/lib/types';
import { OG, OgBrand, OgCrest, OgEyebrow, OgPosterFan, OgStage, OgStrap, OgTag, inlineImage, inlinePhoto, ogNameSize, ogResponse } from '@/lib/og';

export const runtime = 'nodejs';
export const alt = 'Cricket league on Pickbid';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

const POSTER = { w: 178, h: 254 };

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/**
 * The faces of a public league: its three biggest buys, or before the auction
 * its first registered players with a photo. Read only from
 * `getPublicLeagueView`, so the preview never shows more than the league's
 * public page — a private league gets no faces at all.
 */
async function leaguePosters(view: PublicLeagueView, accent: string) {
  const withPhoto = (p: PublicPlayer) => Boolean(p.photo) && /\p{L}/u.test(p.name);
  const sold = view.soldPlayers.filter(withPhoto);
  const picks = (sold.length >= 3 ? sold : view.availablePlayers.filter(withPhoto)).slice(0, 3);
  if (picks.length < 3) return [];
  const photos = await Promise.all(picks.map((p) => inlinePhoto(p.photo, POSTER.w * 2, POSTER.h * 2)));
  const teamName = new Map(view.teams.map((t) => [t.id, t.name]));
  const teamColor = new Map(view.teams.map((t) => [t.id, t.colorHex]));
  // Middle of the fan is the headline: the top buy sits there.
  const order = [1, 0, 2];
  return order.map((i) => {
    const p = picks[i];
    return {
      photo: photos[i],
      name: cleanPlayerName(p.name),
      caption: (p.teamId && teamName.get(p.teamId)) || p.role,
      price: p.soldPrice ? formatINR(p.soldPrice) : null,
      accent: (p.teamId && teamColor.get(p.teamId)) || accent,
    };
  });
}

function auctionLead(view: PublicLeagueView): string {
  if (view.liveAuction) return 'Auction live';
  if (view.auctionStatus === 'complete') return 'Auction complete';
  if (view.auctionStatus === 'in-progress') return 'Auction in progress';
  return view.registrationClosed ? 'Registration closed' : 'Registration open';
}

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  let league: Awaited<ReturnType<typeof getLeague>> = null;
  let view: PublicLeagueView | null = null;
  let playerCount = 0;
  try {
    const { id } = await params;
    league = await getLeague(id);
    if (league?.isPublic) view = await getPublicLeagueView(id).catch(() => null);
    if (league && !view) {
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
      <OgStage>
        <OgBrand />
        <div style={{ display: 'flex', flexDirection: 'column', fontFamily: OG.display, fontWeight: 800, fontSize: 112, lineHeight: 0.92, textTransform: 'uppercase', letterSpacing: -1 }}>
          <span>Run cricket leagues</span>
          <span style={{ color: OG.gold }}>like a pro.</span>
        </div>
        <OgStrap lead="Live auctions" facts={['Player cards', 'Leaderboards']} />
      </OgStage>,
    );
  }

  const accent = getTemplate(league.templateId).borderColor;
  const [logo, posters] = await Promise.all([
    inlineImage(league.logoUrl),
    view ? leaguePosters(view, accent).catch(() => []) : Promise.resolve([]),
  ]);
  const roomy = posters.length === 0;
  const eyebrow = [league.shortName, league.season].filter(Boolean).join(' · ') || 'Cricket league';

  const players = view ? view.registeredPlayers || view.totalPlayers : playerCount;
  const facts = view
    ? [
        players > 0 ? plural(players, 'player') : null,
        view.teams.length > 0 ? plural(view.teams.length, 'team') : null,
        view.soldPlayers[0]?.soldPrice ? `Top bid ${formatINR(view.soldPlayers[0].soldPrice)}` : null,
      ]
    : [players > 0 ? plural(players, 'player') : null, 'Leaderboard'];

  return ogResponse(
    <OgStage accent={accent}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <OgBrand />
        {view?.liveAuction ? <OgTag label="Live now" tone="live" /> : null}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: roomy ? 44 : 24 }}>
        {roomy ? <OgCrest src={logo} name={league.name} size={180} accent={accent} /> : null}
        <div style={{ display: 'flex', flexDirection: 'column', flexGrow: roomy ? 1 : 0, flexShrink: 1, maxWidth: roomy ? 840 : 560 }}>
          {roomy ? <OgEyebrow>{eyebrow}</OgEyebrow> : (
            <div style={{ display: 'flex', alignItems: 'center', gap: 24 }}>
              <OgCrest src={logo} name={league.name} size={104} accent={accent} />
              <OgEyebrow>{eyebrow}</OgEyebrow>
            </div>
          )}
          <span style={{ marginTop: 14, fontFamily: OG.display, fontWeight: 800, fontSize: ogNameSize(league.name, roomy), lineHeight: 0.95, textTransform: 'uppercase', letterSpacing: -0.5 }}>
            {league.name}
          </span>
          {league.conductedBy ? (
            <span style={{ marginTop: 14, fontSize: 24, fontWeight: 500, color: OG.muted, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              Conducted by {league.conductedBy}
            </span>
          ) : null}
        </div>
        {posters.length ? <OgPosterFan posters={posters} width={POSTER.w} height={POSTER.h} /> : null}
      </div>

      <OgStrap lead={view ? auctionLead(view) : 'Cricket league'} facts={facts.filter((f): f is string => f !== null)} />
    </OgStage>,
  );
}
