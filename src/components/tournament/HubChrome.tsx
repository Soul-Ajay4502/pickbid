/**
 * The Tournament Hub's hero (overview only) and footer (every page). Server
 * components; the share button and QR inside them are the only client islands.
 */
import Link from 'next/link';
import type { ReactNode } from 'react';
import { ArrowRight, CalendarDays, CircleDot, MapPin, Timer, Users } from 'lucide-react';
import { SITE_HOST, SITE_NAME } from '@/lib/seo';
import { cloudinaryImage } from '@/lib/utils';
import { formatDateRange, tournamentPath, tournamentTitle } from '@/lib/tournament';
import type { TournamentHub } from '@/lib/types';
import ShareTournament from './ShareTournament';
import TournamentQr from './TournamentQr';
import { SponsorStrip, StatusBadge, teamVars } from './HubUi';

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
    <li className="inline-flex min-w-0 items-center gap-1.5 text-sm font-medium text-white/90">
      <Icon className="h-4 w-4 shrink-0 text-(--tm-gold)" />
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
 * what to do next, on a floodlit stage lit in `light` (the champion's colour
 * once there is one). `spotlight` is whatever matters most right now — the
 * countdown, the live match, the top buy, the champions — and `scoreboard`
 * the tournament in numbers along the stage's foot.
 *
 * It is usually the page's largest paint, so nothing in it fades in (see
 * AGENTS.md on LCP) and the cover image is fetched eagerly. The beams sway on
 * transform alone and stop for reduced motion.
 */
export function HubHero({
  hub,
  url,
  actions,
  pulsing,
  light,
  spotlight,
  scoreboard,
}: {
  hub: TournamentHub;
  url: string;
  actions: HeroAction[];
  /** A match is being scored this minute. */
  pulsing: boolean;
  /** The stage light's colour. */
  light?: string | null;
  spotlight?: ReactNode;
  scoreboard?: ReactNode;
}) {
  const { league } = hub;
  const title = tournamentTitle(league);
  const eyebrow = [league.shortName, league.season].filter(Boolean).join(' · ');
  const dates = formatDateRange(league.startDate, league.endDate);
  const format = [league.overs ? `${league.overs} overs` : null, league.ballType].filter(Boolean).join(' · ');

  return (
    // `dark` in both themes: the stage is always night
    <section aria-labelledby="hub-title" style={teamVars(light)}
      className="tm-stage dark relative isolate mt-4 overflow-hidden rounded-3xl border border-white/10 text-white sm:mt-6 animate-rise-in">
      {league.coverUrl ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={cloudinaryImage(league.coverUrl, { w: 1600, h: 900 })}
            alt=""
            fetchPriority="high"
            decoding="async"
            className="absolute inset-0 -z-20 h-full w-full object-cover"
          />
          <div aria-hidden="true" className="absolute inset-0 -z-10 bg-linear-to-t from-(--tm-night) via-(--tm-night)/80 to-(--tm-night)/30" />
        </>
      ) : (
        <>
          <div aria-hidden="true" className="tm-beams"><i /><i /><i /></div>
          <FieldMotif className="pointer-events-none absolute -right-20 -top-20 -z-10 h-80 w-80 text-white/10 sm:h-[28rem] sm:w-[28rem]" />
        </>
      )}

      <div className="px-5 pb-5 pt-7 sm:px-8 sm:pb-8 sm:pt-12 lg:px-10">
        <div className={spotlight ? 'grid gap-8 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end' : undefined}>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-3">
              <StatusBadge status={hub.status} pulsing={pulsing} />
              {eyebrow ? <span className="text-xs font-bold uppercase tracking-[0.16em] text-white/75">{eyebrow}</span> : null}
            </div>
            <div className="mt-5 flex items-center gap-4 sm:gap-5">
              {league.logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={cloudinaryImage(league.logoUrl, { w: 224, h: 224, mode: 'fit' })}
                  alt={`${league.name} logo`}
                  width={112}
                  height={112}
                  className="h-16 w-16 shrink-0 rounded-2xl bg-white/95 object-contain p-1.5 shadow-[0_0_40px_-8px_var(--team)] sm:h-24 sm:w-24"
                />
              ) : null}
              <h1 id="hub-title" className="tm-display min-w-0 text-4xl uppercase wrap-break-word sm:text-6xl lg:text-7xl">
                {league.name}
              </h1>
            </div>
            {league.conductedBy ? (
              <p className="mt-3 text-sm text-white/75">
                Conducted by <span className="font-semibold text-white">{league.conductedBy}</span>
              </p>
            ) : null}

            {(dates || league.venue || hub.teams.length > 0 || format) && (
              <ul className="mt-5 flex flex-wrap gap-x-5 gap-y-2" aria-label="Tournament details">
                {dates ? <Fact icon={CalendarDays}>{dates}</Fact> : null}
                {league.venue ? <Fact icon={MapPin}>{league.venue}</Fact> : null}
                {hub.teams.length > 0 ? <Fact icon={Users}>{hub.teams.length} {hub.teams.length === 1 ? 'Team' : 'Teams'}</Fact> : null}
                {format ? <Fact icon={league.overs ? Timer : CircleDot}>{format}</Fact> : null}
              </ul>
            )}

            <div className="mt-7 flex flex-wrap gap-2">
              {actions.map((a) => (
                <Link key={a.href + a.label} href={a.href}
                  className={a.primary
                    ? 'tm-gold-btn group inline-flex h-11 items-center gap-1.5 rounded-xl px-5 text-sm font-bold'
                    : 'inline-flex h-11 items-center rounded-xl border border-white/25 bg-white/10 px-4 text-sm font-semibold text-white backdrop-blur-sm transition-colors hover:bg-white/20'}>
                  {a.label}
                  {a.primary ? <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" /> : null}
                </Link>
              ))}
              <ShareTournament url={url} title={title} message={shareMessage(hub)} qrFileName={`${league.slug}-qr`}
                className="h-11 border-white/25 bg-white/10 text-white backdrop-blur-sm hover:bg-white/20" />
            </div>
          </div>
          {spotlight ? <div className="min-w-0 lg:w-96">{spotlight}</div> : null}
        </div>

        {scoreboard ? <div className="mt-8">{scoreboard}</div> : null}

        {league.sponsors.length > 0 ? (
          <div className="mt-6 border-t border-white/15 pt-4">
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
    <footer className="mt-20 border-t border-border bg-card/40">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
        <div className="min-w-0 space-y-5">
          <SponsorStrip sponsors={league.sponsors} label="Tournament sponsors" />
          <div>
            <p className="tm-display text-3xl uppercase text-foreground">{title}</p>
            <p className="mt-1.5 text-sm text-muted-foreground">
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
