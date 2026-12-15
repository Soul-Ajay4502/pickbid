import { NOINDEX_METADATA } from '@/lib/seo';

/**
 * Session-gated like the league's other screens, so crawlers only ever see an
 * empty client shell — noindex rather than letting it inherit `index: true`.
 */
export const metadata = NOINDEX_METADATA;

export default function LeagueAwardsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
