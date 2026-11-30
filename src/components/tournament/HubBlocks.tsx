/**
 * Content blocks shared by the hub's overview and its section pages. Server
 * components over the hub's public types — see HubUi.tsx for the primitives.
 */
import Link from 'next/link';
import { Award, Coins, Crown, Flame, Gavel, Medal, Target, Trophy, Wallet } from 'lucide-react';
import { cloudinaryImage, cn, formatINR } from '@/lib/utils';
import { SITE_NAME } from '@/lib/seo';
import {
  MATCH_STAGE_LABEL,
  formatAuctionTime,
  formatDateRange,
  resultLine,
  tournamentPath,
  tournamentTitle,
} from '@/lib/tournament';
import type { HubTeam, PublicPlayer, TournamentHub, TournamentStats } from '@/lib/types';
import { LeaderList, TeamCrest, TeamDot, matchHref, type LeaderRow } from './HubUi';

/** Officials whose role names them owner or captain — the two a fan asks about. */
export function keyOfficials(team: HubTeam): { role: string; name: string }[] {
  return team.officials
    .filter((o) => /owner|captain|skipper/i.test(o.role))
    .map((o) => ({ role: o.role, name: o.name }));
}

/** A team, as a card linking to its page. */
export function TeamCard({ slug, team, linked }: { slug: string; team: HubTeam; linked: boolean }) {
  const spentPct = team.budget > 0 ? Math.min(100, Math.round((team.spent / team.budget) * 100)) : 0;
  const officials = keyOfficials(team);
  const body = (
    <>
      <div className="flex items-center gap-3">
        <TeamCrest name={team.name} color={team.colorHex} size={44} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-base font-black tracking-tight text-foreground">{team.name}</p>
          <p className="text-xs text-muted-foreground">
            {team.players.length} {team.players.length === 1 ? 'player' : 'players'}
            {team.standing ? ` · #${team.standing.position} in the table` : ''}
          </p>
        </div>
      </div>
      {officials.length > 0 && (
        <p className="mt-3 truncate text-xs text-muted-foreground">
          {officials.map((o, i) => (
            <span key={o.role + o.name}>{i > 0 ? ' · ' : ''}{o.role}: <span className="font-semibold text-foreground">{o.name}</span></span>
          ))}
        </p>
      )}
      {team.standing && (
        <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
          {[['Played', team.standing.played], ['Won', team.standing.won], ['Points', team.standing.points]].map(([label, value]) => (
            <div key={label} className="rounded-xl bg-muted/50 py-1.5">
              <dt className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">{label}</dt>
              <dd className="text-sm font-black tabular-nums text-foreground">{value}</dd>
            </div>
          ))}
        </dl>
      )}
      {team.spent > 0 && (
        <div className="mt-3 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span className="flex items-center gap-1"><Wallet className="h-3 w-3" />{formatINR(team.spent)} spent</span>
            {team.budget > 0 ? <span>{formatINR(Math.max(0, team.budget - team.spent))} left</span> : null}
          </div>
          {team.budget > 0 ? (
            <div className="h-1.5 overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full" style={{ width: `${spentPct}%`, background: team.colorHex }} />
            </div>
          ) : null}
        </div>
      )}
    </>
  );
  return linked ? (
    <Link href={tournamentPath(slug, 'teams', team.slug)} className="card-premium block p-4">{body}</Link>
  ) : (
    <div className="card-premium p-4">{body}</div>
  );
}

export function TeamsGrid({ hub }: { hub: TournamentHub }) {
  const linked = hub.sections.includes('teams');
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {hub.teams.map((t) => <TeamCard key={t.id} slug={hub.league.slug} team={t} linked={linked} />)}
    </div>
  );
}

/** Where each team's money went, biggest spender first. */
export function TeamSpending({ hub }: { hub: TournamentHub }) {
  const teams = hub.teams.filter((t) => t.spent > 0).sort((a, b) => b.spent - a.spent);
  if (teams.length === 0) return null;
  const top = teams[0].spent;
  return (
    <section className="rounded-2xl border border-border bg-card p-4">
      <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-foreground"><Coins className="h-4 w-4 text-primary" />Team spending</h3>
      <ul className="space-y-3">
        {teams.map((t) => (
          <li key={t.id}>
            <div className="flex items-center justify-between gap-2 text-sm">
              <span className="flex min-w-0 items-center gap-2"><TeamDot color={t.colorHex} /><span className="truncate font-semibold">{t.name}</span></span>
              <span className="shrink-0 font-bold tabular-nums">{formatINR(t.spent)}</span>
            </div>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full" style={{ width: `${Math.max(4, Math.round((t.spent / top) * 100))}%`, background: t.colorHex }} />
            </div>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              {t.players.filter((p) => (p.soldPrice ?? 0) > 0).length} bought
              {t.budget > 0 ? ` · ${formatINR(Math.max(0, t.budget - t.spent))} of ${formatINR(t.budget)} left` : ''}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}

function teamOf(hub: TournamentHub, teamId: string | null | undefined): HubTeam | undefined {
  return teamId ? hub.teams.find((t) => t.id === teamId) : undefined;
}

/** The biggest winning bids, as leader rows. */
export function topBuyRows(hub: TournamentHub, limit: number): LeaderRow[] {
  return hub.league.soldPlayers.slice(0, limit).map((p) => {
    const team = teamOf(hub, p.teamId);
    return {
      id: p.id, name: p.name, photo: p.photo, teamName: team?.name, teamColor: team?.colorHex,
      value: formatINR(p.soldPrice ?? 0), detail: p.role,
    };
  });
}

export function AuctionHighlights({ hub, limit = 5 }: { hub: TournamentHub; limit?: number }) {
  return (
    <div className="grid gap-3 md:grid-cols-2">
      <LeaderList title="Highest buys" icon={Gavel} rows={topBuyRows(hub, limit)} />
      <TeamSpending hub={hub} />
    </div>
  );
}

/** The champions, with the final that made them. Only ever shown for a decided final. */
export function ChampionBanner({ hub }: { hub: TournamentHub }) {
  const { champion, runnerUp, final } = hub;
  if (!final) return null;
  const slug = hub.league.slug;
  const name = tournamentTitle(hub.league);
  return (
    <section aria-label="Champions" className="relative overflow-hidden rounded-3xl border border-amber-500/40 bg-card">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_0%,oklch(0.8_0.15_80/0.28),transparent_60%)]" />
      <div className="relative px-5 py-8 text-center sm:px-8 sm:py-10">
        <Trophy className="mx-auto h-12 w-12 text-amber-500 animate-trophy" />
        {champion ? (
          <>
            <p className="mt-3 text-xs font-black uppercase tracking-[0.2em] text-amber-600 dark:text-amber-400">{name} champions</p>
            <div className="mt-4 flex items-center justify-center gap-3">
              <TeamCrest name={champion.name} color={champion.colorHex} size={56} className="rounded-2xl" />
              <p className="text-3xl font-black tracking-tight text-gradient-gold sm:text-4xl">{champion.name}</p>
            </div>
          </>
        ) : (
          <p className="mt-3 text-xs font-black uppercase tracking-[0.2em] text-amber-600 dark:text-amber-400">The final has been played</p>
        )}
        <Link href={matchHref(slug, final)} className="mt-4 inline-block text-sm font-semibold text-foreground hover:text-primary">
          {MATCH_STAGE_LABEL.final}: {final.team1Name}{final.team1Score ? ` ${final.team1Score}` : ''} v {final.team2Name}{final.team2Score ? ` ${final.team2Score}` : ''}
          <span className="block text-amber-700 dark:text-amber-300">{resultLine(final)}</span>
        </Link>
        {runnerUp ? (
          <p className="mt-3 inline-flex items-center gap-1.5 text-sm text-muted-foreground">
            <Medal className="h-4 w-4 text-slate-400" />Runner-up: <span className="font-semibold text-foreground">{runnerUp.name}</span>
          </p>
        ) : null}
      </div>
    </section>
  );
}

/** The tournament's facts. Only rows the organizers filled in — nothing guessed. */
export function AboutTournament({ hub }: { hub: TournamentHub }) {
  const { league } = hub;
  const rows: [string, string][] = [];
  if (league.conductedBy) rows.push(['Organizer', league.conductedBy]);
  if (league.season) rows.push(['Season', league.season]);
  const dates = formatDateRange(league.startDate, league.endDate);
  if (dates) rows.push(['Dates', dates]);
  if (league.venue) rows.push(['Venue', league.venue]);
  if (league.overs) rows.push(['Format', `${league.overs} overs a side`]);
  if (league.ballType) rows.push(['Ball', league.ballType]);
  if (hub.teams.length > 0) rows.push(['Teams', String(hub.teams.length)]);
  if (league.auctionAt) rows.push(['Auction', formatAuctionTime(league.auctionAt)]);
  return (
    <div className="grid gap-4 rounded-2xl border border-border bg-card p-5 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <div>
        <p className="text-sm leading-relaxed text-foreground/90 whitespace-pre-line">
          {league.description || `${league.name} is a cricket tournament${league.conductedBy ? ` conducted by ${league.conductedBy}` : ''}, run on ${SITE_NAME}. Follow its teams, auction, fixtures, scores and standings here.`}
        </p>
      </div>
      {rows.length > 0 && (
        <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 text-sm">
          {rows.map(([k, v]) => (
            <div key={k} className="contents">
              <dt className="text-muted-foreground">{k}</dt>
              <dd className="font-semibold text-foreground wrap-break-word">{v}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}

/** Rows for a stats board: a scored player with their card's face and team. */
function statRow(
  hub: TournamentHub,
  players: Map<string, PublicPlayer>,
  r: { id: string; name: string; teamId: string },
  value: string,
  detail?: string,
): LeaderRow {
  const team = teamOf(hub, r.teamId);
  return { id: r.id, name: r.name, photo: players.get(r.id)?.photo ?? null, teamName: team?.name, teamColor: team?.colorHex, value, detail };
}

/** Top run scorers, wicket takers and MVP — the overview's taste of the statistics page. */
export function StatLeaders({ hub, stats, players, limit = 3 }: { hub: TournamentHub; stats: TournamentStats; players: Map<string, PublicPlayer>; limit?: number }) {
  const { batting, bowling, mvp } = stats.stats;
  const runs = batting.filter((r) => r.runs > 0).sort((a, b) => b.runs - a.runs || a.balls - b.balls).slice(0, limit);
  const wkts = bowling.filter((r) => r.wickets > 0).sort((a, b) => b.wickets - a.wickets || a.runs - b.runs).slice(0, limit);
  const top = mvp.slice(0, limit);
  if (runs.length + wkts.length + top.length === 0) return null;
  return (
    <div className="grid gap-3 md:grid-cols-3">
      <LeaderList title="Most runs" icon={Flame} rows={runs.map((r) => statRow(hub, players, r, String(r.runs), `${r.innings} inns · SR ${r.strikeRate ?? '—'}`))} />
      <LeaderList title="Most wickets" icon={Target} rows={wkts.map((r) => statRow(hub, players, r, String(r.wickets), `Econ ${r.economy ?? '—'}`))} />
      <LeaderList title="MVP" unit="pts" icon={Crown} rows={top.map((r) => statRow(hub, players, r, String(r.points), `${r.matches} ${r.matches === 1 ? 'match' : 'matches'}`))} />
    </div>
  );
}

/** A single award, as a tile. */
export function AwardTile({
  title,
  name,
  photo,
  team,
  detail,
  highlight,
}: {
  title: string;
  name: string;
  photo?: string | null;
  team?: HubTeam;
  detail?: string;
  highlight?: boolean;
}) {
  return (
    <div className={cn('relative overflow-hidden rounded-2xl border bg-card p-4', highlight ? 'border-amber-500/40' : 'border-border')}>
      {highlight ? <div className="absolute inset-0 bg-[radial-gradient(circle_at_100%_0%,oklch(0.8_0.15_80/0.18),transparent_55%)]" /> : null}
      <div className="relative flex items-center gap-3">
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={cloudinaryImage(photo, { w: 112, h: 112 })} alt="" width={56} height={56} loading="lazy" className="h-14 w-14 shrink-0 rounded-2xl object-cover bg-muted" />
        ) : (
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-muted"><Award className="h-6 w-6 text-muted-foreground" /></span>
        )}
        <div className="min-w-0">
          <p className={cn('text-[10px] font-black uppercase tracking-[0.14em]', highlight ? 'text-amber-600 dark:text-amber-400' : 'text-primary')}>{title}</p>
          <p className="truncate text-lg font-black tracking-tight text-foreground">{name}</p>
          <p className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
            {team ? <><TeamDot color={team.colorHex} className="h-2 w-2" /><span className="truncate">{team.name}</span></> : null}
            {team && detail ? <span>·</span> : null}
            {detail ? <span className="truncate">{detail}</span> : null}
          </p>
        </div>
      </div>
    </div>
  );
}
