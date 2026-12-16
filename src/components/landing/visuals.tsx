import Link from 'next/link';
import { ArrowUpRight, Check, Eye, Link2, Trophy } from 'lucide-react';
import { cloudinaryImage } from '@/lib/utils';
import type {
  ShowcaseAuction,
  ShowcaseCard,
  ShowcaseRoster,
  ShowcaseStandings,
} from '@/lib/landingShowcase';
import { ROLE_LABEL, rupees } from './format';
import { SAMPLE_LEAGUE } from './samples';

/* Pictures for the landing page, drawn from real public leagues
   (`getLandingShowcase`). Every one has a sample fallback for when there is no
   data to show (a fresh database, or a failed query), so the page never renders
   an empty frame. Samples say so, and real names are never mixed with invented
   figures. */

/* ── Card rail: more real players, each linking to their league ───────────── */

/**
 * One plain profile design for everyone rather than each league's own card
 * style: side by side, the mixed frames and colours fought each other. The hero
 * is where the real card styles are shown.
 */
export function CardRail({ cards }: { cards: ShowcaseCard[] }) {
  return (
    <ul className="ld-rail">
      {cards.map(({ player, leagueId, leagueName, teamName, soldPrice }) => {
        const sold = soldPrice && teamName;
        return (
          <li key={player.id}>
            <Link href={`/leagues/${leagueId}`} className="ld-profile group">
              <div className="ld-profile-photo">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={cloudinaryImage(player.photo, { w: 640, h: 800 })} alt="" loading="lazy" decoding="async" />
                <div className="absolute inset-x-0 bottom-0 p-5 text-white">
                  <p className="ld-display line-clamp-2 uppercase text-[1.75rem] leading-[1.05]">{player.name}</p>
                  <p className="mt-1.5 text-sm text-white/85">
                    {ROLE_LABEL[player.role]}
                    {player.isWicketKeeper && player.role !== 'Wicket-Keeper Batter' && ', wicket-keeper'}
                  </p>
                </div>
              </div>
              <div className="flex items-end justify-between gap-3 px-5 py-4">
                <div className="min-w-0">
                  <p className="text-[13px] text-muted-foreground">{sold ? 'Sold to' : 'Batting'}</p>
                  <p className="mt-0.5 truncate font-semibold">{sold ? teamName : player.battingType}</p>
                </div>
                {sold && <p className="ld-display shrink-0 text-[1.75rem] leading-none tabular-nums">{rupees(soldPrice)}</p>}
              </div>
              <div className="mx-5 flex items-center gap-2.5 border-t border-border py-3.5 text-sm text-muted-foreground">
                <span className="truncate">{leagueName}</span>
                <ArrowUpRight
                  className="ml-auto h-4 w-4 shrink-0 transition-colors group-hover:text-(--ld-accent)"
                  aria-hidden="true"
                />
              </div>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/* ── Season panels ─────────────────────────────────────────────────────────── */

function VisualHeader({ title, note, sample }: { title: string; note: string; sample?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <p className="ld-display shrink-0 text-xl">{title}</p>
      <p className="truncate text-[13px] text-muted-foreground">{sample ? `Sample: ${note}` : note}</p>
    </div>
  );
}

function Avatar({ name, photo }: { name: string; photo: string }) {
  if (photo) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={cloudinaryImage(photo, { w: 88, h: 88 })}
        alt=""
        width={44}
        height={44}
        loading="lazy"
        decoding="async"
        className="h-11 w-11 shrink-0 rounded-full object-cover"
      />
    );
  }
  const initials = name.split(' ').map((w) => w[0]).slice(0, 2).join('');
  return (
    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-muted text-sm font-semibold">
      {initials}
    </span>
  );
}

const SAMPLE_ROSTER: ShowcaseRoster = {
  leagueName: SAMPLE_LEAGUE,
  players: [
    { id: 's1', name: 'Arun Kumar', photo: '', role: 'All-Rounder' },
    { id: 's2', name: 'Sanju Thomas', photo: '', role: 'Wicket-Keeper Batter' },
    { id: 's3', name: 'Vignesh Raj', photo: '', role: 'Bowler' },
  ],
};

export function RegistrationVisual({ roster }: { roster: ShowcaseRoster | null }) {
  const r = roster ?? SAMPLE_ROSTER;
  return (
    <div className="ld-surface">
      <VisualHeader title="Players" note={r.leagueName} sample={!roster} />
      <p className="mt-4 flex items-center gap-2.5 rounded-xl bg-muted px-3.5 py-3 text-[13px]">
        <Link2 className="h-4 w-4 shrink-0" />
        One join link for the whole squad
      </p>
      <ul className="mt-2 divide-y divide-border">
        {r.players.map((p) => (
          <li key={p.id} className="flex items-center gap-3 py-3">
            <Avatar name={p.name} photo={p.photo} />
            <div className="min-w-0">
              <p className="truncate text-[15px] font-semibold">{p.name}</p>
              <p className="text-[13px] text-muted-foreground">{ROLE_LABEL[p.role]}</p>
            </div>
            <span className="ml-auto flex shrink-0 items-center gap-1 text-[13px] font-medium text-primary">
              <Check className="h-4 w-4" />
              Card ready
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

const SAMPLE_AUCTION: ShowcaseAuction = {
  leagueId: '',
  leagueName: SAMPLE_LEAGUE,
  topBuy: { name: 'Arun Kumar', role: 'All-Rounder', soldPrice: 24000, teamName: 'Strikers' },
  teams: [
    { name: 'Strikers', colorHex: '#d7263d', budget: 100000, spent: 76000, squad: 9, maxPlayers: 11 },
    { name: 'Titans', colorHex: '#1976c5', budget: 100000, spent: 53000, squad: 7, maxPlayers: 11 },
    { name: 'Warriors', colorHex: '#e08a00', budget: 100000, spent: 41000, squad: 6, maxPlayers: 11 },
  ],
};

export function AuctionVisual({ auction }: { auction: ShowcaseAuction | null }) {
  const a = auction ?? SAMPLE_AUCTION;
  return (
    <div className="ld-surface">
      <VisualHeader title="Top buy" note={a.leagueName} sample={!auction} />
      <div className="mt-4 flex items-end justify-between gap-4 rounded-2xl bg-(--ld-gold) p-4 text-(--ld-gold-ink)">
        <div className="min-w-0">
          <p className="truncate text-[15px]">{a.topBuy.name}, {ROLE_LABEL[a.topBuy.role].toLowerCase()}</p>
          <p className="ld-display mt-1 text-5xl tabular-nums">{rupees(a.topBuy.soldPrice)}</p>
        </div>
        {a.topBuy.teamName && (
          <p className="max-w-[45%] truncate pb-1 text-[15px] font-semibold">{a.topBuy.teamName}</p>
        )}
      </div>
      <div className="mt-5 space-y-4">
        {a.teams.map((t) => (
          <div key={t.name}>
            <div className="flex items-baseline justify-between gap-3 text-[13px]">
              <span className="truncate font-semibold">{t.name}</span>
              <span className="shrink-0 text-muted-foreground tabular-nums">
                {rupees(t.spent)} spent, {t.squad} players
              </span>
            </div>
            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full"
                style={{ background: t.colorHex, width: `${Math.min(100, Math.round((t.spent / t.budget) * 100))}%` }}
              />
            </div>
          </div>
        ))}
      </div>
      <p className="mt-5 flex items-center gap-2 text-[13px] text-muted-foreground">
        <Eye className="h-4 w-4 shrink-0" />
        Anyone with the watch link can follow, no sign-in
      </p>
    </div>
  );
}

/** Always a sample: 142 chasing 159 with nine balls left, so 17 to get. */
const SAMPLE_OVER = ['1', '4', '6'];

export function ScoringVisual() {
  return (
    <div className="ld-surface">
      <VisualHeader title="Strikers" note="second innings" sample />
      <div className="mt-3 flex items-end justify-between gap-4">
        <p className="ld-display text-7xl tabular-nums">142<span className="text-4xl">/6</span></p>
        <p className="pb-1 text-right text-[15px] tabular-nums">
          18.3 overs
          <span className="block text-[13px] text-muted-foreground">Titans made 158</span>
        </p>
      </div>
      <p className="mt-4 rounded-xl bg-(--ld-gold) px-3.5 py-2.5 text-[15px] font-semibold text-(--ld-gold-ink)">
        17 needed from 9 balls
      </p>
      <div className="mt-4 flex gap-2" role="img" aria-label="This over: 1, 4, 6, three balls to come">
        {Array.from({ length: 6 }, (_, i) => {
          const ball = SAMPLE_OVER[i];
          const kind = ball === '4' || ball === '6' ? 'boundary' : ball && 'run';
          return <span key={i} className="ld-ball" data-ball={kind}>{ball}</span>;
        })}
      </div>
      <dl className="mt-4 divide-y divide-border text-[15px]">
        {[
          ['Arun Kumar', '54 off 38'],
          ['Sanju Thomas', '21 off 12'],
          ['Vignesh Raj, bowling', '2 for 28'],
        ].map(([name, figures]) => (
          <div key={name} className="flex justify-between gap-4 py-2.5">
            <dt>{name}</dt>
            <dd className="font-semibold tabular-nums">{figures}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

const SAMPLE_STANDINGS: ShowcaseStandings = {
  leagueId: '',
  leagueName: SAMPLE_LEAGUE,
  rows: [
    { teamId: 'a', teamName: 'Strikers', colorHex: '#d7263d', played: 6, won: 5, lost: 1, tied: 0, points: 10, nrr: null },
    { teamId: 'b', teamName: 'Titans', colorHex: '#1976c5', played: 6, won: 4, lost: 2, tied: 0, points: 8, nrr: null },
    { teamId: 'c', teamName: 'Warriors', colorHex: '#e08a00', played: 6, won: 2, lost: 4, tied: 0, points: 4, nrr: null },
    { teamId: 'd', teamName: 'Royals', colorHex: '#6b4fc0', played: 6, won: 1, lost: 5, tied: 0, points: 2, nrr: null },
  ],
};

export function TableVisual({ standings }: { standings: ShowcaseStandings | null }) {
  const s = standings ?? SAMPLE_STANDINGS;
  return (
    <div className="relative pb-16">
      <div className="ld-surface">
        <VisualHeader title="Points table" note={s.leagueName} sample={!standings} />
        <table className="mt-4 mb-4 w-full text-[15px] tabular-nums">
          <thead>
            <tr className="text-left text-[13px] text-muted-foreground">
              <th className="pb-2 font-medium">Team</th>
              <th className="pb-2 text-right font-medium">Played</th>
              <th className="pb-2 text-right font-medium">Won</th>
              <th className="pb-2 text-right font-medium">Points</th>
            </tr>
          </thead>
          <tbody>
            {s.rows.map((r, i) => (
              <tr key={r.teamId} className="border-t border-border">
                <td className="w-1/2 max-w-0 py-3 font-semibold">
                  <span className="flex items-center gap-2.5">
                    <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: r.colorHex }} />
                    <span className="truncate">{r.teamName}</span>
                    {i === 0 && <Trophy className="h-4 w-4 shrink-0 text-primary" />}
                  </span>
                </td>
                <td className="py-3 text-right text-muted-foreground">{r.played}</td>
                <td className="py-3 text-right text-muted-foreground">{r.won}</td>
                <td className="py-3 text-right font-semibold">{r.points}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Paper in both themes, since it's made to be printed, and left blank:
          a template, not one issued to anybody. */}
      <div className="ld-certificate" aria-hidden="true">
        <p className="ld-display text-[15px]">Certificate of participation</p>
        <p className="mt-2 border-b border-current/30 pb-1 text-[13px] opacity-60">Player name</p>
      </div>
    </div>
  );
}
