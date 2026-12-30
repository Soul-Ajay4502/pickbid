'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import { ArrowLeft, CalendarDays, Clapperboard, Clock, Coins, Radio, Share2, Trophy, Pencil } from 'lucide-react';
import { displayBroadcast } from '@/components/broadcast/font';
import { formatMatchDay } from '@/lib/fixtures';
import {
  oversText, playerMatchLines, statusText, strikeRate, tryReplay,
  type InningsState, type MatchState,
} from '@/lib/scoring';
import type { MatchCentre } from '@/lib/types';
import { cn, copyToClipboard, whatsappShareLink } from '@/lib/utils';
import MatchAwards from './MatchAwards';
import StreamOverlayDialog from './StreamOverlayDialog';
import ShareImageDialog from '@/components/share/ShareImageDialog';
import { matchShare } from '@/components/share/shareSubjects';
import { PlayerAvatar, PlayerPhotosProvider } from './PlayerPhotos';
import { BallChip, Commentary, CreasePanel, InningsCard, OverStrip, OversList, TeamDot, inningsTitle } from './ScorecardParts';

type Tab = 'live' | 'scorecard' | 'commentary' | 'overs' | 'squads';

const TABS: { id: Tab; label: string }[] = [
  { id: 'live', label: 'Live' },
  { id: 'scorecard', label: 'Scorecard' },
  { id: 'commentary', label: 'Commentary' },
  { id: 'overs', label: 'Overs' },
  { id: 'squads', label: 'Squads' },
];

/** Poll beat by phase: busy while balls are being bowled, idle once it's over. */
function pollMs(phase: MatchState['phase'] | null): number | null {
  if (phase === null) return 15000; // not being scored (yet)
  if (phase === 'live' || phase === 'break') return 2000;
  if (phase === 'pre') return 5000;
  return null;
}

function InningsPicker({ state, value, onChange }: { state: MatchState; value: number; onChange: (i: number) => void }) {
  if (state.innings.length < 2) return null;
  return (
    <div className="flex gap-1.5 overflow-x-auto pb-1">
      {state.innings.map((inn) => (
        <button key={inn.index} type="button" onClick={() => onChange(inn.index)}
          className={cn('shrink-0 h-8 px-3 rounded-full border text-xs font-semibold',
            value === inn.index ? 'bg-primary text-primary-foreground border-primary' : 'border-border hover:bg-muted')}>
          {inningsTitle(state, inn)}
        </button>
      ))}
    </div>
  );
}

function TopPerformers({ state }: { state: MatchState }) {
  const bpo = state.setup.rules.ballsPerOver;
  const lines = playerMatchLines(state);
  const bat = lines.filter((l) => l.batted).sort((a, b) => b.runs - a.runs || a.balls - b.balls).slice(0, 3);
  const bowl = lines.filter((l) => l.bowled).sort((a, b) => b.wickets - a.wickets || a.runsConceded - b.runsConceded).slice(0, 3);
  const color = (teamId: string) => state.setup.sides.find((s) => s.teamId === teamId)?.color ?? '#64748b';
  return (
    <div className="grid sm:grid-cols-2 gap-3">
      <section className="rounded-2xl border border-border bg-card p-4">
        <p className="section-label mb-3">Top batters</p>
        <ul className="space-y-2">
          {bat.map((l) => (
            <li key={l.id} className="flex items-center gap-2 text-sm">
              <TeamDot color={color(l.teamId)} />
              <PlayerAvatar id={l.id} name={l.name} size={32} />
              <span className="flex-1 min-w-0 truncate font-semibold">{l.name}</span>
              <span className="tabular-nums font-black">{l.runs}{l.out ? '' : '*'}</span>
              <span className="tabular-nums text-xs text-muted-foreground w-24 text-right">({l.balls}) SR {strikeRate(l.runs, l.balls)}</span>
            </li>
          ))}
        </ul>
      </section>
      <section className="rounded-2xl border border-border bg-card p-4">
        <p className="section-label mb-3">Top bowlers</p>
        <ul className="space-y-2">
          {bowl.map((l) => (
            <li key={l.id} className="flex items-center gap-2 text-sm">
              <TeamDot color={color(l.teamId)} />
              <PlayerAvatar id={l.id} name={l.name} size={32} />
              <span className="flex-1 min-w-0 truncate font-semibold">{l.name}</span>
              <span className="tabular-nums font-black">{l.wickets}/{l.runsConceded}</span>
              <span className="tabular-nums text-xs text-muted-foreground w-16 text-right">({oversText(l.ballsBowled, bpo)})</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function Squads({ state }: { state: MatchState }) {
  return (
    <div className="grid sm:grid-cols-2 gap-3">
      {state.setup.sides.map((side) => (
        <section key={side.teamId} className="rounded-2xl border border-border bg-card overflow-hidden">
          <header className="flex items-center gap-2 px-4 py-3 border-b border-border bg-muted/40">
            <TeamDot color={side.color} />
            <h3 className="font-bold truncate">{side.name}</h3>
            <span className="ml-auto text-xs text-muted-foreground">{(state.squads[side.teamId] ?? []).length}</span>
          </header>
          <ul className="divide-y divide-border/50">
            {(state.squads[side.teamId] ?? []).map((p) => (
              <li key={p.id} className="px-4 py-2 text-sm flex items-center gap-2">
                <PlayerAvatar id={p.id} name={p.name} size={32} className="mr-0.5" />
                <span className="flex-1 min-w-0 truncate">{p.name}</span>
                {side.captainId === p.id && <span className="text-[10px] font-bold rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 px-1.5 py-0.5">C</span>}
                {side.keeperId === p.id && <span className="text-[10px] font-bold rounded bg-sky-500/15 text-sky-700 dark:text-sky-300 px-1.5 py-0.5">WK</span>}
                {p.id.startsWith('guest:') && <span className="text-[10px] text-muted-foreground">Guest</span>}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

const BOARD_SCORE = 'font-(family-name:--font-display) font-bold tabular-nums leading-none text-[40px] sm:text-[64px]';
const BOARD_NOTE = 'mt-2 text-xs sm:text-[13px] text-slate-400 tabular-nums';

/** Each side's score on the board, regulation innings first, super overs after. */
function SideScore({ state, teamId }: { state: MatchState; teamId: string }) {
  const bpo = state.setup.rules.ballsPerOver;
  const innings = state.innings.filter((i) => i.battingTeamId === teamId);
  const main = innings.find((i) => !i.superOver);
  const supers = innings.filter((i) => i.superOver);
  const live = (i: InningsState) => !i.complete && state.phase === 'live';
  if (!main) return <><p className={cn(BOARD_SCORE, 'text-slate-500')}>—</p><p className={BOARD_NOTE}>Yet to bat</p></>;
  return (
    <>
      <p className={cn(BOARD_SCORE, live(main) ? 'text-[#ffc94d]' : 'text-white')}>{main.runs}/{main.wickets}</p>
      <p className={BOARD_NOTE}>
        {oversText(main.legalBalls, bpo)}{main.maxOvers !== state.setup.rules.overs ? `/${main.maxOvers}` : ''} ov
        {supers.map((s) => <span key={s.index} className="block">SO {s.runs}/{s.wickets} ({oversText(s.legalBalls, bpo)})</span>)}
      </p>
    </>
  );
}

export default function MatchCentreView({
  leagueId,
  initial,
  back,
  embedded,
}: {
  leagueId: string;
  initial: MatchCentre;
  /** Where the back link goes. Defaults to the league page; the Tournament Hub points it at itself. */
  back?: { href: string; label: string };
  /** Inside a page that already pads its content (the hub), so no gutter of its own. */
  embedded?: boolean;
}) {
  const [centre, setCentre] = useState<MatchCentre>(initial);
  const [canManage, setCanManage] = useState(false);
  const replayed = useMemo(() => {
    const card = centre.scorecard;
    if (!card) return null;
    const r = tryReplay(card.setup, card.events);
    return r.ok ? r.state : null;
  }, [centre.scorecard]);
  const state = replayed;
  const phase = state?.phase ?? null;
  const [tab, setTab] = useState<Tab>(phase === 'completed' ? 'scorecard' : 'live');
  const [pickedInnings, setPickedInnings] = useState<number | null>(null);
  const [sharingImage, setSharingImage] = useState(false);
  const [streaming, setStreaming] = useState(false);
  const { match } = centre;
  const matchId = match.id;

  useEffect(() => {
    fetch(`/api/leagues/${leagueId}/can-manage`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setCanManage(d?.canManage === true))
      .catch(() => { /* a spectator */ });
  }, [leagueId]);

  // Poll the scorecard — the same edge-cached feed every spectator shares, so
  // the default fetch cache mode on purpose (see the route's notes).
  const beat = pollMs(phase);
  useEffect(() => {
    if (beat === null) return;
    let active = true;
    const tick = async () => {
      if (document.visibilityState === 'hidden') return;
      try {
        const res = await fetch(`/api/leagues/${leagueId}/matches/${matchId}/score`);
        if (!res.ok || !active) return;
        const next = (await res.json()) as MatchCentre;
        if (!active) return;
        setCentre((prev) =>
          prev.scorecard?.version === next.scorecard?.version && !!prev.scorecard === !!next.scorecard ? prev : next);
      } catch { /* keep the last score */ }
    };
    const iv = setInterval(tick, beat);
    const onVisible = () => { if (document.visibilityState === 'visible') void tick(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => { active = false; clearInterval(iv); document.removeEventListener('visibilitychange', onVisible); };
  }, [beat, leagueId, matchId]);

  async function share() {
    const url = window.location.href;
    const line = state ? statusText(state) : `${match.team1.name} vs ${match.team2.name}`;
    const text = `🏏 ${match.team1.name} vs ${match.team2.name} — ${line}\n${url}`;
    if (navigator.share) {
      try { await navigator.share({ text }); return; } catch { /* cancelled */ }
    }
    if (await copyToClipboard(text)) toast.success('Link copied');
    else window.open(whatsappShareLink(text), '_blank', 'noopener');
  }

  const isLive = phase === 'live' || phase === 'break';
  // A finished match shares as a picture; one still in play shares its live link
  const finished = phase === 'completed' || (!state && !!(match.winnerTeamId || match.team1Score || match.team2Score));
  const fixture = `${match.team1.name} vs ${match.team2.name}`;
  const winnerName = match.winnerTeamId === match.team1.id ? match.team1.name : match.winnerTeamId === match.team2.id ? match.team2.name : null;
  const resultLine = state ? statusText(state) : winnerName ? `${winnerName} won` : 'Result';
  const lastIndex = state ? state.innings.length - 1 : -1;
  const shownIndex = pickedInnings !== null && state && pickedInnings <= lastIndex ? pickedInnings : lastIndex;
  const shown = state && shownIndex >= 0 ? state.innings[shownIndex] : null;
  const current = state && phase === 'live' ? state.innings[lastIndex] : null;
  const tossLine = state
    ? `${state.setup.sides.find((s) => s.teamId === state.setup.toss.winnerTeamId)?.name} won the toss and chose to ${state.setup.toss.decision}`
    : null;

  const winnerId = state?.result && 'winnerTeamId' in state.result ? state.result.winnerTeamId : !state ? match.winnerTeamId : null;
  const flag = isLive ? 'live' : finished ? 'result' : 'upcoming';
  // A hand-entered result has no scorecard, so the board says where it came from
  const footerLine = state
    ? statusText(state)
    : finished ? 'Result entered by the organizers — no ball-by-ball scorecard.' : null;

  // The same actions as a bar beside the back link (sm+) and as tiles under the
  // board on a phone, where a thumb wants big targets and the primary one first.
  const actions = (tiles: boolean) => {
    const base = tiles
      ? 'h-[76px] rounded-2xl flex flex-col items-center justify-center gap-1.5 px-1 text-[13px] font-bold leading-tight text-center cursor-pointer'
      : 'h-10 px-4 rounded-xl inline-flex items-center justify-center gap-2 text-sm font-semibold whitespace-nowrap cursor-pointer';
    const neutral = 'border border-border bg-card hover:bg-muted';
    const icon = tiles ? 'w-[22px] h-[22px]' : 'w-4 h-4';
    const shareButton = finished ? (
      <button key="share" type="button" onClick={() => setSharingImage(true)}
        className={cn(base, 'bg-[#ffc94d] text-[#221703] hover:bg-[#ffd672]', !tiles && 'font-bold')}>
        <Share2 className={icon} />Share result
      </button>
    ) : (
      <button key="share" type="button" onClick={share} className={cn(base, neutral)}>
        <Share2 className={icon} />Share
      </button>
    );
    if (!canManage) return [shareButton];
    const scoreLink = (
      <Link key="score" href={`/leagues/${leagueId}/matches/${matchId}/score`} className={cn(base, 'btn-premium')}>
        {state
          ? <><Pencil className={icon} />{phase === 'completed' ? 'Open scorer' : 'Continue scoring'}</>
          : <><Radio className={icon} />Score live</>}
      </Link>
    );
    const overlayButton = (
      <button key="overlay" type="button" onClick={() => setStreaming(true)} className={cn(base, neutral)}>
        <Clapperboard className={icon} />{tiles ? 'Overlay' : 'Stream overlay'}
      </button>
    );
    return tiles ? [scoreLink, overlayButton, shareButton] : [shareButton, overlayButton, scoreLink];
  };
  // A spectator has Share alone, which reads better as one plain full-width button
  const phoneActions = actions(canManage);

  return (
    <PlayerPhotosProvider photos={centre.photos}>
    <div className={cn('max-w-3xl mx-auto py-6 space-y-4', displayBroadcast.variable, !embedded && 'px-4 sm:px-6')}>
      <div className="flex items-center justify-between gap-3">
        <Link href={back?.href ?? `/leagues/${leagueId}`}
          className="inline-flex min-w-0 items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors group">
          <ArrowLeft className="w-4 h-4 shrink-0 group-hover:-translate-x-0.5 transition-transform" />
          <span className="truncate">{back?.label ?? match.leagueName}</span>
        </Link>
        <div className="hidden sm:flex shrink-0 gap-2">{actions(false)}</div>
      </div>

      {/* The scoreboard: gold strap, a panel per side in its team colour, status underneath */}
      <section className="rounded-[22px] overflow-hidden bg-[#0a0f1a] text-white shadow-[0_20px_40px_rgba(15,23,42,0.18)] ring-1 ring-white/5">
        <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-2 bg-[#ffc94d] text-[#221703] font-(family-name:--font-display) font-extrabold uppercase tracking-[0.1em] text-[15px] sm:text-[17px]">
          <span className="truncate">{match.leagueName}</span>
          {flag === 'live' ? (
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-red-600 px-2.5 py-0.5 text-xs font-black tracking-wider text-white">
              <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />Live
            </span>
          ) : (
            <span className="shrink-0">{flag === 'result' ? 'Result' : 'Upcoming'}</span>
          )}
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-[minmax(0,1fr)_72px_minmax(0,1fr)]">
          {[match.team1, match.team2].map((t, i) => (
            <div key={t.id}
              className={cn('min-w-0 flex flex-col px-4 sm:px-7 pt-4 sm:pt-7 pb-4 sm:pb-6 border-t-4 sm:border-t-[5px]',
                i === 0 ? 'bg-[#121a2b]' : 'bg-[#0e1626] sm:bg-[#121a2b] text-right sm:col-start-3')}
              style={{ borderTopColor: t.colorHex }}>
              <p className={cn('flex items-center gap-1.5 font-(family-name:--font-display) font-extrabold uppercase tracking-wide leading-tight text-xl sm:text-[34px] break-words',
                i === 1 && 'justify-end', winnerId === t.id && 'text-[#ffc94d]')}>
                {i === 1 && winnerId === t.id && <Trophy className="w-4 h-4 sm:w-6 sm:h-6 shrink-0" aria-label="Winner" />}
                <span className="min-w-0">{t.name}</span>
                {i === 0 && winnerId === t.id && <Trophy className="w-4 h-4 sm:w-6 sm:h-6 shrink-0" aria-label="Winner" />}
              </p>
              {/* Pinned to the bottom, so the two scores line up when one name wraps */}
              <div className="mt-auto pt-2 sm:pt-3">
                {state ? <SideScore state={state} teamId={t.id} /> : (() => {
                  const score = i === 0 ? match.team1Score : match.team2Score;
                  return score
                    ? <p className={cn(BOARD_SCORE, 'text-white text-[28px] sm:text-[44px] break-words')}>{score}</p>
                    : <><p className={cn(BOARD_SCORE, 'text-slate-500')}>—</p>{!finished && <p className={BOARD_NOTE}>Yet to bat</p>}</>;
                })()}
              </div>
            </div>
          ))}
          <div aria-hidden="true" className="hidden sm:grid sm:col-start-2 sm:row-start-1 place-items-center font-(family-name:--font-display) font-bold text-2xl text-slate-500">VS</div>
        </div>
        <div className="px-4 sm:px-6 py-3 border-t border-slate-800 space-y-1">
          {footerLine && (
            <p className={cn('text-sm sm:text-base font-semibold', phase === 'completed' ? 'text-[#ffc94d]' : 'text-white')}>{footerLine}</p>
          )}
          <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs sm:text-[13px] text-slate-300">
            <span className="inline-flex items-center gap-1.5">
              <CalendarDays className="w-3.5 h-3.5" />{match.matchDate ? formatMatchDay(match.matchDate) : 'Date to be confirmed'}
            </span>
            {tossLine && phase !== 'pre' && <span className="inline-flex items-center gap-1.5"><Coins className="w-3.5 h-3.5" />{tossLine}</span>}
          </p>
        </div>
      </section>

      <div className={cn('sm:hidden grid gap-2', phoneActions.length === 3 ? 'grid-cols-3' : 'grid-cols-1')}>{phoneActions}</div>

      {!centre.scorecard && !finished && (
        <section className="rounded-2xl border border-dashed border-border bg-card px-5 py-6 sm:py-7 text-center">
          <Clock className="mx-auto w-8 h-8 text-muted-foreground" aria-hidden="true" />
          <p className="mt-2 font-bold">The first ball is yet to be bowled</p>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Live score, commentary and the scorecard appear here as soon as scoring starts. This page updates on its own.
          </p>
        </section>
      )}

      {streaming && <StreamOverlayDialog leagueId={leagueId} matchId={matchId} onClose={() => setStreaming(false)} />}

      {sharingImage && (
        <ShareImageDialog
          {...matchShare(leagueId, match.leagueName, matchId, fixture, resultLine,
            [match.team1Score, match.team2Score, match.winnerTeamId, centre.scorecard?.version].join('.'))}
          onClose={() => setSharingImage(false)}
        />
      )}

      {state && <MatchAwards state={state} />}

      {state && (
        <>
          <nav className="flex gap-1 overflow-x-auto rounded-xl border border-border bg-card p-1" aria-label="Match centre">
            {TABS.map((t) => (
              <button key={t.id} type="button" onClick={() => setTab(t.id)} aria-current={tab === t.id ? 'page' : undefined}
                className={cn('flex-1 shrink-0 h-9 px-3 rounded-lg text-sm font-semibold whitespace-nowrap transition-colors',
                  tab === t.id ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground hover:bg-muted')}>
                {t.label}
              </button>
            ))}
          </nav>

          {tab === 'live' && (
            <div className="space-y-3">
              {current ? (
                <>
                  <CreasePanel state={state} inn={current} />
                  <section className="rounded-2xl border border-border bg-card px-4 py-3">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground mb-2">This over</p>
                    <OverStrip over={current.overs[current.overs.length - 1]?.index === Math.floor(current.legalBalls / state.setup.rules.ballsPerOver) ? current.overs[current.overs.length - 1] : null} />
                  </section>
                  {current.overs.length > 1 && (
                    <section className="rounded-2xl border border-border bg-card px-4 py-3">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground mb-2">Recent</p>
                      <div className="flex flex-wrap gap-1">
                        {current.overs.flatMap((o) => o.balls).slice(-18).map((b) => <BallChip key={b.eventId} ball={b} size="sm" />)}
                      </div>
                    </section>
                  )}
                  <section className="rounded-2xl border border-border bg-card p-3">
                    <Commentary state={state} inn={current} limit={14} />
                  </section>
                </>
              ) : phase === 'completed' ? (
                <TopPerformers state={state} />
              ) : (
                <p className="rounded-2xl border border-border bg-card p-6 text-center text-sm text-muted-foreground">
                  {phase === 'break' ? 'Innings break — play resumes shortly.' : 'The first ball is yet to be bowled.'}
                </p>
              )}
            </div>
          )}

          {tab === 'scorecard' && (
            <div className="space-y-3">
              {state.innings.length === 0
                ? <p className="rounded-2xl border border-border bg-card p-6 text-center text-sm text-muted-foreground">No innings yet.</p>
                : state.innings.map((i) => <InningsCard key={i.index} state={state} inn={i} />)}
            </div>
          )}

          {(tab === 'commentary' || tab === 'overs') && shown && (
            <div className="space-y-3">
              <InningsPicker state={state} value={shownIndex} onChange={setPickedInnings} />
              <section className="rounded-2xl border border-border bg-card p-3">
                {tab === 'commentary' ? <Commentary state={state} inn={shown} /> : <OversList state={state} inn={shown} />}
              </section>
            </div>
          )}
          {(tab === 'commentary' || tab === 'overs') && !shown && (
            <p className="rounded-2xl border border-border bg-card p-6 text-center text-sm text-muted-foreground">No balls bowled yet.</p>
          )}

          {tab === 'squads' && <Squads state={state} />}
        </>
      )}

      {!state && centre.scorecard && (
        <p className="rounded-2xl border border-border bg-card p-6 text-center text-sm text-muted-foreground">This scorecard couldn&apos;t be read.</p>
      )}
    </div>
    </PlayerPhotosProvider>
  );
}
