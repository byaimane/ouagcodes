import { getRedis } from './redis';

// In-memory fallback used when Upstash isn't configured (single instance dev).
const memory = new Map<string, { value: string; expiresAt: number }>();

export async function cacheGetJson<T>(key: string): Promise<T | null> {
  const redis = getRedis();
  if (redis) {
    try {
      const val = await redis.get<T>(key);
      return (val ?? null) as T | null;
    } catch {
      /* fall through */
    }
  }
  const local = memory.get(key);
  if (!local) return null;
  if (local.expiresAt <= Date.now()) {
    memory.delete(key);
    return null;
  }
  try {
    return JSON.parse(local.value) as T;
  } catch {
    return null;
  }
}

export async function cacheSetJson<T>(key: string, value: T, ttlSeconds: number): Promise<void> {
  if (ttlSeconds <= 0) return;
  memory.set(key, { value: JSON.stringify(value), expiresAt: Date.now() + ttlSeconds * 1000 });
  const redis = getRedis();
  if (redis) {
    try {
      await redis.set(key, value, { ex: ttlSeconds });
    } catch {
      /* non-fatal */
    }
  }
}

export async function cacheDelete(key: string): Promise<void> {
  memory.delete(key);
  const redis = getRedis();
  if (redis) {
    try {
      await redis.del(key);
    } catch {
      /* ignore */
    }
  }
}

/** read-through cache. `fn` only runs on a miss. */
export async function cached<T>(key: string, ttlSeconds: number, fn: () => Promise<T>): Promise<T> {
  const hit = await cacheGetJson<T>(key);
  if (hit !== null) return hit;
  const value = await fn();
  await cacheSetJson(key, value, ttlSeconds);
  return value;
}
