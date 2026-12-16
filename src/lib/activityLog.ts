import { after } from 'next/server';
import { markUserActive, recordUserActivity } from './store';
import type { ActivityAction } from './activity';
import type { LeagueAuthResult } from './leagueAuth';

/**
 * Writes to the activity log. Every write runs after the response and swallows
 * its own failure, so an action can never fail or slow down because of its log
 * line. Call these once the action has succeeded.
 *
 * Only signed-in accounts are logged: an anonymous card holder has no account
 * to log against, so a missing `userId` is a no-op. Server-only.
 */
function afterResponse(what: string, write: () => Promise<void>): void {
  after(async () => {
    try {
      await write();
    } catch (err) {
      console.error(`[activity] could not record ${what}:`, err);
    }
  });
}

/** Logs one thing an account did, which also counts them as active today. */
export function logActivity(
  userId: string | null | undefined,
  action: ActivityAction,
  entry: { league?: { id: string; name: string } | null; subject?: string | null } = {},
): void {
  if (!userId) return;
  afterResponse(action, () => recordUserActivity({
    userId, action,
    leagueId: entry.league?.id ?? null,
    leagueName: entry.league?.name ?? null,
    subject: entry.subject ?? null,
  }));
}

/**
 * Logs an organizer's action from what the route's auth gate returned. The
 * owner console is skipped: `requireLeagueManager` reports it as the league's
 * *creator*, who did nothing and must not be shown as having done it.
 */
export function logLeagueActivity(access: LeagueAuthResult, action: ActivityAction, subject?: string | null): void {
  if (access.error !== null || access.isPlatformAdmin) return;
  logActivity(access.userId, action, { league: access.league, subject });
}

/** Counts an account as active today without logging anything: a visit, or one ball of many. */
export function trackVisit(userId: string | null | undefined): void {
  if (!userId) return;
  afterResponse('visit', () => markUserActive(userId));
}
