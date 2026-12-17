// The tournament link preview, apart from its route so it can be drawn from
// any hub — the route loads one by slug.
import { TOURNAMENT_STATUS_LABEL, formatDateRange } from '@/lib/tournament';
import { getTemplate } from '@/lib/templates';
import { cleanPlayerName, formatINR } from '@/lib/utils';
import type { HubMatch, HubTeamRef, TournamentHub } from '@/lib/types';
import { OG, OgBrand, OgCrest, OgEyebrow, OgPosterFan, OgStage, OgStrap, OgTag, inlineImage, inlinePhoto, ogNameSize, ogResponse } from '@/lib/og';

const POSTER = { w: 178, h: 254 };
const FALLBACK_FACTS = ['Fixtures', 'Live scores', 'Standings'];

/** The champions' banner: their colour, the trophy and the name. */
function ChampionSpot({ team }: { team: HubTeamRef }) {
  return (
    <div style={{
      display: 'flex', flexDirection: 'column', alignItems: 'center', width: 400, padding: '30px 26px 28px', flexShrink: 0,
      borderRadius: 22, border: `3px solid ${OG.gold}`, boxShadow: '0 0 70px -8px rgba(255,201,77,0.6)',
      backgroundImage: `radial-gradient(100% 80% at 50% 100%, ${team.colorHex}, transparent), linear-gradient(160deg, #111c4a, #05091c)`,
    }}>
      <svg width={116} height={116} viewBox="0 0 24 24" fill="none" stroke={OG.gold} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
        <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" />
        <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" />
        <path d="M4 22h16" />
        <path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" />
        <path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" />
        <path d="M18 2H6v7a6 6 0 0 0 12 0V2Z" />
      </svg>
      <span style={{ marginTop: 14, fontFamily: OG.display, fontSize: 26, fontWeight: 800, letterSpacing: 6, color: OG.gold }}>CHAMPIONS</span>
      <span style={{ marginTop: 6, maxWidth: 348, fontFamily: OG.display, fontSize: team.name.length > 16 ? 40 : 52, fontWeight: 800, lineHeight: 1, textAlign: 'center', textTransform: 'uppercase', color: OG.ink }}>
        {team.name}
      </span>
    </div>
  );
}

/** One side's line on the scorebug: runs/wickets and overs from the live summary, else the stored score. */
function sideScore(match: HubMatch, teamId: string, stored: string | null): { score: string; overs: string | null } {
  const s = match.scoring;
  const inn = s?.innings.filter((i) => i.teamId === teamId && !i.superOver).at(-1);
  if (s && inn) {
    const overs = `${Math.floor(inn.balls / s.ballsPerOver)}.${inn.balls % s.ballsPerOver}`;
    return { score: `${inn.runs}/${inn.wickets}`, overs: `${overs} ov` };
  }
  return { score: stored || 'Yet to bat', overs: null };
}

/** A broadcast scorebug for the match being played now. */
function LiveScorebug({ match }: { match: HubMatch }) {
  const sides = [
    { id: match.team1Id, name: match.team1Name, color: match.team1Color, ...sideScore(match, match.team1Id, match.team1Score) },
    { id: match.team2Id, name: match.team2Name, color: match.team2Color, ...sideScore(match, match.team2Id, match.team2Score) },
  ];
  const batting = match.scoring?.live?.battingTeamId;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', width: 440, flexShrink: 0, borderRadius: 18, overflow: 'hidden', border: `1px solid ${OG.line}`, boxShadow: '0 24px 60px -12px rgba(0,0,0,0.85)', backgroundColor: 'rgba(10,17,46,0.94)' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 22px', backgroundColor: OG.red }}>
        <span style={{ fontFamily: OG.display, fontSize: 22, fontWeight: 800, letterSpacing: 3, color: '#fff' }}>LIVE · MATCH {match.number}</span>
        <div style={{ width: 12, height: 12, borderRadius: 9999, backgroundColor: '#fff', boxShadow: '0 0 10px 2px rgba(255,255,255,0.8)' }} />
      </div>
      {sides.map((side) => (
        <div key={side.id} style={{ display: 'flex', alignItems: 'center', gap: 16, padding: '18px 22px', borderTop: `1px solid ${OG.line}`, backgroundImage: `linear-gradient(90deg, ${side.color}55, transparent 70%)` }}>
          <div style={{ width: 10, height: 52, backgroundColor: side.color, transform: 'skewX(-14deg)' }} />
          <div style={{ display: 'flex', flexDirection: 'column', flexGrow: 1, flexShrink: 1, overflow: 'hidden' }}>
            <span style={{ fontFamily: OG.display, fontSize: 30, fontWeight: 800, textTransform: 'uppercase', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{side.name}</span>
            {batting === side.id ? <span style={{ fontSize: 16, fontWeight: 600, letterSpacing: 2, color: OG.gold }}>BATTING</span> : null}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', flexShrink: 0 }}>
            <span style={{ fontFamily: OG.display, fontSize: side.overs ? 40 : 24, fontWeight: 800, color: side.overs ? OG.ink : OG.muted }}>{side.score}</span>
            {side.overs ? <span style={{ fontSize: 17, fontWeight: 600, color: OG.muted }}>{side.overs}</span> : null}
          </div>
        </div>
      ))}
    </div>
  );
}

/** The line-up: each team's colour and name, up to eight. */
function TeamGrid({ hub }: { hub: TournamentHub }) {
  const shown = hub.teams.slice(0, 8);
  const more = hub.teams.length - shown.length;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', width: 420, flexShrink: 0, gap: 10 }}>
      <span style={{ fontFamily: OG.display, fontSize: 20, fontWeight: 800, letterSpacing: 4, color: OG.muted }}>THE TEAMS</span>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
        {shown.map((t) => (
          <div key={t.id} style={{ display: 'flex', alignItems: 'center', gap: 12, width: 205, padding: '12px 14px', borderRadius: 10, border: `1px solid ${OG.line}`, backgroundImage: `linear-gradient(90deg, ${t.colorHex}66, rgba(10,17,46,0.94) 60%)` }}>
            <div style={{ width: 8, height: 30, backgroundColor: t.colorHex, transform: 'skewX(-14deg)', flexShrink: 0 }} />
            <span style={{ fontFamily: OG.display, fontSize: 22, fontWeight: 700, textTransform: 'uppercase', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{t.name}</span>
          </div>
        ))}
      </div>
      {more > 0 ? <span style={{ fontSize: 18, fontWeight: 600, color: OG.muted }}>+{more} more</span> : null}
    </div>
  );
}

/** The auction's three biggest buys, top buy in the middle — only from the public view. */
async function topBuyPosters(hub: TournamentHub, accent: string) {
  const sold = hub.league.soldPlayers.filter((p) => Boolean(p.photo) && /\p{L}/u.test(p.name)).slice(0, 3);
  if (sold.length < 3) return [];
  const photos = await Promise.all(sold.map((p) => inlinePhoto(p.photo, POSTER.w * 2, POSTER.h * 2)));
  const team = new Map(hub.teams.map((t) => [t.id, t]));
  return [1, 0, 2].map((i) => {
    const p = sold[i];
    const t = p.teamId ? team.get(p.teamId) : undefined;
    return {
      photo: photos[i],
      name: cleanPlayerName(p.name),
      caption: t?.name ?? p.role,
      price: p.soldPrice ? formatINR(p.soldPrice) : null,
      accent: t?.colorHex ?? accent,
    };
  });
}

/**
 * The link preview WhatsApp, X, LinkedIn and Facebook show for a tournament:
 * its name, season, team count, format and dates — only the facts the
 * organizers entered — with a spotlight that follows the tournament's life:
 * the champions, the match on now, the auction's top buys, or the teams. A
 * private or unknown slug gets the plain brand card, so the image never
 * confirms a private tournament exists.
 */
export async function tournamentOgCard(hub: TournamentHub | null) {

  if (!hub) {
    return ogResponse(
      <OgStage>
        <OgBrand />
        <div style={{ display: 'flex', flexDirection: 'column', fontFamily: OG.display, fontWeight: 800, fontSize: 112, lineHeight: 0.92, textTransform: 'uppercase', letterSpacing: -1 }}>
          <span>Cricket tournaments,</span>
          <span style={{ color: OG.gold }}>live.</span>
        </div>
        <OgStrap lead="Tournament hub" facts={FALLBACK_FACTS} />
      </OgStage>,
    );
  }

  const { league } = hub;
  const liveMatch = hub.matches.find((m) => m.status === 'live') ?? null;
  const accent = hub.champion?.colorHex ?? getTemplate(league.templateId).borderColor;
  const [logo, posters] = await Promise.all([
    inlineImage(league.logoUrl),
    !hub.champion && !liveMatch ? topBuyPosters(hub, accent).catch(() => []) : Promise.resolve([]),
  ]);

  let spotlight = null;
  if (hub.champion) spotlight = <ChampionSpot team={hub.champion} />;
  else if (liveMatch) spotlight = <LiveScorebug match={liveMatch} />;
  else if (posters.length) spotlight = <OgPosterFan posters={posters} width={POSTER.w} height={POSTER.h} />;
  else if (hub.teams.length >= 2) spotlight = <TeamGrid hub={hub} />;
  const roomy = spotlight === null;

  const eyebrow = [league.shortName, league.season].filter(Boolean).join(' · ') || 'Cricket tournament';
  const dates = formatDateRange(league.startDate, league.endDate);
  const facts = [
    hub.teams.length > 0 ? `${hub.teams.length} teams` : null,
    league.overs ? `${league.overs} overs` : null,
    dates || null,
  ].filter((f): f is string => f !== null);
  const live = hub.status === 'auction-live' || liveMatch !== null;
  const tag = hub.champion
    ? <OgTag label="Champions crowned" tone="gold" />
    : <OgTag label={TOURNAMENT_STATUS_LABEL[hub.status]} tone={live ? 'live' : 'plain'} />;

  return ogResponse(
    <OgStage accent={accent}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <OgBrand />
        {tag}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: roomy ? 44 : 28 }}>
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
          {league.venue ? (
            <span style={{ marginTop: 14, fontSize: 24, fontWeight: 500, color: OG.muted, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{league.venue}</span>
          ) : null}
        </div>
        {spotlight}
      </div>

      <OgStrap lead={hub.champion ? 'Final result' : 'Tournament hub'} facts={facts.length ? facts : FALLBACK_FACTS} />
    </OgStage>,
  );
}
