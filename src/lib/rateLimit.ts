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

/** The caller's IP as Vercel reports it. Vercel sets these, so a client can't. */
export function clientIp(request: NextRequest): string {
  return request.headers.get('x-real-ip')
    || request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
    || 'unknown';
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
