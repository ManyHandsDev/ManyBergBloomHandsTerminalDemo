import type { FxRate } from '@/shared/types';

function hash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (Math.imul(31, h) + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

// Realistic base rates for major FX pairs
const FX_PAIRS: Record<string, { mid: number; spread: number }> = {
  'EUR/USD': { mid: 1.0850, spread: 0.0002 },
  'GBP/USD': { mid: 1.2680, spread: 0.0003 },
  'USD/JPY': { mid: 149.50, spread: 0.02 },
  'USD/CHF': { mid: 0.8790, spread: 0.0003 },
  'AUD/USD': { mid: 0.6520, spread: 0.0003 },
  'USD/CAD': { mid: 1.3580, spread: 0.0003 },
  'NZD/USD': { mid: 0.6120, spread: 0.0004 },
  'EUR/GBP': { mid: 0.8560, spread: 0.0003 },
  'EUR/JPY': { mid: 162.20, spread: 0.03 },
  'GBP/JPY': { mid: 189.50, spread: 0.04 },
  'EUR/CHF': { mid: 0.9540, spread: 0.0003 },
  'USD/MXN': { mid: 17.15, spread: 0.01 },
  'USD/CNY': { mid: 7.24, spread: 0.005 },
  'USD/INR': { mid: 83.10, spread: 0.02 },
  'USD/SGD': { mid: 1.3420, spread: 0.0004 },
};

/**
 * Generate synthetic FX rates for all major pairs.
 */
export function generateFxRates(): FxRate[] {
  const h = hash(new Date().toISOString().slice(0, 13)); // Hourly variation

  let seed = h;
  function nextRandom(): number {
    seed = (seed * 1664525 + 1013904223) & 0xffffffff;
    return (seed >>> 0) / 0xffffffff;
  }

  return Object.entries(FX_PAIRS).map(([pair, config]) => {
    const noise = (nextRandom() - 0.5) * config.mid * 0.003; // ±0.3% variation
    const mid = Math.round((config.mid + noise) * 10000) / 10000;
    const halfSpread = config.spread / 2;
    const change = Math.round(noise * 10000) / 10000;

    return {
      pair,
      bid: Math.round((mid - halfSpread) * 10000) / 10000,
      ask: Math.round((mid + halfSpread) * 10000) / 10000,
      mid,
      change,
      changePercent: Math.round((change / config.mid) * 10000) / 100,
      timestamp: Date.now(),
    };
  });
}

/**
 * Generate FX rates for a specific set of pairs.
 */
export function generateFxRatesForPairs(pairs: string[]): FxRate[] {
  const all = generateFxRates();
  const pairSet = new Set(pairs.map(p => p.toUpperCase()));
  return all.filter(r => pairSet.has(r.pair));
}
