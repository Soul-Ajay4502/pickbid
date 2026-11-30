/**
 * The Tournament Hub's hero (overview only) and footer (every page). Server
 * components; the share button and QR inside them are the only client islands.
 */
import Link from 'next/link';
import type { ReactNode } from 'react';
import { CalendarDays, CircleDot, MapPin, Timer, Users } from 'lucide-react';
import { SITE_HOST, SITE_NAME } from '@/lib/seo';
import { cloudinaryImage } from '@/lib/utils';
import { formatDateRange, tournamentPath, tournamentTitle } from '@/lib/tournament';
import type { TournamentHub } from '@/lib/types';
import ShareTournament from './ShareTournament';
import TournamentQr from './TournamentQr';
import { SponsorStrip, StatusBadge } from './HubUi';

/** The line WhatsApp shows above the link. */
export function shareMessage(hub: TournamentHub): string {
  const name = tournamentTitle(hub.league);
  if (hub.champion) return `🏆 ${hub.champion.name} are the ${name} champions! Full results, awards and stats:`;
  if (hub.status === 'auction-live') return `🔴 ${name} auction is LIVE — follow every bid:`;
  if (hub.status === 'live') return `🏏 ${name} — live scores, fixtures and the points table:`;
  return `🏏 Follow ${name} — teams, auction, fixtures, scores and standings:`;
}

/** The pitch drawn from above — the hero's backdrop when there's no cover photo. */
function FieldMotif({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 400 400" fill="none" className={className} aria-hidden="true">
      <circle cx="200" cy="200" r="196" stroke="currentColor" />
      <circle cx="200" cy="200" r="124" stroke="currentColor" strokeDasharray="1.5 7" strokeLinecap="round" />
      <rect x="191" y="164" width="18" height="72" rx="1" stroke="currentColor" />
      <path d="M186 174h28M186 226h28" stroke="currentColor" />
    </svg>
  );
}

function Fact({ icon: Icon, children }: { icon: typeof CalendarDays; children: ReactNode }) {
  return (
    <li className="inline-flex min-w-0 items-center gap-1.5 rounded-full border border-border/70 bg-background/60 px-3 py-1.5 text-xs font-semibold text-foreground backdrop-blur-sm">
      <Icon className="h-3.5 w-3.5 shrink-0 text-primary" />
      <span className="truncate">{children}</span>
    </li>
  );
}

export interface HeroAction {
  href: string;
  label: string;
  primary?: boolean;
}

/**
 * The overview's hero — the tournament's identity, its facts, its status and
 * what to do next. It is usually the page's largest paint, so nothing in it
 * fades in (see AGENTS.md on LCP) and the cover image is fetched eagerly.
 */
export function HubHero({
  hub,
  url,
  actions,
  pulsing,
}: {
  hub: TournamentHub;
  url: string;
  actions: HeroAction[];
  /** A match is being scored this minute. */
  pulsing: boolean;
}) {
  const { league } = hub;
  const title = tournamentTitle(league);
  const eyebrow = [league.shortName, league.season].filter(Boolean).join(' · ');
  const dates = formatDateRange(league.startDate, league.endDate);
  const format = [league.overs ? `${league.overs} overs` : null, league.ballType].filter(Boolean).join(' · ');

  return (
    <section aria-labelledby="hub-title" className="relative mt-4 overflow-hidden rounded-3xl border border-border bg-card sm:mt-6 animate-rise-in">
      {league.coverUrl ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={cloudinaryImage(league.coverUrl, { w: 1600, h: 700 })}
            alt=""
            fetchPriority="high"
            decoding="async"
            className="absolute inset-0 h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-linear-to-t from-card via-card/85 to-card/25" />
        </>
      ) : (
        <>
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_12%_0%,oklch(0.62_0.19_150/0.22),transparent_45%),radial-gradient(circle_at_100%_100%,oklch(0.7_0.12_220/0.14),transparent_45%)]" />
          <FieldMotif className="pointer-events-none absolute -right-16 -top-16 h-72 w-72 text-primary/15 sm:h-96 sm:w-96" />
        </>
      )}

      <div className="relative px-5 pb-6 pt-8 sm:px-8 sm:pb-8 sm:pt-14 lg:px-10">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end">
          {league.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={cloudinaryImage(league.logoUrl, { w: 224, h: 224, mode: 'fit' })}
              alt={`${league.name} logo`}
              width={112}
              height={112}
              className="h-20 w-20 shrink-0 rounded-2xl border border-border/70 bg-background/80 object-contain p-1.5 shadow-lg sm:h-28 sm:w-28"
            />
          ) : null}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={hub.status} pulsing={pulsing} />
              {eyebrow ? <span className="eyebrow-badge">{eyebrow}</span> : null}
            </div>
            <h1 id="hub-title" className="mt-3 text-3xl font-black leading-[1.05] tracking-tight text-foreground sm:text-5xl wrap-break-word">
              {league.name}
            </h1>
            {league.conductedBy ? (
              <p className="mt-2 text-sm text-muted-foreground">
                Conducted by <span className="font-semibold text-foreground">{league.conductedBy}</span>
              </p>
            ) : null}
          </div>
        </div>

        {(dates || league.venue || hub.teams.length > 0 || format) && (
          <ul className="mt-5 flex flex-wrap gap-2" aria-label="Tournament details">
            {dates ? <Fact icon={CalendarDays}>{dates}</Fact> : null}
            {league.venue ? <Fact icon={MapPin}>{league.venue}</Fact> : null}
            {hub.teams.length > 0 ? <Fact icon={Users}>{hub.teams.length} {hub.teams.length === 1 ? 'Team' : 'Teams'}</Fact> : null}
            {format ? <Fact icon={league.overs ? Timer : CircleDot}>{format}</Fact> : null}
          </ul>
        )}

        <div className="mt-6 flex flex-wrap gap-2">
          {actions.map((a) => (
            <Link key={a.href + a.label} href={a.href}
              className={a.primary
                ? 'btn-premium inline-flex h-10 items-center rounded-xl px-4 text-sm font-semibold'
                : 'btn-outline inline-flex h-10 items-center rounded-xl bg-card/70 px-4 text-sm font-semibold'}>
              {a.label}
            </Link>
          ))}
          <ShareTournament url={url} title={title} message={shareMessage(hub)} qrFileName={`${league.slug}-qr`} />
        </div>

        {league.sponsors.length > 0 ? (
          <div className="mt-6 border-t border-border/60 pt-4">
            <SponsorStrip sponsors={league.sponsors.slice(0, 3)} label="Sponsored by" compact />
          </div>
        ) : null}
      </div>
    </section>
  );
}

/** Every hub page ends here: sponsors, the QR to follow, sharing, and who made it. */
export function HubFooter({ hub, url }: { hub: TournamentHub; url: string }) {
  const { league } = hub;
  const title = tournamentTitle(league);
  return (
    <footer className="mt-16 border-t border-border bg-card/40">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
        <div className="min-w-0 space-y-5">
          <SponsorStrip sponsors={league.sponsors} label="Tournament sponsors" />
          <div>
            <p className="text-lg font-black tracking-tight text-foreground">{title}</p>
            <p className="mt-1 text-sm text-muted-foreground">
              The official tournament page{league.conductedBy ? ` of ${league.conductedBy}` : ''} — powered by {SITE_NAME}.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <ShareTournament url={url} title={title} message={shareMessage(hub)} qrFileName={`${league.slug}-qr`} variant="primary" />
            <Link href={tournamentPath(league.slug)} className="btn-outline inline-flex h-10 items-center rounded-xl px-4 text-sm font-semibold">
              Tournament home
            </Link>
          </div>
          <p className="text-xs text-muted-foreground">
            Running a tournament?{' '}
            <Link href="/leagues/new" className="font-semibold text-primary hover:underline underline-offset-2">
              Create yours on {SITE_NAME}
            </Link>{' '}
            — player registration, a live auction, fixtures, scoring and a page like this one, free.
          </p>
        </div>
        <div className="mx-auto flex flex-col items-center rounded-3xl border border-border bg-card p-5 text-center md:mx-0">
          <p className="mb-3 text-[11px] font-black uppercase tracking-[0.14em] text-muted-foreground">Scan to follow tournament</p>
          <TournamentQr url={url} fileName={`${league.slug}-qr`} size={132} />
          <p className="mt-3 max-w-48 truncate font-mono text-[11px] text-muted-foreground" title={url}>
            {SITE_HOST}{tournamentPath(league.slug)}
          </p>
        </div>
      </div>
    </footer>
  );
}
