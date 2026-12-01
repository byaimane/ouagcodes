import { getRedis } from './redis';

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetUnixMs: number;
}

const memoryBuckets = new Map<string, { count: number; resetUnixMs: number }>();

/**
 * Fixed-window rate limiter. Upstash when configured, in-memory fallback otherwise.
 * Used to protect GitHub/GitLab upstreams from rate-limit exhaustion and our APIs.
 */
export async function rateLimit(identifier: string, limit: number, windowSeconds: number): Promise<RateLimitResult> {
  const safeLimit = Math.max(1, Math.floor(limit));
  const windowMs = Math.max(1, Math.floor(windowSeconds)) * 1000;
  const now = Date.now();
  const windowStart = Math.floor(now / windowMs) * windowMs;
  const resetUnixMs = windowStart + windowMs;
  const bucketKey = `ouag:rl:${identifier}:${windowStart}`;

  const redis = getRedis();
  if (redis) {
    try {
      const count = await redis.incr(bucketKey);
      if (count === 1) await redis.pexpire(bucketKey, windowMs + 1000);
      return { allowed: count <= safeLimit, limit: safeLimit, remaining: Math.max(0, safeLimit - count), resetUnixMs };
    } catch {
      /* fall through to memory */
    }
  }

  const existing = memoryBuckets.get(bucketKey);
  const count = existing ? existing.count + 1 : 1;
  memoryBuckets.set(bucketKey, { count, resetUnixMs });
  // opportunistic cleanup
  if (memoryBuckets.size > 5000) {
    for (const [k, v] of memoryBuckets) if (v.resetUnixMs <= now) memoryBuckets.delete(k);
  }
  return { allowed: count <= safeLimit, limit: safeLimit, remaining: Math.max(0, safeLimit - count), resetUnixMs };
}
