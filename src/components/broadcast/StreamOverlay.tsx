'use client';

import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Mukta, Saira_Condensed } from 'next/font/google';
import { TeamCrest } from '@/components/tournament/HubUi';
import { formatMatchDay } from '@/lib/fixtures';
import {
  inningsBreakCard, latestMoment, resultStrip, scorebug, statusText, tryReplay,
  type BugBall, type InningsBreakCard, type MatchState, type Moment, type ResultStrip, type Scorebug,
} from '@/lib/scoring';
import type { MatchCentre } from '@/lib/types';
import { cloudinaryImage } from '@/lib/utils';
import './streamOverlay.css';

// The live-stream overlay: a transparent page that OBS (a Browser Source) or a
// phone streaming app (a web widget) lays over the camera picture, so a match
// streamed to YouTube carries its score graphics. It draws only what the match
// centre already shows, from the same edge-cached feed, so any number of
// streams costs about one origin read a second between them.
//
// Everything is laid out on a fixed 1280×720 stage scaled to the window, so a
// 1920×1080 browser source gets the same picture, sharper. In a portrait
// window the stage keeps its width and sits on the bottom edge.

const STAGE_W = 1280;
const STAGE_H = 720;
/** The one logo rendition every crest uses: twice the largest crest (the break card's 92px). */
const LOGO_PX = 184;

/** Broadcast numerals for Latin text; Devanagari team and player names fall through to Mukta. */
const saira = Saira_Condensed({ weight: ['600', '700', '800', '900'], subsets: ['latin'], display: 'block' });
const mukta = Mukta({ weight: ['600', '700', '800'], subsets: ['devanagari', 'latin'], display: 'block' });

const GOLD = '#f5c542';
const INK = '#0b0f1a';
const PANEL = '#121a2c';
const RULE = '#222b40';
const MUTED = '#8b93a7';
const SOFT = '#c9cedb';

/** How long a pop-up stays on screen. A wicket is read more slowly than a boundary. */
const MOMENT_MS = { six: 5000, four: 4500, wicket: 7000 } as const;

/** Busy while balls are being bowled; a finished match is polled slowly, in case of an undo. */
function pollMs(phase: MatchState['phase'] | null): number {
  if (phase === 'live' || phase === 'break') return 1000;
  if (phase === 'completed') return 15000;
  return 5000;
}

type Side = MatchCentre['match']['team1'];

function ordinal(n: number): string {
  const tens = n % 100;
  if (tens >= 11 && tens <= 13) return `${n}th`;
  return `${n}${({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[n % 10] ?? 'th'}`;
}

function useStageScale(): number | null {
  const [scale, setScale] = useState<number | null>(null);
  useEffect(() => {
    const fit = () => setScale(Math.min(window.innerWidth / STAGE_W, window.innerHeight / STAGE_H));
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, []);
  return scale;
}

const label: CSSProperties = { fontSize: 13, fontWeight: 700, letterSpacing: '0.16em', color: MUTED };
const ellipsis: CSSProperties = { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', minWidth: 0 };
const num: CSSProperties = { fontVariantNumeric: 'tabular-nums' };

const CHIP_TONE: Record<BugBall['tone'], { background: string; color: string }> = {
  six: { background: GOLD, color: INK },
  four: { background: '#22c55e', color: INK },
  wicket: { background: '#e5484d', color: '#ffffff' },
  extra: { background: '#2a3350', color: SOFT },
  dot: { background: '#1c2438', color: MUTED },
  run: { background: '#1c2438', color: '#ffffff' },
};

function OverChips({ balls }: { balls: BugBall[] }) {
  // A long over (wides, no-balls) shrinks its chips rather than overflowing the strip
  const shown = balls.slice(-12);
  const small = shown.length > 8;
  const size = small ? 22 : 28;
  return (
    <div style={{ display: 'flex', gap: small ? 3 : 5 }}>
      {shown.map((b, i) => (
        <div key={b.id} className={i === shown.length - 1 ? 'so-pop' : undefined}
          style={{
            ...num, ...CHIP_TONE[b.tone], minWidth: size, height: size, padding: '0 3px', boxSizing: 'border-box',
            borderRadius: size / 2, display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: b.chip.length > 2 ? (small ? 10 : 12) : (small ? 13 : 15), fontWeight: 800,
          }}>
          {b.chip}
        </div>
      ))}
    </div>
  );
}

function Strip({ bug, team }: { bug: Scorebug; team: (id: string) => Side }) {
  const batting = team(bug.battingTeamId);
  const opponent = bug.opponent ? team(bug.opponent.teamId) : team(bug.bowlingTeamId);
  return (
    <div className="so-up" style={{ position: 'absolute', left: 40, right: 40, bottom: 32, display: 'flex', flexDirection: 'column' }}>
      <div style={{ display: 'flex', height: 34, alignItems: 'stretch' }}>
        {(bug.chase || bug.superOver || bug.freeHit) && (
          <div style={{ background: GOLD, color: INK, padding: '0 22px 0 16px', display: 'flex', alignItems: 'center', gap: 12, fontSize: 19, fontWeight: 800, letterSpacing: '0.06em', clipPath: 'polygon(0 0, 100% 0, calc(100% - 14px) 100%, 0 100%)', ...num }}>
            {bug.superOver && <span>SUPER OVER</span>}
            {bug.chase && <span>{bug.chase.need === 0 ? 'SCORES LEVEL' : `NEED ${bug.chase.need} OFF ${bug.chase.balls}`}</span>}
            {bug.freeHit && <span style={{ background: INK, color: GOLD, padding: '1px 8px', borderRadius: 3 }}>FREE HIT</span>}
          </div>
        )}
        <div style={{ background: 'rgba(8,11,20,0.88)', padding: '0 20px', display: 'flex', alignItems: 'center', gap: 18, fontSize: 16, fontWeight: 600, color: '#d7dbe4', ...num }}>
          {bug.chase && <><span>Target {bug.chase.target}</span><span style={{ color: '#59627a' }}>|</span><span>Req. rate {bug.chase.requiredRate}</span><span style={{ color: '#59627a' }}>|</span></>}
          <span>Run rate {bug.runRate}</span>
        </div>
        <div style={{ flex: 1 }} />
        <div style={{ background: 'rgba(8,11,20,0.88)', padding: '0 14px 0 10px', display: 'flex', alignItems: 'center', gap: 10, fontSize: 16, fontWeight: 600, color: '#d7dbe4', maxWidth: 420 }}>
          <span style={{ color: MUTED }}>vs</span>
          <TeamCrest name={opponent.name} color={opponent.colorHex} logoUrl={opponent.logoUrl} size={24} className="rounded-lg" />
          <span style={{ ...ellipsis, fontWeight: 700 }}>{opponent.name}</span>
          {bug.opponent && <span style={{ ...num, flexShrink: 0 }}>{bug.opponent.score} ({bug.opponent.overs})</span>}
        </div>
      </div>

      <div style={{ display: 'flex', height: 88, background: INK, boxShadow: '0 12px 30px rgba(0,0,0,0.35)' }}>
        <div style={{ width: 236, flexShrink: 0, display: 'flex', alignItems: 'center', gap: 12, padding: '0 14px', background: PANEL, borderLeft: `6px solid ${batting.colorHex}`, boxSizing: 'border-box' }}>
          <TeamCrest name={batting.name} color={batting.colorHex} logoUrl={batting.logoUrl} size={62} className="rounded-lg" />
          <div style={{ fontSize: batting.name.length > 14 ? 19 : 24, fontWeight: 800, lineHeight: 1.05, overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflowWrap: 'anywhere' }}>
            {batting.name}
          </div>
        </div>
        <div style={{ width: 168, flexShrink: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: '0 18px', boxSizing: 'border-box', borderRight: `1px solid ${RULE}` }}>
          <div style={{ ...num, fontSize: 48, fontWeight: 800, lineHeight: 0.95 }}>{bug.score}</div>
          <div style={{ ...num, fontSize: 16, fontWeight: 600, color: '#aab1c2', letterSpacing: '0.04em' }}>
            {bug.overs} <span style={{ color: '#6b7489' }}>/ {bug.maxOvers} OV</span>
          </div>
        </div>
        <div style={{ width: 300, flexShrink: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 6, padding: '0 18px', boxSizing: 'border-box', borderRight: `1px solid ${RULE}` }}>
          {bug.batters.map((b) => (
            <div key={b.id} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 21, fontWeight: b.onStrike ? 700 : 600, color: b.onStrike ? '#ffffff' : SOFT }}>
              <svg width="10" height="12" viewBox="0 0 10 12" aria-hidden="true" style={{ flexShrink: 0, visibility: b.onStrike ? 'visible' : 'hidden' }}>
                <path d="M0 0 L10 6 L0 12 Z" fill={GOLD} />
              </svg>
              <span style={{ ...ellipsis, flex: 1 }}>{b.name}</span>
              <span style={num}>{b.runs}</span>
              <span style={{ ...num, fontSize: 16, color: MUTED, width: 40 }}>({b.balls})</span>
            </div>
          ))}
        </div>
        <div style={{ width: 196, flexShrink: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 4, padding: '0 18px', boxSizing: 'border-box', borderRight: `1px solid ${RULE}` }}>
          <div style={label}>BOWLING</div>
          {bug.bowler ? (
            <>
              <div style={{ ...ellipsis, fontSize: 20, fontWeight: 700 }}>{bug.bowler.name}</div>
              <div style={{ ...num, fontSize: 17, fontWeight: 600, color: SOFT }}>{bug.bowler.figures} <span style={{ color: MUTED }}>({bug.bowler.overs})</span></div>
            </>
          ) : <div style={{ fontSize: 18, fontWeight: 600, color: MUTED }}>Next over</div>}
        </div>
        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 6, padding: '0 16px' }}>
          <div style={label}>{bug.over.finished ? 'LAST OVER' : 'THIS OVER'}</div>
          <OverChips balls={bug.over.balls} />
        </div>
      </div>
    </div>
  );
}

function MomentGraphic({ moment, team }: { moment: Moment; team: (id: string) => Side }) {
  const side = team(moment.teamId);
  const wicket = moment.kind === 'wicket';
  const word = moment.kind === 'six' ? 'SIX' : moment.kind === 'four' ? 'FOUR' : 'OUT';
  const fill = moment.kind === 'six' ? GOLD : moment.kind === 'four' ? '#22c55e' : '#e5484d';
  const detail = wicket
    ? `${moment.how}${moment.line ? ` · ${moment.line}` : ''}`
    : `${moment.line} · ${ordinal(moment.count)} ${moment.kind} · off ${moment.bowler}`;
  const footer = wicket ? `${side.name} ${moment.score} · over ${moment.over}` : `over ${moment.over}`;
  return (
    <div key={moment.key} style={{ position: 'absolute', left: 0, bottom: 168, display: 'flex', alignItems: 'flex-end', maxWidth: STAGE_W - 40 }}>
      <div style={{ width: 70, height: 190, background: side.colorHex, transform: 'skewX(-12deg)', transformOrigin: 'bottom', marginLeft: -30, flexShrink: 0 }} />
      <div className="so-slam" style={{ background: fill, color: wicket ? '#ffffff' : INK, height: 190, padding: '0 54px 0 40px', display: 'flex', alignItems: 'center', transform: 'skewX(-12deg)', transformOrigin: 'bottom', flexShrink: 0 }}>
        <div style={{ transform: 'skewX(12deg)', fontSize: wicket ? 170 : 190, fontWeight: 900, lineHeight: 0.8 }}>{word}</div>
      </div>
      <div className="so-rise" style={{ background: INK, height: 140, padding: '0 44px 0 48px', marginLeft: -18, display: 'flex', alignItems: 'center', transform: 'skewX(-12deg)', transformOrigin: 'bottom', minWidth: 0 }}>
        <div style={{ transform: 'skewX(12deg)', display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
            <TeamCrest name={side.name} color={side.colorHex} logoUrl={side.logoUrl} size={40} className="rounded-md" />
            <div style={{ ...ellipsis, fontSize: 42, fontWeight: 800, lineHeight: 1 }}>{moment.batter}</div>
          </div>
          <div style={{ ...ellipsis, ...num, fontSize: 20, fontWeight: 600, color: SOFT }}>{detail}</div>
          <div style={{ ...ellipsis, ...num, fontSize: 16, fontWeight: 700, letterSpacing: '0.14em', color: fill, textTransform: 'uppercase' }}>{footer}</div>
        </div>
      </div>
    </div>
  );
}

function BreakCard({ card, team, leagueName }: { card: InningsBreakCard; team: (id: string) => Side; leagueName: string }) {
  const batted = team(card.battingTeamId);
  const next = card.next ? team(card.next.teamId) : null;
  const row: CSSProperties = { display: 'flex', fontSize: 22, gap: 12 };
  return (
    <div className="so-up" style={{ position: 'absolute', left: 200, right: 200, top: 96, display: 'flex', flexDirection: 'column', boxShadow: '0 20px 50px rgba(0,0,0,0.5)' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, background: GOLD, color: INK, height: 44, padding: '0 24px' }}>
        <span style={{ fontSize: 22, fontWeight: 800, letterSpacing: '0.12em', flexShrink: 0 }}>INNINGS BREAK</span>
        <span style={{ ...ellipsis, fontSize: 16, fontWeight: 700, letterSpacing: '0.14em', textTransform: 'uppercase' }}>{leagueName}</span>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 22, background: INK, padding: '22px 24px', borderLeft: `8px solid ${batted.colorHex}` }}>
        <TeamCrest name={batted.name} color={batted.colorHex} logoUrl={batted.logoUrl} size={92} className="rounded-[10px]" />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ ...ellipsis, fontSize: 34, fontWeight: 800, lineHeight: 1.15 }}>{batted.name}</div>
          <div style={{ fontSize: 18, fontWeight: 600, color: MUTED, letterSpacing: '0.06em' }}>RUN RATE {card.runRate}</div>
        </div>
        <div style={{ textAlign: 'right', flexShrink: 0 }}>
          <div style={{ ...num, fontSize: 76, fontWeight: 900, lineHeight: 0.9 }}>{card.score}</div>
          <div style={{ ...num, fontSize: 18, fontWeight: 600, color: '#aab1c2' }}>{card.overs} overs</div>
        </div>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', background: PANEL }}>
        <div style={{ padding: '16px 24px', display: 'flex', flexDirection: 'column', gap: 8, borderRight: `1px solid ${RULE}` }}>
          <div style={label}>TOP BATTERS</div>
          {card.topBatters.map((b, i) => (
            <div key={b.id} style={{ ...row, fontWeight: i === 0 ? 700 : 600, color: i === 0 ? '#ffffff' : SOFT }}>
              <span style={{ ...ellipsis, flex: 1 }}>{b.name}</span>
              <span style={num}>{b.runs} <span style={{ fontSize: 17, color: MUTED }}>({b.balls})</span></span>
            </div>
          ))}
        </div>
        <div style={{ padding: '16px 24px', display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={label}>TOP BOWLERS</div>
          {card.topBowlers.map((b, i) => (
            <div key={b.id} style={{ ...row, fontWeight: i === 0 ? 700 : 600, color: i === 0 ? '#ffffff' : SOFT }}>
              <span style={{ ...ellipsis, flex: 1 }}>{b.name}</span>
              <span style={num}>{b.figures} <span style={{ fontSize: 17, color: MUTED }}>({b.overs})</span></span>
            </div>
          ))}
        </div>
      </div>
      {card.next && next && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 18, background: INK, padding: '18px 24px', borderLeft: `8px solid ${next.colorHex}`, borderTop: `1px solid ${RULE}` }}>
          <TeamCrest name={next.name} color={next.colorHex} logoUrl={next.logoUrl} size={56} className="rounded-lg" />
          <div style={{ ...ellipsis, flex: 1, fontSize: 26, fontWeight: 700 }}>
            {next.name} {card.next.target !== null ? <>need <span style={{ color: GOLD }}>{card.next.target} to win</span></> : 'bat next'}
          </div>
          <div style={{ ...num, fontSize: 18, fontWeight: 600, color: '#aab1c2', flexShrink: 0 }}>
            from {card.next.balls} balls{card.next.requiredRate ? ` · RRR ${card.next.requiredRate}` : ''}
          </div>
        </div>
      )}
    </div>
  );
}

/** The bottom strip before the first ball and after the last: the two sides, and a line under them. */
function SidesStrip({ sides, line, winnerTeamId, team }: {
  sides: { teamId: string; score: string | null; overs: string | null }[];
  line: string;
  winnerTeamId: string | null;
  team: (id: string) => Side;
}) {
  return (
    <div className="so-up" style={{ position: 'absolute', left: 40, right: 40, bottom: 32, display: 'flex', flexDirection: 'column', boxShadow: '0 12px 30px rgba(0,0,0,0.35)' }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', background: INK, height: 80 }}>
        {sides.map((s, i) => {
          const t = team(s.teamId);
          return (
            <div key={s.teamId} style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '0 20px', borderLeft: `6px solid ${t.colorHex}`, borderRight: i === 0 ? `1px solid ${RULE}` : undefined, minWidth: 0 }}>
              <TeamCrest name={t.name} color={t.colorHex} logoUrl={t.logoUrl} size={56} className="rounded-lg" />
              <div style={{ ...ellipsis, flex: 1, fontSize: 26, fontWeight: 800 }}>{t.name}</div>
              {winnerTeamId === s.teamId && <span style={{ background: GOLD, color: INK, fontSize: 14, fontWeight: 800, letterSpacing: '0.12em', padding: '2px 8px', borderRadius: 3, flexShrink: 0 }}>WON</span>}
              {s.score && (
                <div style={{ textAlign: 'right', flexShrink: 0 }}>
                  <div style={{ ...num, fontSize: 38, fontWeight: 800, lineHeight: 1 }}>{s.score}</div>
                  {s.overs && <div style={{ ...num, fontSize: 15, fontWeight: 600, color: MUTED }}>{s.overs} ov</div>}
                </div>
              )}
            </div>
          );
        })}
      </div>
      <div style={{ ...ellipsis, background: GOLD, color: INK, height: 36, lineHeight: '36px', padding: '0 20px', fontSize: 19, fontWeight: 800, letterSpacing: '0.04em' }}>{line}</div>
    </div>
  );
}

export default function StreamOverlay({ leagueId, initial }: { leagueId: string; initial: MatchCentre }) {
  const scale = useStageScale();
  const [centre, setCentre] = useState<MatchCentre>(initial);
  const { match } = centre;
  const matchId = match.id;

  const state = useMemo(() => {
    const card = centre.scorecard;
    if (!card) return null;
    const r = tryReplay(card.setup, card.events);
    return r.ok ? r.state : null;
  }, [centre.scorecard]);
  const phase = state?.phase ?? null;

  // The same edge-cached feed the match centre polls, in the default cache
  // mode on purpose (see the score route's notes). Unlike a phone's tab, an
  // OBS source is never "hidden", so there's no visibility check to make.
  const beat = pollMs(phase);
  useEffect(() => {
    let active = true;
    const tick = async () => {
      try {
        const res = await fetch(`/api/leagues/${leagueId}/matches/${matchId}/score`);
        if (!res.ok || !active) return;
        const next = (await res.json()) as MatchCentre;
        if (!active) return;
        setCentre((prev) =>
          prev.scorecard?.version === next.scorecard?.version && !!prev.scorecard === !!next.scorecard ? prev : next);
      } catch { /* keep the last picture on air */ }
    };
    const iv = setInterval(tick, beat);
    return () => { active = false; clearInterval(iv); };
  }, [beat, leagueId, matchId]);

  // Pop-ups. Every ball's moment is shown once: the one already on the board
  // when the overlay loads is marked seen, so reloading the source mid-match
  // doesn't replay an old six. Its timer lives outside the effect, because the
  // next poll re-runs the effect long before the graphic is due to go.
  const seen = useRef<Set<string> | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [moment, setMoment] = useState<Moment | null>(null);
  useEffect(() => {
    if (!state) return;
    const latest = latestMoment(state);
    if (seen.current === null) {
      seen.current = new Set(latest ? [latest.key] : []);
      return;
    }
    if (!latest || seen.current.has(latest.key)) return;
    seen.current.add(latest.key);
    setMoment(latest);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setMoment(null), MOMENT_MS[latest.kind]);
  }, [state]);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  // A ball the scorer undoes takes its graphic with it
  const events = centre.scorecard?.events;
  const shownMoment = moment && events?.some((e) => e.id === moment.key) ? moment : null;

  // Every crest on the overlay uses one rendition of each logo. Cloudinary
  // makes a new size on its first request, which takes longer than a SIX is
  // on screen, so a crest drawn at its own size flashed blank. `cloudinaryImage`
  // leaves an already-sized URL alone, so `TeamCrest` passes this one through.
  const { team1, team2 } = match;
  const sides = useMemo(() => [team1, team2].map((t) => ({
    ...t, logoUrl: t.logoUrl ? cloudinaryImage(t.logoUrl, { w: LOGO_PX, h: LOGO_PX, mode: 'fit' }) : '',
  })), [team1, team2]);
  const team = (id: string): Side => {
    const known = sides.find((s) => s.id === id);
    if (known) return known;
    const side = state?.setup.sides.find((s) => s.teamId === id);
    return { id, name: side?.name ?? 'Unknown team', colorHex: side?.color ?? '#64748b', logoUrl: '' };
  };

  const bug: Scorebug | null = state ? scorebug(state) : null;
  const breakCard: InningsBreakCard | null = state ? inningsBreakCard(state) : null;
  const result: ResultStrip | null = state ? resultStrip(state) : null;

  let bottom: ReactNode;
  if (bug) {
    bottom = <Strip bug={bug} team={team} />;
  } else if (breakCard) {
    // The ball that ended the innings has the screen to itself first: the card
    // is tall enough that the two would overlap.
    bottom = shownMoment ? null : <BreakCard card={breakCard} team={team} leagueName={match.leagueName} />;
  } else if (result) {
    bottom = (
      <SidesStrip team={team} winnerTeamId={result.winnerTeamId}
        sides={result.sides.length ? result.sides : [match.team1, match.team2].map((t) => ({ teamId: t.id, score: null, overs: null }))}
        line={result.playerOfMatch ? `${result.text} · Player of the match: ${result.playerOfMatch}` : result.text} />
    );
  } else {
    // Before the first ball: the toss once it's known, else when it's on
    const line = state
      ? statusText(state)
      : match.matchDate ? `Coming up · ${formatMatchDay(match.matchDate)}` : 'Coming up';
    bottom = (
      <SidesStrip team={team} winnerTeamId={null} line={line}
        sides={[match.team1, match.team2].map((t) => ({ teamId: t.id, score: null, overs: null }))} />
    );
  }

  return (
    <div aria-hidden="true" style={{ position: 'fixed', inset: 0, overflow: 'hidden', pointerEvents: 'none' }}>
      <div
        style={{
          position: 'absolute', left: '50%', bottom: 0, width: STAGE_W, height: STAGE_H,
          transform: `translateX(-50%) scale(${scale ?? 1})`, transformOrigin: 'bottom center',
          visibility: scale === null ? 'hidden' : 'visible',
          fontFamily: `${saira.style.fontFamily}, ${mukta.style.fontFamily}, sans-serif`,
          color: '#ffffff', WebkitFontSmoothing: 'antialiased',
        }}
      >
        <div style={{ position: 'absolute', left: 40, top: 32, display: 'flex', alignItems: 'center', gap: 10, background: 'rgba(8,11,20,0.82)', padding: '6px 14px 6px 10px', borderRadius: 4, maxWidth: 760 }}>
          <div style={{ width: 8, height: 8, borderRadius: 4, background: GOLD, flexShrink: 0 }} />
          <div style={{ ...ellipsis, fontSize: 15, fontWeight: 700, letterSpacing: '0.14em', textTransform: 'uppercase' }}>{match.leagueName}</div>
        </div>
        <div style={{ position: 'absolute', right: 40, top: 32, fontSize: 13, fontWeight: 700, letterSpacing: '0.24em', color: 'rgba(255,255,255,0.75)', textShadow: '0 1px 4px rgba(0,0,0,0.6)' }}>
          PICKBID
        </div>
        {bottom}
        {shownMoment && <MomentGraphic moment={shownMoment} team={team} />}
        {/* Both logos fetched up front, so the first graphic to show one has it in cache */}
        <div style={{ display: 'none' }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- a preload, sized by Cloudinary */}
          {sides.map((s) => s.logoUrl && <img key={s.id} src={s.logoUrl} alt="" />)}
        </div>
      </div>
    </div>
  );
}
