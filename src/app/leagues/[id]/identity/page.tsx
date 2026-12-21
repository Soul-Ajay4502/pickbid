'use client';

// The league's document register — organizers only.
//
// Two documents per player, from two different places: the identity proof lives
// on the player's *account* (uploaded once on their profile, reused by every
// league they join), the entry-fee receipt lives on the *card* (paid to this
// league, and to no other). This is the one screen in the app that shows
// either, which is exactly why they never have to appear anywhere else: not on
// the player card, not on a poster, not in a squad PDF. The API is gated on
// `requireLeagueManager`; a 403 here means "you don't run this league", which
// is worth its own message rather than a redirect.

import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import {
  ArrowLeft, FileText, Lock, Search,
  Maximize2, Minimize2, ExternalLink,
  ArrowUpDown, BadgeCheck, Circle, Download, ChevronDown, Loader2,
  UsersRound, MessageCircle, Copy, Check, PhoneOff, type LucideIcon,
} from 'lucide-react';
import { toast } from 'sonner';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { displayBroadcast } from '@/components/broadcast/font';
import '@/components/broadcast/broadcast.css';
import { downloadPaymentListPdf, downloadTeamPaymentPdf, partitionByPayment } from '@/lib/paymentPdf';
import type { LeagueDocumentsResponse, PlayerDocuments } from '@/lib/types';
import { buildReminderMessage, cloudinaryImage, copyToClipboard, whatsappChatLink, type ReminderNeeds } from '@/lib/utils';

type DocKind = 'id' | 'payment';

/**
 * How the register is ordered. Registration order is the default because it's
 * the one the organizer watched happen; the two payment orders exist so the
 * names still owing bubble to the top of a long list.
 */
type SortKey = 'added' | 'name' | 'unpaid' | 'paid';

const SORT_LABELS: Record<SortKey, string> = {
  added: 'Registration order',
  name: 'Name (A–Z)',
  unpaid: 'Unpaid first',
  paid: 'Paid first',
};

/**
 * The register's filter chips — the questions an organizer actually asks of
 * it. "Missing documents" follows the league's own rules (see `needsOf`), and
 * "Settled" is everyone with nothing left to chase.
 */
type FilterKey = 'all' | 'owes' | 'check' | 'docs' | 'settled';

const FILTER_LABELS: Record<FilterKey, string> = {
  all: 'All',
  owes: 'Owes fee',
  check: 'Receipt to check',
  docs: 'Missing documents',
  settled: 'Settled',
};

/**
 * One entry in the Download menu. `build` closes over the register, so the menu
 * can list every PDF the same way whatever arguments each builder takes.
 */
interface DownloadOption {
  key: string;
  label: string;
  hint: string;
  /** How many names the PDF will carry, shown beside the label. */
  count: number;
  icon: LucideIcon;
  /** Tailwind colour classes for the icon. */
  tone: string;
  build: () => Promise<void>;
}

/** What's open in the viewer — which player, and which of their two documents. */
interface Viewing {
  player: PlayerDocuments;
  kind: DocKind;
}

/** Which flagged players the reminder dialog lists. */
type RemindFilter = 'all' | 'fee' | 'documents';

const REMIND_FILTERS: { key: RemindFilter; label: string }[] = [
  { key: 'all', label: 'Everyone flagged' },
  { key: 'fee', label: 'Fee unpaid' },
  { key: 'documents', label: 'Documents missing' },
];

/** "entry fee · receipt · ID" — what a reminder to this player is about. */
function needsLabel(needs: ReminderNeeds): string {
  return [needs.fee && 'entry fee', needs.receipt && 'payment receipt', needs.idProof && 'identity proof'].filter(Boolean).join(' · ');
}

function initials(name: string): string {
  return name.split(/\s+/).filter(Boolean).map((w) => w[0]).slice(0, 2).join('').toUpperCase() || '?';
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

/**
 * Cloudinary thumbnail. Player photos are cropped to a square; documents are
 * *fitted* — a full-page ID centre-cropped shows nothing but its blank middle.
 */
function thumb(url: string, mode: 'fill' | 'fit' = 'fill'): string {
  return cloudinaryImage(url, { w: 200, h: 200, mode });
}

function docLabel(kind: DocKind, player: PlayerDocuments): string {
  return kind === 'id' ? (player.idProofType ?? 'ID document') : 'Payment receipt';
}

type ChipTone = 'ok' | 'missing' | 'none';

const CHIP_TONES: Record<ChipTone, string> = {
  ok: 'border-green-500/35 bg-green-500/10 text-green-700 dark:text-green-400 hover:bg-green-500/15',
  missing: 'border-dashed border-amber-500/50 bg-amber-500/5 text-amber-700 dark:text-amber-400',
  none: 'border-dashed border-border text-muted-foreground',
};

/**
 * One document's status. A document on file is a button that opens the
 * viewer. A gap goes amber only when this league actually *requires* the
 * document: a blank in a league that never asked for one isn't a gap the
 * organizer needs to chase.
 */
function DocChip({
  tone, label, title, onView,
}: {
  tone: ChipTone;
  label: string;
  title: string;
  onView?: () => void;
}) {
  const className = `inline-flex h-8 max-w-full items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-colors ${CHIP_TONES[tone]}`;
  if (!onView) return <span className={className} title={title}><span className="truncate">{label}</span></span>;
  return (
    <button type="button" onClick={onView} className={`${className} cursor-pointer`} title={title}>
      <Check className="w-3.5 h-3.5 shrink-0" /><span className="truncate">{label}</span>
    </button>
  );
}

/**
 * The organizer's own tick that this player's fee arrived — the one control on
 * this page that writes rather than reads. It sits beside the receipt chip on
 * purpose: an uploaded screenshot is a claim, this is the confirmation, and
 * seeing the two next to each other is the whole point of the register.
 */
function FeeButton({
  paid, busy, onToggle,
}: {
  paid: boolean;
  busy: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={paid}
      aria-label={paid ? 'Entry fee received — click to unmark' : 'Mark entry fee as received'}
      title={paid ? 'Marked paid — click to unmark' : 'Mark the entry fee as received'}
      disabled={busy}
      onClick={onToggle}
      className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border px-3 text-[13px] font-bold whitespace-nowrap transition-colors ${
        busy ? 'opacity-60 cursor-wait' : 'cursor-pointer'
      } ${
        paid
          ? 'border-green-500/40 bg-green-500/10 text-green-700 dark:text-green-400 hover:bg-green-500/15'
          : 'border-border bg-card text-foreground hover:border-green-500/40'
      }`}
    >
      {busy
        ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
        : paid ? <BadgeCheck className="w-3.5 h-3.5" /> : <Circle className="w-3.5 h-3.5 opacity-50" />}
      {paid ? 'Paid' : 'Mark paid'}
    </button>
  );
}

export default function LeagueDocumentsPage() {
  const router = useRouter();
  const { id } = useParams<{ id: string }>();

  const [data, setData] = useState<LeagueDocumentsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState(false);
  const [saving, setSaving] = useState(false);
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<SortKey>('added');
  const [filter, setFilter] = useState<FilterKey>('all');
  /** Card ids with a payment toggle in flight, so only that row shows a spinner. */
  const [marking, setMarking] = useState<string[]>([]);
  /** `DownloadOption.key` of the PDF being built, so only that row spins. */
  const [downloading, setDownloading] = useState<string | null>(null);
  const [downloadsOpen, setDownloadsOpen] = useState(false);
  // The menu has two anchors (the header on wider screens, the bottom bar on
  // a phone) and only one is visible, so a click outside both closes it.
  const downloadsRef = useRef<HTMLDivElement>(null);
  const downloadsBarRef = useRef<HTMLDivElement>(null);
  const [viewing, setViewing] = useState<Viewing | null>(null);
  const [zoomed, setZoomed] = useState(false);
  const [remindOpen, setRemindOpen] = useState(false);
  const [remindFilter, setRemindFilter] = useState<RemindFilter>('all');
  /** Cards whose WhatsApp chat was opened this visit — a tick, so a long list isn't worked twice. */
  const [reminded, setReminded] = useState<string[]>([]);

  const fetchData = useCallback(async () => {
    const res = await fetch(`/api/leagues/${id}/identity`);
    if (res.status === 401 || res.status === 403) { setForbidden(true); setLoading(false); return; }
    if (!res.ok) { router.push(`/leagues/${id}`); return; }
    setData(await res.json());
    setLoading(false);
  }, [id, router]);

  useEffect(() => {
    // Inside an async function so the state it sets lands after the fetch,
    // not synchronously in the effect body.
    void (async () => { await fetchData(); })();
  }, [fetchData]);

  useEffect(() => {
    if (!downloadsOpen) return;
    function onPointerDown(e: MouseEvent) {
      const target = e.target as Node;
      if (!downloadsRef.current?.contains(target) && !downloadsBarRef.current?.contains(target)) setDownloadsOpen(false);
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') setDownloadsOpen(false);
    }
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [downloadsOpen]);

  /** Both switches are the same PATCH on the league, so they share a handler. */
  async function handleToggle(field: 'idProofRequired' | 'paymentProofRequired', next: boolean) {
    setSaving(true);
    try {
      const res = await fetch(`/api/leagues/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ [field]: next }),
      });
      if (!res.ok) throw new Error('Failed to update the league');
      const key = field === 'idProofRequired' ? 'idRequired' : 'paymentRequired';
      setData((prev) => (prev ? { ...prev, [key]: next } : prev));
      toast.success(
        field === 'idProofRequired'
          ? next ? 'Identity proof is now required' : 'Identity proof is no longer required'
          : next ? 'Payment proof is now required' : 'Payment proof is no longer required'
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setSaving(false);
    }
  }

  /**
   * Tick or untick one player's fee. Applied optimistically and rolled back on
   * failure: the organizer is usually working down a list with a stack of cash
   * in front of them, and a round-trip before every row would make that crawl.
   */
  async function handleTogglePaid(player: PlayerDocuments) {
    const next = !player.paymentReceived;
    const apply = (value: boolean) =>
      setData((prev) => prev && {
        ...prev,
        players: prev.players.map((p) => (p.playerId === player.playerId ? { ...p, paymentReceived: value } : p)),
      });

    setMarking((ids) => [...ids, player.playerId]);
    apply(next);
    try {
      const res = await fetch(`/api/leagues/${id}/identity/${player.playerId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ paymentReceived: next }),
      });
      if (!res.ok) throw new Error('Failed to update payment status');
    } catch (err) {
      apply(!next);
      toast.error(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setMarking((ids) => ids.filter((v) => v !== player.playerId));
    }
  }

  /**
   * Build one of the menu's PDFs. The menu stays open with that row spinning
   * until the file is saved, then closes — the same rhythm as the league
   * page's Share & Export menu.
   */
  async function handleDownload(option: DownloadOption) {
    if (downloading) return;
    setDownloading(option.key);
    try {
      await option.build();
      setDownloadsOpen(false);
      toast.success(`${option.label} downloaded`);
    } catch (err) {
      console.error('Failed to build payment PDF:', err);
      toast.error(err instanceof Error ? err.message : 'Could not build the PDF');
    } finally {
      setDownloading(null);
    }
  }

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-10 space-y-3">
        <div className="h-8 bg-muted rounded-xl w-1/2 shimmer" />
        {[1, 2, 3, 4].map((n) => <div key={n} className="h-16 bg-muted rounded-xl shimmer" />)}
      </div>
    );
  }

  if (forbidden) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 text-center">
        <Lock className="w-10 h-10 mx-auto mb-3 text-muted-foreground opacity-40" />
        <h1 className="text-lg font-bold">Organizers only</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Player documents are visible to this league&apos;s creator and co-organizers.
        </p>
        <button onClick={() => router.push(`/leagues/${id}`)} className="toolbar-btn mt-5 mx-auto">
          <ArrowLeft className="w-3.5 h-3.5" />Back to league
        </button>
      </div>
    );
  }

  if (!data) return null;

  // ── Reminders ──────────────────────────────────────────────────────────────
  // What each player still owes, by the league's own rules: a fee the organizer
  // hasn't ticked, and a receipt or an ID only where this league requires one.
  // An unlinked card can't submit an ID at all, so it is never chased for one.
  const needsOf = (p: PlayerDocuments): ReminderNeeds => ({
    fee: !p.paymentReceived,
    receipt: data.paymentRequired && !p.paymentProofUrl,
    idProof: data.idRequired && p.linked && !p.idProofUrl,
  });
  const isFlagged = (n: ReminderNeeds) => n.fee || n.receipt || n.idProof;
  const inFilter = (p: PlayerDocuments, key: FilterKey): boolean => {
    const needs = needsOf(p);
    switch (key) {
      case 'all': return true;
      case 'owes': return needs.fee;
      // A receipt is on file but nobody has ticked the fee: the one an
      // organizer can settle just by looking.
      case 'check': return !!p.paymentProofUrl && !p.paymentReceived;
      case 'docs': return needs.receipt || needs.idProof;
      case 'settled': return !isFlagged(needs);
    }
  };
  // "Missing documents" means nothing in a league that requires neither.
  const filterKeys = (Object.keys(FILTER_LABELS) as FilterKey[])
    .filter((key) => key !== 'docs' || data.idRequired || data.paymentRequired);
  const activeFilter = filterKeys.includes(filter) ? filter : 'all';

  const total = data.players.length;
  // Only a linked card can carry an ID, so those are the ones it is counted against.
  const linkedCount = data.players.filter((p) => p.linked).length;
  const withId = data.players.filter((p) => p.idProofUrl).length;
  const withPayment = data.players.filter((p) => p.paymentProofUrl).length;
  const paidCount = data.players.filter((p) => p.paymentReceived).length;
  const teamById = new Map(data.teams.map((t) => [t.id, t]));
  const needle = query.trim().toLowerCase();
  const matched = data.players.filter((p) =>
    inFilter(p, activeFilter) && (!needle || p.playerName.toLowerCase().includes(needle)));
  // `sort` is stable in every engine this runs on, so equal rows keep the
  // registration order the API sent them in — the payment sorts group without
  // shuffling names inside a group.
  const shown = sort === 'added' ? matched : [...matched].sort((a, b) => {
    if (sort === 'name') return a.playerName.localeCompare(b.playerName, undefined, { sensitivity: 'base' });
    const rank = Number(a.paymentReceived) - Number(b.paymentReceived);
    return sort === 'unpaid' ? rank : -rank;
  });

  const viewedUrl = viewing
    ? (viewing.kind === 'id' ? viewing.player.idProofUrl : viewing.player.paymentProofUrl)
    : null;

  const openDoc = (player: PlayerDocuments, kind: DocKind) => { setViewing({ player, kind }); setZoomed(false); };

  const switches: {
    field: 'idProofRequired' | 'paymentProofRequired';
    on: boolean;
    title: string;
    onCopy: string;
    offCopy: string;
  }[] = [
    {
      field: 'idProofRequired',
      on: data.idRequired,
      title: 'ID proof required',
      onCopy: 'Players need an identity proof on their profile before they can add a card.',
      offCopy: 'Players can register without one. Turn this on to make it mandatory.',
    },
    {
      field: 'paymentProofRequired',
      on: data.paymentRequired,
      title: 'Payment receipt required',
      onCopy: 'Players must attach proof of the entry fee when they add their card.',
      offCopy: 'Players can register without paying first. Turn this on to make it mandatory.',
    },
  ];

  // Every list is built from the whole register rather than from `shown` — a
  // search box the organizer forgot to clear must not quietly hand them a short
  // list of who still owes money. The menu's footnote says as much.
  const { leagueName, players, teams } = data;
  const unpaidCount = total - paidCount;
  const flatLists: DownloadOption[] = [
    {
      key: 'paid', label: 'Paid players', hint: 'Everyone marked paid',
      count: paidCount, icon: BadgeCheck, tone: 'text-green-600 dark:text-green-400',
      build: () => downloadPaymentListPdf(leagueName, partitionByPayment(players, 'paid'), 'paid'),
    },
    {
      key: 'unpaid', label: 'Unpaid players', hint: 'Who still owes the entry fee',
      count: unpaidCount, icon: Circle, tone: 'text-amber-600 dark:text-amber-400',
      build: () => downloadPaymentListPdf(leagueName, partitionByPayment(players, 'unpaid'), 'unpaid'),
    },
  ];
  const teamLists: DownloadOption[] = [
    {
      key: 'team-all', label: 'All players by team', hint: 'Every squad, each player marked paid or unpaid',
      count: total, icon: UsersRound, tone: 'text-muted-foreground',
      build: () => downloadTeamPaymentPdf(leagueName, teams, players, 'all'),
    },
    {
      key: 'team-paid', label: 'Paid, by team', hint: 'Settled players under their team',
      count: paidCount, icon: BadgeCheck, tone: 'text-green-600 dark:text-green-400',
      build: () => downloadTeamPaymentPdf(leagueName, teams, players, 'paid'),
    },
    {
      key: 'team-unpaid', label: 'Unpaid, by team', hint: 'Who owes, per team — handy for captains',
      count: unpaidCount, icon: Circle, tone: 'text-amber-600 dark:text-amber-400',
      build: () => downloadTeamPaymentPdf(leagueName, teams, players, 'unpaid'),
    },
  ];

  const leagueUrl = typeof window !== 'undefined' ? `${window.location.origin}/leagues/${id}` : undefined;
  const reminderFor = (p: PlayerDocuments, needs: ReminderNeeds) => {
    const message = buildReminderMessage({ playerName: p.playerName, leagueName, needs, leagueUrl });
    return { message, link: whatsappChatLink(p.contactNumber, message) };
  };
  // Like the PDFs, built from the whole register — never from a search result.
  const flagged = players.map((p) => ({ player: p, needs: needsOf(p) })).filter((f) => isFlagged(f.needs));
  const remindList = flagged.filter(({ needs }) =>
    remindFilter === 'all' ? true : remindFilter === 'fee' ? needs.fee : needs.receipt || needs.idProof);
  const markReminded = (playerId: string) => setReminded((ids) => (ids.includes(playerId) ? ids : [...ids, playerId]));

  const renderOption = (option: DownloadOption) => {
    const Icon = option.icon;
    return (
      <button
        key={option.key}
        type="button"
        role="menuitem"
        className="menu-item"
        disabled={downloading !== null}
        onClick={() => handleDownload(option)}
      >
        {downloading === option.key
          ? <Loader2 className="w-3.5 h-3.5 shrink-0 animate-spin text-muted-foreground" />
          : <Icon className={`w-3.5 h-3.5 shrink-0 ${option.tone}`} />}
        <span className="flex-1 min-w-0">
          <span className="block">{option.label}</span>
          <span className="block text-[11px] text-muted-foreground truncate">{option.hint}</span>
        </span>
        <span className="text-[11px] font-semibold tabular-nums text-muted-foreground">{option.count}</span>
      </button>
    );
  };

  /**
   * The Download menu, drawn at two anchors: under the header button on wider
   * screens, and opening upwards from the phone's bottom bar.
   */
  const renderDownloads = (placement: 'header' | 'bar') => (
    <div className={placement === 'header' ? 'relative' : 'relative shrink-0'} ref={placement === 'header' ? downloadsRef : downloadsBarRef}>
      <button
        type="button"
        onClick={() => setDownloadsOpen((v) => !v)}
        className={placement === 'header'
          ? 'toolbar-btn h-10!'
          : 'flex h-12 w-12 items-center justify-center rounded-xl border border-border bg-card shadow-lg'}
        aria-expanded={downloadsOpen}
        aria-haspopup="menu"
        aria-label={placement === 'bar' ? 'Download payment lists' : undefined}
      >
        {downloading
          ? <Loader2 className="w-4 h-4 animate-spin" />
          : <Download className="w-4 h-4" />}
        {placement === 'header' && (
          <>
            Download
            <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${downloadsOpen ? 'rotate-180' : ''}`} />
          </>
        )}
      </button>
      {downloadsOpen && (
        <div
          role="menu"
          aria-label="Download payment lists"
          className={`menu-panel absolute right-0 w-80 max-w-[calc(100vw-2rem)] max-h-[70vh] overflow-y-auto p-1.5 z-50 ${
            placement === 'header' ? 'top-full mt-2' : 'bottom-full mb-2'
          }`}
        >
          <p className="px-3 pt-1.5 pb-1 text-[10px] font-bold uppercase tracking-widest text-muted-foreground/70">Payment lists</p>
          {flatLists.map(renderOption)}
          <div className="my-1.5 h-px bg-border/70" />
          <p className="px-3 pb-1 text-[10px] font-bold uppercase tracking-widest text-muted-foreground/70">Team-wise</p>
          {teams.length > 0
            ? teamLists.map(renderOption)
            : (
              <p className="px-3 py-2 text-xs text-muted-foreground">
                Team-wise lists appear once the league has teams.
              </p>
            )}
          <p className="px-3 pt-2 pb-1 mt-1 border-t border-border/70 text-[10px] text-muted-foreground/70">
            PDFs list every player — search and filters don&apos;t apply.
          </p>
        </div>
      )}
    </div>
  );

  const remindTitle = flagged.length === 0
    ? 'Nobody has anything outstanding'
    : 'Send WhatsApp reminders to players with an unpaid fee or a missing document';

  return (
    <div className={`broadcast-scope ${displayBroadcast.variable}`}>
      <header className="tm-header">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 pt-8 pb-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.16em] text-muted-foreground">
                <Lock className="w-3 h-3 shrink-0" />
                <span className="truncate">{data.leagueName} · organizers only</span>
              </p>
              <h1 className="tm-display mt-3 text-4xl sm:text-5xl">Player Documents</h1>
              <p className="mt-2 max-w-xl text-sm text-muted-foreground">
                Fees, receipts and ID proofs in one place, for you and your co-organizers only.
                They never appear on player cards, posters or downloads. Mark a fee paid once it
                lands, by cash or transfer, receipt or not.
              </p>
            </div>
            {total > 0 && (
              <div className="hidden sm:flex shrink-0 items-center gap-2">
                {renderDownloads('header')}
                <button
                  type="button"
                  onClick={() => setRemindOpen(true)}
                  disabled={flagged.length === 0}
                  title={remindTitle}
                  className="tm-gold-btn inline-flex h-10 items-center gap-1.5 rounded-lg px-4 text-[13px] font-bold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:shadow-none"
                >
                  <MessageCircle className="w-4 h-4" />
                  Remind{flagged.length > 0 ? ` ${flagged.length}` : ''}
                </button>
              </div>
            )}
          </div>

          {/* The scoreboard. Receipts and fees are counted separately on
              purpose: a receipt on file is the player's claim, "paid" is what
              an organizer ticked, and a cash payment has the second without
              the first. */}
          {total > 0 && (
            <div className="mt-6 grid grid-cols-3 gap-1.5 sm:flex sm:gap-0 sm:h-16">
              <div className="sm:[clip-path:polygon(0_0,100%_0,calc(100%_-_0.75rem)_100%,0_100%)] sm:flex-[1.3] rounded-xl sm:rounded-none bg-[var(--tm-gold)] text-[var(--tm-gold-ink)] px-3 py-2.5 sm:pl-4 sm:pr-7 flex flex-col justify-center">
                <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between">
                  <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.14em]">Fees received</span>
                  <span className="tm-display tabular-nums text-2xl sm:text-3xl mt-1 sm:mt-0">
                    {paidCount}<span className="text-base opacity-60"> / {total}</span>
                  </span>
                </div>
                <div className="hidden sm:block h-1.5 rounded-full bg-black/15 mt-1.5" aria-hidden="true">
                  <div className="h-full rounded-full bg-[var(--tm-gold-ink)]" style={{ width: `${Math.round((paidCount / total) * 100)}%` }} />
                </div>
              </div>
              <div className="sm:[clip-path:polygon(0.75rem_0,100%_0,calc(100%_-_0.75rem)_100%,0_100%)] sm:-ml-2.5 sm:flex-1 rounded-xl sm:rounded-none bg-muted px-3 py-2.5 sm:px-7 flex flex-col sm:flex-row justify-center sm:items-center sm:justify-between">
                <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">ID proofs</span>
                <span className="tm-display tabular-nums text-2xl sm:text-3xl mt-1 sm:mt-0">
                  {withId}<span className="text-base text-muted-foreground"> / {linkedCount}</span>
                </span>
              </div>
              <div className="sm:[clip-path:polygon(0.75rem_0,100%_0,100%_100%,0_100%)] sm:-ml-2.5 sm:flex-1 rounded-xl sm:rounded-none bg-muted/70 px-3 py-2.5 sm:pl-7 sm:pr-4 flex flex-col sm:flex-row justify-center sm:items-center sm:justify-between">
                <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">Receipts</span>
                <span className="tm-display tabular-nums text-2xl sm:text-3xl mt-1 sm:mt-0">
                  {withPayment}<span className="text-base text-muted-foreground"> / {total}</span>
                </span>
              </div>
            </div>
          )}
        </div>
      </header>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 pb-8">
        {/* Requirement switches */}
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-xl border border-border bg-card px-4 py-2.5">
          <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">To register</span>
          {switches.map((sw) => (
            <button
              key={sw.field}
              type="button"
              role="switch"
              aria-checked={sw.on}
              disabled={saving}
              onClick={() => handleToggle(sw.field, !sw.on)}
              title={sw.on ? sw.onCopy : sw.offCopy}
              className={`inline-flex min-h-9 items-center gap-2 text-sm font-medium cursor-pointer disabled:cursor-wait ${sw.on ? 'text-foreground' : 'text-muted-foreground hover:text-foreground'}`}
            >
              <span
                aria-hidden="true"
                className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors duration-200 ${
                  sw.on ? 'bg-green-600' : 'bg-muted-foreground/25'
                }`}
              >
                <span className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow transform transition-transform duration-200 ${sw.on ? 'translate-x-[1.125rem]' : 'translate-x-[0.1875rem]'}`} />
              </span>
              {sw.title}
            </button>
          ))}
        </div>

        {total === 0 ? (
          <div className="rounded-2xl border border-border bg-card p-12 text-center text-muted-foreground mt-6">
            <FileText className="w-10 h-10 mx-auto mb-3 opacity-30" />
            <p className="text-sm">No players yet — the register fills up as cards are added.</p>
          </div>
        ) : (
          <>
            {/* Filters, search and sort. Counts come from the whole register,
                so a chip still says how many owe while a search is typed. */}
            <div className="flex flex-col gap-2 mt-5">
              <div className="flex gap-1.5 overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0 sm:flex-wrap sm:overflow-visible [scrollbar-width:none]">
                {filterKeys.map((key) => {
                  const on = activeFilter === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      aria-pressed={on}
                      onClick={() => setFilter(key)}
                      className={`shrink-0 h-9 px-3.5 rounded-full text-[13px] font-semibold border whitespace-nowrap transition-colors cursor-pointer ${
                        on ? 'border-foreground bg-foreground text-background' : 'border-border text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      {FILTER_LABELS[key]} <span className="tabular-nums opacity-65">{players.filter((p) => inFilter(p, key)).length}</span>
                    </button>
                  );
                })}
              </div>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                  <input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search players…"
                    aria-label="Search players"
                    className="w-full h-9 pl-8.5 pr-3 rounded-xl border border-border bg-card text-sm focus:outline-none focus:ring-2 focus:ring-green-500/40"
                  />
                </div>
                <div className="relative">
                  <ArrowUpDown className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
                  <select
                    value={sort}
                    onChange={(e) => setSort(e.target.value as SortKey)}
                    aria-label="Sort players"
                    className="h-9 w-10 appearance-none text-transparent [&>option]:text-foreground sm:w-auto sm:appearance-auto sm:text-foreground pl-8.5 pr-1 sm:pr-3 rounded-xl border border-border bg-card text-sm font-medium cursor-pointer focus:outline-none focus:ring-2 focus:ring-green-500/40"
                  >
                    {(Object.keys(SORT_LABELS) as SortKey[]).map((key) => (
                      <option key={key} value={key}>{SORT_LABELS[key]}</option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* The register: a table from `sm` up, a card per player below it.
                One row serves both. On a phone it is a two-column grid (name
                and fee, then documents and the reminder), and from `sm` the
                document group dissolves with `contents` into the table's
                columns. */}
            <div className="rounded-2xl border border-border bg-card overflow-hidden mt-3">
              <div className="hidden sm:grid grid-cols-[minmax(0,1fr)_8.5rem_7.5rem_7.5rem_2.25rem] gap-3 px-4 py-2.5 bg-muted/50 text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                <span>Player</span><span>ID proof</span><span>Receipt</span><span>Entry fee</span><span />
              </div>
              <ul className="divide-y divide-border/60">
                {shown.map((p) => {
                  const team = p.teamId ? teamById.get(p.teamId) : undefined;
                  const needs = needsOf(p);
                  const flaggedRow = isFlagged(needs);
                  const sent = reminded.includes(p.playerId);
                  const link = flaggedRow ? reminderFor(p, needs).link : null;
                  return (
                    <li
                      key={p.playerId}
                      className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2.5 px-4 py-3 sm:grid-cols-[minmax(0,1fr)_8.5rem_7.5rem_7.5rem_2.25rem]"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className="w-10 h-10 rounded-full bg-muted overflow-hidden shrink-0 flex items-center justify-center text-xs font-bold text-muted-foreground border-2 border-border"
                          style={team ? { borderColor: team.colorHex } : undefined}
                        >
                          {p.photo
                            // eslint-disable-next-line @next/next/no-img-element
                            ? <img src={thumb(p.photo)} alt="" className="w-full h-full object-cover object-top" />
                            : initials(p.playerName)}
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold truncate">{p.playerName}</p>
                          <p className="text-xs text-muted-foreground flex items-center gap-1.5 min-w-0">
                            <span
                              aria-hidden="true"
                              className="w-2 h-2 rounded-sm shrink-0 bg-muted-foreground/40"
                              style={team ? { backgroundColor: team.colorHex } : undefined}
                            />
                            <span className="truncate">{team?.name ?? 'Not in a team'}</span>
                          </p>
                        </div>
                      </div>

                      <div className="order-3 flex flex-wrap gap-1.5 min-w-0 sm:order-none sm:contents">
                        {/* An unlinked card can never carry an ID — say so,
                            rather than leaving the organizer to chase a player
                            who has no way to submit one. */}
                        {!p.linked ? (
                          <DocChip tone="none" label="No account" title="No account linked — this card can't submit an ID" />
                        ) : p.idProofUrl ? (
                          <DocChip tone="ok" label={p.idProofType ?? 'ID'} title={`View ${p.idProofType ?? 'ID document'}`} onView={() => openDoc(p, 'id')} />
                        ) : (
                          <DocChip
                            tone={data.idRequired ? 'missing' : 'none'}
                            label={data.idRequired ? 'ID missing' : 'No ID'}
                            title={data.idRequired ? 'This league requires an ID and none is on file' : 'No ID on file — not required here'}
                          />
                        )}
                        {p.paymentProofUrl ? (
                          <DocChip tone="ok" label="Receipt" title="View payment receipt" onView={() => openDoc(p, 'payment')} />
                        ) : (
                          <DocChip
                            tone={data.paymentRequired ? 'missing' : 'none'}
                            label={data.paymentRequired ? 'Receipt missing' : 'No receipt'}
                            title={data.paymentRequired ? 'This league requires a receipt and none is attached' : 'No receipt attached — not required here'}
                          />
                        )}
                      </div>

                      <div className="order-2 sm:order-none">
                        <FeeButton
                          paid={p.paymentReceived}
                          busy={marking.includes(p.playerId)}
                          onToggle={() => handleTogglePaid(p)}
                        />
                      </div>

                      <div className="order-4 justify-self-end sm:order-none">
                        {!flaggedRow ? (
                          <span className="hidden sm:block w-9" />
                        ) : link ? (
                          <a
                            href={link} target="_blank" rel="noopener noreferrer"
                            onClick={() => markReminded(p.playerId)}
                            title={`Remind ${p.playerName} on WhatsApp — ${needsLabel(needs)}`}
                            aria-label={`Remind ${p.playerName} on WhatsApp`}
                            className={`w-9 h-9 rounded-lg border flex items-center justify-center transition-colors ${
                              sent
                                ? 'border-green-500/40 bg-green-500/10 text-green-700 dark:text-green-400'
                                : 'border-border text-green-600 dark:text-green-400 hover:border-green-500/40 hover:bg-green-500/5'
                            }`}
                          >
                            {sent ? <Check className="w-4 h-4" /> : <MessageCircle className="w-4 h-4" />}
                          </a>
                        ) : (
                          <span
                            title="No phone number on this card — can't send a reminder"
                            className="w-9 h-9 rounded-lg border border-dashed border-border flex items-center justify-center text-muted-foreground/40"
                          >
                            <PhoneOff className="w-3.5 h-3.5" />
                          </span>
                        )}
                      </div>
                    </li>
                  );
                })}
                {shown.length === 0 && (
                  <li className="px-4 py-8 text-center text-sm text-muted-foreground">
                    {needle ? <>No player matches “{query}”.</> : 'Nobody in this group.'}
                  </li>
                )}
              </ul>
            </div>

            {/* On a phone the actions ride along at the bottom of the screen
                rather than sitting above a long list. */}
            <div className="sm:hidden sticky bottom-4 z-30 mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => setRemindOpen(true)}
                disabled={flagged.length === 0}
                title={remindTitle}
                className="tm-gold-btn flex-1 inline-flex h-12 items-center justify-center gap-2 rounded-xl text-sm font-bold shadow-lg cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
              >
                <MessageCircle className="w-4 h-4" />
                {flagged.length > 0 ? `Remind ${flagged.length} player${flagged.length === 1 ? '' : 's'}` : 'Nobody to remind'}
              </button>
              {renderDownloads('bar')}
            </div>
          </>
        )}
      </div>


      {/* Reminders. One chat at a time on purpose: a browser blocks a page
          from opening a stack of tabs, and each message goes from the
          organizer's own WhatsApp, where they can still edit it before sending. */}
      <Dialog open={remindOpen} onOpenChange={setRemindOpen}>
        <DialogContent className="sm:max-w-xl max-h-[88vh] flex flex-col overflow-hidden">
          <DialogTitle className="flex items-center gap-2 shrink-0">
            <MessageCircle className="w-4 h-4 text-green-600 dark:text-green-400" />WhatsApp reminders
          </DialogTitle>
          <p className="text-xs text-muted-foreground -mt-2 shrink-0">
            Each button opens a chat with that player in your own WhatsApp, with the reminder already
            typed — check it and press send. Nothing is sent automatically.
          </p>
          <div className="flex flex-wrap gap-1.5 shrink-0">
            {REMIND_FILTERS.map((f) => {
              const count = flagged.filter(({ needs }) =>
                f.key === 'all' ? true : f.key === 'fee' ? needs.fee : needs.receipt || needs.idProof).length;
              return (
                <button
                  key={f.key} type="button" aria-pressed={remindFilter === f.key}
                  onClick={() => setRemindFilter(f.key)}
                  className={`px-3 h-8 rounded-full text-xs font-semibold border transition-colors ${
                    remindFilter === f.key ? 'border-green-500/50 bg-green-500/10 text-foreground' : 'border-border text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {f.label} <span className="tabular-nums opacity-70">{count}</span>
                </button>
              );
            })}
          </div>
          {remindList.length === 0 ? (
            <p className="text-sm text-muted-foreground py-6 text-center">Nobody in this group has anything outstanding.</p>
          ) : (
            <ul className="flex-1 min-h-0 overflow-y-auto divide-y divide-border/60 rounded-xl border border-border">
              {remindList.map(({ player: p, needs }) => {
                const { message, link } = reminderFor(p, needs);
                const sent = reminded.includes(p.playerId);
                return (
                  <li key={p.playerId} className="flex items-center gap-3 px-3 py-2.5">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold truncate">{p.playerName}</p>
                      <p className="text-[11px] text-amber-700 dark:text-amber-400 truncate">{needsLabel(needs)}</p>
                    </div>
                    <button
                      type="button"
                      onClick={async () => { if (await copyToClipboard(message)) toast.success(`Reminder for ${p.playerName} copied`); else toast.error('Could not copy'); }}
                      title="Copy the message — for SMS or another app"
                      aria-label={`Copy the reminder for ${p.playerName}`}
                      className="w-8 h-8 shrink-0 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted flex items-center justify-center"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    {link ? (
                      <a
                        href={link} target="_blank" rel="noopener noreferrer"
                        onClick={() => markReminded(p.playerId)}
                        className={`shrink-0 inline-flex items-center gap-1.5 px-3 h-8 rounded-lg text-xs font-bold transition-colors ${
                          sent ? 'bg-green-500/10 text-green-700 dark:text-green-400 border border-green-500/30' : 'bg-green-600 hover:bg-green-500 text-white'
                        }`}
                      >
                        {sent ? <><Check className="w-3.5 h-3.5" />Opened</> : <><MessageCircle className="w-3.5 h-3.5" />WhatsApp</>}
                      </a>
                    ) : (
                      <span className="shrink-0 inline-flex items-center gap-1.5 px-3 h-8 rounded-lg text-xs font-medium text-muted-foreground border border-dashed border-border">
                        <PhoneOff className="w-3.5 h-3.5" />No phone
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          <p className="text-[11px] text-muted-foreground shrink-0">
            {reminded.length > 0 ? `${reminded.length} chat${reminded.length === 1 ? '' : 's'} opened this visit. ` : ''}
            Lists every flagged player — the search box doesn&apos;t apply.
          </p>
        </DialogContent>
      </Dialog>

      {/* Document viewer.
          `DialogContent` is a viewport-centred fixed box with no height cap, so
          a full-page scan would otherwise render at its natural size and spill
          off the top and bottom of the screen. The dialog is capped and the
          image fits inside it by default; 1:1 is a click away for reading an ID
          number off a scan, and that's what the inner box scrolls. */}
      <Dialog open={!!viewing} onOpenChange={(o) => { if (!o) { setViewing(null); setZoomed(false); } }}>
        <DialogContent className="sm:max-w-3xl max-h-[92vh] flex flex-col overflow-hidden">
          <DialogTitle className="text-base pr-8 truncate shrink-0">
            {viewing?.player.playerName} · {viewing ? docLabel(viewing.kind, viewing.player) : ''}
            {viewing?.kind === 'id' && viewing.player.idSubmittedAt && (
              <span className="font-normal text-muted-foreground"> · {formatDate(viewing.player.idSubmittedAt)}</span>
            )}
          </DialogTitle>

          {viewedUrl && (
            <div className="flex-1 min-h-0 overflow-auto rounded-xl border border-border bg-muted">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={viewedUrl}
                alt={viewing ? `${viewing.player.playerName}'s ${docLabel(viewing.kind, viewing.player)}` : ''}
                onClick={() => setZoomed((v) => !v)}
                className={zoomed
                  ? 'max-w-none cursor-zoom-out'
                  : 'w-full max-h-[70vh] object-contain cursor-zoom-in'}
              />
            </div>
          )}

          <div className="flex items-center justify-between gap-3 shrink-0">
            <p className="text-xs text-muted-foreground">
              Do not share outside the organizing team.
            </p>
            <div className="flex items-center gap-2 shrink-0">
              <button type="button" onClick={() => setZoomed((v) => !v)} className="toolbar-btn">
                {zoomed ? <><Minimize2 className="w-3.5 h-3.5" />Fit</> : <><Maximize2 className="w-3.5 h-3.5" />Actual size</>}
              </button>
              <a href={viewedUrl ?? '#'} target="_blank" rel="noopener noreferrer" className="toolbar-btn">
                <ExternalLink className="w-3.5 h-3.5" />Open
              </a>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
