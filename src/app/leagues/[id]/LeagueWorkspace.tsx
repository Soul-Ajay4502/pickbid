'use client';

import { useEffect, useState, useCallback, useMemo, useRef, memo, startTransition, Suspense } from 'react';
import { useRouter, useParams, useSearchParams } from 'next/navigation';
import { useSession, signIn } from 'next-auth/react';
import { Separator } from '@/components/ui/separator';
import { Button } from '@/components/ui/button';
import PlayerCard, { cardPhotoUrl } from '@/components/PlayerCard';
import PlayerFullView from '@/components/PlayerFullView';
import DownloadPDFButton from '@/components/DownloadPDFButton';
import CertificateDownloadButtons from '@/components/CertificateDownloadButtons';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import LiveAuctionBanner from '@/components/league/LiveAuctionBanner';
import SquadPosterDialog from '@/components/league/SquadPosterDialog';
import RecentAwards from '@/components/league/RecentAwards';
import { useLeagueRevision, useLeagueScroller } from '@/components/league/LeagueChrome';
import type { LeagueWithPlayers, UserProfile, Player, LiveAuctionSummary } from '@/lib/types';
import { generateToken, copyToClipboard, hashCardToken } from '@/lib/utils';
import { tournamentUrl } from '@/lib/tournament';
import { downloadTeamwiseRoster, downloadSquadPosters } from '@/lib/squadPdf';
import { toast } from 'sonner';
import {
  ArrowDown, ArrowUp, Search, X, Users, Globe, Lock, Check,
  ImageDown, Share2, ChevronDown, Copy, Link2, FileText, Gavel,
  UsersRound, Images, UserPlus, Trophy, Sparkles, EyeOff, Eye, Pencil, Trash2,
} from 'lucide-react';

interface WorkspaceProps {
  /** The league as `getLeagueView` shaped it for this viewer, or null when the server couldn't load it. */
  initialData: LeagueWithPlayers | null;
  initialProfile: UserProfile | null;
}

/**
 * Set once a workspace has shown the data its page was server-rendered with.
 *
 * That first render is fresh by construction — the document request just
 * produced it. A workspace mounted later in the same visit may not be: Back
 * and Forward restore pages from the router cache, props and all, so their
 * `initialData` can predate an edit made a minute ago. Those mounts reload,
 * which is what every mount did before the page was server-rendered.
 */
let serverDataShown = false;

/**
 * Ids (comma-joined) of the cards created in *this* browser. The server sends
 * only each card's token hash, so a stored token proves ownership by hashing
 * to it. Browser-only: reads localStorage.
 */
async function ownedCardIdsOf(players: Player[]): Promise<string> {
  const owned = await Promise.all(players.map(async (p) => {
    const token = localStorage.getItem(`creator_player_${p.id}`);
    return token && (await hashCardToken(token)) === p.creatorTokenHash ? p.id : null;
  }));
  return owned.filter(Boolean).join(',');
}

/**
 * What this viewer may do to a card. Mirrors the PUT and DELETE handlers — it
 * only keeps buttons from offering what the API would refuse. Deleting is the
 * narrower right: organizers always have it, the card's own holder only while
 * the league leaves `playersCanDeleteCards` on.
 */
function cardRights(ownsCard: boolean, canManage: boolean, playersCanDeleteCards: boolean) {
  return {
    canEdit: canManage || ownsCard,
    canDelete: canManage || (playersCanDeleteCards && ownsCard),
  };
}

/**
 * A phone-gallery tile's picture: the card's photo, or the player's first name
 * when there is no photo or it won't load — never the browser's alt text.
 */
function GalleryPhoto({ player }: { player: Player }) {
  const [failed, setFailed] = useState(false);
  if (!player.photo || failed) {
    return (
      <span className="max-w-full truncate px-2 text-sm font-bold text-muted-foreground">
        {player.name.trim().split(/\s+/)[0]}
      </span>
    );
  }
  return (
    // The card's own URL and `crossOrigin`, so the hidden card's photo and
    // this one are a single download
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={cardPhotoUrl(player.photo)} alt={player.name} crossOrigin="anonymous"
      decoding="async" className="size-full object-cover object-top"
      onError={() => setFailed(true)}
      // These tiles are server-rendered, so an image can fail before
      // hydration attaches `onError` — catch that one on mount
      ref={(img) => { if (img?.complete && img.naturalWidth === 0) setFailed(true); }}
    />
  );
}

interface PlayerGridProps {
  players: Player[];
  templateId: string;
  cardStyle: string;
  leagueName: string;
  conductedBy: string;
  logoUrl: string;
  canManage: boolean;
  playersCanDeleteCards: boolean;
  /**
   * Comma-joined ids of the cards this browser holds the token for. A string,
   * not a Set, so the memo sees "still none" as unchanged — see below.
   */
  ownedCardIds: string;
  onOpen: (player: Player) => void;
  onEdit: (playerId: string) => void;
  onDelete: (playerId: string) => void;
}

/**
 * The card grid, memoised and fed only stable props. Every card is a deep tree
 * of inline-styled layers, and a league can hold a hundred of them — so without
 * this, each keystroke in the search box, each open of the Share menu, each
 * click that opens a card and each flip of the scroll buttons re-rendered the
 * whole roster before the browser could paint the response.
 */
const PlayerGrid = memo(function PlayerGrid({
  players, templateId, cardStyle, leagueName, conductedBy, logoUrl,
  canManage, playersCanDeleteCards, ownedCardIds, onOpen, onEdit, onDelete,
}: PlayerGridProps) {
  const owned = useMemo(() => new Set(ownedCardIds.split(',')), [ownedCardIds]);
  return (
    // Phones get a photo gallery — plain photos edge to edge, each tap opening
    // the full card in the modal. From `sm` up it's the full-size card grid.
    <div className="grid grid-cols-3 gap-0.5 max-sm:overflow-hidden max-sm:rounded-xl sm:grid-cols-1 sm:gap-6 sm:justify-items-center md:grid-cols-2 xl:grid-cols-3">
      {players.map((player, i) => {
        const { canEdit, canDelete } = cardRights(owned.has(player.id), canManage, playersCanDeleteCards);
        return (
          <div
            key={player.id}
            // Rises rather than fades: these cards are in the server HTML, and
            // one of them is usually the page's largest paint. The stagger is
            // capped so a long roster doesn't hold cards back for seconds.
            className="animate-rise-in cursor-pointer max-sm:active:opacity-80"
            style={{ animationDelay: `${Math.min(i, 8) * 0.06}s` }}
            // Open the full view on click, but let the card's own buttons
            // (edit, delete, icon badge) act normally
            onClick={(e) => { if (!(e.target as HTMLElement).closest('button')) onOpen(player); }}
          >
            <div className="flex aspect-square items-center justify-center bg-muted sm:hidden">
              <GalleryPhoto player={player} />
            </div>
            <div className="max-sm:hidden">
              <PlayerCard
                player={player}
                templateId={templateId}
                cardStyle={cardStyle}
                leagueName={leagueName}
                conductedBy={conductedBy}
                logoUrl={logoUrl}
                // The first row is what's on screen when the page opens
                priority={i < 3}
                showEdit={canEdit}
                onEdit={() => onEdit(player.id)}
                onDelete={canDelete ? () => onDelete(player.id) : undefined}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
});

function LeaguePageInner({ initialData, initialProfile }: WorkspaceProps) {
  const router = useRouter();
  const { id } = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const isOpen = searchParams.get('open') === 'true';
  const { status: sessionStatus } = useSession();

  const leagueRedirectUrl = `/leagues/${id}${isOpen ? '?open=true' : ''}`;

  const [data, setData] = useState<LeagueWithPlayers | null>(initialData);
  const [loading, setLoading] = useState(!initialData);
  const [activeTemplateId, setActiveTemplateId] = useState(initialData?.templateId ?? '');
  const [profile, setProfile] = useState<UserProfile | null>(initialProfile);
  const [joining, setJoining] = useState(false);
  const [togglingRegistration, setTogglingRegistration] = useState(false);
  // Player shown in the full-view modal (null = closed)
  const [viewPlayer, setViewPlayer] = useState<Player | null>(null);
  // Once an auction is complete the cards are hidden behind a banner; this reveals them
  const [showPlayers, setShowPlayers] = useState(false);
  // Non-null only while an auction is being run right now. Kept separate from
  // `data` because it's polled on its own — see the interval below.
  const [liveAuction, setLiveAuction] = useState<LiveAuctionSummary | null>(initialData?.liveAuction ?? null);

  const fetchLeague = useCallback(async () => {
    try {
      const res = await fetch(`/api/leagues/${id}`);
      if (!res.ok) {
        if (res.status === 404) router.push('/');
        return;
      }
      const json: LeagueWithPlayers = await res.json();
      setData(json);
      setLiveAuction(json.liveAuction ?? null);
      setActiveTemplateId(json.templateId);
    } catch {
      toast.error('Failed to load league');
    } finally {
      setLoading(false);
    }
  }, [id, router]);

  // The sidebar owns the league's settings now — a template swap, Make Public,
  // a reset or a player-access change all happen outside this component, so the
  // rail bumps a revision and this re-reads rather than showing a stale board.
  const leagueRevision = useLeagueRevision();
  // The revision the data on screen belongs to; null until the first load.
  const loadedRevision = useRef<number | null>(null);
  useEffect(() => {
    if (loadedRevision.current === leagueRevision) return;
    const mounting = loadedRevision.current === null;
    loadedRevision.current = leagueRevision;
    // The page's own server render is already on screen — nothing to reload.
    if (mounting && initialData && !serverDataShown) {
      serverDataShown = true;
      return;
    }
    fetchLeague();
    // A remount may be a router-cache restore, whose profile is as old as its
    // league — so reload that too, once.
    if (mounting) {
      fetch('/api/profile')
        .then((r) => (r.ok ? r.json() : null))
        // An error body is an object too, and only a real profile carries a
        // userId — taking `{ error }` for one offers Join with nothing to prefill.
        .then((d) => { if (d?.userId) setProfile(d); })
        .catch(() => { });
    }
  }, [fetchLeague, leagueRevision, initialData]);

  // An auction can start — or finish — while this page sits open, so re-check
  // the live summary on a timer. It's a single row read, unlike the full league
  // payload this page otherwise loads once.
  useEffect(() => {
    const iv = setInterval(() => {
      fetch(`/api/leagues/${id}/auction/live/summary`)
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => setLiveAuction(d?.live ?? null))
        .catch(() => { /* keep the last known state */ });
    }, 30_000);
    return () => clearInterval(iv);
  }, [id]);

  // Server-computed from the requester's userId, so it's consistent across devices
  const hasJoined = data?.hasJoined ?? false;

  async function handleJoin() {
    if (!profile) return;
    // A card needs a photo (the players POST enforces it). Their profile has
    // none to copy, so send them to the form, where they can add one.
    if (!profile.photo) {
      toast.error('A photo is required to join. Add your photo to continue.');
      router.push(`/leagues/${id}/players/new?self=1`);
      return;
    }
    setJoining(true);
    const creatorToken = generateToken();
    try {
      const send = (confirmDuplicate: boolean) => fetch(`/api/leagues/${id}/players`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          confirmDuplicate,
          name: profile.name,
          photo: profile.photo,
          battingType: profile.battingType,
          bowlingType: profile.bowlingType,
          role: profile.role,
          isWicketKeeper: profile.isWicketKeeper,
          contactNumber: profile.contactNumber ?? null,
          creatorToken,
        }),
      });
      let res = await send(false);
      if (res.status === 409) {
        // Held back as a likely duplicate — often an organizer already added
        // this person by hand. Let them decide rather than failing the join.
        const held = await res.json().catch(() => ({}));
        if (!held.duplicate) throw new Error(held.error ?? 'Failed to join');
        if (!window.confirm(`${held.error}\n\nIf that is you, you are already registered and don't need to join again. Join anyway?`)) return;
        res = await send(true);
      }
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error ?? 'Failed to join');
      }
      const player = await res.json();
      localStorage.setItem(`creator_player_${player.id}`, creatorToken);
      toast.success('You joined the league!');
      fetchLeague();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setJoining(false);
    }
  }

  // ── Share & Export menu ────────────────────────────────────────────────────
  const [shareOpen, setShareOpen] = useState(false);
  const [teamExporting, setTeamExporting] = useState<'roster' | 'posters' | null>(null);
  const [posterPreviewOpen, setPosterPreviewOpen] = useState(false);
  const shareRef = useRef<HTMLDivElement>(null);

  async function handleTeamExport(kind: 'roster' | 'posters') {
    if (!data || teamExporting) return;
    setTeamExporting(kind);
    try {
      if (kind === 'roster') {
        await downloadTeamwiseRoster(data, data.teams, data.players);
        toast.success('Team-wise roster downloaded');
      } else {
        await downloadSquadPosters(data, data.teams, data.players, data.officials ?? []);
        toast.success('Squad posters downloaded');
      }
      setShareOpen(false);
    } catch {
      toast.error('Export failed — please try again');
    } finally {
      setTeamExporting(null);
    }
  }

  useEffect(() => {
    if (!shareOpen) return;
    function onPointerDown(e: MouseEvent) {
      if (shareRef.current && !shareRef.current.contains(e.target as Node)) setShareOpen(false);
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') setShareOpen(false);
    }
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [shareOpen]);

  // ── Scroll buttons ─────────────────────────────────────────────────────────
  const [showScrollBottom, setShowScrollBottom] = useState(false);
  const [showScrollTop, setShowScrollTop] = useState(false);
  // On desktop the page scrolls inside the league chrome's inset panel, not
  // the window — so measure and move whichever one is scrolling right now.
  const getScroller = useLeagueScroller();

  useEffect(() => {
    function onScroll() {
      const el = getScroller();
      const distFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
      setShowScrollBottom(distFromBottom > 200);
      setShowScrollTop(el.scrollTop > 200);
    }
    // Capture on the document hears the window's scroll and the panel's alike;
    // an element's `scroll` event doesn't bubble. Resize, because crossing the
    // `lg` breakpoint swaps which of the two is doing the scrolling.
    const opts = { capture: true, passive: true } as const;
    document.addEventListener('scroll', onScroll, opts);
    window.addEventListener('resize', onScroll, { passive: true });
    onScroll();
    return () => {
      document.removeEventListener('scroll', onScroll, opts);
      window.removeEventListener('resize', onScroll);
    };
  }, [getScroller]);

  // ── Search ─────────────────────────────────────────────────────────────────
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');

  useEffect(() => {
    // A transition, so a keystroke landing while the grid re-filters is
    // handled first rather than queued behind the whole roster's render.
    const t = setTimeout(() => startTransition(() => setDebouncedQuery(searchQuery.trim())), 300);
    return () => clearTimeout(t);
  }, [searchQuery]);

  // ── Player helpers ─────────────────────────────────────────────────────────
  // Stable identities, so the memoised grid below only re-renders when the
  // roster, the filter or the viewer's rights actually change.
  const handleDeletePlayer = useCallback(async (playerId: string) => {
    if (!confirm('Delete this player card?')) return;
    try {
      // Proves card ownership to the API when the deleter isn't the league creator
      const token = localStorage.getItem(`creator_player_${playerId}`);
      const qs = token ? `?creatorToken=${encodeURIComponent(token)}` : '';
      const res = await fetch(`/api/leagues/${id}/players/${playerId}${qs}`, { method: 'DELETE' });
      if (!res.ok) {
        // The league may have card deletion switched off — say which it is
        const body = await res.json().catch(() => null);
        throw new Error(body?.error || 'Failed to delete player card');
      }
      toast.success('Player card deleted');
      fetchLeague();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to delete player card');
    }
  }, [id, fetchLeague]);

  const handleEditPlayer = useCallback(
    (playerId: string) => router.push(`/leagues/${id}/players/${playerId}/edit`),
    [id, router],
  );

  // Card tokens live in localStorage, which the server render can't see, so
  // ownership is only known after hydration, in an effect. Most viewers hold
  // no token here, and for them this stays '' — the grid's props don't change
  // and it isn't rendered a second time.
  const roster = data?.players;
  const [ownedCardIds, setOwnedCardIds] = useState('');
  useEffect(() => {
    if (!roster) return;
    let cancelled = false;
    ownedCardIdsOf(roster).then((ids) => { if (!cancelled) setOwnedCardIds(ids); });
    return () => { cancelled = true; };
  }, [roster]);

  const filteredPlayers = useMemo(() => {
    // Newest registration first, like a phone's photo gallery. The roster
    // arrives oldest first; only the grid flips it, so exports keep that order.
    const players = [...(data?.players ?? [])].reverse();
    const q = debouncedQuery.toLowerCase();
    if (!q) return players;
    return players.filter(p =>
      p.name.toLowerCase().includes(q) ||
      p.role.toLowerCase().includes(q) ||
      p.battingType.toLowerCase().includes(q) ||
      p.bowlingType.toLowerCase().includes(q)
    );
  }, [data?.players, debouncedQuery]);

  // ── Share ──────────────────────────────────────────────────────────────────
  function copyLink(url: string, label: string) {
    copyToClipboard(url).then((ok) => ok ? toast.success(`${label} copied!`) : toast.error('Could not copy to clipboard'));
  }

  async function handleDownloadRoster() {
    if (!data || data.players.length === 0) return;
    const { jsPDF } = await import('jspdf');
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const pageW = 210;
    const margin = 20;
    let y = margin;

    const accent = [34, 197, 94] as const;
    doc.setFillColor(...accent);
    doc.rect(0, 0, pageW, 36, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(18);
    doc.text(data.name, margin, 16);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.text(`Conducted by: ${data.conductedBy}`, margin, 24);
    doc.text(`${data.players.length} player${data.players.length !== 1 ? 's' : ''} · Generated ${new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}`, margin, 31);
    y = 48;

    doc.setTextColor(120, 120, 120);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.text('#', margin, y);
    doc.text('NAME', margin + 10, y);
    doc.text('ROLE', margin + 90, y);
    doc.text('BATTING', margin + 130, y);
    y += 2;
    doc.setDrawColor(220, 220, 220);
    doc.line(margin, y, pageW - margin, y);
    y += 6;

    data.players.forEach((player, i) => {
      if (y > 272) {
        doc.addPage();
        y = margin;
        doc.setTextColor(120, 120, 120);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.5);
        doc.text('#', margin, y);
        doc.text('NAME', margin + 10, y);
        doc.text('ROLE', margin + 90, y);
        doc.text('BATTING', margin + 130, y);
        y += 2;
        doc.setDrawColor(220, 220, 220);
        doc.line(margin, y, pageW - margin, y);
        y += 6;
      }
      doc.setTextColor(160, 160, 160);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.text(String(i + 1), margin, y);
      doc.setTextColor(20, 20, 20);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.text(player.name, margin + 10, y);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(50, 50, 50);
      doc.text(player.role, margin + 90, y);
      doc.text(player.battingType === 'Right-Hand Bat' ? 'RHB' : 'LHB', margin + 130, y);
      if (player.isWicketKeeper) {
        doc.setTextColor(...accent);
        doc.setFontSize(7);
        doc.text('WK', margin + 148, y);
      }
      y += 5;
      if (player.bowlingType !== 'N/A') {
        doc.setTextColor(140, 140, 140);
        doc.setFont('helvetica', 'italic');
        doc.setFontSize(7.5);
        doc.text(player.bowlingType, margin + 10, y);
        y += 4;
      }
      doc.setDrawColor(240, 240, 240);
      doc.line(margin, y, pageW - margin, y);
      y += 4;
    });

    const pageCount = doc.getNumberOfPages();
    for (let p = 1; p <= pageCount; p++) {
      doc.setPage(p);
      doc.setTextColor(180, 180, 180);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7);
      doc.text(`Page ${p} of ${pageCount}`, pageW - margin, 290, { align: 'right' });
    }
    doc.save(`${data.name.replace(/[^a-z0-9]/gi, '_').toLowerCase()}_roster.pdf`);
  }

  async function handleToggleRegistration() {
    if (!data) return;
    setTogglingRegistration(true);
    const next = !(data.registrationClosed ?? false);
    try {
      const res = await fetch(`/api/leagues/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ registrationClosed: next }),
      });
      if (!res.ok) throw new Error();
      setData(prev => prev ? { ...prev, registrationClosed: next } : prev);
      toast.success(next ? 'Registration closed — new players can no longer join' : 'Registration reopened');
    } catch { toast.error('Failed to update registration'); }
    finally { setTogglingRegistration(false); }
  }

  // ── Squad poster ───────────────────────────────────────────────────────────
  async function handleSquadPoster() {
    if (!data || data.players.length === 0) return;
    const { jsPDF } = await import('jspdf');
    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    const pageW = 297, pageH = 210, margin = 12;
    const cols = 4, rows = Math.ceil(data.players.length / cols);
    const cellW = (pageW - margin * 2) / cols;
    const cellH = Math.min(40, (pageH - margin * 2 - 24) / rows);

    // Header
    const accent = [34, 197, 94] as const;
    doc.setFillColor(...accent);
    doc.rect(0, 0, pageW, 18, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.text(data.name, margin, 12);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.text(`${data.players.length} players · ${data.conductedBy}`, pageW - margin, 12, { align: 'right' });

    // Player grid
    data.players.forEach((player, i) => {
      const col = i % cols, row = Math.floor(i / cols);
      const x = margin + col * cellW, y = 22 + row * cellH;
      // Cell bg
      doc.setFillColor(248, 250, 248);
      doc.roundedRect(x + 1, y + 1, cellW - 2, cellH - 2, 2, 2, 'F');
      // Name
      doc.setTextColor(15, 23, 42);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.text(player.name, x + 4, y + 8);
      // Role
      doc.setFillColor(...accent);
      doc.setTextColor(...accent);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7);
      doc.text(player.role, x + 4, y + 14);
      // Details
      doc.setTextColor(100, 116, 139);
      doc.setFontSize(6.5);
      doc.text(player.battingType === 'Right-Hand Bat' ? 'RHB' : 'LHB', x + 4, y + 19);
      if (player.bowlingType !== 'N/A') doc.text(player.bowlingType, x + 4, y + 23);
      if (player.isWicketKeeper) { doc.setTextColor(...accent); doc.text('WK', x + cellW - 10, y + 19); }
      // Stats if present
      if (player.statsRuns != null || player.statsWickets != null) {
        doc.setTextColor(71, 85, 105);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7);
        const parts: string[] = [];
        if (player.statsRuns != null) parts.push(`${player.statsRuns}R`);
        if (player.statsWickets != null) parts.push(`${player.statsWickets}W`);
        doc.text(parts.join(' · '), x + 4, y + cellH - 5);
      }
      // Number
      doc.setTextColor(200, 210, 200);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(22);
      doc.text(String(i + 1), x + cellW - 8, y + cellH - 4);
    });

    doc.save(`${data.name.replace(/[^a-z0-9]/gi, '_').toLowerCase()}_squad_poster.pdf`);
    toast.success('Squad poster downloaded!');
  }

  // ── Render ─────────────────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-10">
        <div className="h-8 w-64 bg-muted rounded-lg mb-2 shimmer" />
        <div className="h-4 w-40 bg-muted rounded-lg mb-8 shimmer" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-72 rounded-2xl bg-muted shimmer" />
          ))}
        </div>
      </div>
    );
  }

  if (!data) return null;

  const registrationClosed = data.registrationClosed ?? false;
  // The organizer has closed the roster and this viewer isn't one — `players`
  // carries only their own card plus the icons. `registeredPlayers` is still
  // the true signup count, so the capacity meter below stays honest.
  const rosterHidden = data.rosterHidden ?? false;
  const registeredPlayers = data.registeredPlayers ?? data.players.length;
  // Organizers have released participation certificates to this league's players
  const certificatesReleased = !!data.certificatesReleasedAt;
  // Creator or co-organizer — either can manage this league
  const canManage = data.canManage;
  // Non-organizers can only join via a register link while registration is open
  const canJoin = isOpen && !registrationClosed;
  // One-click Join copies the profile straight into a card, which can't satisfy
  // a league that asks for documents: an entry-fee receipt is per-card and never
  // on file, and an ID the player hasn't uploaded yet isn't either. Both would
  // just bounce off the players POST with a toast and no way forward, so those
  // joiners go through the registration form, which collects what's missing.
  const joinNeedsForm =
    (data.paymentProofRequired ?? false) ||
    ((data.idProofRequired ?? false) && !profile?.idProofUrl);
  // `self=1` tells the form this is the viewer registering *themselves*, so it
  // prefills from their profile. Organizers play in their own leagues too, and
  // the form otherwise reads "can manage" as "adding someone else's card" and
  // opens blank.
  const selfRegisterUrl = `/leagues/${id}/players/new?self=1`;
  const showAddCard = canManage || canJoin;
  // Auction has results to clear when a non-icon player is on a team or marked unsold
  const hasAuctionData = data.players.some(p => (p.teamId && !p.isIcon) || p.isUnsold);
  // The auction is complete once every player is resolved (sold/icon or unsold) and real results exist
  const allResolved = data.players.length > 0 && data.players.every(p => p.teamId || p.isUnsold);
  // A trimmed roster can look "all resolved" off a single card, so the
  // completed-auction banner is only offered to viewers seeing everyone
  const auctionCompleted = !rosterHidden && data.teams.length > 0 && hasAuctionData && allResolved;
  // Every team at its maximum: no one can buy, even if some cards were never
  // put up. `maxPlayers` is the effective league-wide limit `getTeams` maps.
  const squadsFull = !rosterHidden && data.teams.length > 0 && data.teams.every(
    (t) => data.players.filter((p) => p.teamId === t.id).length >= t.maxPlayers,
  );
  // Either way the auction is over, so joining and starting one are offered no
  // more. A live broadcast still gets its Resume button, so a running auction
  // is never stranded.
  const auctionOver = auctionCompleted || squadsFull;
  // Hide the card grid behind the "completed" banner until the viewer asks to see it
  const playersHidden = auctionCompleted && !showPlayers;
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const fillPct = data.totalPlayers > 0
    ? Math.min(100, Math.round((registeredPlayers / data.totalPlayers) * 100))
    : 0;

  return (
    <div className="clay max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Header */}
      {/* relative z-10: lift the whole header (and its Share & Export dropdown)
          above the player-card grid. The cards' animate-rise-in leaves a
          persistent transform, so each card wrapper is its own stacking context;
          without this the dropdown would render beneath them. No higher: on
          phones it scrolls under `LeagueChrome`'s sticky bar (z-30), and a tie
          would paint this over it. */}
      <div className="relative z-10 mb-6 animate-rise-in">
        {/* The only route back into a running auction from inside the app —
            organizers get the console, everyone else the public watch screen. */}
        {liveAuction && (
          <LiveAuctionBanner leagueId={id} live={liveAuction} canManage={canManage} />
        )}

        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
          {/* Title + capacity */}
          <div className="min-w-0">
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-gradient-green">{data.name}</h1>
              <span className={`clay-pill inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold ${data.isPublic
                ? 'bg-green-500/10 text-green-600 dark:text-green-400'
                : 'bg-muted text-muted-foreground'
                }`}>
                {data.isPublic ? <Globe className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                {data.isPublic ? 'Public' : 'Private'}
              </span>
              {/* Registration flag. Organizers get it as a switch — the state and
                  the control in one tap target; everyone else only sees the flag
                  when they arrived via a register link (?open=true). */}
              {canManage ? (
                <button
                  role="switch"
                  aria-checked={!registrationClosed}
                  onClick={handleToggleRegistration}
                  disabled={togglingRegistration}
                  title={registrationClosed ? 'Reopen registration so players can join' : 'Close registration to stop new players joining'}
                  className={`clay-pill inline-flex items-center gap-2 h-7 pl-3 pr-1.5 rounded-full text-xs font-semibold transition-opacity disabled:opacity-60 ${registrationClosed
                    ? 'bg-muted text-muted-foreground'
                    : 'bg-blue-500/10 text-blue-600 dark:text-blue-400'
                    }`}
                >
                  {registrationClosed ? 'Registration closed' : 'Open for registration'}
                  <span className={`flex w-7 h-4 p-0.5 rounded-full transition-colors ${registrationClosed ? 'bg-foreground/20' : 'bg-blue-500'}`}>
                    <span className={`size-3 rounded-full bg-white shadow-sm transition-transform ${registrationClosed ? '' : 'translate-x-3'}`} />
                  </span>
                </button>
              ) : isOpen && (
                <span className={`clay-pill inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold ${registrationClosed
                  ? 'bg-muted text-muted-foreground'
                  : 'bg-blue-500/10 text-blue-600 dark:text-blue-400'
                  }`}>
                  {registrationClosed ? 'Registration closed' : 'Open for registration'}
                </span>
              )}
              {/* The viewer's own standing — a status, so it sits with the
                  league's flags rather than among the buttons */}
              {hasJoined && (
                <span className="clay-pill inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold bg-green-500/10 text-green-600 dark:text-green-400">
                  <Check className="w-3 h-3" />Joined
                </span>
              )}
            </div>
            <p className="text-muted-foreground mt-1 text-sm">Conducted by {data.conductedBy}</p>

            {/* Everyone helping run this league besides the creator */}
            {data.coOrganizers.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 mt-2">
                {data.coOrganizers.map((co) => (
                  <span key={co.userId} className="inline-flex items-center gap-1.5 pl-1 pr-2 py-0.5 rounded-full border border-violet-500/25 bg-violet-500/10 text-xs">
                    {co.photo ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={co.photo} alt="" className="w-4.5 h-4.5 rounded-full object-cover" />
                    ) : (
                      <span className="w-4.5 h-4.5 rounded-full bg-muted inline-flex items-center justify-center text-[9px] font-bold text-muted-foreground">
                        {(co.name || '?').slice(0, 1).toUpperCase()}
                      </span>
                    )}
                    <span className="font-medium text-foreground/80">{co.name || 'Organizer'}</span>
                    <span className="text-[9px] font-bold uppercase tracking-wide text-violet-600 dark:text-violet-400">Co-organizer</span>
                  </span>
                ))}
              </div>
            )}

            {!rosterHidden && (
              <div className="mt-3.5 sm:max-w-xs">
                <div className="flex items-center justify-between text-xs text-muted-foreground mb-1.5">
                  <span className="flex items-center gap-1.5">
                    <Users className="w-3 h-3" />
                    {registeredPlayers} of {data.totalPlayers} slots filled
                  </span>
                  <span className="font-semibold text-foreground tabular-nums">{fillPct}%</span>
                </div>
                <div className="progress-track">
                  <div className="progress-fill" style={{ width: `${fillPct}%` }} />
                </div>
              </div>)}
          </div>

          {/* Primary actions — on phones, stacked full-width and thumb-sized,
              so no label ever wraps inside a half-width button */}
          <div className="flex flex-wrap items-center gap-2.5 shrink-0 empty:hidden *:whitespace-nowrap max-sm:flex-col max-sm:items-stretch max-sm:*:h-12 max-sm:*:justify-center">
            {showAddCard && !auctionOver && (
              hasJoined ? null : profile ? (
                <button
                  onClick={joinNeedsForm ? () => router.push(selfRegisterUrl) : handleJoin}
                  disabled={joining}
                  title={joinNeedsForm ? 'This league asks for documents when you register' : undefined}
                  className="btn-premium inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {joining && <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />}
                  {joining ? 'Joining…' : 'Join League'}
                </button>
              ) : sessionStatus === 'unauthenticated' ? (
                <button
                  onClick={() => signIn('google', { callbackUrl: leagueRedirectUrl })}
                  className="btn-premium inline-flex items-center px-5 py-2.5 rounded-xl text-sm font-semibold"
                >
                  Sign in to Join
                </button>
              ) : sessionStatus === 'authenticated' ? (
                <button
                  onClick={() => router.push(`/profile?redirect=${encodeURIComponent(leagueRedirectUrl)}`)}
                  className="btn-premium inline-flex items-center px-5 py-2.5 rounded-xl text-sm font-semibold"
                >
                  Complete Profile to Join
                </button>
              ) : null
            )}
            {canManage && data.players.length > 0 && (!auctionOver || liveAuction) && (
              <button
                onClick={() => router.push(`/leagues/${id}/auction`)}
                // Same radius as `.clay .btn-premium`, its neighbour
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-[1.1rem] text-sm font-bold text-white bg-linear-to-br from-indigo-600 via-violet-600 to-indigo-600 hover:from-indigo-500 hover:via-violet-500 hover:to-indigo-500 transition-all duration-200 shadow-[0_0_24px_rgba(99,102,241,0.3)] hover:shadow-[0_0_36px_rgba(124,58,237,0.45)] hover:-translate-y-0.5 active:translate-y-0"
              >
                <Gavel className="w-4 h-4" />
                {liveAuction ? 'Resume Auction' : 'Start Auction'}
              </button>
            )}
          </div>
        </div>

        {/* Header actions. Navigation and every management control moved to
            the league sidebar (`LeagueChrome`), which carries them on all of
            this league's screens rather than only this one. What stays here is
            what needs the roster this page has already loaded — the exports —
            plus the join code, which belongs with the league's identity. */}
        <div className="flex flex-wrap items-center gap-2 mt-4 sm:mt-6">
          {data.isPublic && data.joinCode && (
            <button
              onClick={() => copyLink(`${origin}/leagues/discover`, 'Discover link')}
              className="toolbar-btn whitespace-nowrap"
              title="Join code — click to copy the discover page link"
            >
              Code
              {/* `.toolbar-btn` sets its own colour, so the accent goes inside */}
              <span className="font-mono tracking-widest text-green-600 dark:text-green-400">{data.joinCode}</span>
              <Copy className="w-3.5 h-3.5" />
            </button>
          )}

          {/* Share & Export menu */}
          {/* `static` on mobile is deliberate: it hands the menu's containing
              block to the `relative z-10` header wrapper, so the panel spans the
              header width instead of hanging off this button. The toolbar is
              `flex-wrap`, so the button's own x-position depends on how the
              pills happen to wrap — anchoring a fixed-width panel to it pushed
              the panel off the left edge of the viewport on phones. From `sm`
              up there's room, so it goes back to being button-anchored — by
              its *left* edge. The button opens the toolbar's row, so a
              right-anchored panel grows leftward past the header and gets
              clipped by the league chrome's inset scroller on desktop. */}
          {/* On phones it fills whatever the join code leaves of the row */}
          <div className="static sm:relative max-sm:flex-1" ref={shareRef}>
            <button onClick={() => setShareOpen((v) => !v)} className="toolbar-btn whitespace-nowrap max-sm:w-full max-sm:justify-center" aria-expanded={shareOpen} aria-haspopup="menu">
              <Share2 className="w-3.5 h-3.5" />
              Share & Export
              <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${shareOpen ? 'rotate-180' : ''}`} />
            </button>
            {shareOpen && (
              <div
                className="menu-panel absolute top-full mt-2 right-0 left-0 w-auto sm:right-auto sm:w-64 max-h-[70vh] overflow-y-auto p-1.5 z-50"
                role="menu"
              >
                <p className="px-3 pt-1.5 pb-1 text-[10px] font-bold uppercase tracking-widest text-muted-foreground/70">Share</p>
                {/* The public face of a public league — the one link fans need.
                    Always the canonical host, never this tab's origin. */}
                {data.isPublic && (
                  <button className="menu-item" onClick={() => { copyLink(tournamentUrl(data.slug), 'Tournament Hub link'); setShareOpen(false); }}>
                    <Globe className="w-3.5 h-3.5 text-muted-foreground" />Copy Tournament Hub Link
                  </button>
                )}
                <button className="menu-item" onClick={() => { copyLink(`${origin}/leagues/${id}`, 'View link'); setShareOpen(false); }}>
                  <Link2 className="w-3.5 h-3.5 text-muted-foreground" />Copy View Link
                </button>
                {/* Two ways in, for organizers to hand out: the join link opens
                    this page (players sign in and join from their profile), the
                    form link is the standalone no-account form at /register. */}
                {canManage && (
                  <>
                    <button className="menu-item" onClick={() => { copyLink(`${origin}/leagues/${id}?open=true`, 'Join link'); setShareOpen(false); }}>
                      <Copy className="w-3.5 h-3.5 text-muted-foreground" />Copy Join Link
                    </button>
                    <button className="menu-item" onClick={() => { copyLink(`${origin}/leagues/${id}/register`, 'No-login form link'); setShareOpen(false); }}>
                      <Copy className="w-3.5 h-3.5 text-muted-foreground" />Copy No-Login Form Link
                    </button>
                  </>
                )}
                {data.players.length > 0 && (
                  <>
                    <div className="my-1.5 h-px bg-border/70" />
                    <p className="px-3 pb-1 text-[10px] font-bold uppercase tracking-widest text-muted-foreground/70">Export</p>
                    <button className="menu-item" onClick={() => { handleDownloadRoster(); setShareOpen(false); }}>
                      <FileText className="w-3.5 h-3.5 text-muted-foreground" />Roster PDF
                    </button>
                    {canManage && (
                      <>
                        <button className="menu-item" onClick={() => { handleSquadPoster(); setShareOpen(false); }}>
                          <ImageDown className="w-3.5 h-3.5 text-muted-foreground" />Squad Poster
                        </button>
                        <DownloadPDFButton
                          players={data.players}
                          leagueName={data.name}
                          conductedBy={data.conductedBy}
                          templateId={activeTemplateId}
                          cardStyle={data.cardStyle}
                          logoUrl={data.logoUrl}
                          className="menu-item"
                        />
                      </>
                    )}
                    {canManage && data.teams.length > 0 && (
                      <>
                        <div className="my-1.5 h-px bg-border/70" />
                        <p className="px-3 pb-1 text-[10px] font-bold uppercase tracking-widest text-muted-foreground/70">Teams</p>
                        <button className="menu-item" disabled={!!teamExporting} onClick={() => { setPosterPreviewOpen(true); setShareOpen(false); }}>
                          <Eye className="w-3.5 h-3.5 text-muted-foreground" />Preview Squad Posters
                        </button>
                        <button className="menu-item" disabled={!!teamExporting} onClick={() => handleTeamExport('roster')}>
                          {teamExporting === 'roster'
                            ? <span className="w-3.5 h-3.5 border-2 border-current/30 border-t-current rounded-full animate-spin" />
                            : <UsersRound className="w-3.5 h-3.5 text-muted-foreground" />}
                          Team-wise Roster PDF
                        </button>
                        <button className="menu-item" disabled={!!teamExporting} onClick={() => handleTeamExport('posters')}>
                          {teamExporting === 'posters'
                            ? <span className="w-3.5 h-3.5 border-2 border-current/30 border-t-current rounded-full animate-spin" />
                            : <Images className="w-3.5 h-3.5 text-muted-foreground" />}
                          Squad Posters (photos)
                        </button>
                      </>
                    )}
                  </>
                )}
              </div>
            )}
          </div>

        </div>
      </div>

      <Separator className="mb-6" />

      {/* Latest awards — renders nothing until there is one */}
      <RecentAwards leagueId={id} awards={data.recentAwards} total={data.awardCount} />

      {/* Search */}
      {data.players.length > 0 && !playersHidden && (
        <div className="mb-6 flex items-center gap-3">
          <div className="relative flex-1 max-w-3xl mx-auto">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search players…"
              className="w-full h-10 pl-9 pr-9 rounded-xl border border-border bg-card text-sm text-foreground placeholder:text-muted-foreground/60 focus:outline-none transition-colors"
            />
            {searchQuery && (
              <button onClick={() => setSearchQuery('')} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground" aria-label="Clear search">
                <X size={14} />
              </button>
            )}
          </div>
          {debouncedQuery && (
            <span className="text-sm text-muted-foreground shrink-0">
              {filteredPlayers.length} of {data.players.length}
            </span>
          )}
        </div>
      )}

      {/* Player grid */}
      {registeredPlayers === 0 ? (
        <div className="flex flex-col items-center justify-center py-24 gap-5 animate-rise-in">
          <div className="relative">
            <div className="absolute inset-0 bg-green-400/15 rounded-full blur-3xl scale-[2.5]" aria-hidden="true" />
            <span className="relative text-6xl animate-float select-none">🏏</span>
          </div>
          <div className="text-center space-y-1.5">
            <h2 className="text-lg font-bold">No player cards yet</h2>
            <p className="text-muted-foreground text-sm text-center max-w-xs leading-relaxed">
              {canManage
                ? 'Add players yourself, or share the register link so they can join on their own.'
                : showAddCard
                  ? 'Be the first to add your cricket player card to this league!'
                  : 'The creator has not opened this league for registration yet.'}
            </p>
          </div>
          {canManage && (
            <button
              onClick={() => router.push(`/leagues/${id}/players/new`)}
              className="btn-premium inline-flex items-center gap-2 px-6 py-2.5 rounded-xl text-sm font-semibold"
            >
              <UserPlus className="w-4 h-4" />
              Add Player
            </button>
          )}
          {showAddCard && (
            hasJoined ? (
              <span className="inline-flex items-center px-4 py-2 rounded-lg text-sm font-semibold bg-green-500/10 text-green-600 dark:text-green-400 border border-green-500/20">
                Joined ✓
              </span>
            ) : profile ? (
              <button
                onClick={joinNeedsForm ? () => router.push(selfRegisterUrl) : handleJoin}
                disabled={joining}
                title={joinNeedsForm ? 'This league asks for documents when you register' : undefined}
                className="btn-premium inline-flex items-center px-6 py-2.5 rounded-xl text-sm font-semibold disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {joining ? 'Joining…' : 'Join League'}
              </button>
            ) : sessionStatus === 'unauthenticated' ? (
              <button
                onClick={() => signIn('google', { callbackUrl: leagueRedirectUrl })}
                className="btn-premium inline-flex items-center px-6 py-2.5 rounded-xl text-sm font-semibold"
              >
                Sign in to Join
              </button>
            ) : sessionStatus === 'authenticated' ? (
              <button
                onClick={() => router.push(`/profile?redirect=${encodeURIComponent(leagueRedirectUrl)}`)}
                className="btn-premium inline-flex items-center px-6 py-2.5 rounded-xl text-sm font-semibold"
              >
                Complete Profile to Join
              </button>
            ) : null
          )}
        </div>
      ) : rosterHidden && data.players.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 gap-5 animate-rise-in text-center">
          <EyeOff className="w-10 h-10 text-muted-foreground/40" />
          <div className="space-y-1.5">
            <h2 className="text-lg font-bold">The player list is hidden</h2>
            <p className="text-muted-foreground text-sm max-w-sm leading-relaxed mx-auto">
              {registeredPlayers} player{registeredPlayers === 1 ? ' has' : 's have'} registered, but the
              organizers have chosen not to show the roster. Your own card appears here once you join.
            </p>
          </div>
        </div>
      ) : playersHidden ? (
        <div className="flex flex-col items-center justify-center py-0 gap-4 animate-rise-in text-center">
          <div className="relative">
            <div className="absolute inset-0 bg-amber-400/15 rounded-full blur-3xl scale-[2.5]" aria-hidden="true" />
            <span className="relative text-6xl select-none">🏆</span>
          </div>
          <div className="space-y-1.5">
            <h2 className="text-xl sm:text-2xl font-black text-gradient-gold">Auction Completed</h2>
            <p className="text-muted-foreground text-sm max-w-sm leading-relaxed mx-auto">
              All {data.players.length} players have been auctioned. Browse the final squads, or view the player cards below.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <button onClick={() => router.push(`/leagues/${id}/wrapped`)} className="toolbar-btn text-amber-600 dark:text-amber-400">
              <Sparkles className="w-3.5 h-3.5" />Auction Wrapped
            </button>
            {(canManage || data.isPublic) && (
              <>
                <button onClick={() => router.push(`/leagues/${id}/teams`)} className="toolbar-btn">
                  <Users className="w-3.5 h-3.5" />View Squads
                </button>
                <button onClick={() => router.push(`/leagues/${id}/leaderboard`)} className="toolbar-btn">
                  <Trophy className="w-3.5 h-3.5" />Leaderboard
                </button>
              </>
            )}
          </div>
          <button
            // Mounting a whole roster of cards takes a while on a phone; as a
            // transition the click paints its response first instead of freezing.
            onClick={() => startTransition(() => setShowPlayers(true))}
            className="btn-premium inline-flex items-center gap-2 px-6 py-2.5 rounded-xl text-sm font-semibold"
          >
            <Images className="w-4 h-4" />View Player Cards
          </button>
        </div>
      ) : filteredPlayers.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 gap-3 animate-fade-in-up">
          <Search size={36} className="text-muted-foreground/30" />
          <p className="text-muted-foreground text-sm">No players match &ldquo;{debouncedQuery}&rdquo;</p>
          <button onClick={() => setSearchQuery('')} className="text-sm text-primary hover:underline underline-offset-2 transition-colors">Clear search</button>
        </div>
      ) : (
        <>
          {auctionCompleted && (
            <div className="flex justify-center mb-6 animate-rise-in">
              <button onClick={() => startTransition(() => setShowPlayers(false))} className="toolbar-btn">
                <ArrowUp className="w-3.5 h-3.5" />Hide Player Cards
              </button>
            </div>
          )}
          {rosterHidden && (
            <p className="flex items-start gap-2 max-w-2xl mx-auto mb-6 text-xs text-muted-foreground bg-muted/50 border border-border rounded-xl px-3.5 py-2.5 animate-rise-in">
              <EyeOff className="w-3.5 h-3.5 mt-0.5 shrink-0" />
              <span>
                The organizers have hidden this league&apos;s roster. You can see your own card and
                the icon players have chosen for their team, but the full list of players is not visible.
              </span>
            </p>
          )}
          <PlayerGrid
            players={filteredPlayers}
            templateId={activeTemplateId}
            cardStyle={data.cardStyle}
            leagueName={data.name}
            conductedBy={data.conductedBy}
            logoUrl={data.logoUrl}
            canManage={canManage}
            playersCanDeleteCards={data.playersCanDeleteCards ?? true}
            ownedCardIds={ownedCardIds}
            onOpen={setViewPlayer}
            onEdit={handleEditPlayer}
            onDelete={handleDeletePlayer}
          />
        </>
      )}

      {posterPreviewOpen && (
        <SquadPosterDialog
          league={data}
          teams={data.teams}
          players={data.players}
          officials={data.officials}
          onClose={() => setPosterPreviewOpen(false)}
        />
      )}

      {/* Full player view */}
      <Dialog open={!!viewPlayer} onOpenChange={(open) => { if (!open) setViewPlayer(null); }}>
        <DialogContent className="sm:max-w-2xl p-0 max-h-[92vh] overflow-y-auto bg-transparent ring-0 shadow-none">
          <DialogTitle className="sr-only">{viewPlayer?.name ?? 'Player'} details</DialogTitle>
          {viewPlayer && (() => {
            // Organizers only, and only once certificates are released
            const canDownloadCertificate = canManage && certificatesReleased;
            const team = viewPlayer.teamId ? data.teams.find((t) => t.id === viewPlayer.teamId) : null;
            const teamMeta = team
              ? { name: team.name, colorHex: team.colorHex }
              : viewPlayer.iconOfTeam
                ? { name: viewPlayer.iconOfTeam.name, colorHex: viewPlayer.iconOfTeam.colorHex }
                : null;
            const ownsCard = ownedCardIds.split(',').includes(viewPlayer.id);
            const { canEdit, canDelete } = cardRights(ownsCard, canManage, data.playersCanDeleteCards ?? true);
            return (
              <>
                <PlayerFullView
                  player={viewPlayer}
                  team={teamMeta}
                  leagueName={data.name}
                  conductedBy={data.conductedBy}
                  // Organizers can hand a player their certificate directly —
                  // useful when someone can't get to it from their own profile
                  // (no account on the card, lost the link, wants it printed).
                  actionsLabel={canDownloadCertificate ? 'Certificate' : undefined}
                  actions={canDownloadCertificate ? (
                    <CertificateDownloadButtons
                      leagueId={id}
                      playerId={viewPlayer.id}
                      leagueName={data.name}
                      playerName={viewPlayer.name}
                    />
                  ) : undefined}
                />
                {/* The phone gallery is plain photos with no card to carry
                    Edit/Delete, so they're offered here instead */}
                {(canEdit || canDelete) && (
                  <div className="flex gap-2 rounded-2xl border border-border bg-card p-3 sm:hidden">
                    {canEdit && (
                      <Button variant="outline" className="flex-1" onClick={() => handleEditPlayer(viewPlayer.id)}>
                        <Pencil />Edit
                      </Button>
                    )}
                    {canDelete && (
                      <Button variant="destructive" className="flex-1" onClick={() => { setViewPlayer(null); handleDeletePlayer(viewPlayer.id); }}>
                        <Trash2 />Delete
                      </Button>
                    )}
                  </div>
                )}
              </>
            );
          })()}
        </DialogContent>
      </Dialog>

      {/* Scroll buttons */}
      {(showScrollTop || showScrollBottom) && (
        <div className="fixed bottom-8 left-1/2 -translate-x-1/2 z-50 flex flex-col gap-2 animate-scale-in">
          {showScrollTop && (
            <button
              onClick={() => getScroller().scrollTo({ top: 0, behavior: 'smooth' })}
              className="flex items-center justify-center w-11 h-11 rounded-full bg-background/90 backdrop-blur border border-border/70 shadow-xl text-muted-foreground hover:text-foreground hover:bg-background hover:shadow-2xl hover:-translate-y-0.5 transition-all duration-200"
              aria-label="Scroll to top"
            >
              <ArrowUp size={18} />
            </button>
          )}
          {showScrollBottom && (
            <button
              onClick={() => {
                const el = getScroller();
                el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
              }}
              className="flex items-center justify-center w-11 h-11 rounded-full bg-background/90 backdrop-blur border border-border/70 shadow-xl text-muted-foreground hover:text-foreground hover:bg-background hover:shadow-2xl hover:-translate-y-0.5 transition-all duration-200"
              aria-label="Scroll to bottom"
            >
              <ArrowDown size={18} />
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * The interactive league workspace: registration, squads, template picker,
 * sharing, auction entry points and every organizer control.
 *
 * Rendered by `page.tsx` for signed-in visitors, and for anyone holding the
 * link to a private league. Logged-out visitors to a *public* league get the
 * server-rendered `PublicLeagueView` instead, so that content is crawlable —
 * see the routing note in `page.tsx`.
 *
 * `page.tsx` hands over the league already loaded, so the first render is the
 * finished page rather than a skeleton. This component still owns every reload
 * after that: sidebar changes, joins, deletes, and remounts from the router
 * cache. With `initialData` null it loads the league itself, as it always did.
 */
export default function LeagueWorkspace(props: WorkspaceProps) {
  return (
    <Suspense fallback={<div className="max-w-7xl mx-auto px-4 py-10 text-muted-foreground animate-pulse">Loading…</div>}>
      <LeaguePageInner {...props} />
    </Suspense>
  );
}
