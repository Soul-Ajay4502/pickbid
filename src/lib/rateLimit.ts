import { Redis } from '@upstash/redis';
import type { NextRequest } from 'next/server';

/**
 * Fixed-window request limits for the endpoints anyone can call without an
 * account: uploads, card registration and the owner-console login.
 *
 * Counts live in Upstash Redis when `RATE_LIMIT_REDIS_REST_URL` and
 * `RATE_LIMIT_REDIS_REST_TOKEN` are set, so every serverless instance shares
 * them. Without them, or if Redis fails, each instance keeps its own counts in
 * memory. That blunts a burst but is not a durable limit, and it never turns a
 * Redis outage into a registration outage. Deliberately not the
 * `UPSTASH_REDIS_*` pair: that one belongs to the legacy import in
 * `api/migrate`, and its database may be long gone.
 *
 * Server-only.
 */

const redis = process.env.RATE_LIMIT_REDIS_REST_URL && process.env.RATE_LIMIT_REDIS_REST_TOKEN
  ? new Redis({ url: process.env.RATE_LIMIT_REDIS_REST_URL, token: process.env.RATE_LIMIT_REDIS_REST_TOKEN })
  : null;

const memory = new Map<string, { count: number; resetAt: number }>();

function memoryHit(key: string, windowMs: number): number {
  const now = Date.now();
  // Drop expired windows as we go so the map can't grow without bound
  if (memory.size > 10_000) {
    for (const [k, v] of memory) if (v.resetAt <= now) memory.delete(k);
  }
  const entry = memory.get(key);
  if (!entry || entry.resetAt <= now) {
    memory.set(key, { count: 1, resetAt: now + windowMs });
    return 1;
  }
  entry.count += 1;
  return entry.count;
}

/**
 * The caller's IP as Vercel reports it — Vercel sets these, so a client can't.
 * An IPv6 address is cut to its /64: one phone or home line is handed a whole
 * /64, so keyed by full address it could take a fresh limit per request.
 */
export function clientIp(request: NextRequest): string {
  const ip = request.headers.get('x-real-ip')
    || request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
    || 'unknown';
  // An IPv4 address written as IPv6 ("::ffff:1.2.3.4") is still one IPv4 caller
  const mappedV4 = ip.match(/:(\d{1,3}(?:\.\d{1,3}){3})$/);
  if (mappedV4) return mappedV4[1];
  return ip.includes(':') ? ipv6Prefix64(ip) : ip;
}

/** "2001:db8:1:2:aa:bb:cc:dd" or "2001:db8:1::5" → "2001:db8:1:0::/64". */
function ipv6Prefix64(ip: string): string {
  const [head, tail] = ip.split('%')[0].split('::');
  const left = head ? head.split(':') : [];
  const right = tail === undefined ? [] : tail ? tail.split(':') : [];
  const zeros = tail === undefined ? [] : Array(Math.max(0, 8 - left.length - right.length)).fill('0');
  const full = [...left, ...zeros, ...right];
  return `${full.slice(0, 4).map((g) => g.toLowerCase().replace(/^0+(?=.)/, '')).join(':')}::/64`;
}

/**
 * Counts one request against `bucket` for `id` and says whether it is within
 * `limit` per `windowSeconds`.
 */
export async function withinRateLimit(
  bucket: string, id: string, limit: number, windowSeconds: number
): Promise<boolean> {
  const key = `ratelimit:${bucket}:${id}`;
  if (redis) {
    try {
      // One transaction, so a key can never be counted without an expiry and
      // lock its caller out for good. NX keeps the window fixed from its start.
      const [count] = await redis.multi().incr(key).expire(key, windowSeconds, 'NX').exec<[number, number]>();
      return count <= limit;
    } catch (error) {
      console.error('[rate-limit] Redis unavailable, using per-instance counts:', error);
    }
  }
  return memoryHit(key, windowSeconds * 1000) <= limit;
}

/** The standard answer to a caller over its limit. */
export const RATE_LIMITED = { error: 'Too many requests. Try again in a few minutes.' } as const;
