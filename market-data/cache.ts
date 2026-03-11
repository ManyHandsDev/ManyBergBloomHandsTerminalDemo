import { getCachedResponse, setCachedResponse, clearExpiredCache } from './db';

/**
 * Get a cached API response, returning undefined if expired or missing.
 */
export function getCache<T>(key: string): T | undefined {
  const row = getCachedResponse(key);
  if (!row) return undefined;
  try {
    return JSON.parse(row.data) as T;
  } catch {
    return undefined;
  }
}

/**
 * Store an API response in the cache with the given TTL.
 */
export function setCache<T>(key: string, data: T, ttlMs: number): void {
  setCachedResponse(key, JSON.stringify(data), ttlMs);
}

/**
 * Build a cache key from route + params for consistent key generation.
 */
export function cacheKey(route: string, params?: Record<string, string | undefined>): string {
  if (!params) return route;
  const sorted = Object.entries(params)
    .filter(([, v]) => v !== undefined)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}=${v}`)
    .join('&');
  return sorted ? `${route}?${sorted}` : route;
}

/**
 * Remove all expired cache entries. Call periodically (e.g., every 10 minutes).
 */
export function pruneCache(): number {
  return clearExpiredCache();
}
