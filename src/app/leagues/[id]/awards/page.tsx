'use client';

// The league's honours board — Winners, Runners-up, MVP, Best Bowler, or any
// award the organizers name. One screen for both audiences: organizers add,
// edit, rearrange and remove awards; everyone else sees the same board
// read-only. Access is the API's call (public league → anyone, private →
// members); this page renders whatever came back.
//
// Layout: the placings stand on a podium, then the player awards, then the
// special ones (`arrangeAwards`). Within a section the organizers' order holds.

import { useEffect, useMemo, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { toast } from 'sonner';
import {
  AnimatePresence, LayoutGroup, MotionConfig, animate, motion, useMotionValue, useTransform,
} from 'motion/react';
import { ArrowDownUp, ArrowLeft, Lock, Plus, Share2, Sparkles, Star, Trophy, UserRoundCheck } from 'lucide-react';
import ConfirmDialog from '@/components/ui/confirm-dialog';
import AwardCard, { awardRecipient } from '@/components/league/AwardCard';
import AwardPodium from '@/components/league/AwardPodium';
import AwardReorderList from '@/components/league/AwardReorderList';
import { AwardManageMenu, AwardShareButton } from '@/components/league/AwardActions';
import AwardEditorDialog, { AWARD_PRESETS, type RecipientKind } from '@/components/league/AwardEditorDialog';
import { arrangeAwards } from '@/lib/awardTheme';
import { SITE_URL } from '@/lib/seo';
import { copyToClipboard, whatsappShareLink } from '@/lib/utils';
import type { LeagueAward, LeagueAwardsResponse, LeagueNavSummary, Player, Team } from '@/lib/types';

/** Which award the editor is open on. `key` remounts it so its form starts fresh. */
interface EditorState {
  key: number;
  editing: LeagueAward | null;
  preset: { title: string; kind: RecipientKind } | null;
}

/** A number that counts up to its value, drawn straight from a motion value so it never re-renders. */
function CountUp({ value }: { value: number }) {
  const count = useMotionValue(0);
  const rounded = useTransform(() => Math.round(count.get()));
  useEffect(() => {
    const controls = animate(count, value, { duration: 0.9, ease: [0.16, 1, 0.3, 1] });
    return () => controls.stop();
  }, [count, value]);
  return <motion.span className="tabular-nums">{rounded}</motion.span>;
}

const CHIP_IN = {
  hidden: { y: 10, opacity: 0 },
  shown: { y: 0, opacity: 1, transition: { type: 'spring' as const, bounce: 0.35, visualDuration: 0.45 } },
};

function SectionHeading({ icon, title, count, action }: { icon: ReactNode; title: string; count?: number; action?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 mb-4">
      <h2 className="flex items-center gap-2.5 text-lg sm:text-xl font-black tracking-tight">
        <span className="w-8 h-8 rounded-xl bg-muted flex items-center justify-center">{icon}</span>
        {title}
        {count !== undefined && <span className="text-sm font-bold text-muted-foreground tabular-nums">{count}</span>}
      </h2>
      {action}
    </div>
  );
}

export default function LeagueAwardsPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [leagueName, setLeagueName] = useState('');
  const [data, setData] = useState<LeagueAwardsResponse | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [teams, setTeams] = useState<Team[]>([]);
  const [players, setPlayers] = useState<Player[]>([]);
  const [editor, setEditor] = useState<EditorState | null>(null);
  const [deleting, setDeleting] = useState<LeagueAward | null>(null);
  const [rearranging, setRearranging] = useState(false);
  const [savingOrder, setSavingOrder] = useState(false);
  // Cards rise in on the first load only. After an edit, a reorder or a delete
  // they're re-mounted, and should glide to their new place instead.
  const [entrance, setEntrance] = useState(true);
  /** The award just added, which still gets its entrance. */
  const [freshId, setFreshId] = useState<string | null>(null);
  /** The award a shared link (`#award-…`) points at. */
  const [highlightId, setHighlightId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      const [navRes, awardsRes] = await Promise.all([
        fetch(`/api/leagues/${id}/nav`),
        fetch(`/api/leagues/${id}/awards`),
      ]);
      if (!active) return;
      if (!navRes.ok) { router.push('/'); return; }
      const nav = (await navRes.json()) as LeagueNavSummary;
      if (!active) return;
      setLeagueName(nav.name);
      if (awardsRes.status === 403 || awardsRes.status === 401) { setForbidden(true); return; }
      if (!awardsRes.ok) { toast.error('Could not load awards'); return; }
      const awards = (await awardsRes.json()) as LeagueAwardsResponse;
      if (!active) return;
      setData(awards);
      const linked = window.location.hash.match(/^#award-(.+)$/)?.[1];
      if (linked && awards.awards.some((a) => a.id === linked)) setHighlightId(linked);
      // The pickers are for organizers only — nobody else needs the roster here
      if (!awards.canManage) return;
      const [teamsRes, playersRes] = await Promise.all([
        fetch(`/api/leagues/${id}/teams`),
        fetch(`/api/leagues/${id}/players`),
      ]);
      const [teamList, playerList] = await Promise.all([
        teamsRes.ok ? (teamsRes.json() as Promise<Team[]>) : [],
        playersRes.ok ? (playersRes.json() as Promise<Player[]>) : [],
      ]);
      if (!active) return;
      setTeams(teamList.sort((a, b) => a.name.localeCompare(b.name)));
      setPlayers(playerList.sort((a, b) => a.name.localeCompare(b.name)));
    })();
    return () => { active = false; };
  }, [id, router]);

  // Bring a linked award into view once it has rendered
  useEffect(() => {
    if (!highlightId) return;
    const t = setTimeout(() => {
      document.getElementById(`award-${highlightId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 350);
    return () => clearTimeout(t);
  }, [highlightId]);

  const arrangement = useMemo(() => arrangeAwards(data?.awards ?? []), [data]);

  /** Re-reads the list after another organizer changed it under us. */
  async function reloadAwards() {
    const res = await fetch(`/api/leagues/${id}/awards`);
    if (res.ok) setData((await res.json()) as LeagueAwardsResponse);
  }

  function openEditor(editing: LeagueAward | null, preset: EditorState['preset'] = null) {
    setEditor((prev) => ({ key: (prev?.key ?? 0) + 1, editing, preset }));
  }

  function handleSaved(saved: LeagueAward, created: boolean) {
    setEntrance(false);
    setFreshId(created ? saved.id : null);
    setData((prev) => prev && {
      ...prev,
      awards: created ? [...prev.awards, saved] : prev.awards.map((a) => (a.id === saved.id ? saved : a)),
    });
    setEditor(null);
  }

  async function saveOrder(order: string[]) {
    setSavingOrder(true);
    try {
      const res = await fetch(`/api/leagues/${id}/awards`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ order }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error ?? 'Failed to save the order');
      setEntrance(false);
      setData((prev) => prev && { ...prev, awards: json as LeagueAward[] });
      setRearranging(false);
      toast.success('Order saved');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save the order');
      // A 409 means another organizer changed the list — show theirs
      reloadAwards();
      setRearranging(false);
    } finally {
      setSavingOrder(false);
    }
  }

  async function confirmDelete() {
    if (!deleting) return;
    try {
      const res = await fetch(`/api/leagues/${id}/awards/${deleting.id}`, { method: 'DELETE' });
      if (!res.ok && res.status !== 404) throw new Error();
      setEntrance(false);
      setData((prev) => prev && { ...prev, awards: prev.awards.filter((a) => a.id !== deleting.id) });
      toast.success(`${deleting.title} removed`);
      setDeleting(null);
    } catch {
      toast.error('Failed to remove award');
    }
  }

  async function shareBoard() {
    const url = `${SITE_URL}/leagues/${id}/awards`;
    const text = `🏆 ${leagueName} — Honours Board`;
    try {
      if (typeof navigator.share === 'function') { await navigator.share({ text, url }); return; }
      window.open(whatsappShareLink(`${text}\n${url}`), '_blank', 'noopener');
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      if (await copyToClipboard(url)) toast.success('Link copied');
    }
  }

  const backLink = (
    <Link href={`/leagues/${id}`}
      className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors mb-5 group">
      <ArrowLeft className="w-4 h-4 group-hover:-translate-x-0.5 transition-transform" />Back to League
    </Link>
  );

  if (forbidden) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
        {backLink}
        <div className="rounded-3xl border border-border bg-card p-14 text-center text-muted-foreground">
          <Lock className="w-10 h-10 mx-auto mb-3 opacity-30" />
          <p className="font-semibold text-foreground mb-1">Honours Board</p>
          <p className="text-sm">This league is private — its awards are shared with its players and organizers.</p>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-5">
        <div className="h-40 rounded-3xl bg-muted shimmer" />
        <div className="h-72 rounded-3xl bg-muted shimmer" />
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
          {[1, 2, 3].map((n) => <div key={n} className="h-64 rounded-3xl bg-muted shimmer" />)}
        </div>
      </div>
    );
  }

  const { canManage, awards } = data;
  const announced = awards.filter((a) => awardRecipient(a)).length;
  const pending = awards.length - announced;
  const { podium, individual, special } = arrangement;
  const hasPodium = !!(podium.first || podium.second || podium.third.length);
  const movable = individual.length + special.length;
  const reveals = (award: LeagueAward) => entrance || award.id === freshId;

  function cardFor(award: LeagueAward, index: number) {
    const name = awardRecipient(award);
    return (
      <AwardCard
        key={award.id}
        layoutId={award.id}
        award={award}
        index={index}
        reveal={reveals(award)}
        highlight={highlightId === award.id}
        corner={(
          <>
            <AwardShareButton award={award} leagueId={id} leagueName={leagueName} />
            {canManage && <AwardManageMenu award={award} onEdit={() => openEditor(award)} onDelete={() => setDeleting(award)} />}
          </>
        )}
        cta={canManage && !name ? (
          <motion.button type="button" onClick={() => openEditor(award)} whileHover={{ y: -1 }} whileTap={{ scale: 0.95 }}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold bg-primary text-primary-foreground shadow-md">
            <UserRoundCheck className="w-3.5 h-3.5" />Announce winner
          </motion.button>
        ) : undefined}
      />
    );
  }

  /** A dashed tile at the end of a section, so adding never means scrolling back up. */
  function addTile(kind: RecipientKind, label: string) {
    if (!canManage) return null;
    return (
      <motion.button key="add" type="button" layout onClick={() => openEditor(null, { title: '', kind })}
        whileHover={{ y: -4 }} whileTap={{ scale: 0.97 }}
        className="min-h-48 sm:min-h-56 rounded-3xl border-2 border-dashed border-border flex flex-col items-center justify-center gap-3 text-sm font-semibold text-muted-foreground hover:text-primary hover:border-primary/50 hover:bg-primary/5 transition-colors">
        <span className="w-14 h-14 rounded-full bg-muted flex items-center justify-center"><Plus className="w-6 h-6" /></span>
        {label}
      </motion.button>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
        {backLink}

        {/* Hero — this page is client-rendered, so unlike the overview it may fade */}
        <motion.header
          initial={{ y: 18, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ type: 'spring', bounce: 0.2, visualDuration: 0.6 }}
          className="relative overflow-hidden rounded-3xl border border-amber-500/25 bg-linear-to-br from-amber-500/[0.12] via-card to-card p-6 sm:p-8 mb-8"
        >
          <motion.div aria-hidden
            className="absolute -top-28 -left-20 w-80 h-80 rounded-full bg-amber-400/20 blur-3xl pointer-events-none"
            animate={{ transform: ['scale(1)', 'scale(1.18)', 'scale(1)'] }}
            transition={{ duration: 6, ease: 'easeInOut', repeat: Infinity }} />
          <motion.span aria-hidden className="absolute -right-8 -bottom-12 pointer-events-none"
            initial={{ transform: 'rotate(12deg)' }}
            animate={{ transform: ['rotate(12deg)', 'rotate(4deg)', 'rotate(12deg)'] }}
            transition={{ duration: 9, ease: 'easeInOut', repeat: Infinity }}>
            <Trophy className="w-56 h-56 text-amber-500 opacity-[0.07]" />
          </motion.span>
          <div className="relative flex flex-col sm:flex-row sm:items-center justify-between gap-5">
            <div className="flex items-center gap-4 min-w-0">
              <motion.span
                className="w-16 h-16 shrink-0 rounded-3xl bg-linear-to-br from-yellow-200 via-amber-400 to-amber-700 flex items-center justify-center shadow-xl shadow-amber-500/30"
                initial={{ scale: 0.4, rotate: -25 }}
                animate={{ scale: 1, rotate: 0 }}
                whileHover={{ rotate: [0, -14, 11, -6, 0], transition: { duration: 0.6 } }}
                transition={{ type: 'spring', bounce: 0.55, visualDuration: 0.7, delay: 0.1 }}
              >
                <motion.span
                  animate={{ transform: ['translateY(0px)', 'translateY(-3px)', 'translateY(0px)'] }}
                  transition={{ duration: 2.6, ease: 'easeInOut', repeat: Infinity }}>
                  <Trophy className="w-8 h-8 text-white drop-shadow" />
                </motion.span>
              </motion.span>
              <div className="min-w-0">
                <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-gradient-gold leading-tight">Honours Board</h1>
                {leagueName && <p className="text-muted-foreground text-sm mt-0.5 truncate">{leagueName}</p>}
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {awards.length > 0 && (
                <motion.button type="button" onClick={shareBoard} whileTap={{ scale: 0.95 }}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-border bg-background/70 backdrop-blur text-sm font-semibold hover:bg-background transition-colors">
                  <Share2 className="w-4 h-4" />Share
                </motion.button>
              )}
              {canManage && movable > 1 && !rearranging && (
                <motion.button type="button" onClick={() => setRearranging(true)} whileTap={{ scale: 0.95 }}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-border bg-background/70 backdrop-blur text-sm font-semibold hover:bg-background transition-colors">
                  <ArrowDownUp className="w-4 h-4" />Rearrange
                </motion.button>
              )}
              {canManage && (
                <motion.button onClick={() => openEditor(null)} whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.96 }}
                  className="btn-premium inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl font-semibold text-sm">
                  <Plus className="w-4 h-4" />Add Award
                </motion.button>
              )}
            </div>
          </div>
          {awards.length > 0 && (
            <motion.div className="relative flex flex-wrap gap-2 mt-6"
              initial="hidden" animate="shown" transition={{ staggerChildren: 0.08, delayChildren: 0.25 }}>
              <motion.span variants={CHIP_IN} className="px-3 py-1 rounded-full text-xs font-bold bg-amber-500/15 text-amber-700 dark:text-amber-300 ring-1 ring-amber-500/30">
                <CountUp value={awards.length} /> award{awards.length === 1 ? '' : 's'}
              </motion.span>
              <motion.span variants={CHIP_IN} className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 ring-1 ring-emerald-500/30">
                <CountUp value={announced} /> announced
              </motion.span>
              {pending > 0 && (
                <motion.span variants={CHIP_IN} className="px-3 py-1 rounded-full text-xs font-bold bg-muted text-muted-foreground ring-1 ring-border">
                  <CountUp value={pending} /> to be announced
                </motion.span>
              )}
            </motion.div>
          )}
        </motion.header>

        {awards.length === 0 ? (
          <motion.div
            initial={{ y: 24, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ type: 'spring', bounce: 0.2, visualDuration: 0.6, delay: 0.1 }}
            className="relative overflow-hidden rounded-3xl border border-dashed border-border bg-card/50 px-6 py-14 text-center"
          >
            <div className="relative mx-auto w-fit mb-5">
              <div aria-hidden className="absolute inset-0 bg-amber-400/20 rounded-full blur-2xl scale-150" />
              <motion.span className="relative text-6xl select-none inline-block"
                animate={{ transform: ['translateY(0px) rotate(0deg)', 'translateY(-8px) rotate(-6deg)', 'translateY(0px) rotate(0deg)'] }}
                transition={{ duration: 3.2, ease: 'easeInOut', repeat: Infinity }}>
                🏆
              </motion.span>
            </div>
            <h2 className="text-lg font-black mb-1">{canManage ? 'Start your honours board' : 'No awards announced yet'}</h2>
            <p className="text-sm text-muted-foreground max-w-md mx-auto">
              {canManage
                ? 'Celebrate your champions — winners, runners-up, MVP, best batter and bowler, or any award you like. Tap one to begin.'
                : 'The organizers haven’t announced any awards yet. Check back after the final.'}
            </p>
            {canManage && (
              <motion.div className="flex flex-wrap justify-center gap-2 mt-6 max-w-xl mx-auto"
                initial="hidden" animate="shown" transition={{ staggerChildren: 0.05, delayChildren: 0.3 }}>
                {AWARD_PRESETS.slice(0, 6).map((p) => (
                  <motion.button key={p.title} onClick={() => openEditor(null, p)} variants={CHIP_IN}
                    whileHover={{ y: -2 }} whileTap={{ scale: 0.95 }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-sm font-semibold border border-border bg-card hover:border-primary/50 hover:text-primary transition-colors">
                    <Plus className="w-3.5 h-3.5" />{p.title}
                  </motion.button>
                ))}
              </motion.div>
            )}
          </motion.div>
        ) : rearranging ? (
          <AwardReorderList arrangement={arrangement} saving={savingOrder}
            onCancel={() => setRearranging(false)} onSave={saveOrder} />
        ) : (
          // One layout group, so an edited or removed card's neighbours glide
          <LayoutGroup>
            <div className="space-y-12">
              {(hasPodium || canManage) && (
                <section>
                  <SectionHeading icon={<Trophy className="w-4 h-4 text-amber-500" />} title="Champions" />
                  <AwardPodium podium={podium} leagueId={id} leagueName={leagueName} canManage={canManage}
                    onEdit={(a) => openEditor(a)} onDelete={setDeleting} onAdd={(p) => openEditor(null, p)}
                    reveal={entrance} highlightId={highlightId} />
                </section>
              )}

              {(individual.length > 0 || canManage) && (
                <section>
                  <SectionHeading icon={<Star className="w-4 h-4 text-fuchsia-500" />} title="Player awards"
                    count={individual.length || undefined} />
                  <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
                    <AnimatePresence initial={false}>
                      {individual.map((a, i) => cardFor(a, i))}
                      {addTile('player', 'Add a player award')}
                    </AnimatePresence>
                  </div>
                </section>
              )}

              {(special.length > 0 || canManage) && (
                <section>
                  <SectionHeading icon={<Sparkles className="w-4 h-4 text-emerald-500" />} title="Special awards"
                    count={special.length || undefined} />
                  <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
                    <AnimatePresence initial={false}>
                      {special.map((a, i) => cardFor(a, i))}
                      {addTile('name', 'Add a special award')}
                    </AnimatePresence>
                  </div>
                </section>
              )}
            </div>
          </LayoutGroup>
        )}

        {editor && (
          <AwardEditorDialog
            key={editor.key}
            open
            leagueId={id}
            editing={editor.editing}
            preset={editor.preset}
            teams={teams}
            players={players}
            onClose={() => setEditor(null)}
            onSaved={handleSaved}
          />
        )}

        <ConfirmDialog
          open={!!deleting}
          title={deleting ? `Remove “${deleting.title}”?` : ''}
          description="Everyone in the league stops seeing this award. You can add it again later."
          confirmLabel="Remove"
          pendingLabel="Removing…"
          onConfirm={confirmDelete}
          onClose={() => setDeleting(null)}
        />
      </div>
    </MotionConfig>
  );
}
