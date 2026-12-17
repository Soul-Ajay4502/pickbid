'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cloudinaryImage, cn } from '@/lib/utils';

export interface HubNavItem {
  href: string;
  label: string;
}

/**
 * The tournament's own navigation: one sticky row of tabs under the site nav
 * bar. On a phone it scrolls sideways (the active tab is brought into view on
 * every navigation) and costs one 48px row of vertical space; from `md` the
 * tournament's mark sits at its start. Links are plain `<Link>`s — the pages
 * are server-rendered, this only knows which one you're on.
 */
export default function HubNav({
  base,
  title,
  logoUrl,
  items,
  matchesHref,
  share,
}: {
  /** The overview's path, `/tournaments/{slug}`. */
  base: string;
  title: string;
  logoUrl: string;
  items: HubNavItem[];
  /** The tab a match page belongs under — Fixtures, or Results if Fixtures is off. */
  matchesHref: string | null;
  share: ReactNode;
}) {
  const pathname = usePathname();
  const strip = useRef<HTMLDivElement>(null);

  const active = (href: string): boolean => {
    if (href === base) return pathname === base;
    if (pathname === href || pathname.startsWith(`${href}/`)) return true;
    return href === matchesHref && pathname.startsWith(`${base}/matches/`);
  };

  useEffect(() => {
    const row = strip.current;
    const tab = row?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!row || !tab) return;
    // Centre the active tab without touching the page's vertical scroll
    row.scrollTo({ left: tab.offsetLeft - row.clientWidth / 2 + tab.clientWidth / 2, behavior: 'smooth' });
  }, [pathname]);

  return (
    <nav aria-label={`${title} sections`}
      className="sticky top-16 z-30 border-b border-border/60 bg-background/85 backdrop-blur-xl">
      <div className="mx-auto flex h-12 max-w-6xl items-center gap-2 px-2 sm:px-4">
        <Link href={base} className="hidden md:flex shrink-0 items-center gap-2 pr-3 mr-1 border-r border-border/70" aria-label={`${title} overview`}>
          {logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={cloudinaryImage(logoUrl, { w: 56, h: 56, mode: 'fit' })} alt="" width={28} height={28} className="h-7 w-7 rounded-lg object-contain" />
          ) : null}
          <span className="tm-display max-w-44 truncate text-lg uppercase">{title}</span>
        </Link>
        <div ref={strip} className="flex min-w-0 flex-1 items-center gap-0.5 self-stretch overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {items.map((item) => {
            const current = active(item.href);
            return (
              <Link key={item.href} href={item.href} aria-current={current ? 'page' : undefined}
                className={cn(
                  'relative inline-flex h-12 shrink-0 items-center px-3 text-sm font-semibold transition-colors',
                  // The active tab sits on a slanted bar, like a broadcast's section marker
                  'after:absolute after:inset-x-2 after:bottom-0 after:h-[3px] after:-skew-x-12 after:bg-primary after:transition-transform after:duration-300',
                  current ? 'text-foreground after:scale-x-100' : 'text-muted-foreground after:scale-x-0 hover:text-foreground',
                )}>
                {item.label}
              </Link>
            );
          })}
        </div>
        <div className="shrink-0 pl-1">{share}</div>
      </div>
    </nav>
  );
}
