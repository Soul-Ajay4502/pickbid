'use client';

import { useMemo, useState, type CSSProperties } from 'react';
import Link from 'next/link';
import PosterPhoto from '@/components/broadcast/PosterPhoto';
import { formatINR, preAssignedLabel } from '@/lib/utils';
import type { ProfileSeason } from '@/lib/types';

/** A card the auction hasn't placed: slate, so it reads as "no team yet". */
const NO_TEAM_COLOR = '#64748b';
const NO_TEAM_KEY = '__none';

/** The team's colour lifted towards white, so it reads on the night poster. */
const TINT = 'color-mix(in srgb, var(--team) 55%, white)';

/** Teams are per league, so the same side across seasons is matched by name. */
function teamKey(season: ProfileSeason): string {
  return season.teamName ? season.teamName.trim().toLowerCase() : NO_TEAM_KEY;
}

function describe(season: ProfileSeason) {
  if (season.teamName) {
    return {
      stamp: preAssignedLabel(season) ?? 'Sold',
      team: season.teamName,
      price: season.soldPrice != null ? formatINR(season.soldPrice) : preAssignedLabel(season) ?? 'Signed',
    };
  }
  return season.isUnsold
    ? { stamp: 'Unsold', team: 'Unsold', price: null }
    : { stamp: null, team: 'Awaiting auction', price: null };
}

function seasonMonth(iso: string): string {
  return new Date(iso).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
}

/** The player's poster, lit in the colour of their newest team. */
export function PlayerPoster({ name, photo, details, accent }: {
  name: string;
  photo: string | null;
  details: string;
  accent: string;
}) {
  return (
    <section
      style={{ '--team': accent } as CSSProperties}
      className="tm-poster relative h-44 overflow-hidden rounded-2xl border border-white/10 text-white lg:h-[26rem]"
    >
      {/* A slice beside the name on a phone, the whole poster from lg up */}
      <div
        aria-hidden="true"
        className="absolute inset-y-0 right-0 grid w-40 [mask-image:linear-gradient(to_right,transparent,#000_45%)] lg:inset-x-0 lg:bottom-auto lg:h-[80%] lg:w-full lg:[mask-image:linear-gradient(to_top,transparent,#000_40%)]"
      >
        <PosterPhoto photo={photo} name={name} width={640} height={800} initialsClassName="pt-8 text-7xl lg:pt-16 lg:text-[9rem]" />
      </div>
      <div className="absolute left-4 right-36 top-5 lg:inset-x-5 lg:bottom-5 lg:top-auto">
        <h1 className="tm-display text-4xl break-words lg:text-5xl">{name}</h1>
        <p className="mt-1.5 text-xs text-white/75 lg:text-sm">{details}</p>
      </div>
    </section>
  );
}

/** Leagues · teams · top bid, as a lower-third strap. */
export function SeasonStrap({ seasons }: { seasons: ProfileSeason[] }) {
  const leagues = new Set(seasons.map(s => s.leagueId)).size;
  const teams = new Set(seasons.filter(s => s.teamName).map(teamKey)).size;
  const topBid = Math.max(0, ...seasons.map(s => s.soldPrice ?? 0));

  return (
    <div className="tm-strap mt-3 h-10 grid-cols-3 text-center text-xs font-extrabold uppercase tracking-wide">
      <span className="flex items-center justify-center bg-(--tm-gold) text-(--tm-gold-ink)">
        {leagues} {leagues === 1 ? 'league' : 'leagues'}
      </span>
      <span className="flex items-center justify-center bg-foreground text-background">
        {teams} {teams === 1 ? 'team' : 'teams'}
      </span>
      <span className="flex items-center justify-center bg-foreground/10 text-foreground tabular-nums">
        {topBid > 0 ? `Top ${formatINR(topBid)}` : 'No bids yet'}
      </span>
    </div>
  );
}

/** One league on the sheet, opening that season's squad. */
function SeasonTile({ season }: { season: ProfileSeason }) {
  const { stamp, team, price } = describe(season);
  const href = season.teamId ? `/leagues/${season.leagueId}/teams/${season.teamId}` : `/leagues/${season.leagueId}`;

  return (
    <Link
      href={href}
      aria-label={`${season.leagueName}: ${team}${price ? `, ${price}` : ''}`}
      style={{ '--team': season.teamColorHex ?? NO_TEAM_COLOR } as CSSProperties}
      className="tm-team tm-poster relative block h-48 overflow-hidden rounded-2xl border border-white/10 text-white sm:h-56"
    >
      {stamp && (
        <span aria-hidden="true" className="tm-display pointer-events-none absolute -right-1 top-3 -rotate-12 text-5xl uppercase opacity-25 sm:text-6xl" style={{ color: TINT }}>
          {stamp}
        </span>
      )}
      <span className="absolute left-3 top-3 text-[11px] font-bold uppercase tracking-wider text-white/70 sm:left-4 sm:top-4">
        {seasonMonth(season.joinedAt)}
      </span>
      <span className="absolute inset-x-3 bottom-3 sm:inset-x-4 sm:bottom-4">
        <span className="block truncate text-xs font-semibold text-white/80 sm:text-sm">{season.leagueName}</span>
        <span className="tm-display mt-1 line-clamp-2 text-xl uppercase sm:text-[1.7rem]" style={{ color: TINT }}>{team}</span>
        {price && (
          <span className="tm-strap-tag tm-display mt-2 inline-block bg-(--tm-gold) py-0.5 pl-2 pr-4 text-lg tabular-nums text-(--tm-gold-ink) sm:text-2xl">
            {price}
          </span>
        )}
      </span>
    </Link>
  );
}

/** Every league the player has a card in, filterable by team. */
export function SeasonSheet({ seasons }: { seasons: ProfileSeason[] | null }) {
  const [filter, setFilter] = useState<string | null>(null);

  // Newest season first, so a team's chip takes its most recent colour
  const chips = useMemo(() => {
    const byKey = new Map<string, { key: string; label: string; color: string; count: number }>();
    for (const s of seasons ?? []) {
      const key = teamKey(s);
      const chip = byKey.get(key);
      if (chip) chip.count++;
      else byKey.set(key, { key, label: s.teamName ?? 'No team', color: s.teamColorHex ?? NO_TEAM_COLOR, count: 1 });
    }
    return [...byKey.values()];
  }, [seasons]);

  const shown = (seasons ?? []).filter(s => filter === null || teamKey(s) === filter);

  return (
    <section>
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
        <h2 className="tm-display text-3xl uppercase sm:text-4xl">My Teams</h2>
        <p className="text-sm text-muted-foreground">Every league you&rsquo;ve played, newest first</p>
      </div>

      {chips.length > 1 && (
        <div className="-mx-4 mt-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0">
          <button
            type="button"
            aria-pressed={filter === null}
            onClick={() => setFilter(null)}
            className="shrink-0 cursor-pointer rounded-full border border-border px-3.5 py-2 text-[13px] font-bold transition-colors aria-pressed:border-foreground aria-pressed:bg-foreground aria-pressed:text-background"
          >
            All · {seasons?.length ?? 0}
          </button>
          {chips.map(chip => (
            <button
              key={chip.key}
              type="button"
              aria-pressed={filter === chip.key}
              onClick={() => setFilter(filter === chip.key ? null : chip.key)}
              style={{ borderColor: chip.color }}
              className="shrink-0 cursor-pointer rounded-full border px-3.5 py-2 text-[13px] font-bold transition-colors aria-pressed:border-foreground! aria-pressed:bg-foreground aria-pressed:text-background"
            >
              <span aria-hidden="true" className="mr-1.5 inline-block size-2 -skew-x-12 rounded-[2px]" style={{ background: chip.color }} />
              {chip.label} · {chip.count}
            </button>
          ))}
        </div>
      )}

      {seasons === null ? (
        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3.5">
          {[1, 2, 3].map(n => <div key={n} className="h-48 rounded-2xl bg-muted shimmer sm:h-56" />)}
        </div>
      ) : seasons.length === 0 ? (
        <div className="mt-4 rounded-2xl border border-dashed border-border p-8 text-center">
          <p className="font-semibold text-foreground">No leagues yet</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Join a league from its invite link and your teams will show up here.
          </p>
        </div>
      ) : (
        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3.5">
          {shown.map(s => <SeasonTile key={s.playerId} season={s} />)}
        </div>
      )}
    </section>
  );
}
