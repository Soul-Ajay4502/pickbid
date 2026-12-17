import { loadTournament } from '@/lib/tournamentHub';
import { tournamentOgCard } from './ogCard';

export const runtime = 'nodejs';
export const alt = 'Cricket tournament on Pickbid';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';
// The card names the status and the champion, so it can't be cached forever —
// but a crawler fetching it twice a minute doesn't need a fresh render either.
export const revalidate = 300;

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return tournamentOgCard(await loadTournament(slug).catch(() => null));
}
