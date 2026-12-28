'use client';

import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { Check, Eye, Plus, Search, UserRound, Users, PenLine, Clock } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import AwardCard from '@/components/league/AwardCard';
import { awardTone } from '@/lib/awardTheme';
import { AWARD_DETAILS_MAX, AWARD_RECIPIENT_MAX, AWARD_TITLE_MAX } from '@/lib/awardInput';
import { cloudinaryImage, cn } from '@/lib/utils';
import type { LeagueAward, Player, Team } from '@/lib/types';

export type RecipientKind = 'team' | 'player' | 'name' | 'later';

/** Common honours, one tap to fill the title. Anything else is typed. */
export const AWARD_PRESETS: { title: string; kind: RecipientKind }[] = [
  { title: 'Winners', kind: 'team' },
  { title: 'Runners-up', kind: 'team' },
  { title: 'Semi-finalist', kind: 'team' },
  { title: 'Player of the Tournament', kind: 'player' },
  { title: 'Best Batter', kind: 'player' },
  { title: 'Best Bowler', kind: 'player' },
  { title: 'Best Fielder', kind: 'player' },
  { title: 'Best Wicket-Keeper', kind: 'player' },
  { title: 'Emerging Player', kind: 'player' },
  { title: 'Fair Play Award', kind: 'team' },
];

const RECIPIENT_KINDS: { id: RecipientKind; label: string; Icon: typeof Users }[] = [
  { id: 'team', label: 'Team', Icon: Users },
  { id: 'player', label: 'Player', Icon: UserRound },
  { id: 'name', label: 'Someone else', Icon: PenLine },
  { id: 'later', label: 'Announce later', Icon: Clock },
];

const inputClass = 'w-full h-11 px-3.5 rounded-xl border border-border bg-input text-sm focus:outline-none focus:ring-2 focus:ring-primary/30';
const labelClass = 'text-[11px] font-bold text-muted-foreground uppercase tracking-widest';

interface AwardEditorDialogProps {
  open: boolean;
  leagueId: string;
  /** The award being edited, or null to add one. */
  editing: LeagueAward | null;
  /** A preset to start a new award from. */
  preset?: { title: string; kind: RecipientKind } | null;
  teams: Team[];
  players: Player[];
  onClose: () => void;
  onSaved: (award: LeagueAward, created: boolean) => void;
}

/**
 * Add or edit one award, with a live preview of the card it will make. Form
 * state is seeded from the props once — the parent remounts it (a fresh `key`)
 * for each award it opens, rather than syncing state in an effect.
 */
export default function AwardEditorDialog({
  open, leagueId, editing, preset, teams, players, onClose, onSaved,
}: AwardEditorDialogProps) {
  const [title, setTitle] = useState(editing?.title ?? preset?.title ?? '');
  const [kind, setKind] = useState<RecipientKind>(
    editing
      ? editing.teamId ? 'team' : editing.playerId ? 'player' : editing.recipientName ? 'name' : 'later'
      : preset?.kind ?? 'team',
  );
  const [teamId, setTeamId] = useState(editing?.teamId ?? '');
  const [playerId, setPlayerId] = useState(editing?.playerId ?? '');
  const [recipientName, setRecipientName] = useState(
    editing && !editing.teamId && !editing.playerId ? editing.recipientName : '',
  );
  const [details, setDetails] = useState(editing?.details ?? '');
  const [query, setQuery] = useState('');
  const [saving, setSaving] = useState(false);

  const teamById = useMemo(() => new Map(teams.map((t) => [t.id, t])), [teams]);
  const filteredPlayers = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return players;
    return players.filter((p) =>
      p.name.toLowerCase().includes(q) || (p.teamId && teamById.get(p.teamId)?.name.toLowerCase().includes(q)));
  }, [players, query, teamById]);

  // The card as it will look once saved
  const preview: LeagueAward = useMemo(() => {
    const team = kind === 'team' ? teamById.get(teamId) : undefined;
    const player = kind === 'player' ? players.find((p) => p.id === playerId) : undefined;
    const playerTeam = player?.teamId ? teamById.get(player.teamId) : undefined;
    return {
      id: 'preview', leagueId,
      title: title.trim() || 'Award title',
      recipientName: kind === 'name' ? recipientName.trim() : '',
      teamId: team?.id ?? null,
      playerId: player?.id ?? null,
      team: team ? { name: team.name, colorHex: team.colorHex, logoUrl: team.logoUrl } : null,
      player: player
        ? { name: player.name, photo: player.photo, teamName: playerTeam?.name ?? null, teamColor: playerTeam?.colorHex ?? null }
        : null,
      details: details.trim() || null,
      position: 0, createdAt: '', updatedAt: '',
    };
  }, [kind, teamId, playerId, recipientName, title, details, teamById, players, leagueId]);

  function applyPreset(p: (typeof AWARD_PRESETS)[number]) {
    setTitle(p.title);
    // Only steer the recipient while it is still blank — never throw away a pick
    if (!teamId && !playerId && !recipientName.trim()) setKind(p.kind);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    if (!title.trim()) { toast.error('Give the award a title'); return; }
    if (kind === 'team' && !teamId) { toast.error('Pick the team'); return; }
    if (kind === 'player' && !playerId) { toast.error('Pick the player'); return; }
    if (kind === 'name' && !recipientName.trim()) { toast.error('Enter who receives it'); return; }

    setSaving(true);
    try {
      const res = await fetch(editing ? `/api/leagues/${leagueId}/awards/${editing.id}` : `/api/leagues/${leagueId}/awards`, {
        method: editing ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          teamId: kind === 'team' ? teamId : null,
          playerId: kind === 'player' ? playerId : null,
          recipientName: kind === 'name' ? recipientName.trim() : '',
          details: details.trim() || null,
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error ?? 'Failed to save award');
      onSaved(json as LeagueAward, !editing);
      toast.success(editing ? 'Award updated' : 'Award added');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save award');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next && !saving) onClose(); }}>
      <DialogContent className="sm:max-w-4xl p-0 gap-0 overflow-hidden max-h-[92dvh]">
        <MotionConfig reducedMotion="user">
          <div className="grid md:grid-cols-[minmax(0,1fr)_320px] max-h-[92dvh]">
            <form onSubmit={handleSubmit} className="flex flex-col min-h-0">
              <div className="px-6 pt-6 pb-4 border-b border-border">
                <DialogTitle className="text-xl font-black tracking-tight">{editing ? 'Edit Award' : 'Add an Award'}</DialogTitle>
                <DialogDescription className="text-sm text-muted-foreground mt-1">
                  Name any honour — pick a common one or type your own.
                </DialogDescription>
              </div>

              <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
                <div className="space-y-2.5">
                  <label htmlFor="award-title" className={labelClass}>Award</label>
                  <input id="award-title" value={title} onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Winners, Best Bowler, Catch of the Season" maxLength={AWARD_TITLE_MAX}
                    required autoFocus className={inputClass} />
                  <div className="flex flex-wrap gap-1.5">
                    {AWARD_PRESETS.map((p) => (
                      <motion.button key={p.title} type="button" onClick={() => applyPreset(p)}
                        whileHover={{ y: -1 }} whileTap={{ scale: 0.94 }}
                        className={cn('px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors',
                          title === p.title
                            ? 'border-primary bg-primary/10 text-primary shadow-sm'
                            : 'border-border text-muted-foreground hover:text-foreground hover:border-foreground/30 hover:bg-muted/50')}>
                        {p.title}
                      </motion.button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2.5">
                  <p className={labelClass}>Goes to</p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2" role="radiogroup" aria-label="Recipient">
                    {RECIPIENT_KINDS.map((k) => (
                      <motion.button key={k.id} type="button" role="radio" aria-checked={kind === k.id} onClick={() => setKind(k.id)}
                        whileTap={{ scale: 0.95 }}
                        className={cn('relative flex flex-col items-center justify-center gap-1.5 h-[68px] rounded-2xl text-xs font-semibold border border-border transition-colors',
                          kind === k.id ? 'text-primary' : 'text-muted-foreground hover:text-foreground hover:bg-muted/50')}>
                        {/* One highlight that slides to the chosen option */}
                        {kind === k.id && (
                          <motion.span layoutId="award-recipient-kind"
                            className="absolute -inset-px rounded-2xl border border-primary bg-primary/10 shadow-sm"
                            transition={{ type: 'spring', bounce: 0.25, visualDuration: 0.35 }} />
                        )}
                        <k.Icon className="relative w-4.5 h-4.5" />
                        <span className="relative">{k.label}</span>
                      </motion.button>
                    ))}
                  </div>

                  {kind === 'team' && (
                    teams.length === 0
                      ? <p className="text-sm text-muted-foreground py-3">No teams in this league yet.</p>
                      : (
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1">
                          {teams.map((t) => (
                            <motion.button key={t.id} type="button" onClick={() => setTeamId(t.id)} aria-pressed={teamId === t.id}
                              whileTap={{ scale: 0.96 }}
                              className={cn('relative flex items-center gap-2.5 p-2.5 rounded-xl border text-left text-sm font-semibold transition-colors',
                                teamId === t.id ? 'border-primary bg-primary/10 shadow-sm' : 'border-border hover:bg-muted/50')}>
                              <span className="w-8 h-8 shrink-0 rounded-lg flex items-center justify-center text-[11px] font-black text-white"
                                style={{ background: t.colorHex }}>
                                {t.name.split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase()}
                              </span>
                              <span className="truncate">{t.name}</span>
                              {teamId === t.id && (
                                <motion.span className="absolute top-1.5 right-1.5 text-primary"
                                  initial={{ scale: 0, rotate: -45 }} animate={{ scale: 1, rotate: 0 }}
                                  transition={{ type: 'spring', bounce: 0.5, visualDuration: 0.3 }}>
                                  <Check className="w-3.5 h-3.5" />
                                </motion.span>
                              )}
                            </motion.button>
                          ))}
                        </div>
                      )
                  )}

                  {kind === 'player' && (
                    <div className="rounded-2xl border border-border overflow-hidden">
                      <div className="relative border-b border-border">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
                        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={`Search ${players.length} players or a team…`}
                          className="w-full h-11 pl-9 pr-3 bg-transparent text-sm focus:outline-none" />
                      </div>
                      <div className="max-h-60 overflow-y-auto p-1.5">
                        {filteredPlayers.length === 0 && (
                          <p className="text-sm text-muted-foreground text-center py-6">
                            {players.length ? 'No player matches that search.' : 'No players in this league yet.'}
                          </p>
                        )}
                        {filteredPlayers.map((p) => {
                          const team = p.teamId ? teamById.get(p.teamId) : undefined;
                          const selected = playerId === p.id;
                          return (
                            <button key={p.id} type="button" onClick={() => setPlayerId(p.id)} aria-pressed={selected}
                              className={cn('w-full flex items-center gap-3 px-2.5 py-2 rounded-xl text-left transition-colors',
                                selected ? 'bg-primary/10' : 'hover:bg-muted/60')}>
                              <span className="relative w-9 h-9 shrink-0 rounded-full overflow-hidden bg-muted flex items-center justify-center text-[11px] font-black text-muted-foreground">
                                {p.name.split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase()}
                                {p.photo && (
                                  <span className="absolute inset-0 bg-cover bg-top"
                                    style={{ backgroundImage: `url("${cloudinaryImage(p.photo, { w: 72, h: 72 })}")` }} />
                                )}
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="block text-sm font-semibold truncate">{p.name}</span>
                                {team && (
                                  <span className="flex items-center gap-1.5 text-xs text-muted-foreground truncate">
                                    <span className="w-2 h-2 rounded-full shrink-0" style={{ background: team.colorHex }} />{team.name}
                                  </span>
                                )}
                              </span>
                              {selected && <Check className="w-4 h-4 text-primary shrink-0" />}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {kind === 'name' && (
                    <input value={recipientName} onChange={(e) => setRecipientName(e.target.value)}
                      placeholder="Name — an umpire, a volunteer, a guest player…" maxLength={AWARD_RECIPIENT_MAX} className={inputClass} />
                  )}
                  {kind === 'later' && (
                    <p className="text-sm text-muted-foreground rounded-xl bg-muted/50 px-4 py-3">
                      Shows as <span className="font-semibold text-foreground">To be announced</span> until you pick the winner.
                    </p>
                  )}
                </div>

                <div className="space-y-2.5">
                  <label htmlFor="award-details" className={labelClass}>Details <span className="normal-case tracking-normal font-medium">(optional)</span></label>
                  <input id="award-details" value={details} onChange={(e) => setDetails(e.target.value)}
                    placeholder="e.g. 412 runs in 9 matches · ₹25,000 + trophy" maxLength={AWARD_DETAILS_MAX} className={inputClass} />
                </div>
              </div>

              <div className="flex justify-end gap-2 px-6 py-4 border-t border-border bg-muted/30">
                <button type="button" onClick={onClose} disabled={saving}
                  className="px-4 py-2.5 rounded-xl border border-border text-muted-foreground hover:text-foreground transition-colors text-sm font-medium disabled:opacity-50">
                  Cancel
                </button>
                <button type="submit" disabled={saving}
                  className="btn-premium inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl font-semibold text-sm disabled:opacity-50">
                  {saving
                    ? <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    : editing ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                  {editing ? 'Save Changes' : 'Add Award'}
                </button>
              </div>
            </form>

            <aside className="hidden md:flex flex-col gap-4 p-6 border-l border-border bg-linear-to-b from-muted/60 to-muted/20">
              <p className={cn(labelClass, 'flex items-center gap-1.5')}><Eye className="w-3.5 h-3.5" />Live preview</p>
              {/* The card flips over when the award's look changes — Winners to Best Bowler, say */}
              <div style={{ perspective: 1000 }}>
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={awardTone(preview.title)}
                    initial={{ rotateY: -90, opacity: 0 }}
                    animate={{ rotateY: 0, opacity: 1 }}
                    exit={{ rotateY: 90, opacity: 0 }}
                    transition={{ duration: 0.22, ease: [0.4, 0, 0.2, 1] }}
                  >
                    <AwardCard award={preview} reveal={false} />
                  </motion.div>
                </AnimatePresence>
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Everyone who can see this league sees the award on its Honours Board and the league overview.
              </p>
            </aside>
          </div>
        </MotionConfig>
      </DialogContent>
    </Dialog>
  );
}
