/**
 * Content blocks shared by the hub's overview and its section pages. Server
 * components over the hub's public types — see HubUi.tsx for the primitives
 * and the broadcast look they share.
 */
import Link from 'next/link';
import { Coins, Crown, Flame, Gavel, Medal, Star, Target, Trophy } from 'lucide-react';
import PosterPhoto from '@/components/broadcast/PosterPhoto';
import { cn, formatINR } from '@/lib/utils';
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
import { LeaderList, TeamCrest, TeamDot, matchHref, teamVars, type LeaderRow } from './HubUi';

/** Officials whose role names them owner or captain — the two a fan asks about. */
export function keyOfficials(team: HubTeam): { role: string; name: string }[] {
  return team.officials
    .filter((o) => /owner|captain|skipper/i.test(o.role))
    .map((o) => ({ role: o.role, name: o.name }));
}

/** The face of a team's poster: its dearest buy, else an icon player, else whoever has a photo. */
function posterPlayer(team: HubTeam): PublicPlayer | undefined {
  const withPhoto = team.players.filter((p) => p.photo);
  return [...withPhoto].sort((a, b) => (b.soldPrice ?? 0) - (a.soldPrice ?? 0))[0]
    ?? withPhoto.find((p) => p.isIcon);
}

/**
 * A team, as a broadcast poster: its lead player lit in the team's colour,
 * the name across the foot, then a strap with the squad and the money.
 */
export function TeamCard({ slug, team, linked }: { slug: string; team: HubTeam; linked: boolean }) {
  const spentPct = team.budget > 0 ? Math.min(100, Math.round((team.spent / team.budget) * 100)) : 0;
  const officials = keyOfficials(team);
  const lead = posterPlayer(team);
  const s = team.standing;
  const body = (
    <>
      <div className="tm-poster dark grid aspect-[16/11] overflow-hidden text-white *:[grid-area:1/1]">
        <PosterPhoto photo={lead?.photo} name={team.name} width={640} height={440} initialsClassName="pt-[10%] text-[6.5rem]" />
        <div aria-hidden="true" className="tm-poster-shade" />
        <div className="flex min-w-0 flex-col justify-between p-4">
          <div className="flex items-start justify-between gap-2">
            {s ? (
              <span className={cn('tm-display rounded-md px-2 py-1 text-sm leading-none',
                s.position === 1 ? 'bg-(--tm-gold) text-(--tm-gold-ink)' : 'bg-white text-black')}>
                #{s.position} · {s.points} pts
              </span>
            ) : <span />}
            {lead?.soldPrice ? (
              <span className="rounded-md bg-black/45 px-2 py-1 text-[11px] font-semibold text-white/90 backdrop-blur-sm">
                {lead.name.split(' ')[0]} · {formatINR(lead.soldPrice)}
              </span>
            ) : lead?.isIcon ? (
              <span className="inline-flex items-center gap-1 rounded-md bg-(--tm-gold) px-2 py-1 text-[11px] font-bold text-(--tm-gold-ink)">
                <Star className="h-3 w-3 fill-current" />{lead.name.split(' ')[0]}
              </span>
            ) : null}
          </div>
          <p className="tm-display line-clamp-2 text-3xl uppercase wrap-anywhere sm:text-4xl">{team.name}</p>
        </div>
      </div>
      <div className="tm-strap h-11 grid-cols-[minmax(0,1fr)_auto]">
        <span className="flex items-center bg-(--team) pl-4 pr-5 text-sm font-semibold text-(--team-ink)">
          {team.players.length} {team.players.length === 1 ? 'player' : 'players'}
        </span>
        <span className="flex items-center gap-1.5 bg-(--tm-gold) pl-5 pr-4 tabular-nums text-(--tm-gold-ink)">
          {team.spent > 0 ? (
            <><span className="tm-display text-xl">{formatINR(team.spent)}</span><span className="text-xs font-semibold">spent</span></>
          ) : (
            <span className="text-xs font-semibold">Purse {formatINR(team.budget)}</span>
          )}
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-3 p-4">
        {s && (
          <dl className="grid grid-cols-4 divide-x divide-border text-center">
            {([['P', s.played], ['W', s.won], ['L', s.lost], ['Pts', s.points]] as const).map(([label, value]) => (
              <div key={label} className="flex flex-col-reverse">
                <dt className="text-[11px] text-muted-foreground">{label}</dt>
                <dd className="tm-display text-2xl tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
        )}
        {team.spent > 0 && team.budget > 0 && (
          <div>
            <p className="flex items-baseline justify-between gap-2 text-xs text-muted-foreground tabular-nums">
              <span>Purse used</span>
              <span><b className="font-semibold text-foreground">{formatINR(Math.max(0, team.budget - team.spent))}</b> left</span>
            </p>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
              <div className="h-full rounded-full bg-(--team)" style={{ width: `${spentPct}%` }} />
            </div>
          </div>
        )}
        {officials.length > 0 && (
          <p className="mt-auto truncate border-t border-border pt-3 text-xs text-muted-foreground">
            {officials.map((o, i) => (
              <span key={o.role + o.name}>{i > 0 ? ' · ' : ''}{o.role}: <span className="font-semibold text-foreground">{o.name}</span></span>
            ))}
          </p>
        )}
      </div>
    </>
  );
  const frame = 'tm-team flex h-full min-w-0 flex-col overflow-hidden rounded-2xl border border-border bg-card';
  return linked ? (
    <Link href={tournamentPath(slug, 'teams', team.slug)} style={teamVars(team.colorHex)} className={frame}>{body}</Link>
  ) : (
    <div style={teamVars(team.colorHex)} className={frame}>{body}</div>
  );
}

export function TeamsGrid({ hub }: { hub: TournamentHub }) {
  const linked = hub.sections.includes('teams');
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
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
      <h3 className="mb-4 flex items-center gap-2 text-sm font-bold text-foreground"><Coins className="h-4 w-4 text-primary" />Team spending</h3>
      <ul className="space-y-3.5">
        {teams.map((t) => (
          <li key={t.id}>
            <div className="flex items-center justify-between gap-2 text-sm">
              <span className="flex min-w-0 items-center gap-2"><TeamCrest name={t.name} color={t.colorHex} logo={t.logoUrl} size={24} className="rounded-md" /><span className="truncate font-semibold">{t.name}</span></span>
              <span className="tm-display shrink-0 text-lg tabular-nums">{formatINR(t.spent)}</span>
            </div>
            <div className="mt-1.5 h-2 overflow-hidden rounded-sm bg-muted">
              <div className="h-full -skew-x-12 rounded-sm" style={{ width: `${Math.max(4, Math.round((t.spent / top) * 100))}%`, background: t.colorHex }} />
            </div>
            <p className="mt-1 text-[11px] text-muted-foreground">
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
    <div className="grid gap-4 md:grid-cols-2">
      <LeaderList title="Highest buys" icon={Gavel} rows={topBuyRows(hub, limit)} />
      <TeamSpending hub={hub} />
    </div>
  );
}

/**
 * The champions on a floodlit stage in their own colour, with the final that
 * made them. Only ever shown for a decided final.
 */
export function ChampionBanner({ hub }: { hub: TournamentHub }) {
  const { champion, runnerUp, final } = hub;
  if (!final) return null;
  const slug = hub.league.slug;
  const name = tournamentTitle(hub.league);
  return (
    // `dark` in both themes: the stage is always night
    <section aria-label="Champions" style={teamVars(champion?.colorHex)}
      className="tm-stage dark relative isolate overflow-hidden rounded-3xl border border-amber-400/40 text-white">
      <div aria-hidden="true" className="tm-beams"><i /><i /><i /></div>
      <div className="px-5 py-10 text-center sm:px-8 sm:py-12">
        <Trophy className="mx-auto h-14 w-14 text-(--tm-gold) drop-shadow-[0_0_24px_rgb(255_201_77/0.6)] animate-trophy" />
        {champion ? (
          <>
            <p className="mt-4 text-xs font-black uppercase tracking-[0.24em] text-(--tm-gold)">{name} champions</p>
            <div className="mt-4 flex flex-col items-center justify-center gap-4 sm:flex-row">
              <TeamCrest name={champion.name} color={champion.colorHex} logo={champion.logoUrl} size={72} className="rounded-2xl ring-2 ring-white/30" />
              <p className="tm-display text-5xl uppercase wrap-anywhere sm:text-7xl">{champion.name}</p>
            </div>
          </>
        ) : (
          <p className="tm-display mt-4 text-3xl">The final has been played</p>
        )}
        <Link href={matchHref(slug, final)}
          className="tm-strap mx-auto mt-7 inline-grid max-w-full grid-cols-[auto_minmax(0,1fr)] text-left text-sm transition-opacity hover:opacity-90">
          <span className="tm-display flex items-center bg-(--tm-gold) pl-4 pr-6 uppercase text-(--tm-gold-ink)">{MATCH_STAGE_LABEL.final}</span>
          <span className="flex min-w-0 flex-col justify-center bg-black/55 py-2 pl-6 pr-5 backdrop-blur-sm">
            <span className="truncate font-semibold">
              {final.team1Name}{final.team1Score ? ` ${final.team1Score}` : ''} v {final.team2Name}{final.team2Score ? ` ${final.team2Score}` : ''}
            </span>
            <span className="truncate text-xs text-white/80">{resultLine(final)}</span>
          </span>
        </Link>
        {runnerUp ? (
          <p className="mt-4 flex items-center justify-center gap-1.5 text-sm text-white/80">
            <Medal className="h-4 w-4 text-slate-300" />Runner-up: <span className="font-semibold text-white">{runnerUp.name}</span>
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
    <div className="grid overflow-hidden rounded-2xl border border-border bg-card md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <p className="p-5 text-sm leading-relaxed text-foreground/90 whitespace-pre-line sm:p-6 sm:text-base">
        {league.description || `${league.name} is a cricket tournament${league.conductedBy ? ` conducted by ${league.conductedBy}` : ''}, run on ${SITE_NAME}. Follow its teams, auction, fixtures, scores and standings here.`}
      </p>
      {rows.length > 0 && (
        <dl className="grid content-start divide-y divide-border/60 border-t border-border bg-muted/30 px-5 py-2 text-sm md:border-t-0 md:border-l">
          {rows.map(([k, v]) => (
            <div key={k} className="grid grid-cols-[6.5rem_minmax(0,1fr)] gap-3 py-2.5">
              <dt className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{k}</dt>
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
    <div className="grid gap-4 md:grid-cols-3">
      <LeaderList title="Most runs" icon={Flame} rows={runs.map((r) => statRow(hub, players, r, String(r.runs), `${r.innings} inns · SR ${r.strikeRate ?? '—'}`))} />
      <LeaderList title="Most wickets" icon={Target} rows={wkts.map((r) => statRow(hub, players, r, String(r.wickets), `Econ ${r.economy ?? '—'}`))} />
      <LeaderList title="MVP" unit="pts" icon={Crown} rows={top.map((r) => statRow(hub, players, r, String(r.points), `${r.matches} ${r.matches === 1 ? 'match' : 'matches'}`))} />
    </div>
  );
}

/** A single award, as a poster: the winner's photo lit in their team colour, the title on a tag. */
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
    <div style={teamVars(team?.colorHex)}
      className={cn('tm-poster dark grid h-44 grid-cols-[8.5rem_minmax(0,1fr)] overflow-hidden rounded-2xl border text-white',
        highlight ? 'border-amber-400/60 shadow-[0_20px_50px_-24px_rgb(255_201_77/0.6)]' : 'border-border')}>
      <div className="grid min-h-0 overflow-hidden *:[grid-area:1/1]">
        <PosterPhoto photo={photo} name={name} width={272} height={352} initialsClassName="self-center text-6xl" />
        <div aria-hidden="true" className="bg-linear-to-r from-transparent via-transparent to-(--tm-night)/70" />
      </div>
      <div className="flex min-w-0 flex-col justify-center gap-1 py-4 pr-4 pl-2">
        <span className={cn('tm-strap-tag self-start py-1 pl-2 pr-5 text-[10px] font-black uppercase tracking-[0.14em]',
          highlight ? 'bg-(--tm-gold) text-(--tm-gold-ink)' : 'bg-white text-black')}>
          {title}
        </span>
        <p className="tm-display mt-1 line-clamp-2 text-2xl" title={name}>{name}</p>
        <p className="flex min-w-0 items-center gap-1.5 text-xs text-white/80">
          {team ? <><TeamDot color={team.colorHex} className="h-2 w-2" /><span className="truncate">{team.name}</span></> : null}
        </p>
        {detail ? <p className="tm-display text-lg text-(--tm-gold)">{detail}</p> : null}
      </div>
    </div>
  );
}
