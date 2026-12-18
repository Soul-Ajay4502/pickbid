'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { MessageCircle, Copy, Presentation, Home, Maximize2, Share2, Volume2, VolumeX } from 'lucide-react';
import { toast } from 'sonner';
import AuctionStage, { ROLE_PLURAL } from '@/components/auction/AuctionStage';
import PlayerFullView from '@/components/PlayerFullView';
import { SoldCardDialog, type SoldCardSubject } from '@/components/ShareSoldCardButton';
import Confetti from '@/components/Confetti';
import { buildPlayerSoldMessage, whatsappShareLink, copyToClipboard } from '@/lib/utils';
import { playSoldSound, unlockSoldSound } from '@/lib/soldSound';
import type { LiveAuctionState, LivePurse, Player } from '@/lib/types';

// This page is both the projector view in the hall and the phone view for
// spectators, so the type scale can't just be bumped for everyone. `big` is
// projector mode: it scales the chrome up and pushes every muted white
// brighter, because a projector's black level plus ambient light swallows
// anything under ~60% opacity. Layout is otherwise unchanged.

function fmt(n: number): string {
  if (!n) return '₹0';
  return `₹${Math.round(n).toLocaleString('en-IN')}`;
}

function PurseTile({ t, big, className = '', onClick }: { t: LivePurse; big: boolean; className?: string; onClick?: () => void }) {
  const bal = t.budget != null ? t.budget - t.spent : null;
  const full = t.maxPlayers != null && t.count >= t.maxPlayers;
  return (
    <div
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={onClick ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick(); } } : undefined}
      className={`rounded-xl border ${big ? 'px-4 py-3' : 'px-3 py-2'} ${onClick ? 'cursor-pointer hover:border-white/25 transition-colors' : ''} ${full ? 'border-green-500/25 bg-green-500/5' : big ? 'border-white/20 bg-white/8' : 'border-white/8 bg-white/4'} ${className}`}>
      <div className={`flex items-center gap-1.5 ${big ? 'mb-1.5' : 'mb-1'}`}>
        <div className={`${big ? 'w-3 h-3' : 'w-2 h-2'} rounded-full shrink-0`} style={{ background: t.color }} />
        <span className={`font-semibold truncate flex-1 ${big ? 'text-lg text-white' : 'text-xs text-white/75'}`}>{t.name}</span>
        <span className={`tabular-nums font-bold ${big ? 'text-sm' : 'text-[10px]'} ${full ? 'text-green-400' : big ? 'text-white/70' : 'text-white/40'}`}>
          {t.count}{t.maxPlayers != null && `/${t.maxPlayers}`}
        </span>
      </div>
      <div className={`flex items-center justify-between gap-2 tabular-nums whitespace-nowrap ${big ? 'text-base' : 'text-[11px]'}`}>
        <span className={big ? 'text-white/60' : 'text-white/40'}>Spent <span className={`font-semibold ${big ? 'text-white' : 'text-white/70'}`}>{fmt(t.spent)}</span></span>
        {bal != null && <span className={big ? 'text-white/60' : 'text-white/40'}>Bal <span className="text-green-400 font-semibold">{fmt(bal)}</span></span>}
      </div>
      {t.maxBid != null && (
        <div className={`mt-0.5 flex items-center justify-between gap-2 tabular-nums whitespace-nowrap ${big ? 'text-base' : 'text-[11px]'}`}>
          <span className={big ? 'text-white/60' : 'text-white/40'}>Max/player</span>
          <span className={`font-semibold ${full ? (big ? 'text-white/45' : 'text-white/30') : 'text-amber-300'}`}>{full ? '—' : fmt(t.maxBid)}</span>
        </div>
      )}
      {!full && t.minPlayers != null && t.count >= t.minPlayers && (
        <p className="text-[10px] text-green-400 mt-1">Minimum reached · extras available</p>
      )}
    </div>
  );
}

// Mobile: a horizontal strip of all purses below the stage
function PurseStrip({ purses, big, onView }: { purses: LivePurse[]; big: boolean; onView: (t: LivePurse) => void }) {
  return (
    <div className="lg:hidden flex gap-2.5 px-4 py-3 [@media(max-height:480px)]:hidden border-t border-white/8 bg-white/2 overflow-x-auto shrink-0">
      {purses.map(t => <PurseTile key={t.id} t={t} big={big} className={`${big ? 'min-w-56' : 'min-w-40'} shrink-0`} onClick={() => onView(t)} />)}
    </div>
  );
}

// Desktop (lg+): a vertical column of purses flanking the stage
function PurseColumn({ side, purses, big, onView }: { side: 'left' | 'right'; purses: LivePurse[]; big: boolean; onView: (t: LivePurse) => void }) {
  if (purses.length === 0) return null;
  return (
    <aside className={`hidden lg:flex ${big ? 'w-80' : 'w-64'} shrink-0 flex-col gap-2.5 p-3 overflow-y-auto bg-white/2 border-white/8 ${side === 'left' ? 'border-r' : 'border-l'}`}>
      {purses.map(t => <PurseTile key={t.id} t={t} big={big} className="w-full" onClick={() => onView(t)} />)}
    </aside>
  );
}

// Organizer-only: share a sale to the league's WhatsApp group, with a
// clipboard fallback for other messengers. Price 0 means no recorded sale in
// the live feed (e.g. a pre-assigned icon player), so sharing is disabled.
function SoldShareActions({ playerName, price, teamName }: { playerName: string; price: number; teamName: string }) {
  const disabled = !(price > 0) || !teamName;
  const message = disabled ? '' : buildPlayerSoldMessage({ playerName, soldPrice: price, teamName });
  return (
    <span className="inline-flex items-center gap-1">
      <button
        disabled={disabled}
        onClick={() => window.open(whatsappShareLink(message), '_blank', 'noopener')}
        title={disabled ? 'No sale price recorded' : 'Share to WhatsApp'}
        aria-label={`Share ${playerName}'s sale to WhatsApp`}
        className="w-7 h-7 inline-flex items-center justify-center rounded-md text-green-400 hover:bg-green-500/10 disabled:opacity-30 disabled:cursor-not-allowed transition-colors">
        <MessageCircle className="w-3.5 h-3.5" />
      </button>
      <button
        disabled={disabled}
        onClick={() => { copyToClipboard(message).then((ok) => { if (ok) toast.success('Sale message copied'); else toast.error('Could not copy'); }); }}
        title={disabled ? 'No sale price recorded' : 'Copy message (for Telegram/SMS)'}
        aria-label={`Copy ${playerName}'s sale message`}
        className="w-7 h-7 inline-flex items-center justify-center rounded-md text-white/40 hover:text-white hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed transition-colors">
        <Copy className="w-3.5 h-3.5" />
      </button>
    </span>
  );
}

// Per-team breakdown — players, prices and purse summary in a table.
// Organizers additionally get per-sale WhatsApp share actions (`canShare`).
function TeamSquadModal({ t, canShare, big, onClose }: { t: LivePurse; canShare: boolean; big: boolean; onClose: () => void }) {
  const bal = t.budget != null ? t.budget - t.spent : null;
  const full = t.maxPlayers != null && t.count >= t.maxPlayers;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm" onClick={onClose}>
      <div className={`bg-[oklch(0.13_0.02_260)] border border-white/12 rounded-2xl w-full ${big ? 'max-w-2xl' : 'max-w-md'} max-h-[85vh] flex flex-col shadow-2xl text-white`}
        style={{ animation: 'cardDropIn .35s cubic-bezier(.34,1.56,.64,1) both' }} onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-white/10">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-3 h-3 rounded-full shrink-0" style={{ background: t.color }} />
            <h3 className={`font-bold truncate ${big ? 'text-2xl' : 'text-lg'}`}>{t.name}</h3>
            <span className={`tabular-nums shrink-0 ${big ? 'text-base text-white/60' : 'text-xs text-white/40'}`}>{t.count}{t.maxPlayers != null && `/${t.maxPlayers}`}</span>
          </div>
          <button onClick={onClose} className="text-white/40 hover:text-white shrink-0 text-2xl leading-none" aria-label="Close">×</button>
        </div>
        <div className="overflow-y-auto px-5 py-2 flex-1">
          {t.players.length === 0 ? (
            <p className={`text-center py-10 ${big ? 'text-lg text-white/60' : 'text-sm text-white/40'}`}>No players bought yet.</p>
          ) : (
            <table className={`w-full ${big ? 'text-lg' : 'text-sm'}`}>
              <thead>
                <tr className={`uppercase tracking-widest border-b border-white/10 ${big ? 'text-xs text-white/55' : 'text-[10px] text-white/30'}`}>
                  <th className="py-2 pr-2 text-left font-bold w-6">#</th>
                  <th className="py-2 text-left font-bold">Player</th>
                  <th className="py-2 pl-2 text-right font-bold">Price</th>
                  {canShare && <th className="py-2 pl-2 text-right font-bold">Share</th>}
                </tr>
              </thead>
              <tbody>
                {t.players.map((p, i) => (
                  <tr key={i} className="border-b border-white/5 last:border-0">
                    <td className={`py-2 pr-2 text-left tabular-nums ${big ? 'text-white/55' : 'text-white/35'}`}>{i + 1}</td>
                    <td className={`py-2 text-left font-medium truncate ${big ? 'text-white' : 'text-white/85'}`}>{p.name}</td>
                    <td className={`py-2 pl-2 text-right tabular-nums ${big ? 'text-white/90' : 'text-white/70'}`}>{fmt(p.price)}</td>
                    {canShare && (
                      <td className="py-2 pl-2 text-right whitespace-nowrap">
                        <SoldShareActions playerName={p.name} price={p.price} teamName={t.name} />
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        <div className="grid grid-cols-3 gap-2 px-5 py-4 border-t border-white/10 text-center">
          <div><p className={`uppercase tracking-wide mb-0.5 ${big ? 'text-xs text-white/55' : 'text-[10px] text-white/35'}`}>Spent</p><p className={`font-bold tabular-nums ${big ? 'text-xl text-white' : 'text-sm text-white/80'}`}>{fmt(t.spent)}</p></div>
          <div><p className={`uppercase tracking-wide mb-0.5 ${big ? 'text-xs text-white/55' : 'text-[10px] text-white/35'}`}>Balance</p><p className={`font-bold text-green-400 tabular-nums ${big ? 'text-xl' : 'text-sm'}`}>{bal != null ? fmt(bal) : '—'}</p></div>
          <div><p className={`uppercase tracking-wide mb-0.5 ${big ? 'text-xs text-white/55' : 'text-[10px] text-white/35'}`}>Max/player</p><p className={`font-bold text-amber-300 tabular-nums ${big ? 'text-xl' : 'text-sm'}`}>{t.maxBid == null ? '—' : full ? 'Full' : fmt(t.maxBid)}</p></div>
        </div>
      </div>
    </div>
  );
}

/** Shared shell for the roster lists behind the header counters. */
function ListModal({ title, count, accent, big, onClose, children }: {
  title: string; count: number; accent: string; big: boolean; onClose: () => void; children: ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm" onClick={onClose}>
      <div className={`bg-[oklch(0.13_0.02_260)] border border-white/12 rounded-2xl w-full ${big ? 'max-w-2xl' : 'max-w-md'} max-h-[85vh] flex flex-col shadow-2xl text-white`}
        style={{ animation: 'cardDropIn .35s cubic-bezier(.34,1.56,.64,1) both' }} onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-white/10">
          <div className="flex items-baseline gap-2 min-w-0">
            <h3 className={`font-bold truncate ${big ? 'text-2xl' : 'text-lg'}`}>{title}</h3>
            <span className={`tabular-nums shrink-0 font-bold ${accent} ${big ? 'text-lg' : 'text-sm'}`}>{count}</span>
          </div>
          <button onClick={onClose} className="text-white/40 hover:text-white shrink-0 text-2xl leading-none" aria-label="Close">×</button>
        </div>
        <div className="overflow-y-auto px-5 py-2 flex-1">{children}</div>
      </div>
    </div>
  );
}

/**
 * Every sale so far, biggest first. Built from the purses the board already
 * carries, so it costs the broadcast nothing.
 */
function SoldListModal({ purses, count, big, onClose }: {
  purses: LivePurse[]; count: number; big: boolean; onClose: () => void;
}) {
  const sold = purses
    .flatMap(t => t.players.map(p => ({ ...p, teamName: t.name, teamColor: t.color })))
    .sort((a, b) => b.price - a.price);
  return (
    <ListModal title="Sold" count={count} accent="text-green-400" big={big} onClose={onClose}>
      {sold.length === 0 ? (
        <p className={`text-center py-10 ${big ? 'text-lg text-white/60' : 'text-sm text-white/40'}`}>
          {count > 0 ? 'This auction has no teams set up, so there is no breakdown to list.' : 'No players sold yet.'}
        </p>
      ) : (
        <table className={`w-full ${big ? 'text-lg' : 'text-sm'}`}>
          <thead>
            <tr className={`uppercase tracking-widest border-b border-white/10 ${big ? 'text-xs text-white/55' : 'text-[10px] text-white/30'}`}>
              <th className="py-2 pr-2 text-left font-bold w-6">#</th>
              <th className="py-2 text-left font-bold">Player</th>
              <th className="py-2 px-2 text-left font-bold">Team</th>
              <th className="py-2 pl-2 text-right font-bold">Price</th>
            </tr>
          </thead>
          <tbody>
            {sold.map((p, i) => (
              <tr key={`${p.teamName}-${p.name}-${i}`} className="border-b border-white/5 last:border-0">
                <td className={`py-2 pr-2 tabular-nums ${big ? 'text-white/55' : 'text-white/35'}`}>{i + 1}</td>
                <td className={`py-2 font-medium truncate ${big ? 'text-white' : 'text-white/85'}`}>{p.name}</td>
                <td className="py-2 px-2">
                  <span className="inline-flex items-center gap-1.5 min-w-0">
                    <span className="w-2 h-2 rounded-full shrink-0" style={{ background: p.teamColor }} />
                    <span className={`truncate ${big ? 'text-white/80' : 'text-white/55'}`}>{p.teamName}</span>
                  </span>
                </td>
                <td className={`py-2 pl-2 text-right tabular-nums ${big ? 'text-white/90' : 'text-white/70'}`}>{fmt(p.price)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </ListModal>
  );
}

/**
 * Who is still to be called: the pool alphabetically, then the unsold queue
 * re-entering in the next round. The list order deliberately says nothing about
 * who is up next — picks are random, and this screen is public.
 */
function RemainingListModal({ remaining, count, big, onClose }: {
  remaining: NonNullable<LiveAuctionState['remaining']>; count: number; big: boolean; onClose: () => void;
}) {
  const list = [...remaining].sort(
    (a, b) => Number(a.isUnsold) - Number(b.isUnsold) || a.name.localeCompare(b.name)
  );
  return (
    <ListModal title="Still to come" count={count} accent="text-white/70" big={big} onClose={onClose}>
      {list.length === 0 ? (
        <p className={`text-center py-10 ${big ? 'text-lg text-white/60' : 'text-sm text-white/40'}`}>
          {count > 0 ? "The auctioneer's board hasn't sent the list yet." : 'Everyone has been called.'}
        </p>
      ) : (
        <ul className="py-1">
          {list.map((p, i) => (
            <li key={`${p.name}-${i}`} className="flex items-center gap-3 py-2 border-b border-white/5 last:border-0">
              <span className={`tabular-nums w-6 shrink-0 ${big ? 'text-lg text-white/55' : 'text-sm text-white/35'}`}>{i + 1}</span>
              <span className={`flex-1 min-w-0 truncate font-medium ${big ? 'text-lg text-white' : 'text-sm text-white/85'}`}>{p.name}</span>
              <span className={`shrink-0 ${big ? 'text-base text-white/55' : 'text-xs text-white/35'}`}>{p.role}</span>
              {p.isUnsold && (
                <span className={`shrink-0 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 font-bold uppercase tracking-wide ${big ? 'px-2.5 py-1 text-xs' : 'px-2 py-0.5 text-[10px]'}`}>
                  Unsold
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </ListModal>
  );
}

/**
 * The player on the block as a full profile — the uncropped photo, career stats
 * and auction status — for the moment a bidder wants the numbers rather than
 * the cinematic card. It reads the player straight off the live board, so the
 * sale price fills itself in the instant the hammer falls.
 */
function PlayerProfileModal({ player, purses, league, big, onClose }: {
  player: Player; purses: LivePurse[]; league: LiveAuctionState['league']; big: boolean; onClose: () => void;
}) {
  // Teams reach this screen only as purses, so resolve a sold player's team
  // from there; an icon player carries their pre-assigned team on the card.
  const bought = player.teamId ? purses.find(t => t.id === player.teamId) : null;
  const team = bought
    ? { name: bought.name, colorHex: bought.color }
    : player.iconOfTeam
      ? { name: player.iconOfTeam.name, colorHex: player.iconOfTeam.colorHex }
      : null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm" onClick={onClose}>
      <div className={`relative w-full ${big ? 'max-w-4xl' : 'max-w-2xl'} max-h-[88vh] overflow-y-auto rounded-2xl shadow-2xl`}
        style={{ animation: 'cardDropIn .35s cubic-bezier(.34,1.56,.64,1) both' }} onClick={e => e.stopPropagation()}>
        {/* The board stays dark whatever theme the visitor's device is in, and
            PlayerFullView paints from the theme tokens — so scope it dark here,
            or a light-mode spectator gets a white slab on a black stage. */}
        <div className="dark">
          <PlayerFullView player={player} team={team} leagueName={league.name} conductedBy={league.conductedBy} />
        </div>
        <button onClick={onClose} aria-label="Close"
          className="absolute right-3 top-3 z-10 inline-flex h-8 w-8 items-center justify-center rounded-full bg-black/55 text-2xl leading-none text-white/60 backdrop-blur-sm transition-colors hover:text-white">
          ×
        </button>
      </div>
    </div>
  );
}

export default function WatchPage() {
  const { id } = useParams<{ id: string }>();
  const [live, setLive] = useState<LiveAuctionState | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [viewTeamId, setViewTeamId] = useState<string | null>(null);
  // Which roster list the header counters have opened, if any
  const [listView, setListView] = useState<'sold' | 'left' | null>(null);
  // The player whose full profile is open. Held as an id rather than a flag so
  // the board closing the profile is the same act as the auction moving on:
  // once `current` is someone else (or nobody), this stops matching and the
  // modal goes, instead of blinking out and back over the next player.
  const [profilePlayerId, setProfilePlayerId] = useState<string | null>(null);
  // Projector mode — bigger, higher-contrast chrome for the big screen in the
  // hall. Off by default so phone spectators keep the compact layout.
  const [big, setBig] = useState(false);
  // Organizers (creator or co-organizer) watching along get share actions on
  // every sale; for everyone else the page stays a pure spectator view
  const [canManage, setCanManage] = useState(false);
  // The sale whose image card is open; kept here so it outlives the SOLD banner
  const [sharingSale, setSharingSale] = useState<SoldCardSubject | null>(null);

  useEffect(() => {
    // Just the boolean. This used to read the whole league — every player card,
    // ~100 KB — once per spectator, for one flag.
    fetch(`/api/leagues/${id}/can-manage`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setCanManage(d?.canManage === true))
      .catch(() => { /* stay a spectator */ });
  }, [id]);

  // `?projector=1` lets the machine driving the projector open straight into
  // it; otherwise remember the last choice for this league.
  useEffect(() => {
    let on = false;
    try {
      const q = new URLSearchParams(window.location.search).get('projector');
      on = q != null ? q !== '0' : localStorage.getItem(`watch_projector_${id}`) === '1';
    } catch { /* private mode — stay compact */ }
    // The preference lives in the URL and localStorage, so it can only be
    // read after mount; skip the render entirely in the common (off) case.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (on) setBig(true);
  }, [id]);

  // Navigating away while projector mode is fullscreen would leave the next
  // page fullscreen with no browser chrome either — still no escape.
  const leaveFullscreen = useCallback(() => {
    try { if (document.fullscreenElement) void document.exitFullscreen().catch(() => { /* blocked */ }); } catch { /* unsupported */ }
  }, []);

  const toggleBig = useCallback(() => {
    const next = !big;
    setBig(next);
    try { localStorage.setItem(`watch_projector_${id}`, next ? '1' : '0'); } catch { /* private mode */ }
    // A projector wants the browser chrome gone too — best-effort, and the
    // key press or click is the user gesture the API requires.
    try {
      if (next) void document.documentElement.requestFullscreen().catch(() => { /* blocked */ });
      else if (document.fullscreenElement) void document.exitFullscreen().catch(() => { /* blocked */ });
    } catch { /* unsupported */ }
  }, [big, id]);

  // Sale sound — a gavel and chime on every sale. Off by default: a hall full
  // of phones each chiming a beat apart is worse than silence, so it's for the
  // machine on the PA, or a spectator who opts in. `soundOn` is the remembered
  // choice; `audioReady` is whether the browser has let the page make noise yet.
  const [soundOn, setSoundOn] = useState(false);
  const [audioReady, setAudioReady] = useState(false);

  useEffect(() => {
    let on = false;
    try { on = localStorage.getItem(`watch_sound_${id}`) === '1'; } catch { /* private mode — stay muted */ }
    if (!on) return;
    // Same after-mount read as projector mode above.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSoundOn(true);
    // Arriving by an in-app link already counts as the user's gesture, so this
    // often just works; if not, the button asks for a tap.
    void unlockSoldSound().then(setAudioReady);
  }, [id]);

  const toggleSound = useCallback(() => {
    // On but still held by the browser (restored from a past visit): this press
    // is the tap that releases it, not a request to mute.
    const next = !(soundOn && audioReady);
    setSoundOn(next);
    try { localStorage.setItem(`watch_sound_${id}`, next ? '1' : '0'); } catch { /* private mode */ }
    if (!next) return;
    // Called inside the click or key press — the gesture browsers require. The
    // cue plays once straight away so whoever is at the PA can check levels.
    void unlockSoldSound().then((ok) => {
      setAudioReady(ok);
      if (ok) playSoldSound();
      else toast.error('This browser is blocking sound for the page');
    });
  }, [soundOn, audioReady, id]);

  // Restored as on but not yet allowed: the first tap or key press anywhere
  // releases it, so nobody has to find the button.
  useEffect(() => {
    if (!soundOn || audioReady) return;
    const unlock = () => { void unlockSoldSound().then(setAudioReady); };
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, [soundOn, audioReady]);

  // `P` toggles projector mode and `M` the sale sound — whoever is driving the
  // projector machine often can't reach its mouse mid-auction.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'p' || e.key === 'P') toggleBig();
      else if (e.key === 'm' || e.key === 'M') toggleSound();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [toggleBig, toggleSound]);

  // Poll the live board — best-effort. The beat follows the phase: `done` is
  // the long static tail after an auction, where a night's leftover requests
  // would otherwise go and where nothing changes. `lobby` is only moderately
  // slow, because the single transition out of it — the organizer hitting
  // Start — is the first thing a hall ever sees, and waiting out a 5s beat for
  // it read as a broken board. Every other phase runs at 1s so the slot-machine
  // reveal, the sold stamp and the unsold call never land visibly late: each is
  // its own broadcast, and each pays this beat over again.
  const pollMs = live?.phase === 'lobby' ? 2000 : live?.phase === 'done' ? 10000 : 1000;
  useEffect(() => {
    let active = true;
    const tick = async () => {
      // A backgrounded tab has nobody watching it. A phone in a pocket
      // shouldn't spend a request every second for three hours.
      if (document.visibilityState === 'hidden') return;
      try {
        // Deliberately the default cache mode rather than `no-store`: that mode
        // makes the browser attach `Cache-Control: no-cache` to the request,
        // which can punch straight through the 1s edge cache this endpoint
        // leans on. The response's own `max-age=0, must-revalidate` is what
        // keeps the browser from reusing a stale board.
        const res = await fetch(`/api/leagues/${id}/auction/live`);
        if (!res.ok || !active) return;
        const { state } = await res.json();
        if (active) { setLive(state ?? null); setLoaded(true); }
      } catch { /* keep last known state */ }
    };
    tick();
    const iv = setInterval(tick, pollMs);
    // Catch up the instant the tab comes back, rather than waiting out the beat
    const onVisibility = () => { if (document.visibilityState === 'visible') tick(); };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      active = false;
      clearInterval(iv);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [id, pollMs]);

  // A sale is the one broadcast carrying `lastSold` — phase `sold`, or `done`
  // when it was the final card — so a new one is the hammer falling. Keyed on
  // the broadcast's `v` as well, so the same player resold after an Undo still
  // counts. The first board a visitor loads only primes this: arriving in the
  // middle of a celebration isn't a fresh sale.
  const lastSaleRef = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    if (!loaded) return;
    const sale = live?.lastSold ? `${live.v}:${live.lastSold.player.id}` : null;
    const prev = lastSaleRef.current;
    lastSaleRef.current = sale;
    if (prev !== undefined && sale && sale !== prev && soundOn) playSoldSound();
  }, [live, loaded, soundOn]);

  const phase = live?.phase;
  const purses = live?.purses ?? [];

  // Split the purses so half flank each side of the stage on desktop
  const purseHalf = Math.ceil(purses.length / 2);
  const leftPurses = purses.slice(0, purseHalf);
  const rightPurses = purses.slice(purseHalf);
  // Look the team up by id each render so the modal stays live as sales come in
  const viewPurse = viewTeamId ? purses.find(p => p.id === viewTeamId) ?? null : null;
  const onViewTeam = (t: LivePurse) => setViewTeamId(t.id);
  // Read back off the live board every render, so a sale updates the open
  // profile in place rather than leaving a stale "not yet auctioned" panel.
  const profilePlayer = profilePlayerId && live?.current?.id === profilePlayerId ? live.current : null;

  /** The same numbers the auctioneer sees, read off the broadcast. */
  function stageFacts(board: LiveAuctionState, player: Player) {
    const bids = board.purses
      .filter(t => t.maxBid != null && (t.maxPlayers == null || t.count < t.maxPlayers))
      .map(t => t.maxBid!);
    return [
      ...(board.league.basePrice ? [{ label: 'Base price', value: fmt(board.league.basePrice) }] : []),
      ...(bids.length > 0 ? [{ label: 'Highest max bid', value: fmt(Math.max(0, ...bids)) }] : []),
      // Absent from boards broadcast before the list existed: say nothing, not zero
      ...(board.remaining ? [{ label: `${ROLE_PLURAL[player.role]} left`, value: String(board.remaining.filter(p => p.role === player.role).length) }] : []),
    ];
  }

  return (
    <div className="h-screen flex flex-col bg-[oklch(0.085_0.014_260)] text-white overflow-hidden">
      <style>{`
        @keyframes cardDropIn{from{opacity:0;transform:scale(.82) translateY(-24px);filter:blur(10px)}to{opacity:1;transform:scale(1) translateY(0);filter:blur(0)}}
        @keyframes soldStamp{0%{opacity:0;transform:scale(2.4) rotate(-18deg)}55%{opacity:1;transform:scale(.86) rotate(-12deg)}100%{transform:scale(1) rotate(-12deg)}}
        @keyframes bannerUp{from{opacity:0;transform:translateY(24px)}to{opacity:1;transform:translateY(0)}}
        @keyframes dotBounce{0%,100%{transform:translateY(0);opacity:.35}50%{transform:translateY(-6px);opacity:1}}
        @keyframes orb{0%,100%{transform:translate(0,0) scale(1)}50%{transform:translate(20px,-20px) scale(1.1)}}
      `}</style>

      {/* Header */}
      <header className="flex items-center justify-between gap-3 px-5 sm:px-7 py-3.5 border-b border-white/8 bg-white/3 backdrop-blur-xl shrink-0">
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          {/* The only way off this page — projector mode hides the browser
              chrome, so without this a spectator is stuck on the stream. */}
          <Link
            href="/"
            onClick={leaveFullscreen}
            title="Leave the live view and go to the home page"
            aria-label="Go to the home page"
            className={`inline-flex items-center justify-center rounded-xl border shrink-0 transition-colors ${big ? 'p-2.5 border-white/20 bg-white/8 text-white/70 hover:text-white hover:border-white/35' : 'p-2 border-white/12 bg-white/5 text-white/50 hover:text-white hover:border-white/25'}`}>
            <Home className={big ? 'w-5 h-5' : 'w-4 h-4'} />
          </Link>
          <div className="min-w-0">
            <h1 className={`font-black truncate ${big ? 'text-xl sm:text-3xl' : 'text-base sm:text-xl'}`}>{live?.league.name ?? 'Live Auction'}</h1>
            {live?.league.conductedBy && <p className={`truncate ${big ? 'text-sm sm:text-lg text-white/65' : 'text-[11px] sm:text-xs text-white/40'}`}>Conducted by {live.league.conductedBy}</p>}
          </div>
        </div>
        <div className={`flex items-center gap-3 sm:gap-5 font-semibold shrink-0 ${big ? 'text-lg sm:text-2xl' : 'text-sm'}`}>
          {live && (
            <>
              <button
                onClick={() => setListView('sold')}
                title="Show every player sold so far"
                className="tabular-nums hidden sm:inline-flex items-center rounded-lg px-2 py-0.5 text-green-400 hover:bg-green-500/15 hover:text-green-300 transition-colors">
                {live.progress.sold} Sold
              </button>
              <button
                onClick={() => setListView('left')}
                title="Show who is still to be called"
                className={`tabular-nums hidden sm:inline-flex items-center rounded-lg px-2 py-0.5 transition-colors hover:bg-white/10 hover:text-white ${big ? 'text-white/70' : 'text-white/40'}`}>
                {live.progress.left} Left
              </button>
              {live.progress.round > 1 && <span className={`text-indigo-400 uppercase tracking-widest ${big ? 'text-lg' : 'text-xs'}`}>Rnd {live.progress.round}</span>}
            </>
          )}
          <span className={`inline-flex items-center gap-1.5 rounded-full bg-red-500/15 border border-red-500/30 text-red-400 font-bold uppercase tracking-wider ${big ? 'px-3.5 py-1.5 text-base' : 'px-2.5 py-1 text-[11px]'}`}>
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full rounded-full bg-red-500/70 animate-ping" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500" />
            </span>
            Live
          </span>
          <button
            onClick={toggleSound}
            aria-pressed={soundOn && audioReady}
            title={!soundOn
              ? 'Play a gavel and chime on every sale (shortcut: M)'
              : audioReady
                ? 'Sale sound is on — click to mute (shortcut: M)'
                : 'Sale sound is on, but the browser needs a tap first — click to allow it (shortcut: M)'}
            aria-label={!soundOn ? 'Turn on sale sound' : audioReady ? 'Mute sale sound' : 'Allow sale sound'}
            className={`inline-flex items-center gap-1.5 rounded-xl border transition-colors ${big ? 'px-3.5 py-2 text-base' : 'px-2.5 py-1.5 text-xs'} ${
              !soundOn
                ? big ? 'border-white/20 bg-white/8 text-white/70 hover:text-white hover:border-white/35' : 'border-white/12 bg-white/5 text-white/50 hover:text-white hover:border-white/25'
                : audioReady ? 'border-green-400/40 bg-green-500/15 text-green-300' : 'border-amber-400/40 bg-amber-500/15 text-amber-300'
            }`}>
            {soundOn ? <Volume2 className={big ? 'w-5 h-5' : 'w-4 h-4'} /> : <VolumeX className={big ? 'w-5 h-5' : 'w-4 h-4'} />}
            <span className="hidden sm:inline">{soundOn && !audioReady ? 'Tap for sound' : 'Sound'}</span>
          </button>
          <button
            onClick={toggleBig}
            aria-pressed={big}
            title={`${big ? 'Exit' : 'Enter'} projector mode — bigger, higher-contrast text for a big screen (shortcut: P)`}
            aria-label={big ? 'Exit projector mode' : 'Enter projector mode'}
            className={`inline-flex items-center gap-1.5 rounded-xl border transition-colors ${big ? 'px-3.5 py-2 text-base border-green-400/40 bg-green-500/15 text-green-300' : 'px-2.5 py-1.5 text-xs border-white/12 bg-white/5 text-white/50 hover:text-white hover:border-white/25'}`}>
            <Presentation className={big ? 'w-5 h-5' : 'w-4 h-4'} />
            <span className="hidden sm:inline">Projector</span>
          </button>
        </div>
      </header>

      <div className="flex-1 flex min-h-0">
      {/* Desktop: half the team purses on the left of the stage */}
      <PurseColumn side="left" purses={leftPurses} big={big} onView={onViewTeam} />

      {/* Stage */}
      <main className="flex-1 flex flex-col items-center justify-center relative overflow-hidden p-2.5 sm:p-4">
        {/* Ambient glow — dropped in projector mode, where big soft gradients
            band badly and eat what little contrast the projector has. */}
        {!big && (
          <>
            <div className="absolute -top-32 left-1/4 w-[40vw] h-[40vw] max-w-150 max-h-150 rounded-full bg-green-500/5 blur-[130px] pointer-events-none" style={{ animation: 'orb 12s ease-in-out infinite' }} />
            <div className="absolute bottom-0 right-1/4 w-[35vw] h-[35vw] max-w-125 max-h-125 rounded-full bg-emerald-400/5 blur-[110px] pointer-events-none" style={{ animation: 'orb 14s ease-in-out 3s infinite' }} />
          </>
        )}

        {!loaded ? (
          <p className={`animate-pulse relative z-10 ${big ? 'text-2xl text-white/70' : 'text-lg text-white/40'}`}>Connecting to the auction…</p>
        ) : !live || phase === 'lobby' ? (
          <WaitScreen big={big} title="Waiting for the auction to begin" subtitle="The big moments are about to start 🏏" />
        ) : phase === 'idle' ? (
          <WaitScreen
            big={big}
            title="Up next…"
            subtitle={live.progress.left > 0 ? `${live.progress.left} players still in the pool` : 'Final calls'}
            onSubtitleClick={live.progress.left > 0 ? () => setListView('left') : undefined}
          />
        ) : phase === 'picking' ? (
          <PickingScreen big={big} />
        ) : phase === 'done' ? (
          <DoneScreen live={live} leagueId={id} big={big} />
        ) : live.current ? (
          // The whole stage opens the full profile, because on a phone it *is*
          // the tap target. The button on the photo is the same action for a
          // keyboard or a screen reader.
          <div onClick={() => setProfilePlayerId(live.current!.id)} className="relative z-10 flex min-h-0 w-full flex-1 cursor-pointer flex-col">
            {phase === 'sold' && <Confetti key={live.v} />}
            <AuctionStage
              player={live.current}
              templateId={live.league.templateId}
              leagueName={live.league.name}
              logoUrl={live.league.logoUrl}
              facts={phase === 'showing' ? stageFacts(live, live.current) : []}
              onExpand={() => setProfilePlayerId(live.current!.id)}
              expandLabel="Open full profile"
              big={big}
            >
              {phase === 'sold' && live.lastSold ? (
                <div className="flex flex-col gap-3" style={{ animation: 'bannerUp .5s .15s cubic-bezier(.22,1,.36,1) both' }}>
                  <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 rounded-2xl bg-green-700 px-4 py-3 text-white @3xl:px-6 @3xl:py-4">
                    <span className="flex min-w-0 items-center gap-3 text-[clamp(20px,4.6cqh,48px)] font-bold leading-tight">
                      <span className="h-[0.6em] w-[0.6em] shrink-0 rounded-full ring-2 ring-white/70" style={{ background: live.lastSold.teamColor }} />
                      <span className="min-w-0 wrap-anywhere">{live.lastSold.teamName}</span>
                    </span>
                    <span className="text-[clamp(26px,7cqh,76px)] font-black leading-none tabular-nums">{fmt(live.lastSold.price)}</span>
                  </div>
                  {/* Anyone in the hall can post the sale as an image; organizers can also announce it as text */}
                  <div className="flex flex-wrap gap-2">
                    {/* The dialog lives at the page root: the banner goes when the next player is called */}
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setSharingSale({
                          leagueId: id, playerId: live.lastSold!.player.id, playerName: live.lastSold!.player.name,
                          teamName: live.lastSold!.teamName, price: live.lastSold!.price || null,
                        });
                      }}
                      className={`inline-flex items-center gap-2 self-start rounded-xl border border-white/25 bg-black/30 font-bold text-white transition-colors hover:bg-black/50 ${big ? 'px-5 py-2.5 text-lg' : 'px-4 py-2 text-sm'}`}>
                      <Share2 className={big ? 'w-5 h-5' : 'w-4 h-4'} />
                      Share card
                    </button>
                    {canManage && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          window.open(whatsappShareLink(buildPlayerSoldMessage({
                            playerName: live.lastSold!.player.name,
                            soldPrice: live.lastSold!.price,
                            teamName: live.lastSold!.teamName,
                          })), '_blank', 'noopener');
                        }}
                        className={`inline-flex items-center gap-2 self-start rounded-xl border border-white/25 bg-black/30 font-bold text-white transition-colors hover:bg-black/50 ${big ? 'px-5 py-2.5 text-lg' : 'px-4 py-2 text-sm'}`}>
                        <MessageCircle className={big ? 'w-5 h-5' : 'w-4 h-4'} />
                        Share to WhatsApp
                      </button>
                    )}
                  </div>
                </div>
              ) : phase === 'unsold' ? (
                <div className="rounded-2xl bg-amber-500 px-4 py-3 text-black @3xl:px-6 @3xl:py-4" style={{ animation: 'bannerUp .5s .15s cubic-bezier(.22,1,.36,1) both' }}>
                  <p className="text-[clamp(20px,4.6cqh,48px)] font-black leading-tight">No bid</p>
                  <p className={`font-semibold ${big ? 'text-lg @3xl:text-2xl' : 'text-sm @3xl:text-lg'}`}>May re-enter in a later round</p>
                </div>
              ) : (
                <p className={`inline-flex items-center gap-2 font-medium ${big ? 'text-lg text-white/80' : 'text-sm text-white/65'}`}>
                  <Maximize2 className="h-4 w-4" />Tap for the full profile
                </p>
              )}
            </AuctionStage>
            {(phase === 'sold' || phase === 'unsold') && (
              <div
                className={`pointer-events-none absolute right-4 top-4 z-40 rounded-xl font-black tracking-wider shadow-2xl sm:right-8 sm:top-8 ${
                  phase === 'sold' ? 'bg-green-500 text-white' : 'bg-amber-500 text-black'
                } ${big ? 'px-6 py-3 text-3xl sm:text-6xl' : 'px-4 py-2 text-2xl lg:px-6 lg:py-3 lg:text-5xl'}`}
                style={{ animation: 'soldStamp .6s cubic-bezier(.34,1.56,.64,1) both' }}>
                {phase === 'sold' ? 'SOLD' : 'UNSOLD'}
              </div>
            )}
          </div>
        ) : (
          <WaitScreen big={big} title="Up next…" subtitle="" />
        )}
      </main>

      {/* Desktop: the other half of the team purses on the right of the stage */}
      <PurseColumn side="right" purses={rightPurses} big={big} onView={onViewTeam} />
      </div>

      {/* Mobile: team purses as a horizontal strip below the stage */}
      {purses.length > 0 && <PurseStrip purses={purses} big={big} onView={onViewTeam} />}

      {profilePlayer && live && (
        <PlayerProfileModal player={profilePlayer} purses={purses} league={live.league} big={big} onClose={() => setProfilePlayerId(null)} />
      )}
      {sharingSale && <SoldCardDialog {...sharingSale} onClose={() => setSharingSale(null)} />}
      {viewPurse && <TeamSquadModal t={viewPurse} canShare={canManage} big={big} onClose={() => setViewTeamId(null)} />}
      {listView === 'sold' && live && (
        <SoldListModal purses={purses} count={live.progress.sold} big={big} onClose={() => setListView(null)} />
      )}
      {listView === 'left' && live && (
        <RemainingListModal remaining={live.remaining ?? []} count={live.progress.left} big={big} onClose={() => setListView(null)} />
      )}
    </div>
  );
}

function WaitScreen({ title, subtitle, big, onSubtitleClick }: {
  title: string; subtitle: string; big: boolean; onSubtitleClick?: () => void;
}) {
  return (
    <div className="relative z-10 flex flex-col items-center gap-6 text-center">
      <div className="relative">
        <div className="absolute inset-0 bg-green-400/20 rounded-full blur-3xl scale-[2.5] animate-pulse pointer-events-none" />
        <span className="relative text-[80px] sm:text-[120px] leading-none select-none" style={{ animation: 'dotBounce 2.4s ease-in-out infinite' }}>🏏</span>
      </div>
      <div>
        <h2 className={`font-black tracking-tight ${big ? 'text-4xl sm:text-6xl' : 'text-2xl sm:text-4xl'}`}>{title}</h2>
        {subtitle && (onSubtitleClick ? (
          <button
            onClick={onSubtitleClick}
            className={`mt-2 underline decoration-dotted underline-offset-4 transition-colors hover:text-white ${big ? 'text-xl sm:text-3xl text-white/70' : 'text-sm sm:text-lg text-white/40'}`}>
            {subtitle}
          </button>
        ) : (
          <p className={`mt-2 ${big ? 'text-xl sm:text-3xl text-white/70' : 'text-sm sm:text-lg text-white/40'}`}>{subtitle}</p>
        ))}
      </div>
    </div>
  );
}

function PickingScreen({ big }: { big: boolean }) {
  return (
    <div className="relative z-10 flex flex-col items-center gap-7">
      <p className={`uppercase font-bold ${big ? 'text-lg sm:text-2xl tracking-[8px] text-white/70' : 'text-xs sm:text-sm tracking-[5px] text-white/35'}`}>Selecting next player</p>
      <div className="w-[min(86vw,520px)] rounded-3xl border-2 border-indigo-500/40 bg-linear-to-b from-[rgba(12,10,30,.98)] to-[rgba(20,10,40,.98)] px-10 py-16 text-center relative overflow-hidden"
        style={{ boxShadow: '0 0 56px rgba(124,58,237,.32)' }}>
        <div className="text-5xl sm:text-7xl select-none" style={{ animation: 'dotBounce 1.1s ease-in-out infinite' }}>🎲</div>
      </div>
      <div className="flex gap-2.5">
        {[0, 1, 2].map(i => (
          <span key={i} className="w-2.5 h-2.5 rounded-full bg-violet-400/70" style={{ animation: `dotBounce .9s ease-in-out ${i * 0.3}s infinite` }} />
        ))}
      </div>
    </div>
  );
}

function DoneScreen({ live, leagueId, big }: { live: LiveAuctionState; leagueId: string; big: boolean }) {
  const topTeam = [...live.purses].sort((a, b) => b.spent - a.spent)[0];
  return (
    <div className="relative z-10 flex flex-col items-center gap-6 text-center">
      <Confetti key={`done-${live.v}`} />
      <div className="text-7xl sm:text-8xl select-none" style={{ animation: 'dotBounce 2.4s ease-in-out infinite' }}>🏆</div>
      <div>
        <h2 className={`font-black text-gradient-gold ${big ? 'text-5xl sm:text-7xl' : 'text-3xl sm:text-5xl'}`}>Auction Complete!</h2>
        <p className={`mt-2 ${big ? 'text-2xl sm:text-3xl text-white/80' : 'text-base sm:text-xl text-white/50'}`}>{live.progress.sold} of {live.progress.total} players sold</p>
        {topTeam && topTeam.spent > 0 && (
          <p className={`mt-3 ${big ? 'text-lg sm:text-xl text-white/70' : 'text-sm text-white/40'}`}>Biggest spender · <span className="text-white/90 font-semibold">{topTeam.name}</span> ({fmt(topTeam.spent)})</p>
        )}
      </div>
      <a href={`/leagues/${leagueId}/wrapped`}
        className={`inline-flex items-center gap-2 rounded-2xl bg-amber-500 hover:bg-amber-400 text-black font-black transition-colors shadow-xl shadow-amber-500/25 ${big ? 'px-8 py-4 text-lg sm:text-xl' : 'px-6 py-3 text-sm sm:text-base'}`}>
        ✨ View the Auction Wrapped
      </a>
    </div>
  );
}
