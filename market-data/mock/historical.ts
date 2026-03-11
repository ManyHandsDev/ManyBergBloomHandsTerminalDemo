import type { HistoricalBar } from '@/shared/types';

/**
 * Generate synthetic OHLCV history using geometric Brownian motion.
 * Returns chronologically sorted bars with realistic price data.
 */
export function generateHistorical(ticker: string, bars: number = 252): HistoricalBar[] {
  // Deterministic seed from ticker
  let seed = 0;
  for (let i = 0; i < ticker.length; i++) {
    seed = (Math.imul(31, seed) + ticker.charCodeAt(i)) | 0;
  }
  seed = Math.abs(seed);

  // Simple LCG PRNG for reproducibility
  function nextRandom(): number {
    seed = (seed * 1664525 + 1013904223) & 0xffffffff;
    return (seed >>> 0) / 0xffffffff;
  }

  // Base price derived from ticker
  const basePrice = 50 + (seed % 500);
  const dailyDrift = 0.0003; // slight upward bias
  const dailyVol = 0.015; // 1.5% daily volatility
  const baseVolume = 5e6 + (seed % 50) * 1e6;

  const result: HistoricalBar[] = [];
  let price = basePrice;
  const now = Math.floor(Date.now() / 1000);
  const daySeconds = 86400;

  // Walk backwards from today, skipping weekends, collecting `bars` trading days
  let calendarOffset = 0;
  const tradingDayOffsets: number[] = [];
  while (tradingDayOffsets.length < bars) {
    const d = new Date((now - calendarOffset * daySeconds) * 1000);
    const dow = d.getUTCDay();
    if (dow !== 0 && dow !== 6) { // skip Sunday (0) and Saturday (6)
      tradingDayOffsets.push(calendarOffset);
    }
    calendarOffset++;
  }
  tradingDayOffsets.reverse(); // chronological order (oldest first)

  for (const offset of tradingDayOffsets) {
    const time = now - offset * daySeconds;

    // Box-Muller transform for normal distribution
    const u1 = nextRandom() || 0.001;
    const u2 = nextRandom();
    const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);

    const returnVal = dailyDrift + dailyVol * z;
    price = price * (1 + returnVal);
    if (price < 1) price = 1;

    const intraRange = price * (0.005 + nextRandom() * 0.02);
    const open = price + (nextRandom() - 0.5) * intraRange;
    const close = price;
    const high = Math.max(open, close) + nextRandom() * intraRange * 0.5;
    const low = Math.min(open, close) - nextRandom() * intraRange * 0.5;
    const volume = Math.round(baseVolume * (0.5 + nextRandom() * 1.5));

    result.push({
      time,
      open: Math.round(Math.max(open, 0.01) * 100) / 100,
      high: Math.round(Math.max(high, 0.01) * 100) / 100,
      low: Math.round(Math.max(low, 0.01) * 100) / 100,
      close: Math.round(Math.max(close, 0.01) * 100) / 100,
      volume,
    });
  }

  return result;
}
