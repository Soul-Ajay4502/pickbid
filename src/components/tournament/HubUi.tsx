/**
 * The Tournament Hub's building blocks. Server components: they render into
 * the ISR-cached HTML and ship no JavaScript. They take the hub's public
 * types only (`TournamentHub`, `HubMatch`, `PublicPlayer` …), never the
 * internal `League`/`Player`, so nothing organizer-only can reach them.
 *
 * Visual language is the app's own — `card-premium`, `section-label`,
 * `eyebrow-badge`, team colour dots with their glow — not a separate theme.
 */
import Link from 'next/link';
import type { ComponentType, ReactNode } from 'react';
import { ArrowRight, CalendarDays, MapPin, Trophy } from 'lucide-react';
import { cloudinaryImage, cn, formatINR } from '@/lib/utils';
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

/** "Royal Challengers" → "RC". Teams have no logos, so their colour and initials are their crest. */
export function teamInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '?';
  if (words.length === 1) return words[0].slice(0, 3).toUpperCase();
  return words.slice(0, 3).map((w) => w[0]).join('').toUpperCase();
}

export function TeamCrest({ name, color, size = 40, className }: { name: string; color: string; size?: number; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn('inline-flex shrink-0 items-center justify-center rounded-xl font-black tracking-tight text-white', className)}
      style={{
        width: size,
        height: size,
        fontSize: Math.max(10, Math.round(size * 0.32)),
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

// ── Status ───────────────────────────────────────────────────────────────────

const STATUS_STYLE: Record<TournamentStatus, string> = {
  upcoming: 'border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300',
  'auction-live': 'border-red-500/40 bg-red-600 text-white',
  'auction-in-progress': 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300',
  'auction-completed': 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
  live: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
  completed: 'border-amber-500/40 bg-amber-500/15 text-amber-700 dark:text-amber-300',
};

/** The tournament's status. The dot pulses only when something is happening this minute. */
export function StatusBadge({ status, pulsing, className }: { status: TournamentStatus; pulsing?: boolean; className?: string }) {
  const onAir = status === 'auction-live' || pulsing;
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-black uppercase tracking-wider', STATUS_STYLE[status], className)}>
      {status === 'completed'
        ? <Trophy className="h-3 w-3" />
        : <span className={cn('h-1.5 w-1.5 rounded-full', status === 'auction-live' ? 'bg-white' : 'bg-current', onAir && 'animate-pulse')} />}
      {TOURNAMENT_STATUS_LABEL[status]}
    </span>
  );
}

export function LivePill() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-red-600 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-white">
      <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse" />Live
    </span>
  );
}

// ── Page furniture ───────────────────────────────────────────────────────────

/** A sub-page's heading: the tournament's name as the eyebrow, the page as the h1. */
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
    <header className="pt-6 pb-5 sm:pt-8 sm:pb-6 animate-rise-in">
      <p className="text-xs font-bold uppercase tracking-[0.14em] text-primary">{eyebrow}</p>
      <h1 className="mt-1.5 text-2xl sm:text-3xl font-black tracking-tight text-foreground">{title}</h1>
      {description ? <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">{description}</p> : null}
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
    <section id={id} aria-labelledby={headingId} className={cn('mt-10 first:mt-0', className)}>
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 id={headingId} className="section-label">{title}</h2>
        {href ? (
          <Link href={href} className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline underline-offset-2">
            {linkLabel}<ArrowRight className="h-3.5 w-3.5" />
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
    <div className="rounded-2xl border border-dashed border-border bg-card/40 px-6 py-10 text-center">
      <span className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-2xl border border-primary/20 bg-primary/10 text-primary">
        <Icon className="h-5 w-5" />
      </span>
      <p className="font-semibold text-foreground">{title}</p>
      {children ? <div className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">{children}</div> : null}
    </div>
  );
}

export function MetricTile({ label, value, icon: Icon, hint }: { label: string; value: string; icon: Icon; hint?: string }) {
  return (
    <div className="rounded-2xl border border-border bg-card px-4 py-3.5">
      <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
        <Icon className="h-3.5 w-3.5" />{label}
      </p>
      <p className="mt-1 text-2xl font-black tracking-tight tabular-nums text-foreground">{value}</p>
      {hint ? <p className="mt-0.5 truncate text-xs text-muted-foreground">{hint}</p> : null}
    </div>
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

/** The score a side shows: the innings being bowled while live, else the row's result. */
function sideScore(match: HubMatch, side: 1 | 2): string | null {
  const teamId = side === 1 ? match.team1Id : match.team2Id;
  const live = match.scoring?.live;
  if (match.status === 'live' && live?.battingTeamId === teamId) return `${live.score} (${live.overs})`;
  if (match.status === 'live' && match.scoring) {
    const inn = match.scoring.innings.find((i) => i.teamId === teamId && !i.superOver);
    return inn ? `${inn.runs}/${inn.wickets}` : null;
  }
  return side === 1 ? match.team1Score : match.team2Score;
}

/** One fixture or result. The whole card links to the match page. */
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
  const result = match.status === 'completed' ? resultLine(match) : '';
  const isFinal = match.stage === 'final';
  return (
    <Link
      href={matchHref(slug, match)}
      className={cn(
        'card-premium block p-4',
        match.status === 'live' && 'border-red-500/40',
        isFinal && match.status !== 'live' && 'border-amber-500/40',
        className,
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className={cn('text-[11px] font-black uppercase tracking-[0.12em]', isFinal ? 'text-amber-600 dark:text-amber-400' : 'text-muted-foreground')}>
          {matchKicker(match)}
        </span>
        {match.status === 'live' ? <LivePill /> : match.status === 'completed'
          ? <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Result</span>
          : <span className="text-[10px] font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400">Upcoming</span>}
      </div>
      <div className="mt-3 space-y-2">
        {sides.map((s) => {
          const won = match.status === 'completed' && match.winnerTeamId === s.id;
          return (
            <div key={s.id} className="flex items-center gap-2.5">
              <TeamCrest name={s.name} color={s.color} size={28} className="rounded-lg" />
              <span className={cn('min-w-0 flex-1 truncate text-sm font-bold', match.status === 'completed' && !won && 'text-muted-foreground')}>
                {s.name}
              </span>
              {won ? <Trophy className="h-3.5 w-3.5 shrink-0 text-amber-500" /> : null}
              {s.score ? (
                <span className={cn('shrink-0 font-mono text-sm tabular-nums', match.status === 'live' ? 'font-bold text-primary' : won ? 'font-bold text-foreground' : 'text-muted-foreground')}>
                  {s.score}
                </span>
              ) : null}
            </div>
          );
        })}
      </div>
      <div className="mt-3 space-y-1 border-t border-border/60 pt-2.5 text-xs">
        {match.status === 'live' && match.scoring?.statusText ? (
          <p className="font-semibold text-primary">{match.scoring.statusText}</p>
        ) : result ? (
          <p className="font-semibold text-amber-600 dark:text-amber-400">{result}</p>
        ) : null}
        {potm ? <p className="text-muted-foreground">Player of the match: <span className="font-semibold text-foreground">{potm}</span></p> : null}
        {match.status === 'upcoming' || (!result && match.status !== 'live') ? (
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

function FormChips({ form }: { form: ('W' | 'L' | 'T')[] }) {
  if (form.length === 0) return <span className="text-muted-foreground">—</span>;
  return (
    <span className="inline-flex gap-1">
      {form.map((r, i) => (
        <span
          key={i}
          className={cn(
            'inline-flex h-5 w-5 items-center justify-center rounded-md text-[10px] font-black',
            r === 'W' && 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
            r === 'L' && 'bg-red-500/10 text-red-600 dark:text-red-400',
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
  const th = 'px-2 sm:px-3 py-2.5 text-center text-[11px] font-semibold uppercase tracking-wide text-muted-foreground';
  const td = 'px-2 sm:px-3 py-3 text-center tabular-nums';
  return (
    <div className="overflow-x-auto rounded-2xl border border-border bg-card">
      <table className="w-full min-w-88 text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead className="border-b border-border bg-muted/40">
          <tr>
            <th scope="col" className={cn(th, 'w-10')}>#</th>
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
              <tr key={t.id} className={cn('border-b border-border/50 last:border-0', leader && 'bg-primary/5')}>
                <td className={cn(td, 'text-xs font-bold', leader ? 'text-amber-500' : 'text-muted-foreground')}>{s.position}</td>
                <th scope="row" className="px-2 sm:px-3 py-3 text-left font-semibold">
                  <Link href={tournamentPath(slug, 'teams', t.slug)} className="flex min-w-0 items-center gap-2.5 hover:text-primary">
                    <TeamDot color={t.colorHex} />
                    <span className="truncate">{t.name}</span>
                  </Link>
                </th>
                <td className={cn(td, 'text-muted-foreground')}>{s.played}</td>
                <td className={cn(td, 'font-semibold text-emerald-600 dark:text-emerald-400')}>{s.won}</td>
                <td className={cn(td, 'text-muted-foreground')}>{s.lost}</td>
                <td className={cn(td, 'text-muted-foreground')}>{s.tied}</td>
                {showNrr && <td className={cn(td, 'text-xs text-muted-foreground')}>{formatNrr(s.nrr)}</td>}
                <td className={cn(td, 'font-black text-foreground')}>{s.points}</td>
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

/** A ranked list — top scorers, top buys. The leader gets the bigger face. */
export function LeaderList({ title, unit, rows, icon: Icon }: { title: string; unit?: string; rows: LeaderRow[]; icon: Icon }) {
  if (rows.length === 0) return null;
  return (
    <section className="rounded-2xl border border-border bg-card p-4">
      <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-foreground">
        <Icon className="h-4 w-4 text-primary" />{title}
      </h3>
      <ol className="space-y-2.5">
        {rows.map((r, i) => (
          <li key={r.id} className="flex items-center gap-3">
            <span className={cn('w-5 text-center text-xs font-black tabular-nums', i === 0 ? 'text-amber-500' : 'text-muted-foreground')}>{i + 1}</span>
            <PlayerAvatar name={r.name} photo={r.photo} size={i === 0 ? 40 : 32} />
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
              <span className={cn('font-black tabular-nums', i === 0 ? 'text-lg text-foreground' : 'text-sm text-foreground')}>{r.value}</span>
              {unit ? <span className="ml-1 text-[10px] uppercase tracking-wide text-muted-foreground">{unit}</span> : null}
            </span>
          </li>
        ))}
      </ol>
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
  extra,
}: {
  name: string;
  photo: string;
  role: string;
  price: number | null;
  isIcon: boolean;
  extra?: string | null;
}) {
  return (
    <li className="flex items-center gap-3 py-2.5">
      <PlayerAvatar name={name} photo={photo} size={38} />
      <span className="min-w-0 flex-1">
        <span className="flex min-w-0 items-center gap-1.5">
          <span className="truncate text-sm font-semibold text-foreground">{name}</span>
          {isIcon ? <span className="shrink-0 rounded bg-amber-500/15 px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider text-amber-700 dark:text-amber-300">Icon</span> : null}
        </span>
        <span className="block truncate text-xs text-muted-foreground">{[role, extra].filter(Boolean).join(' · ')}</span>
      </span>
      {price ? <span className="shrink-0 text-sm font-bold tabular-nums text-primary">{formatINR(price)}</span> : null}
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
