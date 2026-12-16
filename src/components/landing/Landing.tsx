import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, ArrowUpRight, Plus } from 'lucide-react';
import type { PlatformStats } from '@/lib/types';
import type { LandingShowcase } from '@/lib/landingShowcase';
import { JsonLd, faqSchema } from '@/lib/jsonLd';
import { cn } from '@/lib/utils';
import Footer from '../Footer';
import HeroStage from './HeroStage';
import PracticeAuction from './PracticeAuction';
import SeasonShowcase, { type SeasonStage } from './SeasonShowcase';
import SignInButton from './SignInButton';
import { displayBroadcast } from './fonts';
import { SAMPLE_CARDS } from './samples';
import stadiumDay from './stadium-day.webp';
import stadiumNight from './stadium.webp';
import { AuctionVisual, CardRail, RegistrationVisual, ScoringVisual, TableVisual } from './visuals';
import './landing.css';

/* The signed-out landing: a match shot for television, by day or by night with
   the theme. A server
   component with four client islands: the hero's card stage, the practice
   auction, the season tabs and the sign-in buttons. The theme is in
   landing.css; the stadium is our own artwork, not a photo of a real ground. */

/** Cards on the hero's stage; the rest of the showcase goes on the rail. */
const HERO_CARDS = 5;

/* ── FAQ (also emitted as FAQPage JSON-LD for search engines) ──────────────── */
const FAQS = [
  {
    q: 'Is Pickbid free to use?',
    a: 'Yes. Sign in with Google and start building your league for free. No credit card needed.',
  },
  {
    q: 'Do players need an account to join a league?',
    a: 'No. Organizers share a registration link; players open it, add their details and photo, and their card is created — no sign-in required.',
  },
  {
    q: 'Can fans watch the auction without signing in?',
    a: 'Yes. Every auction has a public watch link that shows each player, sale and team purse live in any browser.',
  },
  {
    q: 'Does Pickbid work on phones?',
    a: 'Pickbid runs in any modern browser and can be installed to your home screen as an app for a fast, full-screen experience.',
  },
  {
    q: 'What do I need to start a league?',
    a: 'Just a name, a team budget and squad rules. Setup takes under a minute. Add players and cards whenever you like.',
  },
  {
    q: 'Can I export or share results?',
    a: 'Yes. Download PDF squad sheets, send player cards and results to WhatsApp, and share public links for leaderboards.',
  },
  {
    q: 'Can I score matches ball by ball?',
    a: 'Yes. Score from your phone, even when the signal drops, and the match page shows the scorecard live to anyone with the link. The points table and player stats update when the match ends.',
  },
  {
    q: 'Can I show sponsors at my auction?',
    a: 'Yes. Add sponsor logos and links from the league dashboard, then display them as a full-screen, animated 3D marquee wall for the venue or stream.',
  },
  {
    q: 'What happens after the auction ends?',
    a: 'The fun keeps going. Every league gets an Auction Wrapped, a tap-through recap of record buys, big spenders and steals, and each team can open its squad as a pack of holographic, rarity-tiered player cards. Both are shareable with a link.',
  },
];

/* ── Internal links out of the home page ──────────────────────────────────── */
const EXPLORE_LINKS: { href: string; label: string }[] = [
  { href: '/how-it-works', label: 'How Pickbid works, step by step' },
  { href: '/cricket-auction', label: 'How a cricket auction works' },
  { href: '/online-cricket-auction', label: 'Run your cricket auction online' },
  { href: '/cricket-league-management', label: 'Cricket league management' },
  { href: '/cricket-tournament-management', label: 'Cricket tournament management' },
  { href: '/tools/cricket-auction-budget-calculator', label: 'Cricket auction budget calculator' },
  { href: '/tools/cricket-fixture-generator', label: 'Cricket fixture generator' },
  { href: '/resources/how-to-organize-cricket-auction', label: 'How to organize a cricket auction' },
  { href: '/leagues/discover', label: 'Browse public cricket leagues' },
];

// Derived from the same array the section renders, so the markup can never
// describe a question a visitor cannot see. Goes through the shared builder and
// escaping serializer in `jsonLd.tsx` rather than a raw JSON.stringify.
const FAQ_JSON_LD = faqSchema(FAQS.map((f) => ({ question: f.q, answer: f.a })));

/**
 * 1 → "1" · 47 → "40+" · 1,160 → "1.1K+" — modest rounding, never inflated.
 */
function formatStat(n: number): string {
  if (n >= 10000) return `${Math.floor(n / 1000)}K+`;
  if (n >= 1000) return `${(Math.floor(n / 100) / 10).toFixed(1)}K+`;
  if (n >= 20) return `${Math.floor(n / 10) * 10}+`;
  return String(n);
}

// A counter only impresses once it has something to count: each stat appears
// after it crosses this floor, and the strip stays hidden until at least two
// qualify — no code change needed as the platform grows into the rest.
const STAT_DISPLAY_FLOOR = 25;

const CONTAINER = 'mx-auto max-w-7xl px-4 sm:px-6 lg:px-8';
const SECTION_TITLE = 'ld-display text-4xl sm:text-5xl';

/**
 * The ground behind the hero and the closing call, by day and by night. CSS
 * hides the one that doesn't match the theme, and a hidden lazy image is never
 * fetched, which is why neither is marked `priority`.
 */
function Stadium() {
  const picture = { fill: true, sizes: '(max-width: 768px) 170vw, 100vw', placeholder: 'blur' } as const;
  return (
    <>
      <div className="ld-stadium" aria-hidden="true">
        <Image {...picture} alt="" src={stadiumDay} className="ld-stadium-day" />
        <Image {...picture} alt="" src={stadiumNight} className="ld-stadium-night" />
      </div>
      <div className="ld-flashes" aria-hidden="true" />
    </>
  );
}

export default function Landing({
  stats,
  showcase = null,
}: {
  stats?: PlatformStats | null;
  showcase?: LandingShowcase | null;
}) {
  const statItems = stats
    ? [
      { value: stats.leagues, label: 'leagues created' },
      { value: stats.players, label: 'player cards made' },
      { value: stats.teams, label: 'teams built' },
      { value: stats.playersSold, label: 'players sold' },
    ].filter((s) => s.value >= STAT_DISPLAY_FLOOR)
    : [];

  const realCards = showcase?.cards ?? [];
  const heroIsReal = realCards.length >= HERO_CARDS;
  const railCards = heroIsReal ? realCards.slice(HERO_CARDS) : realCards;

  const stages: SeasonStage[] = [
    {
      id: 'register',
      when: 'Sign-up',
      title: 'Players sign themselves up',
      body: 'Post one link in the team group. Players add a photo and a few details, and each one gets a card. They need no account and no app.',
      points: [
        'Set team budgets, squad limits and the base price',
        'Pick from nine card styles in your league’s colours',
        'Collect entry-fee receipts that only organizers can see',
      ],
      visual: <RegistrationVisual roster={showcase?.roster ?? null} />,
    },
    {
      id: 'auction',
      when: 'Auction night',
      title: 'Run the room from one screen',
      body: 'Draw a player, let the owners bid, and record the winning price. Every purse and squad updates at once, on the big screen and on every phone in the hall.',
      points: [
        'Each team’s highest possible bid is worked out for you',
        'Fans follow on a public watch link',
        'A full-screen wall for your sponsors',
      ],
      visual: <AuctionVisual auction={showcase?.auction ?? null} />,
    },
    {
      id: 'matches',
      when: 'Match days',
      title: 'Score it ball by ball',
      body: 'Generate the fixtures, then score each match from your phone. It keeps working when the signal drops, and anyone can follow the scorecard live.',
      points: [
        'Round-robin fixtures and knockout brackets',
        'Player of the match and best batter, bowler and fielder',
        'A league table for the most valuable player',
      ],
      visual: <ScoringVisual />,
    },
    {
      id: 'finish',
      when: 'The finish',
      title: 'Give everyone something to keep',
      body: 'Results feed a points table that looks after itself. The auction and the season stay online for people to come back to and share.',
      points: [
        'Auction Wrapped, a tap-through recap of the night',
        'Squad reveals that open like a pack of cards',
        'Participation certificates and PDF squad sheets',
      ],
      visual: <TableVisual standings={showcase?.standings ?? null} />,
    },
  ];

  return (
    <div className={cn('landing-scope', displayBroadcast.variable)}>
      {/* ════════════════════════ HERO ════════════════════════ */}
      {/* Pulled up under the clear header. The words and the first card only
          rise, never fade: content at opacity 0 doesn't count as painted. */}
      <section className="ld-night -mt-16 pt-16">
        <Stadium />
        <div className={cn(CONTAINER, 'grid items-center gap-12 pb-8 pt-10 sm:pt-14 lg:grid-cols-[1fr_1.15fr] lg:gap-6 lg:pt-10')}>
          <div className="text-center lg:text-left">
            <h1 className="ld-display animate-rise-in text-[2.75rem] sm:text-6xl xl:text-[4.25rem]">
              Give your cricket league a <em>real auction night</em>
            </h1>
            <p
              className="mx-auto mt-5 max-w-lg animate-rise-in lg:max-w-md xl:max-w-lg text-lg leading-relaxed text-foreground/90 lg:mx-0"
              style={{ animationDelay: '0.06s' }}
            >
              Players make their own cards from one link. You run the auction on the big screen
              while fans follow on their phones. Then score every match, right up to the final.
            </p>
            <div
              className="mt-8 flex animate-rise-in flex-col gap-3 sm:flex-row sm:justify-center lg:justify-start"
              style={{ animationDelay: '0.12s' }}
            >
              <SignInButton className="ld-btn">
                Start your league for free
                <ArrowRight className="h-4 w-4" />
              </SignInButton>
              <a href="#practice" className="ld-btn-ghost">
                Try a practice auction
              </a>
            </div>
          </div>
          <HeroStage cards={heroIsReal ? realCards.slice(0, HERO_CARDS) : SAMPLE_CARDS} real={heroIsReal} />
        </div>

        {statItems.length >= 2 && (
          <div className={cn(CONTAINER, 'pb-8')}>
            <dl aria-label="Pickbid in numbers" className="ld-numbers">
              {statItems.map((s) => (
                <div key={s.label} className="flex flex-col-reverse items-center lg:flex-row-reverse lg:items-baseline lg:justify-center lg:gap-3">
                  <dt className="text-center text-[13px] text-muted-foreground sm:text-[15px]">{s.label}</dt>
                  <dd className="ld-display text-3xl tabular-nums lg:text-4xl">{formatStat(s.value)}</dd>
                </div>
              ))}
            </dl>
          </div>
        )}
      </section>

      {/* ════════════════════════ PRACTICE AUCTION ════════════════════════ */}
      <section id="practice" className="scroll-mt-16 pt-16 sm:pt-20">
        <div className={CONTAINER}>
          <h2 className={SECTION_TITLE}>Take the hammer yourself</h2>
          <p className="mt-3 max-w-2xl text-lg leading-relaxed text-muted-foreground">
            Six players, three teams, ₹5,000 each. The players and their faces are made up, but
            the bidding limits work the way they would in your own auction.
          </p>
          <div className="mt-8">
            <PracticeAuction />
          </div>
        </div>
      </section>

      {/* ════════════════════════ THE SEASON ════════════════════════ */}
      <section id="features" className="scroll-mt-16 pt-20 sm:pt-28">
        <div className={CONTAINER}>
          <h2 className={SECTION_TITLE}>Everything from first card to final over</h2>
          <div className="mt-8">
            <SeasonShowcase stages={stages} />
          </div>
        </div>
      </section>

      {/* ════════════════════════ REAL CARDS ════════════════════════ */}
      {/* Each card links to its league's public page, which already shows it. */}
      {railCards.length > 0 && (
        <section className="overflow-hidden pt-20 sm:pt-28">
          <div className={cn(CONTAINER, 'flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between')}>
            <div>
              <h2 className={SECTION_TITLE}>Already playing on Pickbid</h2>
              <p className="mt-3 text-lg text-muted-foreground">Open a card to see the player’s league.</p>
            </div>
            <Link href="/leagues/discover" className="ld-btn-ghost shrink-0 self-start sm:self-auto">
              Browse public leagues
            </Link>
          </div>
          <CardRail cards={railCards} />
        </section>
      )}

      {/* ════════════════════════ FAQ + GUIDES ════════════════════════ */}
      <section className="py-20 sm:py-28">
        <div className={cn(CONTAINER, 'grid gap-16 lg:grid-cols-[1.5fr_1fr] lg:gap-20')}>
          <div>
            <h2 className={SECTION_TITLE}>Before you start</h2>
            <div className="mt-6">
              {FAQS.map((f) => (
                <details key={f.q} className="ld-faq group">
                  <summary>
                    {f.q}
                    <Plus
                      className="h-5 w-5 shrink-0 text-(--ld-accent) transition-transform duration-200 group-open:rotate-45"
                      aria-hidden="true"
                    />
                  </summary>
                  <p className="max-w-2xl pb-5 pr-10 leading-relaxed text-muted-foreground">{f.a}</p>
                </details>
              ))}
            </div>
            <p className="mt-6 text-muted-foreground">
              More answers in the{' '}
              <Link href="/faq" className="font-medium text-foreground underline underline-offset-4">
                full FAQ
              </Link>
              .
            </p>
            <JsonLd data={FAQ_JSON_LD} />
          </div>

          {/* The home page's hub links. Every destination is described by its own
              anchor text, so both visitors and crawlers can tell where each goes
              without the surrounding sentence. */}
          <nav aria-label="Cricket auction and league guides">
            <h2 className="ld-display text-3xl sm:text-4xl">Guides and free tools</h2>
            <ul className="mt-5">
              {EXPLORE_LINKS.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="group flex items-center justify-between gap-4 border-b border-border py-3.5 text-[15px] transition-colors hover:text-(--ld-accent)"
                  >
                    {link.label}
                    <ArrowUpRight className="h-4 w-4 shrink-0 text-muted-foreground transition-colors group-hover:text-(--ld-accent)" />
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </section>

      {/* ════════════════════════ FINAL CTA ════════════════════════ */}
      <section className="ld-night ld-night-center">
        <Stadium />
        <div className={cn(CONTAINER, 'flex min-h-[36rem] flex-col items-center justify-center py-24 text-center')}>
          <h2 className="ld-display text-5xl sm:text-6xl">
            Your league is <em>up next</em>
          </h2>
          <p className="mt-5 max-w-lg text-lg leading-relaxed text-foreground/90">
            It takes about a minute to set up. Then share one link and let the players come to you.
          </p>
          <div className="mt-8 flex w-full flex-col justify-center gap-3 sm:flex-row">
            <SignInButton className="ld-btn">
              Start your league for free
              <ArrowRight className="h-4 w-4" />
            </SignInButton>
            <Link href="/how-it-works" className="ld-btn-ghost">
              See how it works
            </Link>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}
