'use client';

import type { ReactNode } from 'react';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { TeamCrest } from '@/components/tournament/HubUi';
import { displayBroadcast } from '@/components/broadcast/font';
import { cn } from '@/lib/utils';
import type { Standing } from '@/lib/standings';
import type { Match } from '@/lib/types';

/**
 * One team's whole season, opened from its points-table row: the record
 * that put it there, then every match it's in — live, played and still to
 * play — drawn by the caller's own `renderCard`, so organizer actions work
 * here exactly as on the lists.
 */
export default function TeamScheduleDialog({ standing, position, live, results, fixtures, renderCard, onClose }: {
  standing: Standing;
  position: number;
  /** This team's matches, each list already filtered and in display order. */
  live: Match[];
  results: Match[];
  fixtures: Match[];
  renderCard: (m: Match) => ReactNode;
  onClose: () => void;
}) {
  const { team } = standing;
  const sections = [
    { key: 'live', label: 'On air', list: live },
    { key: 'results', label: 'Results', list: results },
    { key: 'fixtures', label: 'Upcoming', list: fixtures },
  ].filter((s) => s.list.length > 0);
  const stats = [
    { label: 'Pos', value: standing.played ? position : '—' },
    { label: 'P', value: standing.played },
    { label: 'W', value: standing.won },
    { label: 'L', value: standing.lost },
    { label: 'Pts', value: standing.points },
  ];

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      {/* Portalled out of the page, so it brings the broadcast scope the cards are drawn in */}
      <DialogContent className={cn('broadcast-scope max-h-[88dvh] gap-0 overflow-y-auto p-0 sm:max-w-2xl', displayBroadcast.variable)}>
        <header className="sticky top-0 z-10 border-b border-border bg-popover/95 px-5 pb-4 pt-5 backdrop-blur"
          style={{ boxShadow: `inset 0 3px 0 ${team.colorHex}` }}>
          <div className="flex items-center gap-3 pr-8">
            <TeamCrest name={team.name} color={team.colorHex} logoUrl={team.logoUrl} size={44} />
            <div className="min-w-0">
              <DialogTitle className="tm-display truncate text-2xl leading-tight">{team.name}</DialogTitle>
              <DialogDescription className="text-xs">
                {results.length} played · {fixtures.length} to play{live.length ? ' · live now' : ''}
              </DialogDescription>
            </div>
          </div>
          <dl className="mt-4 grid grid-cols-5 gap-1.5">
            {stats.map((s) => (
              <div key={s.label} className="rounded-lg bg-muted/60 py-1.5 text-center">
                <dt className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{s.label}</dt>
                <dd className="tm-display text-lg tabular-nums">{s.value}</dd>
              </div>
            ))}
          </dl>
        </header>

        <div className="space-y-6 px-5 py-5">
          {sections.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-border px-6 py-10 text-center text-sm text-muted-foreground">
              {team.name} has no matches scheduled yet.
            </p>
          ) : sections.map((s) => (
            <section key={s.key} aria-labelledby={`team-schedule-${s.key}`}>
              <h3 id={`team-schedule-${s.key}`} className="mb-3 flex items-center gap-3">
                <span className="tm-strap-tag tm-display bg-foreground py-1 pl-3 pr-6 text-sm uppercase text-background">{s.label}</span>
                <span className="text-xs font-medium text-muted-foreground">{s.list.length}</span>
                <span aria-hidden="true" className="h-px flex-1 bg-border" />
              </h3>
              <div className="grid gap-3 sm:grid-cols-2">{s.list.map(renderCard)}</div>
            </section>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
