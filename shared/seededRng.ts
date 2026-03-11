/**
 * Deterministic pseudo-random number generator seeded by a string key.
 * Ensures the same key always produces the same sequence of values,
 * so mock API routes return consistent data across page refreshes.
 */

function hashString(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash; // Convert to 32-bit integer
  }
  return Math.abs(hash) || 1; // Ensure non-zero seed
}

/**
 * Mulberry32 PRNG. Returns a function that produces deterministic
 * pseudo-random numbers in [0, 1) from a numeric seed.
 */
function mulberry32(seed: number): () => number {
  let state = seed | 0;
  return () => {
    state = (state + 0x6D2B79F5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Create a seeded PRNG from a string key (e.g. a ticker symbol).
 * The returned function behaves like Math.random() but is deterministic.
 */
export function createSeededRng(key: string): () => number {
  return mulberry32(hashString(key));
}
