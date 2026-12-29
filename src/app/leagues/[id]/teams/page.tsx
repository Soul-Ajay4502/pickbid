'use client';

import { useEffect, useMemo, useState, useCallback } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { toast } from 'sonner';
import { ChevronDown, Download, Eye, FileSpreadsheet, FileText, History, ImageDown, Loader2, Plus, Search, Shield } from 'lucide-react';
import { downloadAuctionResults } from '@/lib/auctionExport';
import AuctionChangeLogDialog from '@/components/league/AuctionChangeLogDialog';
import ShareImageDialog from '@/components/share/ShareImageDialog';
import { teamShare, type ShareProps } from '@/components/share/shareSubjects';
import SquadPosterDialog from '@/components/league/SquadPosterDialog';
import ActionMenu from '@/components/teams/ActionMenu';
import PreAssignDialog, { type PreAssignChange } from '@/components/teams/PreAssignDialog';
import OfficialDialog from '@/components/teams/OfficialDialog';
import TeamCard from '@/components/teams/TeamCard';
import TeamFormDialog from '@/components/teams/TeamFormDialog';
import TeamsHero from '@/components/teams/TeamsHero';
import { displayBroadcast } from '@/components/broadcast/font';
import ConfirmDialog from '@/components/ui/confirm-dialog';
import { downloadTeamwiseRoster, downloadSquadPosters } from '@/lib/squadPdf';
import { useLeagueRevision } from '@/components/league/LeagueChrome';
import '@/components/broadcast/broadcast.css';
import type { LeagueWithPlayers, Team, Player, TeamOfficial } from '@/lib/types';

type SortKey = 'added' | 'name' | 'purse' | 'squad';

type OpenDialog =
  | { kind: 'team'; team?: Team }
  | { kind: 'preassign'; team: Team }
  | { kind: 'official'; team: Team }
  | { kind: 'poster'; teamId?: string };

interface PendingConfirm {
  title: string;
  description: string;
  confirmLabel: string;
  pendingLabel: string;
  run: () => Promise<void>;
}

export default function TeamsPage() {
  const router = useRouter();
  const { id } = useParams<{ id: string }>();
  const [data, setData] = useState<LeagueWithPlayers | null>(null);
  const [dialog, setDialog] = useState<OpenDialog | null>(null);
  const [sharing, setSharing] = useState<ShareProps | null>(null);
  const [logOpen, setLogOpen] = useState(false);
  const [confirming, setConfirming] = useState<PendingConfirm | null>(null);
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<SortKey>('added');
  // Holds 'roster' | 'posters' | a teamId while a PDF is generating
  const [exporting, setExporting] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    const res = await fetch(`/api/leagues/${id}`);
    if (!res.ok) { router.push('/'); return; }
    const json: LeagueWithPlayers = await res.json();
    // Public leagues are viewable by anyone (read-only); private ones stay creator-only
    if (!json.canManage && !json.isPublic) { router.push(`/leagues/${id}`); return; }
    setData(json);
  }, [id, router]);

  // The sidebar can change the roster under this page (an Excel import, Add
  // from Accounts, Reset Auction) — reload when it says it has.
  const leagueRevision = useLeagueRevision();
  useEffect(() => {
    // Inside an async function so the state it sets lands after the fetch,
    // not synchronously in the effect body.
    void (async () => { await fetchData(); })();
  }, [fetchData, leagueRevision]);

  const { playersByTeam, spentByTeam, officialsByTeam } = useMemo(() => {
    const playersByTeam: Record<string, Player[]> = {};
    const spentByTeam: Record<string, number> = {};
    const officialsByTeam: Record<string, TeamOfficial[]> = {};
    for (const p of data?.players ?? []) {
      if (!p.teamId) continue;
      (playersByTeam[p.teamId] ??= []).push(p);
      spentByTeam[p.teamId] = (spentByTeam[p.teamId] ?? 0) + (p.soldPrice ?? 0);
    }
    for (const o of data?.officials ?? []) (officialsByTeam[o.teamId] ??= []).push(o);
    return { playersByTeam, spentByTeam, officialsByTeam };
  }, [data]);

  /** Writes a pre-assignment; throws with a message fit to show. */
  async function savePlayer(player: Player, body: Record<string, unknown>) {
    const res = await fetch(`/api/leagues/${id}/players/${player.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...body, source: 'setup' }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(json.error ?? 'Could not save the change');
    const updated = json as Player;
    setData(prev => prev && { ...prev, players: prev.players.map(p => p.id === updated.id ? updated : p) });
  }

  /**
   * Applies the pre-assign dialog's changes to `team`, in its order (removals
   * first, so they free places). One at a time, because each signing passes the
   * server's squad and purse checks on its own; if one fails, those before it
   * stay saved and the dialog stays open on the rest.
   */
  async function savePreAssigned(team: Team, changes: PreAssignChange[]) {
    let saved = 0;
    try {
      for (const change of changes) {
        await savePlayer(change.player,
          // Clearing `isIcon` clears the role with it on the server
          change.type === 'remove' ? { teamId: null, isIcon: false }
            : change.type === 'role' ? { preAssignedRole: change.role }
              : { teamId: team.id, isIcon: true, preAssignedRole: change.role, soldPrice: null, isUnsold: false });
        saved++;
      }
      setDialog(null);
      toast.success(`${team.name}’s pre-assigned players saved`);
    } catch (err) {
      const reason = err instanceof Error ? err.message : 'Could not save the pre-assigned players';
      toast.error(saved > 0 ? `${saved} of ${changes.length} changes saved. ${changes[saved].player.name}: ${reason}` : reason);
    }
  }

  /** Runs a confirmed action, closing the dialog only if it worked. */
  async function runConfirmed(action: () => Promise<void>, success: string) {
    try {
      await action();
      setConfirming(null);
      toast.success(success);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    }
  }

  async function sendDelete(path: 'teams' | 'officials', body: Record<string, string>, failure: string) {
    const res = await fetch(`/api/leagues/${id}/${path}`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error(failure);
  }

  function confirmRemoveOfficial(official: TeamOfficial) {
    setConfirming({
      title: `Remove ${official.name} from the officials?`,
      description: 'Their details and photo will no longer appear on the squad poster. This cannot be undone.',
      confirmLabel: 'Remove',
      pendingLabel: 'Removing…',
      run: () => runConfirmed(async () => {
        await sendDelete('officials', { officialId: official.id }, 'Could not remove the official');
        setData(prev => prev && { ...prev, officials: prev.officials.filter(o => o.id !== official.id) });
      }, `${official.name} removed`),
    });
  }

  function confirmDeleteTeam(team: Team) {
    const size = playersByTeam[team.id]?.length ?? 0;
    setConfirming({
      title: `Delete ${team.name}?`,
      description: size > 0
        ? `Its ${size} player${size === 1 ? '' : 's'} will be left without a team. This cannot be undone.`
        : 'This cannot be undone.',
      confirmLabel: 'Delete team',
      pendingLabel: 'Deleting…',
      run: () => runConfirmed(async () => {
        await sendDelete('teams', { teamId: team.id }, 'Could not delete the team');
        setData(prev => prev && { ...prev, teams: prev.teams.filter(t => t.id !== team.id) });
        // The server releases the squad too, so take its word for the players
        void fetchData().catch(() => {});
      }, `${team.name} deleted`),
    });
  }

  function handleTeamSaved(saved: Team) {
    setData(prev => prev && {
      ...prev,
      teams: prev.teams.some(t => t.id === saved.id)
        ? prev.teams.map(t => t.id === saved.id ? saved : t)
        : [...prev.teams, saved],
    });
    setDialog(null);
  }

  async function handleExport(kind: 'roster' | 'posters', teamId?: string) {
    if (!data || exporting) return;
    setExporting(teamId ?? kind);
    try {
      if (kind === 'roster') {
        await downloadTeamwiseRoster(data, data.teams, data.players);
        toast.success('Team-wise roster downloaded');
      } else {
        await downloadSquadPosters(data, data.teams, data.players, data.officials ?? [], teamId);
        toast.success(teamId ? 'Squad poster downloaded' : 'Squad posters downloaded');
      }
    } catch {
      toast.error('Export failed — please try again');
    } finally {
      setExporting(null);
    }
  }

  function exportResults() {
    if (!data) return;
    try {
      downloadAuctionResults(data.name, data.teams, data.players);
      toast.success('Auction results downloaded');
    } catch { toast.error('Could not build the Excel file'); }
  }

  if (!data) {
    return (
      <div role="status" aria-label="Loading teams">
        <div className="h-96 bg-muted shimmer" />
        <div className="mx-auto grid max-w-7xl grid-cols-[repeat(auto-fill,minmax(min(100%,15.5rem),1fr))] gap-5 px-4 py-8 sm:px-6">
          {[1, 2, 3, 4].map(n => <div key={n} className="h-128 rounded-2xl bg-muted shimmer" />)}
        </div>
      </div>
    );
  }

  const { teams, players, rosterHidden } = data;
  // Non-creators reach this page only for public leagues — they get a read-only
  // view, so every add/edit/delete affordance is hidden behind canEdit.
  const canEdit = data.canManage;
  const teamless = players.filter(p => !p.teamId);
  // Anyone without a team can still be sold — unsold players re-enter in the
  // next round — so the purse and squad size stay editable until none are left
  const playersLeftForAuction = teamless.length > 0;
  // The auction is complete once it has run (a player sold or marked unsold)
  // and no players are left waiting — at that point adding teams makes no sense.
  const hasAuctionData = players.some(p => (p.teamId && !p.isIcon) || p.isUnsold);
  const auctionComplete = hasAuctionData && teamless.every(p => p.isUnsold);
  const canAddTeam = canEdit && !auctionComplete;

  const purseLeft = (t: Team) => t.budget - (spentByTeam[t.id] ?? 0);
  const squadSize = (t: Team) => playersByTeam[t.id]?.length ?? 0;
  const query = search.trim().toLowerCase();
  const visibleTeams = teams.filter(t =>
    t.name.toLowerCase().includes(query)
    || (playersByTeam[t.id] ?? []).some(p => p.name.toLowerCase().includes(query)));
  if (sort === 'name') visibleTeams.sort((a, b) => a.name.localeCompare(b.name));
  if (sort === 'purse') visibleTeams.sort((a, b) => purseLeft(b) - purseLeft(a));
  if (sort === 'squad') visibleTeams.sort((a, b) => squadSize(b) - squadSize(a));

  return (
    <div className={`broadcast-scope ${displayBroadcast.variable}`}>
      <TeamsHero
        leagueName={data.name}
        backHref={`/leagues/${id}`}
        teams={teams}
        players={players}
        spentByTeam={spentByTeam}
        showTotals={teams.length > 0 && !rosterHidden}
        actions={teams.length > 0 && (
          <>
            {canEdit && (
              <button type="button" onClick={() => setLogOpen(true)} className="toolbar-btn" title="Who changed a price or moved a player, and when">
                <History className="size-3.5" />Change log
              </button>
            )}
            <button type="button" onClick={() => setDialog({ kind: 'poster' })} disabled={!!exporting} className="toolbar-btn">
              <Eye className="size-3.5" />Preview Posters
            </button>
            <ActionMenu
              label="Download teams"
              disabled={!!exporting}
              triggerClassName="toolbar-btn"
              trigger={<>
                {exporting ? <Loader2 className="size-3.5 animate-spin" /> : <Download className="size-3.5" />}
                {exporting ? 'Preparing…' : 'Download'}
                <ChevronDown className="size-3.5" />
              </>}
              groups={[[
                { label: 'Team roster', hint: 'PDF listing every team’s players', Icon: FileText, onSelect: () => handleExport('roster') },
                { label: 'Squad posters', hint: 'PDF with one photo page per team', Icon: ImageDown, onSelect: () => handleExport('posters') },
                { label: 'Auction results', hint: 'Excel with signings, purses and players without a team', Icon: FileSpreadsheet, onSelect: exportResults },
              ]]}
            />
            {canAddTeam && (
              <button type="button" onClick={() => setDialog({ kind: 'team' })}
                className="tm-gold-btn cursor-pointer inline-flex h-9 items-center gap-1.5 rounded-lg px-4 text-[13px] font-semibold">
                <Plus className="size-4" />Add team
              </button>
            )}
          </>
        )}
      />
      <div className="mx-auto max-w-7xl px-4 pb-10 pt-2 sm:px-6">

      {teams.length === 0 ? (
        <div className="flex flex-col items-center rounded-2xl border border-dashed border-border px-6 py-16 text-center">
          <span className="mb-4 flex size-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <Shield className="size-6" />
          </span>
          <h2 className="text-lg font-bold">No teams yet</h2>
          <p className="mt-1 max-w-sm text-sm text-muted-foreground">
            {canAddTeam
              ? 'Add each team with its budget. Then you can pre-assign icon and owner players and start the auction.'
              : 'Teams will show here once the organizer adds them.'}
          </p>
          {canAddTeam && (
            <button type="button" onClick={() => setDialog({ kind: 'team' })}
              className="tm-gold-btn cursor-pointer mt-5 inline-flex h-10 items-center gap-1.5 rounded-lg px-5 text-sm font-semibold">
              <Plus className="size-4" />Add the first team
            </button>
          )}
        </div>
      ) : (
        <>
          {rosterHidden && (
            <p className="mb-6 rounded-xl bg-muted px-4 py-3 text-sm text-muted-foreground">
              The organizer has hidden the full roster, so squad sizes and spending aren’t shown.
            </p>
          )}

          {data.minSquadSize !== null && (
            <p className="mb-5 text-sm text-muted-foreground">
              Every team: minimum {data.minSquadSize}, maximum {data.maxSquadSize} players. Purse reserves cover only the minimum.
              {canEdit && ' Change these under Manage → Squad Limits.'}
            </p>
          )}

          {teams.length > 1 && (
            <div className="mb-5 flex justify-between gap-2">
              <label className="relative min-w-0 flex-1 sm:max-w-sm">
                <span className="sr-only">Find a player or team</span>
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <input type="search" value={search} onChange={e => setSearch(e.target.value)} placeholder="Find a player or team"
                  className="h-10 w-full rounded-lg border border-border bg-card pl-9 pr-3 text-sm" />
              </label>
              {!rosterHidden && (
                <select value={sort} onChange={e => setSort(e.target.value as SortKey)} aria-label="Sort teams"
                  className="h-10 shrink-0 cursor-pointer rounded-lg border border-border bg-card px-3 text-sm font-medium">
                  <option value="added">Order added</option>
                  <option value="name">Name</option>
                  <option value="purse">Purse left</option>
                  <option value="squad">Squad size</option>
                </select>
              )}
            </div>
          )}

          {visibleTeams.length === 0 ? (
            <p className="py-16 text-center text-sm text-muted-foreground">No team or signed player matches “{search.trim()}”.</p>
          ) : (
            <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,15.5rem),1fr))] gap-5">
              {visibleTeams.map(team => (
                <TeamCard
                  key={team.id}
                  team={team}
                  href={`/leagues/${id}/teams/${team.id}`}
                  squad={playersByTeam[team.id] ?? []}
                  officials={officialsByTeam[team.id] ?? []}
                  spent={spentByTeam[team.id] ?? 0}
                  basePrice={data.basePrice}
                  auctionOpen={playersLeftForAuction}
                  rosterHidden={rosterHidden}
                  query={query}
                  exporting={exporting === team.id}
                  exportBusy={!!exporting}
                  onPreviewPoster={() => setDialog({ kind: 'poster', teamId: team.id })}
                  onDownloadPoster={() => handleExport('posters', team.id)}
                  onShare={() => setSharing(teamShare(id, data.name, team, `${squadSize(team)}-${spentByTeam[team.id] ?? 0}`))}
                  manage={canEdit ? {
                    onEdit: () => setDialog({ kind: 'team', team }),
                    onDelete: () => confirmDeleteTeam(team),
                    onPreAssign: () => setDialog({ kind: 'preassign', team }),
                    onAddOfficial: () => setDialog({ kind: 'official', team }),
                    onRemoveOfficial: confirmRemoveOfficial,
                  } : undefined}
                />
              ))}
            </div>
          )}
        </>
      )}
      </div>

      {dialog?.kind === 'team' && (
        <TeamFormDialog
          leagueId={id}
          team={dialog.team}
          teams={teams}
          spent={dialog.team && spentByTeam[dialog.team.id]}
          squadSize={dialog.team && squadSize(dialog.team)}
          sharedSquadSize={data.maxSquadSize !== null}
          // Only an existing team's rules lock; a new one always needs a purse
          rulesLocked={!!dialog.team && !playersLeftForAuction}
          onSaved={handleTeamSaved}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog?.kind === 'preassign' && (() => {
        const current = (playersByTeam[dialog.team.id] ?? []).filter(p => p.isIcon);
        return (
          <PreAssignDialog
            team={dialog.team}
            current={current}
            available={teamless}
            capacity={Math.max(0, dialog.team.maxPlayers - squadSize(dialog.team) + current.length)}
            onSave={changes => savePreAssigned(dialog.team, changes)}
            onClose={() => setDialog(null)}
          />
        );
      })()}
      {dialog?.kind === 'official' && (
        <OfficialDialog
          leagueId={id}
          leagueName={data.name}
          team={dialog.team}
          onAdded={official => {
            setData(prev => prev && { ...prev, officials: [...prev.officials, official] });
            setDialog(null);
          }}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog?.kind === 'poster' && (
        <SquadPosterDialog
          league={data}
          teams={teams}
          players={players}
          officials={data.officials}
          teamId={dialog.teamId}
          onClose={() => setDialog(null)}
        />
      )}
      {confirming && (
        <ConfirmDialog
          open
          title={confirming.title}
          description={confirming.description}
          confirmLabel={confirming.confirmLabel}
          pendingLabel={confirming.pendingLabel}
          onConfirm={confirming.run}
          onClose={() => setConfirming(null)}
        />
      )}
      {sharing && <ShareImageDialog {...sharing} onClose={() => setSharing(null)} />}
      {canEdit && <AuctionChangeLogDialog leagueId={id} open={logOpen} onClose={() => setLogOpen(false)} />}
    </div>
  );
}
