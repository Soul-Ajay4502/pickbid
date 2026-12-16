import type { CSSProperties, ReactNode } from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import Stat from '@/components/broadcast/Stat';
import { cloudinaryImage, formatINR } from '@/lib/utils';
import type { Player, Team } from '@/lib/types';

/** The season's dearest player, standing over a match-graphic strap. */
function TopBuy({ player, team }: { player: Player; team?: Team }) {
  return (
    <div className="w-full sm:w-96">
      {player.photo && (
        // Decorative: the strap underneath names the player
        <div aria-hidden="true"
          className="mx-auto hidden h-60 w-48 rounded-t-xl bg-cover bg-center shadow-[0_0_80px_-10px_var(--team)] ring-1 ring-white/25 lg:block"
          style={{ backgroundImage: `url(${JSON.stringify(cloudinaryImage(player.photo, { w: 384, h: 480 }))})` }} />
      )}
      <div className="tm-strap relative h-16 grid-cols-[auto_minmax(0,1fr)_auto] text-white drop-shadow-xl">
        <span className="flex items-center bg-[#d81e3c] pl-4 pr-6 text-sm font-bold">Top buy</span>
        <span className="flex flex-col justify-center bg-linear-to-r from-[#17308f] to-[#0d1a55] px-5">
          <span className="tm-display truncate text-xl leading-tight" title={player.name}>{player.name}</span>
          {team && <span className="truncate text-xs text-white/80">{team.name}</span>}
        </span>
        <span className="tm-display flex items-center bg-(--tm-gold) pl-6 pr-4 text-2xl tabular-nums text-(--tm-gold-ink)">
          {formatINR(player.soldPrice ?? 0)}
        </span>
      </div>
    </div>
  );
}

/** The header: the league, its auction in three numbers, and the top buy. */
export default function TeamsHero({ leagueName, backHref, teams, players, spentByTeam, showTotals, actions }: {
  leagueName: string;
  backHref: string;
  teams: Team[];
  players: Player[];
  spentByTeam: Record<string, number>;
  /** Off when there is nothing to total, or the viewer sees only part of the roster. */
  showTotals: boolean;
  actions: ReactNode;
}) {
  const signed = players.filter(p => p.teamId).length;
  const places = teams.reduce((sum, t) => sum + t.maxPlayers, 0);
  const purse = teams.reduce((sum, t) => sum + t.budget, 0);
  const spent = teams.reduce((sum, t) => sum + (spentByTeam[t.id] ?? 0), 0);
  const unsold = players.filter(p => p.isUnsold).length;
  const waiting = players.filter(p => !p.teamId && !p.isUnsold).length;
  const topBuy = showTotals
    ? players.reduce<Player | null>((top, p) => (p.teamId && (p.soldPrice ?? 0) > (top?.soldPrice ?? 0) ? p : top), null)
    : null;
  const topTeam = teams.find(t => t.id === topBuy?.teamId);

  return (
    <header className="tm-header" style={{ '--team': topTeam?.colorHex ?? '#507dff' } as CSSProperties}>
      <div className="mx-auto max-w-7xl px-4 pb-6 pt-6 sm:px-6">
        <Link href={backHref}
          className="group inline-flex items-center gap-1.5 text-sm font-medium transition-opacity hover:opacity-75">
          <ArrowLeft className="size-4 transition-transform group-hover:-translate-x-0.5" /> Back to League
        </Link>
        <div className="mt-6 flex flex-col gap-8 lg:mt-2 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0 lg:pb-2">
            <h1 className="tm-display text-6xl sm:text-7xl">Teams</h1>
            <p className="mt-3 text-base font-medium">
              {leagueName}{teams.length > 0 && `, ${teams.length} team${teams.length === 1 ? '' : 's'}`}
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-2">{actions}</div>
          </div>
          {topBuy && <TopBuy player={topBuy} team={topTeam} />}
        </div>

        {showTotals && (
          <section aria-label="League summary"
            className="mt-6 grid grid-cols-2 divide-border overflow-hidden rounded-xl border border-border bg-card md:grid-cols-[1fr_1.6fr_1fr] md:divide-x">
            <Stat label="Players signed" value={signed} of={`of ${places} places`} />
            <div className="border-border max-md:order-last max-md:col-span-2 max-md:border-t">
              <Stat label="Purse spent" value={formatINR(spent)} of={`of ${formatINR(purse)}`}>
                {/* One segment per team, so the bar also shows who spent it */}
                <div className="mt-3 flex h-2 gap-px overflow-hidden rounded-full bg-muted" aria-hidden="true">
                  {purse > 0 && teams.map(t => (
                    <span key={t.id} className="h-full shrink-0"
                      style={{ width: `${((spentByTeam[t.id] ?? 0) / Math.max(purse, spent)) * 100}%`, background: t.colorHex }} />
                  ))}
                </div>
              </Stat>
            </div>
            <Stat label="Without a team" value={waiting + unsold}
              of={waiting + unsold === 0
                ? 'everyone is placed'
                : [waiting > 0 && `${waiting} to auction`, unsold > 0 && `${unsold} unsold`].filter(Boolean).join(', ')} />
          </section>
        )}
      </div>
    </header>
  );
}
