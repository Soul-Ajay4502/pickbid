'use client';

import { useState } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { useRouter, usePathname } from 'next/navigation';
import { toast } from 'sonner';
import {
  LayoutGrid, UserPlus, Users, BarChart2, Activity, Trophy, Handshake, ShieldCheck,
  ReceiptText, Palette, Globe, Lock, CopyPlus, RotateCcw, Award, Eye, EyeOff, Trash2,
  ChevronDown, Settings2, UserRoundPlus, BarChart3, FileSpreadsheet, Images, Radio, Medal,
} from 'lucide-react';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import ConfirmDialog from '@/components/ui/confirm-dialog';
import CoOrganizersModal from '@/components/CoOrganizersModal';
import PlayerAccessModal from '@/components/league/PlayerAccessModal';
import AddPlayerFromAccountModal from '@/components/league/AddPlayerFromAccountModal';
import ImportPlayersModal from '@/components/league/ImportPlayersModal';
import BulkPhotoUploadModal from '@/components/league/BulkPhotoUploadModal';
import TemplateSelector from '@/components/TemplateSelector';
import type { LeagueNavSummary } from '@/lib/types';
import { validSquadRange } from '@/lib/auctionRules';
import type { CardStyleId } from '@/lib/cardStyles';

// It draws nine real cards, and the rail is on every league screen
const CardStyleSelector = dynamic(() => import('@/components/CardStyleSelector'), {
  loading: () => <p className="py-8 text-center text-sm text-muted-foreground">Loading styles…</p>,
});

/** One navigation destination in the rail. */
interface NavLink {
  href: string;
  label: string;
  Icon: typeof Users;
  title?: string;
}

interface LeagueSidebarProps {
  leagueId: string;
  nav: LeagueNavSummary;
  /** Re-reads the summary after an action changed it. */
  refresh: () => void;
  /**
   * Announces that league state changed, so the page in the content column can
   * reload. The rail's actions edit the same league the page is rendering —
   * without this, toggling Public or picking a template would leave the league
   * page showing the old answer until a manual reload.
   */
  notifyChanged: () => void;
  /** Set by the mobile drawer so it closes itself after any navigation. */
  onNavigate?: () => void;
}

/**
 * The league workspace's navigation rail, rendered by `LeagueChrome` on every
 * non-immersive `/leagues/[id]/*` screen.
 *
 * Two kinds of thing live here, deliberately separated: the top groups are
 * plain links — prefetched, with the active one highlighted — while everything
 * under *Manage* is an action that mutates the league. The actions are
 * collapsed by default, because an organizer navigates many times per session
 * and changes a setting rarely.
 *
 * Every visibility rule below mirrors the league page's old toolbar, which in
 * turn mirrors what the API will actually allow — the rail never offers a
 * button the handler would answer 403 to.
 */
export default function LeagueSidebar({
  leagueId, nav, refresh, notifyChanged, onNavigate,
}: LeagueSidebarProps) {
  const router = useRouter();
  const pathname = usePathname();
  const base = `/leagues/${leagueId}`;

  const [manageOpen, setManageOpen] = useState(false);
  const [templateOpen, setTemplateOpen] = useState(false);
  const [coOrgOpen, setCoOrgOpen] = useState(false);
  const [addFromAccountOpen, setAddFromAccountOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [bulkPhotosOpen, setBulkPhotosOpen] = useState(false);
  const [playerAccessOpen, setPlayerAccessOpen] = useState(false);
  const [squadOpen, setSquadOpen] = useState(false);
  const [squadMin, setSquadMin] = useState('1');
  const [squadMax, setSquadMax] = useState('15');
  const [squadSaving, setSquadSaving] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [withdrawOpen, setWithdrawOpen] = useState(false);
  const [pending, setPending] = useState<'public' | 'certificates' | null>(null);

  const certificatesReleased = !!nav.certificatesReleasedAt;
  const rosterLocked = !nav.rosterVisibleToPlayers || !nav.playersCanDeleteCards;

  // `canManage` gets the full workspace; everyone else gets the read-only
  // screens a public league exposes, exactly as the toolbar did.
  const sections: { heading?: string; items: NavLink[] }[] = nav.canManage
    ? [
      { items: [{ href: base, label: 'Overview', Icon: LayoutGrid }] },
      {
        heading: 'Squad',
        items: [
          { href: `${base}/players/new`, label: 'Add Player', Icon: UserPlus },
          { href: `${base}/teams`, label: 'Teams', Icon: Users },
          { href: `${base}/matches`, label: 'Matches', Icon: BarChart2 },
        ],
      },
      {
        heading: 'Insights',
        items: [
          { href: `${base}/analytics`, label: 'Analytics', Icon: Activity },
          { href: `${base}/leaderboard`, label: 'Leaderboard', Icon: Trophy },
          {
            href: `${base}/stats`, label: 'Player Stats', Icon: BarChart3,
            title: 'Batting, bowling and fielding boards from matches scored ball by ball',
          },
          {
            href: `${base}/awards`, label: 'Awards', Icon: Medal,
            title: 'Winners, runners-up, MVP and any other honours you hand out',
          },
        ],
      },
      {
        heading: 'League',
        items: [
          {
            href: `${base}/hub`, label: 'Tournament Hub', Icon: Radio,
            title: 'Your tournament’s public website — address, details, sections, QR code',
          },
          { href: `${base}/sponsors/manage`, label: 'Sponsors', Icon: Handshake },
          {
            href: `${base}/identity`, label: 'Documents', Icon: ShieldCheck,
            title: 'Identity proofs and payment receipts — organizers only',
          },
          {
            href: `${base}/ledger`, label: 'Ledger', Icon: ReceiptText,
            title: 'Income & expenses — optional, and only shared once you publish it',
          },
        ],
      },
    ]
    : [
      { items: [{ href: base, label: 'Overview', Icon: LayoutGrid }] },
      ...(nav.isPublic
        ? [{
          heading: 'Explore',
          items: [
            { href: `${base}/teams`, label: 'Teams', Icon: Users },
            { href: `${base}/matches`, label: 'Matches', Icon: BarChart2 },
            { href: `${base}/analytics`, label: 'Analytics', Icon: Activity },
            { href: `${base}/leaderboard`, label: 'Leaderboard', Icon: Trophy },
            { href: `${base}/stats`, label: 'Player Stats', Icon: BarChart3 },
            { href: `${base}/awards`, label: 'Awards', Icon: Medal },
            { href: `${base}/sponsors`, label: 'Sponsors', Icon: Handshake },
          ],
        }]
        : []),
      // A private league's awards are for its members — the awards API's rule.
      // On a public one they're already under Explore.
      ...(nav.isMember && !nav.isPublic
        ? [{ items: [{ href: `${base}/awards`, label: 'Awards', Icon: Medal }] }]
        : []),
      // Members only, and only once the organizers published something — the
      // same rule the ledger API enforces, so this never offers a 403.
      ...(nav.isMember && nav.ledgerPublished
        ? [{ items: [{ href: `${base}/ledger`, label: 'Ledger', Icon: ReceiptText }] }]
        : []),
    ];

  /** Overview matches exactly; every other item also matches its sub-routes. */
  function isActive(href: string): boolean {
    if (href === base) return pathname === base;
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  async function patchLeague(body: Record<string, unknown>) {
    const res = await fetch(`/api/leagues/${leagueId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const result = await res.json();
    if (!res.ok) throw new Error(result.error ?? 'Request failed');
    return result;
  }

  /** Any action that changed the league: re-read the rail *and* the page. */
  function changed() {
    refresh();
    notifyChanged();
  }

  async function saveSquadLimits(e: React.FormEvent) {
    e.preventDefault();
    const minSquadSize = Number(squadMin), maxSquadSize = Number(squadMax);
    if (!validSquadRange(minSquadSize, maxSquadSize)) {
      toast.error('Squad sizes must be whole numbers: 11 ≤ minimum ≤ maximum ≤ 100');
      return;
    }
    setSquadSaving(true);
    try {
      await patchLeague({ minSquadSize, maxSquadSize });
      toast.success('Squad limits updated for every team');
      changed();
      setSquadOpen(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to save squad limits');
    } finally {
      setSquadSaving(false);
    }
  }

  async function handleTemplateChange(templateId: string) {
    try {
      await patchLeague({ templateId });
      toast.success('Template updated');
      changed();
    } catch {
      toast.error('Failed to save template');
    }
  }

  async function handleCardStyleChange(cardStyle: CardStyleId) {
    try {
      await patchLeague({ cardStyle });
      toast.success('Card style updated');
      changed();
    } catch {
      toast.error('Failed to save card style');
    }
  }

  async function handleTogglePublic() {
    setPending('public');
    try {
      const updated = await patchLeague({ isPublic: !nav.isPublic });
      toast.success(updated.isPublic
        ? `League is now public · Code: ${updated.joinCode}`
        : 'League set to private');
      changed();
    } catch { toast.error('Failed to update visibility'); }
    finally { setPending(null); }
  }

  /**
   * Release participation certificates to every player, or withdraw them.
   * Releasing is only the gate — nothing is generated up front — so it goes
   * through without a prompt. Withdrawing takes a download away from people who
   * may already have been told it's there, so that one confirms first.
   */
  async function setCertificates(next: boolean) {
    setPending('certificates');
    try {
      await patchLeague({ certificatesReleased: next });
      toast.success(next
        ? 'Certificates released — players can download theirs from their profile'
        : 'Certificates withdrawn');
      changed();
      setWithdrawOpen(false);
    } catch { toast.error('Failed to update certificates'); }
    finally { setPending(null); }
  }

  async function handleResetAuction() {
    try {
      const res = await fetch(`/api/leagues/${leagueId}/auction/reset`, { method: 'POST' });
      if (!res.ok) throw new Error();
      const { reset } = await res.json();
      toast.success(`Auction reset — ${reset} player${reset === 1 ? '' : 's'} cleared`);
      changed();
      setResetOpen(false);
    } catch {
      // Dialog stays open so the organizer can retry without re-confirming.
      toast.error('Failed to reset auction');
    }
  }

  async function handleDeleteLeague() {
    try {
      const res = await fetch(`/api/leagues/${leagueId}`, { method: 'DELETE' });
      if (!res.ok) throw new Error();
      toast.success('League deleted');
      // Deliberately leaves the dialog spinning until the route change lands —
      // the league is gone, so re-enabling this screen would only show a 404.
      router.push('/');
    } catch {
      toast.error('Failed to delete league');
    }
  }

  return (
    <>
      <nav className="flex flex-col gap-5" aria-label="League navigation">
        {sections.map((section, i) => (
          <div key={section.heading ?? `section-${i}`}>
            {section.heading && <p className="rail-heading">{section.heading}</p>}
            <div className="flex flex-col gap-0.5">
              {section.items.map(({ href, label, Icon, title }) => (
                <Link
                  key={href}
                  href={href}
                  title={title}
                  onClick={onNavigate}
                  aria-current={isActive(href) ? 'page' : undefined}
                  className="rail-link"
                >
                  <span className="rail-icon"><Icon className="w-3.5 h-3.5" /></span>
                  <span className="truncate">{label}</span>
                </Link>
              ))}
            </div>
          </div>
        ))}

        {/* Management actions — mutations, not destinations, hence the split. */}
        {nav.canManage && (
          <div className={`rounded-xl border transition-colors ${manageOpen
            ? 'border-sidebar-border bg-background/60 shadow-sm'
            : 'border-dashed border-sidebar-border'}`}
          >
            <button
              onClick={() => setManageOpen((v) => !v)}
              aria-expanded={manageOpen}
              className="rail-link justify-between rounded-xl!"
            >
              <span className="flex items-center gap-2.5">
                <span className="rail-icon"><Settings2 className="w-3.5 h-3.5" /></span>
                <span className="font-semibold">Manage League</span>
                {/* The collapsed group still says when one of its switches is
                    in a state the organizer's own view won't show them. */}
                {!manageOpen && (rosterLocked || certificatesReleased) && (
                  <span
                    className="w-1.5 h-1.5 rounded-full bg-amber-500"
                    title={rosterLocked ? 'Player access is restricted' : 'Certificates are released'}
                  />
                )}
              </span>
              <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${manageOpen ? 'rotate-180' : ''}`} />
            </button>

            {manageOpen && (
              <div className="flex flex-col gap-0.5 px-1 pb-2 pt-1">
                <p className="rail-heading pt-1">Roster</p>
                {/* Adding a player mutates the roster, so it belongs with the
                    actions rather than beside the Add Player link above. */}
                <button
                  onClick={() => setAddFromAccountOpen(true)}
                  title="Add someone who already has a PickBid account — no form to fill"
                  className="rail-link"
                >
                  <UserRoundPlus className="w-4 h-4 shrink-0" />Add from Accounts
                </button>

                <button
                  onClick={() => setImportOpen(true)}
                  title="Add many players at once from a registration spreadsheet (.xlsx or .csv)"
                  className="rail-link"
                >
                  <FileSpreadsheet className="w-4 h-4 shrink-0" />Import from Excel
                </button>

                <button
                  onClick={() => setBulkPhotosOpen(true)}
                  disabled={nav.playerCount === 0}
                  title={nav.playerCount === 0
                    ? 'Add players first'
                    : 'Add photos to many cards at once — matched to players by file name'}
                  className="rail-link"
                >
                  <Images className="w-4 h-4 shrink-0" />Bulk Photos
                </button>

                <p className="rail-heading pt-3">Setup</p>
                <button onClick={() => setTemplateOpen(true)} className="rail-link">
                  <Palette className="w-4 h-4 shrink-0" />Card Design
                </button>
                <button
                  onClick={() => {
                    setSquadMin(String(nav.minSquadSize ?? 11));
                    setSquadMax(String(nav.maxSquadSize ?? 15));
                    setSquadOpen(true);
                  }}
                  title="Minimum squad for purse reserves; maximum for extended squads"
                  className="rail-link"
                >
                  <Users className="w-4 h-4 shrink-0" />Squad Limits
                </button>

                <button
                  onClick={() => setPlayerAccessOpen(true)}
                  title="Control whether players can see the full roster and delete their own card"
                  className={`rail-link ${rosterLocked ? 'rail-link-flagged' : ''}`}
                >
                  {rosterLocked ? <EyeOff className="w-4 h-4 shrink-0" /> : <Eye className="w-4 h-4 shrink-0" />}
                  <span className="truncate">Player Access</span>
                  {rosterLocked && (
                    <span className="ml-auto shrink-0 rounded-full bg-amber-500/15 px-1.5 py-px text-[10px] font-bold uppercase tracking-wide">
                      Limited
                    </span>
                  )}
                </button>

                {/* Only the creator manages who co-organizes — the platform
                    owner deliberately doesn't inherit this one. */}
                {nav.isCreator && (
                  <button
                    onClick={() => setCoOrgOpen(true)}
                    title="Invite trusted people to help run this league"
                    className="rail-link"
                  >
                    <ShieldCheck className="w-4 h-4 shrink-0" />Co-Organizers
                  </button>
                )}

                <p className="rail-heading pt-3">Season</p>
                <button onClick={handleTogglePublic} disabled={pending === 'public'} className="rail-link">
                  {pending === 'public'
                    ? <span className="w-4 h-4 shrink-0 border-2 border-current/30 border-t-current rounded-full animate-spin" />
                    : nav.isPublic ? <Lock className="w-4 h-4 shrink-0" /> : <Globe className="w-4 h-4 shrink-0" />}
                  {nav.isPublic ? 'Make Private' : 'Make Public'}
                </button>

                <button
                  onClick={() => (certificatesReleased ? setWithdrawOpen(true) : setCertificates(true))}
                  disabled={pending === 'certificates' || nav.playerCount === 0}
                  className={`rail-link ${certificatesReleased ? 'rail-link-flagged' : ''}`}
                  title={nav.playerCount === 0
                    ? 'Add players before releasing certificates'
                    : certificatesReleased
                      ? `Released ${new Date(nav.certificatesReleasedAt!).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })} — click to withdraw`
                      : 'Let every player download a participation certificate from their profile'}
                >
                  {pending === 'certificates'
                    ? <span className="w-4 h-4 shrink-0 border-2 border-current/30 border-t-current rounded-full animate-spin" />
                    : <Award className="w-4 h-4 shrink-0" />}
                  <span className="truncate">
                    {certificatesReleased ? 'Certificates Released' : 'Release Certificates'}
                  </span>
                </button>

                <Link
                  href={`${base}/clone`}
                  onClick={onNavigate}
                  title="Create a copy of this league"
                  className="rail-link"
                >
                  <CopyPlus className="w-4 h-4 shrink-0" />Clone League
                </Link>

                {(nav.hasAuctionData || nav.isCreator) && (
                  <p className="rail-heading pt-3 text-destructive/70!">Danger Zone</p>
                )}
                {nav.hasAuctionData && (
                  <button
                    onClick={() => setResetOpen(true)}
                    title="Clear all sold players and unsold flags"
                    className="rail-link rail-link-danger"
                  >
                    <RotateCcw className="w-4 h-4 shrink-0" />Reset Auction
                  </button>
                )}

                {nav.isCreator && (
                  <button onClick={() => setDeleteOpen(true)} className="rail-link rail-link-danger">
                    <Trash2 className="w-4 h-4 shrink-0" />Delete League
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </nav>

      <Dialog open={squadOpen} onOpenChange={(open) => { if (!squadSaving) setSquadOpen(open); }}>
        <DialogContent className="sm:max-w-md">
          <DialogTitle>League Squad Limits</DialogTitle>
          <p className="text-sm text-muted-foreground">
            Applies to every team. Reserve money only to reach the minimum; buy extra players up to the maximum with the remaining purse.
          </p>
          {nav.minSquadSize === null && (
            <p className="text-xs text-muted-foreground">
              Until you save, each team keeps its existing exact squad size. Saving also restricts new match setups to that team&apos;s own players.
            </p>
          )}
          <form onSubmit={saveSquadLimits} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1">
                <span className="text-xs font-semibold">Minimum players</span>
                <input type="number" min="11" max="100" step="1" required value={squadMin}
                  onChange={(e) => setSquadMin(e.target.value)} disabled={squadSaving}
                  className="w-full h-10 px-3 rounded-xl border border-border bg-input text-sm" />
              </label>
              <label className="space-y-1">
                <span className="text-xs font-semibold">Maximum players</span>
                <input type="number" min={Math.max(11, Number(squadMin) || 1)} max="100" step="1" required value={squadMax}
                  onChange={(e) => setSquadMax(e.target.value)} disabled={squadSaving}
                  className="w-full h-10 px-3 rounded-xl border border-border bg-input text-sm" />
              </label>
            </div>
            <p className="text-xs text-muted-foreground">
              Maximum cannot be lower than any team&apos;s current squad. Match lineups are selected separately; auction signings and prices stay unchanged.
            </p>
            <button type="submit" disabled={squadSaving} className="btn-premium w-full h-10 rounded-xl text-sm font-semibold disabled:opacity-50">
              {squadSaving ? 'Saving…' : 'Save for every team'}
            </button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Card style and colours. A dialog rather than the inline panel it replaces — the
          rail is on every screen, and only the league page had room below its
          header for a panel. */}
      <Dialog open={templateOpen} onOpenChange={setTemplateOpen}>
        <DialogContent className="sm:max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogTitle className="text-gradient-green">Card Design</DialogTitle>
          <p className="text-sm text-muted-foreground -mt-2">
            Applies to every player card in this league, exports included.
          </p>
          <h3 className="text-sm font-semibold">Colour</h3>
          <TemplateSelector value={nav.templateId} onChange={handleTemplateChange} />
          <h3 className="mt-2 text-sm font-semibold">Style</h3>
          <CardStyleSelector
            value={nav.cardStyle}
            onChange={handleCardStyleChange}
            templateId={nav.templateId}
            leagueName={nav.name}
          />
        </DialogContent>
      </Dialog>

      {playerAccessOpen && (
        <PlayerAccessModal
          leagueId={leagueId}
          rosterVisibleToPlayers={nav.rosterVisibleToPlayers}
          playersCanDeleteCards={nav.playersCanDeleteCards}
          isPublic={nav.isPublic}
          onSaved={changed}
          onClose={() => setPlayerAccessOpen(false)}
        />
      )}

      {coOrgOpen && (
        <CoOrganizersModal
          leagueId={leagueId}
          onClose={(didChange) => { setCoOrgOpen(false); if (didChange) changed(); }}
        />
      )}

      {addFromAccountOpen && (
        <AddPlayerFromAccountModal
          leagueId={leagueId}
          onClose={(didChange) => { setAddFromAccountOpen(false); if (didChange) changed(); }}
        />
      )}

      {importOpen && (
        <ImportPlayersModal
          leagueId={leagueId}
          onClose={(didChange) => { setImportOpen(false); if (didChange) changed(); }}
        />
      )}

      {bulkPhotosOpen && (
        <BulkPhotoUploadModal
          leagueId={leagueId}
          leagueName={nav.name}
          onClose={(didChange) => { setBulkPhotosOpen(false); if (didChange) changed(); }}
        />
      )}

      <ConfirmDialog
        open={withdrawOpen}
        title="Withdraw certificates?"
        description="Players lose the download from their profile until you release again."
        confirmLabel="Withdraw"
        pendingLabel="Withdrawing…"
        onConfirm={() => setCertificates(false)}
        onClose={() => setWithdrawOpen(false)}
      />

      <ConfirmDialog
        open={resetOpen}
        title="Reset the auction?"
        description="Every sold player is removed from their team and unsold flags are cleared. Pre-assigned icon players stay on their teams. This cannot be undone."
        confirmLabel="Reset auction"
        pendingLabel="Resetting…"
        onConfirm={handleResetAuction}
        onClose={() => setResetOpen(false)}
      />

      <ConfirmDialog
        open={deleteOpen}
        title="Delete this league?"
        description={
          <>
            <strong className="text-foreground">{nav.name}</strong> and all {nav.playerCount} player
            card{nav.playerCount === 1 ? '' : 's'} will be removed, along with its teams, matches,
            sponsors and ledger. This cannot be undone.
          </>
        }
        confirmLabel="Delete league"
        pendingLabel="Deleting…"
        onConfirm={handleDeleteLeague}
        onClose={() => setDeleteOpen(false)}
      />
    </>
  );
}
