import { after } from 'next/server';

/**
 * Adds a newly signed-up account to Resend's contacts, so it receives the
 * broadcasts sent from the Resend dashboard. Runs after the response and
 * swallows its own failure: sign-in must never fail or wait on Resend.
 * A no-op without `RESEND_API_KEY`, so dev and previews don't need one.
 *
 * Only accounts made by a Google sign-in are added — not the placeholder
 * accounts organizers mint for on-behalf-of cards, whose owners never signed
 * up. `scripts/sync-resend-contacts.mjs` backfills everyone already in `users`.
 * Server-only.
 */
export function addResendContact(email: string, name: string): void {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return;

  const [firstName = '', ...rest] = name.trim().split(/\s+/).filter(Boolean);
  after(async () => {
    try {
      const res = await fetch('https://api.resend.com/contacts', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
          'User-Agent': 'pickbid',
        },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          first_name: firstName,
          last_name: rest.join(' '),
          unsubscribed: false,
        }),
        signal: AbortSignal.timeout(5000),
      });
      if (!res.ok) {
        console.error('[resend] could not add contact:', res.status, await res.text().catch(() => ''));
      }
    } catch (err) {
      console.error('[resend] could not add contact:', err);
    }
  });
}

/**
 * Removes a deleted account's email from Resend's contacts, so the dashboard's
 * broadcasts stop reaching someone who left. Same contract as
 * `addResendContact`: after the response, failures logged and swallowed.
 */
export function removeResendContact(email: string): void {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey || !email) return;

  after(async () => {
    try {
      const res = await fetch(`https://api.resend.com/contacts/${encodeURIComponent(email.trim().toLowerCase())}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${apiKey}`, 'User-Agent': 'pickbid' },
        signal: AbortSignal.timeout(5000),
      });
      // 404: never added (a placeholder account) or already gone
      if (!res.ok && res.status !== 404) {
        console.error('[resend] could not remove contact:', res.status, await res.text().catch(() => ''));
      }
    } catch (err) {
      console.error('[resend] could not remove contact:', err);
    }
  });
}
