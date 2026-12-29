/**
 * The Tournament Hub's building blocks. Server components: they render into
 * the ISR-cached HTML and ship no JavaScript (bar `PosterPhoto`, the one
 * client island here). They take the hub's public types only
 * (`TournamentHub`, `HubMatch`, `PublicPlayer` …), never the internal
 * `League`/`Player`, so nothing organizer-only can reach them.
 *
 * Visual language is the app's match broadcast (`src/components/broadcast/`):
 * the narrow Saira display face, team-colour posters over the night, slanted
 * straps, and gold kept for money and the one main action. The layout wraps
 * every hub page in `.broadcast-scope`, so the `tm-*` classes resolve.
 */
import Link from 'next/link';
import type { ComponentType, CSSProperties, ReactNode } from 'react';
import { ArrowRight, CalendarDays, MapPin, Trophy } from 'lucide-react';
import PosterPhoto from '@/components/broadcast/PosterPhoto';
import Stat from '@/components/broadcast/Stat';
import { inkOn } from '@/components/broadcast/inkOn';
import { cloudinaryImage, cn, formatINR, preAssignedLabel } from '@/lib/utils';
import { formatNrr } from '@/lib/standings';
import {
  MATCH_STAGE_LABEL,
  TOURNAMENT_STATUS_LABEL,
  formatFixtureDay,
  matchNumberLabel,
  resultLine,
  tournamentPath,
} from '@/lib/tournament';
import type { HubMatch, HubTeam, TournamentStatus } from '@/lib/types';

type Icon = ComponentType<{ className?: string }>;

// ── Identity ─────────────────────────────────────────────────────────────────

/** The stage light when there is no team to light it: the broadcast screens' blue. */
export const HUB_LIGHT = '#507dff';

/**
 * `--team` and `--team-ink` for a colour, the two variables every `tm-*`
 * poster, strap and stage reads. Anything that isn't a plain `#rrggbb` (which
 * `inkOn` needs) falls back to the stage blue rather than drawing black.
 */
export function teamVars(color: string | null | undefined): CSSProperties {
  const hex = color && /^#[0-9a-f]{6}$/i.test(color) ? color : HUB_LIGHT;
  return { '--team': hex, '--team-ink': inkOn(hex) } as CSSProperties;
}

/** "Royal Challengers" → "RC". Teams have no logos, so their colour and initials are their crest. */
export function teamInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '?';
  if (words.length === 1) return words[0].slice(0, 3).toUpperCase();
  return words.slice(0, 3).map((w) => w[0]).join('').toUpperCase();
}

/**
 * A team's badge: its uploaded logo filling the tile, else its initials in its
 * colour. The logo is padded square in its own edge colour (`pad`), so one on a
 * dark background isn't framed in white; only a transparent logo shows the
 * light tile behind it.
 */
export function TeamCrest({ name, color, logoUrl, size = 40, className }: {
  name: string; color: string; logoUrl?: string; size?: number; className?: string;
}) {
  if (logoUrl) {
    return (
      <span aria-hidden="true" className={cn('inline-flex shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white', className)}
        style={{ width: size, height: size, boxShadow: `0 6px 18px -6px ${color}99, inset 0 0 0 1px rgb(0 0 0 / 0.06)` }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- sized by Cloudinary, like every other upload */}
        <img src={cloudinaryImage(logoUrl, { w: size * 2, h: size * 2, mode: 'pad' })} alt=""
          className="h-full w-full object-contain" />
      </span>
    );
  }
  return (
    <span
      aria-hidden="true"
      className={cn('tm-display inline-flex shrink-0 items-center justify-center rounded-xl text-white', className)}
      style={{
        width: size,
        height: size,
        fontSize: Math.max(10, Math.round(size * 0.36)),
        background: `linear-gradient(145deg, ${color}, color-mix(in oklch, ${color} 55%, black))`,
        boxShadow: `0 6px 18px -6px ${color}99, inset 0 1px 0 rgb(255 255 255 / 0.18)`,
      }}
    >
      {teamInitials(name)}
    </span>
  );
}

export function TeamDot({ color, className }: { color: string; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn('inline-block h-2.5 w-2.5 shrink-0 rounded-full', className)}
      style={{ background: color, boxShadow: `0 0 8px ${color}80` }}
    />
  );
}

/** A player's face, or their initial. Below the fold on most pages, so lazy. */
export function PlayerAvatar({ name, photo, size = 40, eager }: { name: string; photo: string | null | undefined; size?: number; eager?: boolean }) {
  if (photo) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={cloudinaryImage(photo, { w: size * 2, h: size * 2 })}
        alt=""
        width={size}
        height={size}
        loading={eager ? undefined : 'lazy'}
        decoding="async"
        className="shrink-0 rounded-full object-cover bg-muted"
        style={{ width: size, height: size }}
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className="inline-flex shrink-0 items-center justify-center rounded-full bg-muted text-xs font-bold text-muted-foreground"
      style={{ width: size, height: size }}
    >
      {name.trim().charAt(0).toUpperCase() || '?'}
    </span>
  );
}

/** A broadcast lower third: the player over a slanted strap, their price in gold. */
export function TopBuyStrap({
  name,
  photo,
  price,
  teamName,
  teamColor,
  label = 'Top buy',
}: {
  name: string;
  photo: string | null | undefined;
  price: number;
  teamName?: string | null;
  teamColor?: string | null;
  label?: string;
}) {
  return (
    <div className="w-full sm:w-96" style={teamVars(teamColor)}>
      {photo ? (
        // Decorative: the strap underneath names the player
        <div aria-hidden="true"
          className="mx-auto hidden h-56 w-44 rounded-t-xl bg-cover bg-top shadow-[0_0_80px_-10px_var(--team)] ring-1 ring-white/25 lg:block"
          style={{ backgroundImage: `url(${JSON.stringify(cloudinaryImage(photo, { w: 352, h: 448 }))})` }} />
      ) : null}
      <div className="tm-strap relative h-16 grid-cols-[auto_minmax(0,1fr)_auto] text-white drop-shadow-xl">
        <span className="flex items-center bg-[#d81e3c] pl-4 pr-6 text-sm font-bold">{label}</span>
        <span className="flex min-w-0 flex-col justify-center bg-linear-to-r from-[#17308f] to-[#0d1a55] px-5">
          <span className="tm-display truncate text-xl leading-tight" title={name}>{name}</span>
          {teamName ? <span className="truncate text-xs text-white/80">{teamName}</span> : null}
        </span>
        <span className="tm-display flex items-center bg-(--tm-gold) pl-6 pr-4 text-2xl tabular-nums text-(--tm-gold-ink)">
          {formatINR(price)}
        </span>
      </div>
    </div>
  );
}

// ── Status ───────────────────────────────────────────────────────────────────

const STATUS_STYLE: Record<TournamentStatus, string> = {
  upcoming: 'bg-sky-500 text-white',
  'auction-live': 'bg-[#d81e3c] text-white',
  'auction-in-progress': 'bg-amber-400 text-amber-950',
  'auction-completed': 'bg-emerald-500 text-white',
  live: 'bg-[#d81e3c] text-white',
  completed: 'bg-(--tm-gold) text-(--tm-gold-ink)',
};

/** The tournament's status, as a slanted tag. The dot pulses only when something is happening this minute. */
export function StatusBadge({ status, pulsing, className }: { status: TournamentStatus; pulsing?: boolean; className?: string }) {
  const onAir = status === 'auction-live' || pulsing;
  return (
    <span className={cn('tm-strap-tag inline-flex items-center gap-1.5 py-1 pl-2.5 pr-5 text-[11px] font-black uppercase tracking-wider', STATUS_STYLE[status], className)}>
      {status === 'completed'
        ? <Trophy className="h-3 w-3" />
        : <span className={cn('h-1.5 w-1.5 rounded-full bg-current', onAir && 'animate-pulse')} />}
      {TOURNAMENT_STATUS_LABEL[status]}
    </span>
  );
}

export function LivePill() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-[#d81e3c] px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-white">
      <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse" />Live
    </span>
  );
}

// ── Page furniture ───────────────────────────────────────────────────────────

/** A sub-page's heading: the tournament's name as the eyebrow, the page as a broadcast title. */
export function HubPageHeader({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow: string;
  title: string;
  description?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="pt-8 pb-6 sm:pt-10 sm:pb-8 animate-rise-in">
      <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-muted-foreground">
        <span aria-hidden="true" className="h-3.5 w-1.5 -skew-x-12 bg-primary" />{eyebrow}
      </p>
      <h1 className="tm-display mt-3 text-5xl text-foreground sm:text-6xl">{title}</h1>
      {description ? <p className="mt-3 max-w-2xl text-sm text-muted-foreground sm:text-base">{description}</p> : null}
      {children}
    </header>
  );
}

/** A titled block, with an optional "see all" link to the page that has the rest. */
export function ContentSection({
  id,
  title,
  href,
  linkLabel = 'View all',
  children,
  className,
}: {
  id?: string;
  title: string;
  href?: string;
  linkLabel?: string;
  children: ReactNode;
  className?: string;
}) {
  const headingId = id ? `${id}-heading` : undefined;
  return (
    <section id={id} aria-labelledby={headingId} className={cn('mt-12 first:mt-0', className)}>
      <div className="mb-4 flex items-end justify-between gap-3 border-b border-border pb-2.5">
        <h2 id={headingId} className="tm-display flex items-center gap-2.5 text-2xl text-foreground sm:text-3xl">
          <span aria-hidden="true" className="h-5 w-1.5 -skew-x-12 bg-primary sm:h-6" />{title}
        </h2>
        {href ? (
          <Link href={href} className="group inline-flex shrink-0 items-center gap-1 pb-1 text-xs font-semibold text-primary hover:underline underline-offset-2 sm:text-sm">
            {linkLabel}<ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
          </Link>
        ) : null}
      </div>
      {children}
    </section>
  );
}

/** What a visitor sees where data will appear later. Never a placeholder number. */
export function EmptyState({ icon: Icon, title, children }: { icon: Icon; title: string; children?: ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-border bg-card/40 px-6 py-12 text-center">
      <span className="mx-auto mb-4 flex h-12 w-12 -skew-x-6 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/25">
        <Icon className="h-5 w-5 skew-x-6" />
      </span>
      <p className="tm-display text-xl text-foreground">{title}</p>
      {children ? <div className="mx-auto mt-1.5 max-w-md text-sm text-muted-foreground">{children}</div> : null}
    </div>
  );
}

export interface ScoreItem {
  label: string;
  value: ReactNode;
  of?: string;
}

const STRIP_COLS: Record<number, string> = {
  1: 'lg:grid-cols-1', 2: 'lg:grid-cols-2', 3: 'lg:grid-cols-3', 4: 'lg:grid-cols-4', 5: 'lg:grid-cols-5', 6: 'lg:grid-cols-6',
};

/**
 * A scoreboard strip of figures, the broadcast `Stat` cells butted together.
 * Two columns on a phone (an odd last figure takes the full row), one row from
 * `lg`. Renders nothing without figures — never a placeholder zero.
 */
export function ScoreStrip({ label, items, className }: { label: string; items: ScoreItem[]; className?: string }) {
  if (items.length === 0) return null;
  return (
    <section aria-label={label}
      className={cn('grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-border bg-border', STRIP_COLS[Math.min(items.length, 6)], className)}>
      {items.map((i) => (
        <div key={i.label} className="grid bg-card max-lg:[&:last-child:nth-child(odd)]:col-span-2">
          <Stat label={i.label} value={i.value} of={i.of} />
        </div>
      ))}
    </section>
  );
}

// ── Matches ──────────────────────────────────────────────────────────────────

export function matchHref(slug: string, match: Pick<HubMatch, 'slug'>): string {
  return tournamentPath(slug, 'matches', match.slug);
}

/** "MATCH 07 · SEMI-FINAL" */
export function matchKicker(match: Pick<HubMatch, 'number' | 'stage'>): string {
  return match.stage ? `${matchNumberLabel(match.number)} · ${MATCH_STAGE_LABEL[match.stage]}` : matchNumberLabel(match.number);
}

/** The score a side shows: the innings being bowled while live (with its overs), else the row's result. */
function sideScore(match: HubMatch, side: 1 | 2): { runs: string; overs?: string } | null {
  const teamId = side === 1 ? match.team1Id : match.team2Id;
  const live = match.scoring?.live;
  if (match.status === 'live' && live?.battingTeamId === teamId) return { runs: live.score, overs: live.overs };
  if (match.status === 'live' && match.scoring) {
    const inn = match.scoring.innings.find((i) => i.teamId === teamId && !i.superOver);
    return inn ? { runs: `${inn.runs}/${inn.wickets}` } : null;
  }
  const score = side === 1 ? match.team1Score : match.team2Score;
  return score ? { runs: score } : null;
}

/**
 * One fixture or result, as a broadcast scorebug: the match number on a
 * slanted tag, each side on its team colour, scores in the display face. The
 * whole card links to the match page.
 */
export function MatchCard({
  slug,
  match,
  venue,
  potm,
  className,
}: {
  slug: string;
  match: HubMatch;
  venue?: string | null;
  /** Player of the match, when the scorecard named one. */
  potm?: string | null;
  className?: string;
}) {
  const sides = [
    { id: match.team1Id, name: match.team1Name, color: match.team1Color, score: sideScore(match, 1) },
    { id: match.team2Id, name: match.team2Name, color: match.team2Color, score: sideScore(match, 2) },
  ];
  const live = match.status === 'live';
  const done = match.status === 'completed';
  const result = done ? resultLine(match) : '';
  const isFinal = match.stage === 'final';
  const batting = live ? match.scoring?.live?.battingTeamId : undefined;
  return (
    <Link
      href={matchHref(slug, match)}
      className={cn(
        'group flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-card transition-[transform,box-shadow,border-color] duration-300',
        'hover:-translate-y-0.5 hover:border-foreground/20 hover:shadow-[0_22px_44px_-24px_rgb(0_0_0/0.5)]',
        live && 'border-[#d81e3c]/50 shadow-[0_18px_44px_-26px_#d81e3c]',
        isFinal && !live && 'border-amber-500/50',
        className,
      )}
    >
      <div className="flex items-stretch justify-between gap-2">
        <span className={cn(
          'tm-strap-tag tm-display flex items-center py-1.5 pl-3.5 pr-7 text-sm uppercase',
          isFinal ? 'bg-(--tm-gold) text-(--tm-gold-ink)' : live ? 'bg-[#d81e3c] text-white' : 'bg-foreground text-background',
        )}>
          {matchKicker(match)}
        </span>
        <span className="flex items-center pr-3.5">
          {live ? <LivePill /> : done
            ? <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Result</span>
            : <span className="text-[10px] font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400">Upcoming</span>}
        </span>
      </div>
      <div className="space-y-1.5 px-3 py-3">
        {sides.map((s) => {
          const won = done && match.winnerTeamId === s.id;
          const lost = done && !!match.winnerTeamId && !won;
          return (
            <div key={s.id}
              className="flex items-center gap-3 rounded-lg py-1 pl-1.5 pr-1.5"
              style={won ? { background: `linear-gradient(to right, color-mix(in srgb, ${s.color} 18%, transparent), transparent 75%)` } : undefined}>
              <span aria-hidden="true" className="h-8 w-1 shrink-0 -skew-x-12 rounded-[1px]" style={{ background: s.color }} />
              <TeamCrest name={s.name} color={s.color} size={32} className="rounded-lg" />
              <span className={cn('min-w-0 flex-1 truncate text-[15px] font-bold', lost && 'text-muted-foreground')}>
                {s.name}
              </span>
              {won ? <Trophy className="h-4 w-4 shrink-0 text-amber-500" aria-label="Winner" /> : null}
              {batting === s.id ? <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#d81e3c] animate-pulse" aria-label="Batting" /> : null}
              {s.score ? (
                <span className="shrink-0 text-right">
                  <span className={cn('tm-display text-2xl tabular-nums', lost && 'text-muted-foreground', live && batting === s.id && 'text-[#d81e3c] dark:text-red-400')}>
                    {s.score.runs}
                  </span>
                  {s.score.overs ? <span className="ml-1 text-xs tabular-nums text-muted-foreground">({s.score.overs})</span> : null}
                </span>
              ) : null}
            </div>
          );
        })}
      </div>
      <div className="mt-auto space-y-1 border-t border-border/60 bg-muted/30 px-4 py-2.5 text-xs">
        {live && match.scoring?.statusText ? (
          <p className="font-semibold text-[#d81e3c] dark:text-red-400">{match.scoring.statusText}</p>
        ) : result ? (
          <p className="font-semibold text-foreground">{result}</p>
        ) : null}
        {potm ? (
          <p className="text-muted-foreground">
            <span className="mr-1 rounded bg-(--tm-gold) px-1 py-px text-[9px] font-black uppercase tracking-wider text-(--tm-gold-ink)">POTM</span>
            <span className="font-semibold text-foreground">{potm}</span>
          </p>
        ) : null}
        {match.status === 'upcoming' || (!result && !live) ? (
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-muted-foreground">
            <span className="inline-flex items-center gap-1"><CalendarDays className="h-3.5 w-3.5" />{match.matchDate ? formatFixtureDay(match.matchDate) : 'Date to be announced'}</span>
            {venue ? <span className="inline-flex min-w-0 items-center gap-1"><MapPin className="h-3.5 w-3.5 shrink-0" /><span className="truncate">{venue}</span></span> : null}
          </p>
        ) : null}
      </div>
    </Link>
  );
}

// ── Tables ───────────────────────────────────────────────────────────────────

/** The last five results for a team, newest last: W, L or T. */
export function teamForm(teamId: string, matches: readonly HubMatch[]): ('W' | 'L' | 'T')[] {
  return matches
    .filter((m) => m.status === 'completed' && (m.team1Id === teamId || m.team2Id === teamId))
    .map((m) => (!m.winnerTeamId ? 'T' : m.winnerTeamId === teamId ? 'W' : 'L') as 'W' | 'L' | 'T')
    .slice(-5);
}

export function FormChips({ form }: { form: ('W' | 'L' | 'T')[] }) {
  if (form.length === 0) return <span className="text-muted-foreground">—</span>;
  return (
    <span className="inline-flex gap-1">
      {form.map((r, i) => (
        <span
          key={i}
          className={cn(
            'inline-flex h-5 w-5 -skew-x-6 items-center justify-center rounded-[3px] text-[10px] font-black',
            r === 'W' && 'bg-emerald-500 text-white',
            r === 'L' && 'bg-[#d81e3c] text-white',
            r === 'T' && 'bg-muted text-muted-foreground',
          )}
        >
          {r}
        </span>
      ))}
    </span>
  );
}

/**
 * The points table, from `calcStandings` — the same table the organizers'
 * matches screen shows, so the two can never disagree.
 */
export function StandingsTable({
  slug,
  teams,
  matches,
  limit,
  showForm = true,
  caption,
}: {
  slug: string;
  teams: readonly HubTeam[];
  matches: readonly HubMatch[];
  limit?: number;
  showForm?: boolean;
  caption: string;
}) {
  const rows = teams
    .filter((t) => t.standing)
    .sort((a, b) => a.standing!.position - b.standing!.position)
    .slice(0, limit);
  const showNrr = rows.some((t) => t.standing!.nrr !== null);
  const th = 'px-2 sm:px-3 py-3 text-center text-[11px] font-bold uppercase tracking-wider';
  const td = 'px-2 sm:px-3 py-3 text-center tabular-nums';
  return (
    <div className="overflow-x-auto rounded-2xl border border-border bg-card">
      <table className="w-full min-w-88 text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead className="bg-(--tm-night) text-white dark:bg-white/[0.06]">
          <tr>
            <th scope="col" className={cn(th, 'w-12')}>#</th>
            <th scope="col" className={cn(th, 'text-left')}>Team</th>
            <th scope="col" className={th} title="Played">P</th>
            <th scope="col" className={th} title="Won">W</th>
            <th scope="col" className={th} title="Lost">L</th>
            <th scope="col" className={th} title="Tied / no result">T</th>
            {showNrr && <th scope="col" className={th} title="Net run rate">NRR</th>}
            <th scope="col" className={th} title="Points">Pts</th>
            {showForm && <th scope="col" className={cn(th, 'hidden sm:table-cell text-left')}>Form</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((t) => {
            const s = t.standing!;
            const leader = s.position === 1;
            return (
              <tr key={t.id}
                className="border-b border-border/50 last:border-0"
                style={{ background: `linear-gradient(to right, color-mix(in srgb, ${t.colorHex} ${leader ? 16 : 7}%, transparent), transparent 45%)` }}>
                <td className={td} style={{ boxShadow: `inset 4px 0 0 ${t.colorHex}` }}>
                  <span className={cn('tm-display inline-flex h-7 w-7 items-center justify-center rounded-md text-base',
                    leader ? 'bg-(--tm-gold) text-(--tm-gold-ink)' : 'text-muted-foreground')}>
                    {s.position}
                  </span>
                </td>
                <th scope="row" className="px-2 sm:px-3 py-3 text-left font-semibold">
                  <Link href={tournamentPath(slug, 'teams', t.slug)} className="flex min-w-0 items-center gap-2.5 hover:text-primary">
                    <TeamCrest name={t.name} color={t.colorHex} logoUrl={t.logoUrl} size={28} className="rounded-lg" />
                    <span className="truncate font-bold">{t.name}</span>
                  </Link>
                </th>
                <td className={cn(td, 'text-muted-foreground')}>{s.played}</td>
                <td className={cn(td, 'font-semibold text-emerald-600 dark:text-emerald-400')}>{s.won}</td>
                <td className={cn(td, 'text-muted-foreground')}>{s.lost}</td>
                <td className={cn(td, 'text-muted-foreground')}>{s.tied}</td>
                {showNrr && <td className={cn(td, 'text-xs text-muted-foreground')}>{formatNrr(s.nrr)}</td>}
                <td className={td}><span className="tm-display text-2xl text-foreground">{s.points}</span></td>
                {showForm && <td className="hidden sm:table-cell px-3 py-3"><FormChips form={teamForm(t.id, matches)} /></td>}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

// ── People ───────────────────────────────────────────────────────────────────

export interface LeaderRow {
  id: string;
  name: string;
  photo?: string | null;
  teamName?: string | null;
  teamColor?: string | null;
  value: string;
  detail?: string;
}

/**
 * A ranked list — top scorers, top buys. The leader stands on a poster lit in
 * their team's colour with the figure in gold; everyone after them is a row.
 */
export function LeaderList({ title, unit, rows, icon: Icon }: { title: string; unit?: string; rows: LeaderRow[]; icon: Icon }) {
  if (rows.length === 0) return null;
  const [lead, ...rest] = rows;
  return (
    <section className="flex flex-col overflow-hidden rounded-2xl border border-border bg-card">
      <h3 className="flex items-center gap-2 px-4 py-3 text-sm font-bold text-foreground">
        <Icon className="h-4 w-4 text-primary" />{title}
      </h3>
      {/* `dark` in both themes: the poster is always night */}
      <div style={teamVars(lead.teamColor)} className="tm-poster dark grid h-36 grid-cols-[7.5rem_minmax(0,1fr)] overflow-hidden text-white">
        <div className="grid min-h-0 overflow-hidden *:[grid-area:1/1]">
          <PosterPhoto photo={lead.photo} name={lead.name} width={240} height={288} initialsClassName="self-center text-5xl" />
          <div aria-hidden="true" className="bg-linear-to-r from-transparent via-transparent to-(--tm-night)/70" />
        </div>
        <div className="flex min-w-0 flex-col justify-center py-3 pr-4 pl-2">
          <span className="text-[10px] font-black uppercase tracking-[0.18em] text-white/65">No. 1</span>
          <span className="tm-display mt-0.5 truncate text-xl" title={lead.name}>{lead.name}</span>
          {lead.teamName || lead.detail ? (
            <span className="truncate text-xs text-white/75">{[lead.teamName, lead.detail].filter(Boolean).join(' · ')}</span>
          ) : null}
          <span className="mt-1.5 flex items-baseline gap-1.5">
            <span className="tm-display text-4xl tabular-nums text-(--tm-gold)">{lead.value}</span>
            {unit ? <span className="text-[10px] font-bold uppercase tracking-wider text-white/70">{unit}</span> : null}
          </span>
        </div>
      </div>
      {rest.length > 0 && (
        <ol start={2} className="divide-y divide-border/60 px-4 py-1">
          {rest.map((r, i) => (
            <li key={r.id} className="flex items-center gap-3 py-2.5">
              <span className="tm-display w-5 text-center text-lg tabular-nums text-muted-foreground">{i + 2}</span>
              <PlayerAvatar name={r.name} photo={r.photo} size={34} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-foreground">{r.name}</span>
                {r.teamName || r.detail ? (
                  <span className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
                    {r.teamColor ? <TeamDot color={r.teamColor} className="h-2 w-2" /> : null}
                    <span className="truncate">{[r.teamName, r.detail].filter(Boolean).join(' · ')}</span>
                  </span>
                ) : null}
              </span>
              <span className="shrink-0 text-right">
                <span className="tm-display text-xl tabular-nums text-foreground">{r.value}</span>
                {unit ? <span className="ml-1 text-[10px] uppercase tracking-wide text-muted-foreground">{unit}</span> : null}
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

/** A squad member as a row: face, name, role, price. */
export function SquadRow({
  name,
  photo,
  role,
  price,
  isIcon,
  preAssignedRole = null,
  extra,
}: {
  name: string;
  photo: string;
  role: string;
  price: number | null;
  isIcon: boolean;
  preAssignedRole?: string | null;
  extra?: string | null;
}) {
  return (
    <li className="flex items-center gap-3 py-2.5">
      <PlayerAvatar name={name} photo={photo} size={40} />
      <span className="min-w-0 flex-1">
        <span className="flex min-w-0 items-center gap-1.5">
          <span className="truncate text-sm font-semibold text-foreground">{name}</span>
          {isIcon ? <span className="max-w-[45%] shrink-0 truncate rounded bg-(--tm-gold) px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider text-(--tm-gold-ink)">{preAssignedLabel({ isIcon, preAssignedRole })}</span> : null}
        </span>
        <span className="block truncate text-xs text-muted-foreground">{[role, extra].filter(Boolean).join(' · ')}</span>
      </span>
      {price ? <span className="tm-display shrink-0 text-lg tabular-nums text-foreground">{formatINR(price)}</span> : null}
    </li>
  );
}

// ── Sponsors ─────────────────────────────────────────────────────────────────

export function SponsorStrip({
  sponsors,
  label = 'Sponsors',
  compact,
}: {
  sponsors: { id: string; name: string; logoUrl: string; website: string | null }[];
  label?: string;
  compact?: boolean;
}) {
  if (sponsors.length === 0) return null;
  return (
    <div className={cn('flex flex-wrap items-center gap-x-4 gap-y-2', compact && 'gap-x-3')}>
      <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">{label}</span>
      {sponsors.map((s) => {
        const body = (
          <span className="inline-flex items-center gap-2 rounded-xl border border-border/70 bg-card/70 px-2.5 py-1.5">
            {s.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={cloudinaryImage(s.logoUrl, { w: 64, h: 64, mode: 'fit' })} alt="" width={compact ? 20 : 24} height={compact ? 20 : 24} loading="lazy" className="rounded object-contain" />
            ) : null}
            <span className={cn('font-semibold text-foreground', compact ? 'text-xs' : 'text-sm')}>{s.name}</span>
          </span>
        );
        return s.website ? (
          <a key={s.id} href={s.website} target="_blank" rel="nofollow noopener noreferrer" className="transition-opacity hover:opacity-80">{body}</a>
        ) : (
          <span key={s.id}>{body}</span>
        );
      })}
    </div>
  );
}
