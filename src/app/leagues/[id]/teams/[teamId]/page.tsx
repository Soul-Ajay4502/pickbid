'use client';

import { useEffect, useState, useCallback, useMemo, type CSSProperties } from 'react';
import Link from 'next/link';
import { useRouter, useParams } from 'next/navigation';
import { Copy, Sparkles, UserPlus, Search, History, Share2 } from 'lucide-react';
import ShareImageDialog from '@/components/share/ShareImageDialog';
import { saleShare, teamShare, type ShareProps } from '@/components/share/shareSubjects';
import { displayBroadcast } from '@/components/broadcast/font';
import Avatar from '@/components/teams/Avatar';
import SquadPlayerCard from '@/components/teams/SquadPlayerCard';
import TeamHero from '@/components/teams/TeamHero';
import TeamFormDialog from '@/components/teams/TeamFormDialog';
import AuctionChangeLogDialog from '@/components/league/AuctionChangeLogDialog';
import { toast } from 'sonner';
import PlayerFullView from '@/components/PlayerFullView';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { copyToClipboard, formatINR as fmt, formatIndianPhone, localPhoneDigits } from '@/lib/utils';
import { auctionLimits, reserveRuleMessage } from '@/lib/auctionRules';
import { useLeagueRevision } from '@/components/league/LeagueChrome';
import type { LeagueWithPlayers, Player, Team } from '@/lib/types';
import '@/components/broadcast/broadcast.css';

/** Squad order: icon players first, then by winning bid, then by name. */
function squadOrder(a: Player, b: Player) {
  if (!!a.isIcon !== !!b.isIcon) return a.isIcon ? -1 : 1;
  const pa = a.soldPrice ?? 0, pb = b.soldPrice ?? 0;
  if (pa !== pb) return pb - pa;
  return a.name.localeCompare(b.name);
}

export default function TeamDetailPage() {
  const router = useRouter();
  const { id, teamId } = useParams<{ id: string; teamId: string }>();
  const [data, setData] = useState<LeagueWithPlayers | null>(null);
  const [loading, setLoading] = useState(true);
  // Player whose full view is shown in the modal (null = closed)
  const [cardPlayer, setCardPlayer] = useState<Player | null>(null);
  // Organizer corrections after the auction: the squad member whose price is
  // being edited, and the "add a player" dialog for anyone still without a team
  const [editPlayer, setEditPlayer] = useState<Player | null>(null);
  const [editPrice, setEditPrice] = useState('');
  const [addOpen, setAddOpen] = useState(false);
  const [addPlayerId, setAddPlayerId] = useState<string | null>(null);
  const [addPrice, setAddPrice] = useState('');
  const [addQuery, setAddQuery] = useState('');
  const [saving, setSaving] = useState(false);
  const [logOpen, setLogOpen] = useState(false);
  const [editingTeam, setEditingTeam] = useState(false);
  const [sharing, setSharing] = useState<ShareProps | null>(null);

  const fetchData = useCallback(async () => {
    const res = await fetch(`/api/leagues/${id}`);
    if (!res.ok) { router.push('/'); return; }
    const json: LeagueWithPlayers = await res.json();
    // Public leagues are viewable by anyone; private ones stay creator-only
    if (!json.canManage && !json.isPublic) { router.push(`/leagues/${id}`); return; }
    // A team that doesn't belong to this league has nothing to show
    if (!json.teams.some((t) => t.id === teamId)) { router.push(`/leagues/${id}/teams`); return; }
    setData(json);
    setLoading(false);
  }, [id, teamId, router]);

  // Reload when the sidebar changes the roster (import, reset) — the Add
  // player list is drawn from it.
  const leagueRevision = useLeagueRevision();
  useEffect(() => {
    // Inside an async function so the state it sets lands after the fetch,
    // not synchronously in the effect body.
    void (async () => { await fetchData(); })();
  }, [fetchData, leagueRevision]);

  const view = useMemo(() => {
    if (!data) return null;
    const team = data.teams.find((t) => t.id === teamId) as Team | undefined;
    if (!team) return null;
    const squad = data.players.filter((p) => p.teamId === team.id).sort(squadOrder);
    const officials = data.officials.filter((o) => o.teamId === team.id);
    const spent = squad.reduce((s, p) => s + (p.soldPrice ?? 0), 0);
    const remaining = team.budget - spent;
    return { team, squad, officials, spent, remaining };
  }, [data, teamId]);

  if (loading || !data || !view) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        <div className="h-16 w-72 max-w-full bg-muted rounded-xl mb-6 shimmer" />
        <div className="h-28 rounded-xl bg-muted mb-8 shimmer" />
        <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
          {[1, 2, 3, 4].map((n) => <div key={n} className="aspect-[4/5] rounded-2xl bg-muted shimmer" />)}
        </div>
      </div>
    );
  }

  const { team, squad, officials, spent, remaining } = view;

  // Contact numbers are stripped server-side for non-creators, so the column
  // and bulk-copy only make sense for the organiser.
  const canSeePhones = data.canManage;
  const phoneEntries = squad
    .map((p) => ({ name: p.name, phone: formatIndianPhone(localPhoneDigits(p.contactNumber)) }))
    .filter((e) => e.phone);

  // Players with no team — passed over at the auction, or never put up. Unsold
  // first: they are who an organizer is usually here to place.
  const teamless = data.players
    .filter((p) => !p.teamId)
    .sort((a, b) => Number(!!b.isUnsold) - Number(!!a.isUnsold) || a.name.localeCompare(b.name));
  const squadFull = squad.length >= team.maxPlayers;

  /**
   * Writes an auction result for one player through the same PUT the auction
   * uses, so a correction is held to the same squad-size and purse rules as a
   * sale — and the server's refusal, when there is one, is what gets shown.
   */
  async function saveResult(playerId: string, body: Record<string, unknown>, done: string): Promise<boolean> {
    setSaving(true);
    try {
      const res = await fetch(`/api/leagues/${id}/players/${playerId}`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...body, source: 'correction' }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) { toast.error(json.error ?? 'Could not save that change'); return false; }
      toast.success(done);
      await fetchData();
      return true;
    } catch {
      toast.error('Could not save that change');
      return false;
    } finally {
      setSaving(false);
    }
  }

  /** A price field's value as whole rupees, or null when it isn't a valid amount. */
  function parsePrice(text: string): number | null {
    if (!/^\d{1,12}$/.test(text.trim())) return null;
    return Number(text.trim());
  }

  function openEdit(player: Player) {
    setEditPlayer(player);
    setEditPrice(player.soldPrice != null ? String(player.soldPrice) : '');
  }

  async function savePrice() {
    if (!editPlayer) return;
    const price = parsePrice(editPrice);
    if (price === null) { toast.error('Enter the price as a whole number'); return; }
    if (await saveResult(editPlayer.id, { teamId: team.id, soldPrice: price }, `${editPlayer.name}'s price updated to ${fmt(price)}`)) {
      setEditPlayer(null);
    }
  }

  async function releasePlayer() {
    if (!editPlayer) return;
    if (!confirm(`Remove ${editPlayer.name} from ${team.name}? They go back on the unsold list and their price is cleared.`)) return;
    if (await saveResult(editPlayer.id, { teamId: null, soldPrice: null, isUnsold: true }, `${editPlayer.name} removed from ${team.name}`)) {
      setEditPlayer(null);
    }
  }

  function openAdd() {
    setAddPlayerId(null); setAddPrice(''); setAddQuery(''); setAddOpen(true);
  }

  async function addToTeam() {
    const player = teamless.find((p) => p.id === addPlayerId);
    if (!player) return;
    const price = addPrice.trim() === '' ? 0 : parsePrice(addPrice);
    if (price === null) { toast.error('Enter the price as a whole number'); return; }
    if (await saveResult(player.id, { teamId: team.id, soldPrice: price, isUnsold: false }, `${player.name} added to ${team.name}`)) {
      setAddOpen(false);
    }
  }

  async function copyPhone(phone: string) {
    if (await copyToClipboard(phone)) toast.success('Phone number copied');
    else toast.error('Could not copy to clipboard');
  }

  async function copyAllPhones() {
    if (phoneEntries.length === 0) { toast.error('No phone numbers to copy'); return; }
    const text = phoneEntries.map((e) => `${e.name}: ${e.phone}`).join('\n');
    if (await copyToClipboard(text)) toast.success(`Copied ${phoneEntries.length} phone number${phoneEntries.length === 1 ? '' : 's'}`);
    else toast.error('Could not copy to clipboard');
  }

  const addBlocked = squadFull
    ? `Squad is full (${team.maxPlayers}). Raise the ${data.maxSquadSize !== null ? 'league maximum under Manage → Squad Limits' : 'squad size on the Teams page'} first`
    : teamless.length === 0 ? 'Every player in the league is already in a team' : null;

  return (
    <div className={`broadcast-scope ${displayBroadcast.variable}`}>
      <TeamHero
        team={team}
        squad={squad}
        spent={spent}
        basePrice={data.basePrice}
        auctionOpen={teamless.length > 0}
        showTotals={!data.rosterHidden}
        leagueName={data.name}
        conductedBy={data.conductedBy}
        backHref={`/leagues/${id}/teams`}
        onEditBadge={data.canManage ? () => setEditingTeam(true) : undefined}
        actions={
          <>
            <button type="button" onClick={() => setSharing(teamShare(id, data.name, team, `${squad.length}-${spent}`))}
              className="tm-gold-btn inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg px-4 text-[13px] font-semibold">
              <Share2 className="size-3.5" />Share team
            </button>
            {data.canManage && (
              <button onClick={() => setLogOpen(true)} className="toolbar-btn" title="Who changed a price or moved a player, and when">
                <History className="size-3.5" />Change log
              </button>
            )}
            {canSeePhones && phoneEntries.length > 0 && (
              <button onClick={copyAllPhones} className="toolbar-btn" title="Copy every player's name and phone number">
                <Copy className="size-3.5" />Copy all numbers
              </button>
            )}
            {data.canManage && (
              <button onClick={openAdd} disabled={addBlocked !== null} className="toolbar-btn disabled:opacity-50 disabled:cursor-not-allowed"
                title={addBlocked ?? 'Place an unsold or unassigned player in this team'}>
                <UserPlus className="size-3.5" />Add player
              </button>
            )}
            {squad.length > 0 && (
              <Link href={`/leagues/${id}/teams/${teamId}/reveal`} title="Open this squad like a card pack"
                className="tm-gold-btn inline-flex h-9 items-center gap-1.5 rounded-lg px-4 text-[13px] font-semibold">
                <Sparkles className="size-4" />Squad Reveal
              </Link>
            )}
          </>
        }
      />

      <div className="mx-auto max-w-7xl px-4 pb-10 pt-4 sm:px-6" style={{ '--team': team.colorHex } as CSSProperties}>
        {officials.length > 0 && (
          <section aria-labelledby="team-officials" className="mb-10">
            <h2 id="team-officials" className="tm-display mb-4 text-2xl sm:text-3xl">Officials</h2>
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {officials.map((o) => (
                <li key={o.id} className="flex min-w-0 items-center gap-3 rounded-xl border border-border bg-card p-3">
                  <Avatar name={o.name} photo={o.photo} className="size-12 text-sm" />
                  <div className="min-w-0">
                    <p className="truncate font-semibold" title={o.name}>{o.name}</p>
                    <p className="truncate text-sm text-muted-foreground">{o.role}{o.contactNumber && `, ${o.contactNumber}`}</p>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section aria-labelledby="team-squad">
          <h2 id="team-squad" className="tm-display text-2xl sm:text-3xl">Squad</h2>
          {data.canManage && squad.length > 0 && (
            <p className="mt-2 text-sm text-muted-foreground">Tap a price to correct it, or a player to open their card.</p>
          )}
          {squad.length === 0 ? (
            <div className="mt-4 flex flex-col items-center gap-4 rounded-2xl border border-dashed border-border px-4 py-16 text-center">
              <p className="text-muted-foreground">{data.rosterHidden ? 'The organizer has hidden this squad.' : 'No players in this team yet.'}</p>
              {data.canManage && addBlocked === null && (
                <button onClick={openAdd} className="toolbar-btn"><UserPlus className="size-3.5" />Add player</button>
              )}
            </div>
          ) : (
            <ul className="mt-4 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
              {squad.map((player) => {
                const phone = canSeePhones ? formatIndianPhone(localPhoneDigits(player.contactNumber)) : '';
                return (
                  <li key={player.id} className="grid min-w-0">
                    <SquadPlayerCard
                      player={player}
                      phone={phone}
                      onOpen={() => setCardPlayer(player)}
                      onEditPrice={data.canManage ? () => openEdit(player) : undefined}
                      onCopyPhone={() => copyPhone(phone)}
                    />
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {/* Edit a squad member's price */}
      <Dialog open={!!editPlayer} onOpenChange={(open) => { if (!open && !saving) setEditPlayer(null); }}>
        <DialogContent className="sm:max-w-sm">
          <DialogTitle>Edit price — {editPlayer?.name}</DialogTitle>
          {editPlayer && (() => {
            const price = parsePrice(editPrice);
            const others = spent - (editPlayer.soldPrice ?? 0);
            const overPurse = price !== null && others + price > team.budget;
            // The reserve rule, exactly as `assignPlayerToTeam` applies it:
            // the squad without this player, and a price cut always allowed
            const limits = auctionLimits({
              budget: team.budget, spent: others, squadSize: squad.length - 1,
              minPlayers: team.minPlayers, maxPlayers: team.maxPlayers, basePrice: data.basePrice,
            });
            const overReserve = price !== null && !overPurse && price > limits.maxBid && price > (editPlayer.soldPrice ?? 0);
            const over = overPurse || overReserve;
            return (
              <div className="space-y-4">
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Sale price (₹)</span>
                  <input type="number" min="0" step="1" inputMode="numeric" autoFocus value={editPrice}
                    onChange={(e) => setEditPrice(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') void savePrice(); }}
                    className="w-full h-11 px-3 rounded-xl border border-border bg-input text-base tabular-nums" />
                  <span className={`block text-xs ${over ? 'text-destructive font-semibold' : 'text-muted-foreground'}`}>
                    {price === null
                      ? 'Whole rupees, no commas'
                      : overReserve
                        ? reserveRuleMessage(team.name, limits, fmt)
                      : over
                        ? `${fmt(price)} takes ${team.name} over its ${fmt(team.budget)} purse`
                        : `${fmt(price)} · leaves ${team.name} ${fmt(team.budget - others - price)}`}
                  </span>
                </label>
                <div className="flex gap-2">
                  <button onClick={() => setEditPlayer(null)} disabled={saving}
                    className="flex-1 h-10 rounded-xl border border-border text-sm font-medium text-muted-foreground hover:text-foreground disabled:opacity-50">
                    Cancel
                  </button>
                  <button onClick={savePrice} disabled={saving || price === null || over}
                    className="flex-1 h-10 rounded-xl bg-green-600 hover:bg-green-500 text-white text-sm font-bold disabled:opacity-40">
                    {saving ? 'Saving…' : 'Save price'}
                  </button>
                </div>
                {!editPlayer.isIcon && (
                  <button onClick={releasePlayer} disabled={saving}
                    className="w-full text-xs font-medium text-destructive/80 hover:text-destructive disabled:opacity-50">
                    Remove from {team.name}
                  </button>
                )}
              </div>
            );
          })()}
        </DialogContent>
      </Dialog>

      {/* Add an unsold / unassigned player to this team */}
      <Dialog open={addOpen} onOpenChange={(open) => { if (!open && !saving) setAddOpen(false); }}>
        <DialogContent className="sm:max-w-md">
          <DialogTitle>Add a player to {team.name}</DialogTitle>
          {addOpen && (() => {
            const q = addQuery.trim().toLowerCase();
            const shown = teamless.filter((p) => !q || p.name.toLowerCase().includes(q));
            const price = addPrice.trim() === '' ? 0 : parsePrice(addPrice);
            const overPurse = price !== null && spent + price > team.budget;
            const limits = auctionLimits({
              budget: team.budget, spent, squadSize: squad.length,
              minPlayers: team.minPlayers, maxPlayers: team.maxPlayers, basePrice: data.basePrice,
            });
            const overReserve = price !== null && !overPurse && price > limits.maxBid;
            const over = overPurse || overReserve;
            return (
              <div className="space-y-4">
                <p className="text-sm text-muted-foreground -mt-2">
                  Players without a team — unsold at the auction, or never put up. {team.maxPlayers - squad.length} squad
                  slot{team.maxPlayers - squad.length === 1 ? '' : 's'} and {fmt(remaining)} left.
                </p>
                <div className="relative">
                  <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
                  <input value={addQuery} onChange={(e) => setAddQuery(e.target.value)} placeholder="Search by name…"
                    className="w-full h-10 pl-9 pr-3 rounded-xl border border-border bg-input text-sm" />
                </div>
                <ul className="max-h-56 overflow-y-auto space-y-1">
                  {shown.length === 0 && <li className="text-sm text-muted-foreground py-4 text-center">No players match.</li>}
                  {shown.map((p) => (
                    <li key={p.id}>
                      <button onClick={() => setAddPlayerId(p.id)} aria-pressed={addPlayerId === p.id}
                        className={`w-full flex items-center justify-between gap-3 rounded-xl border px-3 py-2 text-left text-sm transition-colors ${addPlayerId === p.id ? 'border-primary bg-primary/10' : 'border-border bg-card hover:bg-muted'}`}>
                        <span className="min-w-0">
                          <span className="block font-medium text-foreground truncate">{p.name}</span>
                          <span className="block text-xs text-muted-foreground truncate">{p.role}</span>
                        </span>
                        <span className={`shrink-0 text-[10px] font-semibold uppercase tracking-wide ${p.isUnsold ? 'text-amber-600 dark:text-amber-400' : 'text-muted-foreground'}`}>
                          {p.isUnsold ? 'Unsold' : 'Not auctioned'}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Price (₹) — leave empty for a free signing</span>
                  <input type="number" min="0" step="1" inputMode="numeric" value={addPrice} placeholder="0"
                    onChange={(e) => setAddPrice(e.target.value)}
                    className="w-full h-11 px-3 rounded-xl border border-border bg-input text-base tabular-nums" />
                  {(price === null || over) && (
                    <span className="block text-xs text-destructive font-semibold">
                      {price === null ? 'Whole rupees, no commas' : overReserve ? reserveRuleMessage(team.name, limits, fmt) : `${fmt(price)} is more than the ${fmt(remaining)} ${team.name} has left`}
                    </span>
                  )}
                </label>
                <div className="flex gap-2">
                  <button onClick={() => setAddOpen(false)} disabled={saving}
                    className="flex-1 h-10 rounded-xl border border-border text-sm font-medium text-muted-foreground hover:text-foreground disabled:opacity-50">
                    Cancel
                  </button>
                  <button onClick={addToTeam} disabled={saving || !addPlayerId || price === null || over}
                    className="flex-1 h-10 rounded-xl bg-green-600 hover:bg-green-500 text-white text-sm font-bold disabled:opacity-40">
                    {saving ? 'Adding…' : 'Add to team'}
                  </button>
                </div>
              </div>
            );
          })()}
        </DialogContent>
      </Dialog>

      {data.canManage && <AuctionChangeLogDialog leagueId={id} open={logOpen} onClose={() => setLogOpen(false)} />}
      {editingTeam && (
        <TeamFormDialog
          leagueId={id}
          team={team}
          teams={data.teams}
          spent={spent}
          squadSize={squad.length}
          sharedSquadSize={data.maxSquadSize !== null}
          rulesLocked={teamless.length === 0}
          onSaved={(saved) => {
            setData(prev => prev && { ...prev, teams: prev.teams.map(t => t.id === saved.id ? saved : t) });
            setEditingTeam(false);
          }}
          onClose={() => setEditingTeam(false)}
        />
      )}

      {sharing && <ShareImageDialog {...sharing} onClose={() => setSharing(null)} />}

      {/* Full player view */}
      <Dialog open={!!cardPlayer} onOpenChange={(open) => { if (!open) setCardPlayer(null); }}>
        <DialogContent className="sm:max-w-2xl p-0 max-h-[92vh] overflow-y-auto bg-transparent ring-0 shadow-none">
          <DialogTitle className="sr-only">{cardPlayer?.name ?? 'Player'} details</DialogTitle>
          {cardPlayer && (
            <PlayerFullView
              player={cardPlayer}
              team={{ name: team.name, colorHex: team.colorHex }}
              leagueName={data.name}
              conductedBy={data.conductedBy}
              onShareSale={() => setSharing(saleShare(id, data.name, cardPlayer, team.name))}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
