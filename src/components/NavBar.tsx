'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { useSession, signIn, signOut } from 'next-auth/react';
import type { Session } from 'next-auth';
import {
  Award, ChevronDown, Compass, Gavel, Headset, LayoutGrid, LogOut, Menu, MessageCircle, Moon, Plus, Sun, Trophy, UserRound, X,
} from 'lucide-react';
import { useTheme } from './ThemeProvider';
import RewardsWatcher from './rewards/RewardsWatcher';
import StreakChip from './rewards/StreakChip';
import ChatBadge from './chat/ChatBadge';
import { isImmersiveLeaguePath } from '@/lib/leagueChrome';
import { displayBroadcast } from './broadcast/font';
import './broadcast/broadcast.css';

type NavItem = {
  href: string;
  label: string;
  icon: typeof Compass;
  isActive: (pathname: string) => boolean;
};

// Both are public; joining a league from Discover prompts sign-in.
const PRIMARY_LINKS: NavItem[] = [
  { href: '/leagues/discover', label: 'Discover', icon: Compass, isActive: (p) => p === '/leagues/discover' },
  { href: '/leaderboard', label: 'Leaderboard', icon: Trophy, isActive: (p) => p === '/leaderboard' },
];

// The signed-in home. `proxy.ts` rewrites `/` onto `/dashboard`, and
// `usePathname` can report either depending on which side rendered — so both
// count, which is also what keeps this from being a hydration mismatch.
const MY_LEAGUES: NavItem = {
  href: '/', label: 'My Leagues', icon: LayoutGrid, isActive: (p) => p === '/' || p === '/dashboard',
};

const PROFILE: NavItem = {
  href: '/profile', label: 'Profile', icon: UserRound, isActive: (p) => p === '/profile',
};

const REWARDS: NavItem = {
  href: '/rewards', label: 'Rewards', icon: Award, isActive: (p) => p === '/rewards',
};

const MESSAGES: NavItem = {
  href: '/messages', label: 'Messages', icon: MessageCircle, isActive: (p) => p === '/messages',
};

// Opens the help-desk thread with the platform team directly
const SUPPORT: NavItem = {
  href: '/messages?c=support', label: 'Help & support', icon: Headset, isActive: () => false,
};

// Whether the page has scrolled under the header. The snapshot is a boolean,
// so the header re-renders only when it flips, not on every scroll event.
function subscribeScroll(onChange: () => void) {
  window.addEventListener('scroll', onChange, { passive: true });
  return () => window.removeEventListener('scroll', onChange);
}
const getScrolled = () => window.scrollY > 4;
const getScrolledOnServer = () => false;

export default function NavBar() {
  const pathname = usePathname();
  // The auction, watch, wrapped, sponsors marquee and squad-reveal screens run
  // as immersive full-screen experiences with no app chrome. Shared with
  // `LeagueChrome` so the nav bar and the league rail can't disagree. Returning
  // before `SiteHeader` mounts also keeps its scroll and document listeners off
  // `/watch`, which a whole hall loads at once.
  if (isImmersiveLeaguePath(pathname)) return null;
  // The owner console is a separate world with its own header (see admin/layout).
  if (pathname === '/admin' || pathname.startsWith('/admin/')) return null;
  return <SiteHeader pathname={pathname} />;
}

function SiteHeader({ pathname }: { pathname: string }) {
  const { data: session, status } = useSession();
  const { theme, toggle } = useTheme();
  const user = status === 'authenticated' ? session.user : null;
  const scrolled = useSyncExternalStore(subscribeScroll, getScrolled, getScrolledOnServer);

  // The menu remembers the page it was opened on, so any navigation — a link
  // in it, the back button — closes it without an effect.
  const [menuOpenOn, setMenuOpenOn] = useState<string | null>(null);
  const menuOpen = menuOpenOn === pathname;
  const closeMenu = () => setMenuOpenOn(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key !== 'Escape') return;
      setMenuOpenOn(null);
      triggerRef.current?.focus();
    }
    // `click`, not `pointerdown`: on a phone the tap lands on the backdrop,
    // and closing on pointerdown would unmount it mid-tap and hand the click
    // to whatever was underneath.
    function onClick(e: MouseEvent) {
      if (!menuRef.current?.contains(e.target as Node)) setMenuOpenOn(null);
    }
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('click', onClick);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('click', onClick);
    };
  }, [menuOpen]);

  const panelLink = (item: NavItem) => (
    <Link
      key={item.href}
      href={item.href}
      onClick={closeMenu}
      aria-current={item.isActive(pathname) ? 'page' : undefined}
      className="rail-link"
    >
      <item.icon className="w-4 h-4 shrink-0" />
      {item.label}
    </Link>
  );

  return (
    <>
      {/* A hairline at rest; once content slides under the bar it picks up a
          soft shadow so the edge still reads against cards of the same colour.
          The height is `h-16` plus the 1px border, which `LeagueChrome` sizes
          its desktop row against — change the two together. */}
      <header
        data-scrolled={scrolled || undefined}
        className={`broadcast-scope ${displayBroadcast.variable} sticky top-0 z-40 border-b border-border/60 bg-background/80 backdrop-blur-2xl transition-[box-shadow,background-color] duration-300 data-scrolled:bg-background/92 data-scrolled:shadow-[0_10px_30px_-20px_oklch(0.2_0.02_260/0.45)] dark:data-scrolled:shadow-[0_12px_32px_-18px_oklch(0_0_0/0.85)]`}
      >
        {/* The broadcast's top rule: brand green running out across the bar */}
        <div
          className="absolute inset-x-0 top-0 h-0.5 bg-linear-to-r from-green-600 via-teal-500/50 via-30% to-transparent to-65%"
          aria-hidden="true"
        />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center gap-3">

          {/* Brand. Deliberately not wrapped in <MagneticButton>: the nav is in
              the root layout, so its imports land in the shared bundle of every
              route — that one hover effect was pulling all of Motion (~48KB
              brotli, ~142KB parsed) onto pages that never animate anything, for
              a mousemove trick that can't fire on the phones that are most of
              our traffic. The gavel's lift-and-strike below is pure CSS. */}
          <Link
            href="/"
            aria-label="Pickbid home"
            className="group flex shrink-0 items-center gap-3 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 focus-visible:ring-offset-4 focus-visible:ring-offset-background"
          >
            <span className="tm-plate tm-plate-mark flex h-8 w-10 items-center justify-center text-white">
              <Gavel
                className="h-4.5 w-4.5 origin-[25%_75%] transition-transform duration-200 ease-out motion-safe:group-hover:-rotate-12 motion-safe:group-active:rotate-6"
                strokeWidth={2.1}
              />
            </span>
            <span className="tm-display text-[23px] uppercase tracking-[0.03em] text-foreground">
              Pick<span className="text-primary">bid</span>
            </span>
          </Link>

          {/* Desktop destinations, full height so the live marker sits on the
              bar's bottom edge. Below `md` they move into the menu, and up to
              `lg` they drop their icons: the signed-in bar is only just
              768px wide without them. */}
          <span className="ml-2 hidden md:block h-6 w-px skew-x-[-20deg] bg-border" aria-hidden="true" />
          <nav aria-label="Primary" className="hidden md:flex min-w-0 self-stretch items-stretch">
            {PRIMARY_LINKS.map((item) => {
              const active = item.isActive(pathname);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={`nav-tab relative inline-flex items-center gap-2 whitespace-nowrap px-2.5 lg:px-3.5 font-(family-name:--font-display) text-[13px] font-semibold uppercase tracking-[0.08em] transition-colors duration-150 focus-visible:outline-2 focus-visible:-outline-offset-8 focus-visible:outline-primary/60 ${
                    active ? 'text-foreground' : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <item.icon className={`hidden lg:block w-3.75 h-3.75 shrink-0 ${active ? 'text-primary' : ''}`} />
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="ml-auto flex shrink-0 items-center gap-1.5 sm:gap-2">
            {/* Rewards: the watcher sends the throttled check-in, and the chip
                shows the streak it returns. The chip leads this right-aligned
                cluster so that appearing after the check-in pushes nothing
                already on screen. Both live here, not in the root layout,
                because this header is already absent from the immersive
                screens — so is the check-in. */}
            {user && <RewardsWatcher userId={user.id} />}
            {user && <StreakChip active={REWARDS.isActive(pathname)} />}
            {user && <ChatBadge active={MESSAGES.isActive(pathname)} />}

            {/* Both icons are rendered and CSS picks one off the `dark` class,
                which the inline script in the root layout sets before paint —
                reading `theme` here would show the wrong icon to light-mode
                visitors until the provider catches up. */}
            <button
              type="button"
              onClick={toggle}
              aria-label="Toggle dark mode"
              title="Toggle dark mode"
              className="hidden md:inline-flex w-9 h-9 items-center justify-center rounded-full text-muted-foreground hover:text-foreground hover:bg-muted transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
            >
              <Sun className="hidden dark:block w-4 h-4" />
              <Moon className="dark:hidden w-4 h-4" />
            </button>

            {user && (
              <Link
                href="/leagues/new"
                aria-label="New league"
                className="tm-plate tm-plate-gold ml-1.5 hidden md:inline-flex h-9 items-center gap-1.5 whitespace-nowrap pl-4 pr-5 font-(family-name:--font-display) text-[13px] font-bold uppercase tracking-[0.06em]"
              >
                <Plus className="w-4 h-4" strokeWidth={2.6} />
                New<span className="hidden lg:inline">&nbsp;League</span>
              </Link>
            )}

            {status === 'unauthenticated' && (
              <button
                type="button"
                onClick={() => signIn('google')}
                className="tm-plate tm-plate-gold ml-1.5 inline-flex h-9 items-center whitespace-nowrap px-5 font-(family-name:--font-display) text-[13px] font-bold uppercase tracking-[0.06em]"
              >
                Sign in
              </button>
            )}

            {status === 'loading' && (
              <div className="w-9 h-9 rounded-full bg-muted animate-pulse" aria-hidden="true" />
            )}

            {/* The menu: account actions when signed in, plus — below `md` —
                everything the bar has no room for. A signed-out desktop visitor
                already sees all of it in the bar, so gets no trigger. */}
            {status !== 'loading' && (
              <div ref={menuRef} className={user ? 'relative' : 'relative md:hidden'}>
                <button
                  ref={triggerRef}
                  type="button"
                  onClick={() => setMenuOpenOn(menuOpen ? null : pathname)}
                  aria-label={user ? 'Account menu' : 'Menu'}
                  aria-expanded={menuOpen}
                  aria-controls="site-menu"
                  className={
                    user
                      ? 'group/acct inline-flex h-9 items-center gap-1 rounded-full pr-1 text-muted-foreground hover:text-foreground transition-colors aria-expanded:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50'
                      : 'inline-flex w-9 h-9 items-center justify-center rounded-full border border-border/60 bg-card/60 text-muted-foreground hover:text-foreground transition-colors aria-expanded:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50'
                  }
                >
                  {user ? (
                    <>
                      <span className="rounded-full p-0.5 ring-2 ring-border transition-shadow group-hover/acct:ring-primary/50 group-aria-expanded/acct:ring-primary">
                        <Avatar user={user} size={28} />
                      </span>
                      <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${menuOpen ? 'rotate-180' : ''}`} />
                    </>
                  ) : menuOpen ? (
                    <X className="w-4 h-4" />
                  ) : (
                    <Menu className="w-4 h-4" />
                  )}
                </button>

                {menuOpen && (
                  // Full width under the bar on a phone, a dropdown from `md`.
                  // `fixed` resolves against the header, not the viewport,
                  // because the header's backdrop-filter makes it the
                  // containing block — it is pinned to the top, so the two agree.
                  <div
                    id="site-menu"
                    className="menu-panel fixed inset-x-3 top-17 max-h-[calc(100dvh-5rem)] overflow-y-auto p-1.5 md:absolute md:inset-x-auto md:right-0 md:top-full md:mt-2 md:w-64"
                  >
                    {user && (
                      <>
                        <div className="nav-menu-head flex items-center gap-3 rounded-md px-2.5 py-3">
                          <Avatar user={user} size={38} />
                          <div className="min-w-0">
                            <p className="tm-display truncate text-[17px] text-foreground">{user.name}</p>
                            <p className="truncate text-xs text-muted-foreground">{user.email}</p>
                          </div>
                        </div>
                        <div className="my-1 h-px bg-border" />
                        {panelLink(MY_LEAGUES)}
                        {panelLink(PROFILE)}
                        {panelLink(REWARDS)}
                        {panelLink(MESSAGES)}
                        {panelLink(SUPPORT)}
                      </>
                    )}

                    <div className="md:hidden">
                      {user && <div className="my-1 h-px bg-border" />}
                      {PRIMARY_LINKS.map(panelLink)}
                      <div className="my-1 h-px bg-border" />
                      <button type="button" onClick={toggle} className="rail-link">
                        {theme === 'dark' ? <Sun className="w-4 h-4 shrink-0" /> : <Moon className="w-4 h-4 shrink-0" />}
                        {theme === 'dark' ? 'Light mode' : 'Dark mode'}
                      </button>
                      {user && (
                        <Link
                          href="/leagues/new"
                          onClick={closeMenu}
                          className="tm-plate tm-plate-gold mx-4 mt-2 mb-1.5 flex h-10 items-center justify-center gap-1.5 font-(family-name:--font-display) text-sm font-bold uppercase tracking-[0.06em]"
                        >
                          <Plus className="w-4 h-4" strokeWidth={2.6} />
                          New League
                        </Link>
                      )}
                    </div>

                    {user && (
                      <>
                        <div className="my-1 h-px bg-border" />
                        <button
                          type="button"
                          onClick={() => signOut({ redirect: true, redirectTo: '/' })}
                          className="rail-link rail-link-danger"
                        >
                          <LogOut className="w-4 h-4 shrink-0" />
                          Sign out
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Dims the page behind the phone menu. Outside the header on purpose:
          inside it, `fixed` would be trapped in the header's box by its
          backdrop-filter. Sits under the header (z-40) so the close button
          stays reachable, over the league bar (z-30). */}
      {menuOpen && (
        <div
          className="md:hidden fixed inset-x-0 top-16 bottom-0 z-35 bg-background/60 backdrop-blur-sm animate-fade-in"
          onClick={closeMenu}
          aria-hidden="true"
        />
      )}
    </>
  );
}

function Avatar({ user, size }: { user: NonNullable<Session['user']>; size: number }) {
  if (user.image) {
    return (
      <Image
        src={user.image}
        alt=""
        width={size}
        height={size}
        style={{ width: size, height: size }}
        className="rounded-full ring-1 ring-border"
        referrerPolicy="no-referrer"
      />
    );
  }
  const initial = (user.name || user.email || '?').trim().charAt(0).toUpperCase();
  return (
    <span
      aria-hidden="true"
      style={{ width: size, height: size, fontSize: Math.round(size * 0.42) }}
      className="flex shrink-0 items-center justify-center rounded-full bg-linear-135 from-green-600 to-teal-600 font-bold text-white"
    >
      {initial}
    </span>
  );
}
