import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { auth } from '@/auth';
import MessagesClient from './MessagesClient';

export const metadata: Metadata = {
  title: 'Messages',
  robots: { index: false, follow: false },
};

/**
 * The signed-in inbox. Everything on it is per-user and live, so the client
 * loads it; `?c=<id>` opens a conversation and `?c=support` opens (creating
 * if need be) the user's help-desk thread — what "Help & support" links to.
 */
export default async function MessagesPage({ searchParams }: { searchParams: Promise<{ c?: string }> }) {
  const session = await auth();
  // The proxy already bounced signed-out visitors; a stale cookie lands here
  if (!session?.user?.id) redirect('/login?callbackUrl=%2Fmessages');
  const { c } = await searchParams;
  return <MessagesClient initial={typeof c === 'string' ? c.slice(0, 64) : null} />;
}
