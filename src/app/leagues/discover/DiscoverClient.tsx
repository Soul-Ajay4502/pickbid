'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useSession, signIn } from 'next-auth/react';
import { toast } from 'sonner';
import { Search, ArrowRight, Globe } from 'lucide-react';
import { displayBroadcast } from '@/components/broadcast/font';
import '@/components/broadcast/broadcast.css';
import { TOURNAMENT_STATUS_LABEL } from '@/lib/tournament';
import { cn, cloudinaryImage, formatINR } from '@/lib/utils';
import type { LeagueTopBuy, TournamentStatus } from '@/lib/types';

/** One public league as its card draws it, built on the server by the page. */
export interface DiscoverLeague {
  id: string;
  name: string;
  conductedBy: string;
  logoUrl: string;
  /** "R,G,B" of the league's card template, drawn as the card's top edge. */
  accentRgb: string;
  status: TournamentStatus;
  /** Still taking cards, by the Tournament Hub's rule (`isRegistrationOpen`). */
  canJoin: boolean;
  registered: number;
  teams: number;
  matches: number;
  /** Winner of the decided final, if there is one. */
  champion: string | null;
  topBuy: LeagueTopBuy | null;
}

const CODE_LENGTH = 6;

// Read on the obsidian card in either theme; the hues follow the dashboard's status dots
const STATUS_TONE: Record<TournamentStatus, string> = {
  upcoming: 'text-sky-300',
  'auction-live': 'text-red-400',
  'auction-in-progress': 'text-amber-300',
  'auction-completed': 'text-violet-300',
  live: 'text-emerald-300',
  completed: 'text-(--tm-gold)',
};

type FilterId = 'all' | 'open' | 'auction' | 'live' | 'completed';

const FILTERS: { id: Exclude<FilterId, 'all'>; label: string; test: (l: DiscoverLeague) => boolean }[] = [
  { id: 'open', label: 'Registering', test: (l) => l.canJoin },
  { id: 'auction', label: 'Auction', test: (l) => l.status === 'auction-live' || l.status === 'auction-in-progress' || l.status === 'auction-completed' },
  { id: 'live', label: 'Live', test: (l) => l.status === 'live' },
  { id: 'completed', label: 'Completed', test: (l) => l.status === 'completed' },
];

export default function DiscoverClient({ initialLeagues }: { initialLeagues: DiscoverLeague[] }) {
  const router = useRouter();
  const { data: session } = useSession();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<FilterId>('all');
  const [code, setCode] = useState('');
  const [joiningCode, setJoiningCode] = useState(false);

  async function handleJoinCode(e: React.FormEvent) {
    e.preventDefault();
    if (!code.trim()) return;
    if (!session) { signIn('google'); return; }
    setJoiningCode(true);
    try {
      const res = await fetch('/api/leagues/join', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: code.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Invalid code');
      toast.success(`Found: ${data.name}`);
      router.push(`/leagues/${data.leagueId}?open=true`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Invalid code');
    } finally {
      setJoiningCode(false);
    }
  }

  const chips = [
    { id: 'all' as const, label: 'All', count: initialLeagues.length },
    ...FILTERS
      .map((f) => ({ id: f.id, label: f.label, count: initialLeagues.filter(f.test).length }))
      .filter((f) => f.count > 0),
  ];
  const openCount = initialLeagues.filter((l) => l.canJoin).length;
  const activeTest = FILTERS.find((f) => f.id === filter)?.test;
  const needle = query.trim().toLowerCase();
  const filtered = initialLeagues.filter((l) =>
    (!activeTest || activeTest(l))
    && (!needle || l.name.toLowerCase().includes(needle) || l.conductedBy.toLowerCase().includes(needle))
  );

  return (
    <div className={`broadcast-scope ${displayBroadcast.variable} mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-11 lg:px-8`}>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-6 sm:mb-9">
        <header className="animate-rise-in">
          <span className="tm-strap-tag inline-block bg-(--tm-gold) py-1 pl-2.5 pr-5 text-[11px] font-extrabold tracking-[0.14em] text-(--tm-gold-ink)">
            PUBLIC LEAGUES
          </span>
          <h1 className="tm-display mt-3.5 text-[2.6rem] uppercase sm:text-6xl lg:text-[4.25rem]">Discover leagues</h1>
          <p className="mt-2 text-sm text-muted-foreground sm:text-base">
            {initialLeagues.length} public league{initialLeagues.length === 1 ? '' : 's'}
            {openCount > 0 && ` · ${openCount} taking players now`}
          </p>
        </header>

        <JoinCodeForm code={code} onChange={setCode} joining={joiningCode} onSubmit={handleJoinCode} />
      </div>

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:px-0">
          {chips.map((c) => (
            <button
              key={c.id}
              type="button"
              aria-pressed={filter === c.id}
              onClick={() => setFilter(c.id)}
              className={cn(
                'h-9 shrink-0 cursor-pointer rounded-full px-4 text-[13px] font-semibold transition-colors',
                filter === c.id
                  ? 'bg-foreground font-bold text-background'
                  : 'border border-border text-foreground/80 hover:bg-foreground/5',
              )}
            >
              {c.label} <span className="tabular-nums opacity-70">{c.count}</span>
            </button>
          ))}
        </div>
        <label className="flex h-11 w-full items-center gap-2.5 rounded-xl border border-border bg-card px-3.5 text-muted-foreground focus-within:ring-2 focus-within:ring-primary/30 sm:w-80">
          <Search className="size-4 shrink-0" aria-hidden="true" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search leagues or organisers"
            aria-label="Search leagues or organisers"
            className="min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
          />
        </label>
      </div>

      {filtered.length === 0 ? (
        <div className="py-16 text-center text-muted-foreground">
          <Globe className="mx-auto mb-3 size-10 opacity-20" aria-hidden="true" />
          <p className="text-sm">
            {initialLeagues.length === 0 ? 'No public leagues yet.' : 'No leagues match your search.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-[18px]">
          {filtered.map((league) => <LeagueCard key={league.id} league={league} />)}
        </div>
      )}

      {/* How to make your league public */}
      {session && (
        <section className="mt-10 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-dashed border-border p-5 sm:px-6">
          <div>
            <p className="tm-display text-[22px] uppercase">Want your league listed here?</p>
            <p className="mt-1.5 text-[13px] text-muted-foreground">
              Turn on <strong className="text-foreground">Public</strong> in your league&apos;s Manage menu. It gets a join code and a tournament page.
            </p>
          </div>
          <Link href="/" className="inline-flex h-10 items-center rounded-xl border border-border px-4 text-sm font-semibold transition-colors hover:bg-foreground/5">
            Go to My Leagues
          </Link>
        </section>
      )}
    </div>
  );
}

/**
 * The code as six boxes over one real input, so typing, pasting and the phone
 * keyboard all behave like a plain text field.
 */
function JoinCodeForm({ code, onChange, joining, onSubmit }: {
  code: string;
  onChange: (code: string) => void;
  joining: boolean;
  onSubmit: (e: React.FormEvent) => void;
}) {
  const [focused, setFocused] = useState(false);
  const caret = Math.min(code.length, CODE_LENGTH - 1);

  return (
    <form onSubmit={onSubmit} className="w-full rounded-2xl bg-(--tm-obsidian) p-3.5 text-white ring-1 ring-white/10 sm:w-[420px] sm:p-[18px]">
      <label htmlFor="join-code" className="mb-2.5 block text-[11px] font-bold tracking-[0.12em] text-white/65">
        HAVE A JOIN CODE?
      </label>
      <div className="flex gap-2">
        <div className="relative grid flex-1 grid-cols-6 gap-1.5">
          {Array.from({ length: CODE_LENGTH }, (_, i) => (
            <span
              key={i}
              aria-hidden="true"
              className={cn(
                'tm-display flex h-[52px] items-center justify-center rounded-[10px] border bg-white/[0.05] text-2xl',
                focused && i === caret ? 'border-(--tm-gold)' : code[i] ? 'border-white/20' : 'border-white/10',
              )}
            >
              {code[i] ?? ''}
            </span>
          ))}
          <input
            id="join-code"
            value={code}
            onChange={(e) => onChange(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, CODE_LENGTH))}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            maxLength={CODE_LENGTH}
            className="absolute inset-0 size-full cursor-text opacity-0"
          />
        </div>
        <button
          type="submit"
          disabled={joining || code.length < 4}
          aria-label="Join"
          className="tm-gold-btn inline-flex h-[52px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl px-4 text-sm font-extrabold disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none"
        >
          {joining
            ? <span className="size-4 animate-spin rounded-full border-2 border-(--tm-gold-ink)/30 border-t-(--tm-gold-ink)" />
            : <ArrowRight className="size-5" aria-hidden="true" />}
          <span className="hidden sm:inline">Join</span>
        </button>
      </div>
    </form>
  );
}

function LeagueCard({ league }: { league: DiscoverLeague }) {
  const footer = league.champion
    ? { label: 'Champions', detail: 'Won the final', value: league.champion }
    : league.topBuy
      ? {
          label: 'Top buy',
          detail: league.topBuy.teamName ? `${league.topBuy.name} · ${league.topBuy.teamName}` : league.topBuy.name,
          value: formatINR(league.topBuy.price),
        }
      : null;

  return (
    // A real <a href>, not an onClick: crawlers only follow links, and this
    // page is the one internal path to each public league. The ?open=true
    // variant canonicalises back to the clean league URL, and it is where
    // joining happens, so the gold "Join" below is part of this one link.
    <Link
      href={`/leagues/${league.id}?open=true`}
      className="group flex flex-col overflow-hidden rounded-2xl bg-(--tm-obsidian) text-white ring-1 ring-white/10 shadow-[0_20px_40px_-28px_rgb(10_12_20/0.6)] transition-[transform,box-shadow] duration-300 hover:-translate-y-0.5 hover:shadow-[0_28px_48px_-26px_rgb(10_12_20/0.75)]"
    >
      <div aria-hidden="true" className="h-[3px]" style={{ background: `rgb(${league.accentRgb})` }} />

      <div className="flex items-center gap-3.5 px-4 pb-3.5 pt-4 sm:px-[18px]">
        <LeagueLogo name={league.name} logoUrl={league.logoUrl} />
        <div className="min-w-0 flex-1">
          <span className={cn('inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.08em]', STATUS_TONE[league.status])}>
            <span
              aria-hidden="true"
              className={cn('size-1.5 rounded-full bg-current', league.status === 'auction-live' && 'motion-safe:animate-pulse')}
            />
            {TOURNAMENT_STATUS_LABEL[league.status]}
          </span>
          <h2 className="tm-display mt-1.5 line-clamp-2 text-[22px] uppercase transition-colors group-hover:text-(--tm-gold)">
            {league.name}
          </h2>
          <p className="mt-1 truncate text-xs text-white/60">by {league.conductedBy}</p>
        </div>
      </div>

      <dl className="grid grid-cols-3 border-t border-white/[0.07]">
        <Stat label="Players" value={league.registered} />
        <Stat label="Teams" value={league.teams || '—'} />
        <Stat label="Matches" value={league.matches || '—'} />
      </dl>

      <div className="flex-1" />

      {league.canJoin && (
        <span className="tm-gold-btn mx-3.5 mb-3.5 mt-1 flex h-11 items-center justify-center gap-2 rounded-xl text-sm font-extrabold">
          Join this league <ArrowRight className="size-4" aria-hidden="true" />
        </span>
      )}

      {footer && (
        <div className="flex items-center justify-between gap-3 border-t border-white/[0.07] bg-white/[0.02] px-4 py-3 sm:px-[18px]">
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-white/55">{footer.label}</p>
            <p className="mt-0.5 truncate text-sm font-semibold">{footer.detail}</p>
          </div>
          <p className="tm-display max-w-[55%] shrink-0 truncate text-2xl text-(--tm-gold)">{footer.value}</p>
        </div>
      )}
    </Link>
  );
}

function Stat({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="flex flex-col-reverse border-l border-white/[0.07] px-4 py-2.5 first:border-l-0 sm:px-[18px]">
      {/* dt first for the markup, drawn under the number by flex-col-reverse */}
      <dt className="mt-1 text-[10px] font-semibold uppercase tracking-[0.1em] text-white/55">{label}</dt>
      <dd className="tm-display text-[22px] tabular-nums">{value}</dd>
    </div>
  );
}

/** The league's logo on a dark tile, or its initial when it has none or it fails to load. */
function LeagueLogo({ name, logoUrl }: { name: string; logoUrl: string }) {
  const [failed, setFailed] = useState(false);
  return (
    <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white/[0.06]">
      {logoUrl && !failed ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={cloudinaryImage(logoUrl, { w: 128, h: 128, mode: 'fit' })}
          alt=""
          className="size-14 object-contain"
          onError={() => setFailed(true)}
        />
      ) : (
        <span aria-hidden="true" className="tm-display text-3xl text-white/80">{name.charAt(0).toUpperCase()}</span>
      )}
    </div>
  );
}
