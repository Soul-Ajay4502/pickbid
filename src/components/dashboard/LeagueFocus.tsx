'use client';

import Link from 'next/link';
import { toast } from 'sonner';
import { Calendar, Check, Globe, Lock, MapPin, Share2, Shield, Swords, Trophy } from 'lucide-react';
import { tournamentUrl } from '@/lib/tournament';
import { cn } from '@/lib/utils';
import { LeagueCover, LeagueMark } from './LeagueArt';
import { leagueActions, leagueSteps, stageDate, type DashboardLeague, type LeagueRole, type Step } from './leagueStage';

const ROLE_LABEL: Record<LeagueRole, string> = {
  creator: 'You organize this',
  'co-organizer': 'You co-organize this',
  player: "You're a player",
};

const secondaryButton =
  'inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-border px-4 text-sm font-semibold text-foreground transition-colors hover:border-foreground/25 hover:bg-foreground/[0.04]';

function StepView({ step, number, live }: { step: Step; number: number; live: boolean }) {
  const { state } = step;
  return (
    <li aria-current={state === 'current' ? 'step' : undefined} className="min-w-0">
      <div className="flex items-center gap-2.5">
        <span
          aria-hidden="true"
          className={cn(
            'grid size-6 shrink-0 place-items-center rounded-full text-xs font-bold',
            state === 'done' && 'bg-primary text-primary-foreground',
            state === 'current' && (live ? 'bg-red-600 text-white' : 'bg-foreground text-background'),
            state === 'todo' && 'border border-border text-muted-foreground',
          )}
        >
          {state === 'done' ? <Check className="size-3.5" strokeWidth={3} /> : number}
        </span>
        <span className={cn('text-sm font-semibold', state === 'todo' ? 'text-muted-foreground' : 'text-foreground')}>{step.label}</span>
      </div>
      <div className="my-3 h-1.5 overflow-hidden rounded-full bg-foreground/10" aria-hidden="true">
        <div className={cn('h-full rounded-full', live ? 'bg-red-500' : 'bg-primary')} style={{ width: `${step.ratio * 100}%` }} />
      </div>
      <p className={cn('text-lg font-bold leading-tight tabular-nums', state === 'todo' ? 'text-muted-foreground' : 'text-foreground')}>{step.value}</p>
      <p className="mt-1 text-xs tabular-nums text-muted-foreground">{step.detail}</p>
    </li>
  );
}

/**
 * The selected league in full: artwork, registration and auction, and
 * everywhere to go from here. On a phone the carousel's poster already is the
 * artwork, so it asks for the panel without the `cover`.
 */
export default function LeagueFocus({ item, now, cover = true }: { item: DashboardLeague; now: number; cover?: boolean }) {
  const { league, overview, role } = item;
  const isLive = overview.status === 'auction-live';
  const [primary, ...others] = leagueActions(item);
  const VisibilityIcon = league.isPublic ? Globe : Lock;

  async function share() {
    try {
      await navigator.clipboard.writeText(tournamentUrl(league.slug));
      toast.success('Tournament link copied');
    } catch {
      toast.error("Couldn't copy the link");
    }
  }

  return (
    // Where the height is limited, the artwork gives way first, then the details scroll
    <article aria-label={league.name} className="flex w-full flex-col overflow-hidden rounded-3xl border border-border bg-card animate-fade-in">
      {cover && <header className="relative isolate flex h-52 items-end gap-4 p-5 text-white sm:h-72 sm:gap-5 sm:px-7 sm:py-5 lg:min-h-36 lg:shrink-[999]">
        <div className="absolute inset-0 -z-10">
          <LeagueCover league={league} width={1600} />
          <div className="absolute inset-0 bg-linear-to-t from-black/90 via-black/50 to-transparent" />
        </div>
        <LeagueMark league={league} className="size-16 sm:size-24 sm:rounded-3xl sm:text-3xl" />
        <div className="min-w-0 flex-1">
          <h2 className="line-clamp-2 text-2xl font-black leading-tight tracking-tight sm:text-3xl">{league.name}</h2>
          <p className="mt-1 truncate text-sm text-white/80">
            by {league.conductedBy}{league.season ? ` · ${league.season}` : ''}
          </p>
        </div>
      </header>}

      <div className="min-h-0 overflow-y-auto p-5 sm:px-7 sm:py-6">
        <ul className="flex flex-wrap gap-x-5 gap-y-2 text-[13px] text-muted-foreground [&>li]:flex [&>li]:items-center [&>li]:gap-1.5 [&_svg]:size-3.5 [&_svg]:shrink-0">
          <li className="font-semibold text-foreground">{ROLE_LABEL[role]}</li>
          <li><VisibilityIcon />{league.isPublic ? 'Public' : 'Private'}</li>
          <li><Calendar />{stageDate(item)}</li>
          {league.venue && <li><MapPin />{league.venue}</li>}
          {overview.teams > 0 && <li><Shield />{overview.teams} {overview.teams === 1 ? 'team' : 'teams'}</li>}
          {overview.matches > 0 && <li><Swords />{overview.matchesPlayed} of {overview.matches} matches played</li>}
        </ul>

        {overview.champion && (
          <p className="mt-5 flex items-center gap-2.5 rounded-xl bg-amber-500/10 px-4 py-3 text-sm text-amber-800 dark:text-amber-200">
            <Trophy className="size-4 shrink-0" />
            <span>Won by <strong className="font-bold">{overview.champion.name}</strong></span>
          </p>
        )}

        <ol aria-label="Progress" className="my-6 grid grid-cols-2 gap-5 sm:gap-8">
          {leagueSteps(item, now).map((step, i) => (
            <StepView key={step.label} step={step} number={i + 1} live={isLive && step.label === 'Auction'} />
          ))}
        </ol>

        <div className="flex flex-wrap gap-2.5">
          {/* Gold is the one main action, as in the nav; a live auction says so
              with a pulse rather than a second colour */}
          <Link
            href={primary.href}
            className="tm-plate tm-plate-gold inline-flex h-11 w-full items-center justify-center gap-2 px-6 font-(family-name:--font-display) text-[15px] font-bold uppercase tracking-[0.06em] sm:h-10 sm:w-auto"
          >
            {isLive && <span className="size-2 rounded-full bg-red-600 motion-safe:animate-pulse" aria-hidden="true" />}
            {primary.label}
          </Link>
          {others.map((a) => <Link key={a.label} href={a.href} className={secondaryButton}>{a.label}</Link>)}
          {/* Only a public league's tournament site answers */}
          {league.isPublic && (
            <button type="button" onClick={share} className={secondaryButton}>
              <Share2 className="size-4" />
              Share
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
