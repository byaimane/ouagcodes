import { Redis } from '@upstash/redis';
import { isRedisConfigured } from './env';

let redisSingleton: Redis | null | undefined;

/** Upstash Redis client, or null when not configured. Callers must degrade gracefully. */
export function getRedis(): Redis | null {
  if (redisSingleton !== undefined) return redisSingleton;
  if (!isRedisConfigured()) {
    redisSingleton = null;
    return null;
  }
  redisSingleton = new Redis({
    url: process.env.UPSTASH_REDIS_REST_URL!,
    token: process.env.UPSTASH_REDIS_REST_TOKEN!,
  });
  return redisSingleton;
}
