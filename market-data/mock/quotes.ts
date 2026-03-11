import type { QuoteData } from '@/shared/types';

// Seed data for realistic ticker-specific base prices
const TICKER_SEEDS: Record<string, { price: number; name: string; marketCap: number; pe: number }> = {
  AAPL:  { price: 178.50, name: 'Apple Inc.',              marketCap: 2.8e12, pe: 28.5 },
  MSFT:  { price: 415.20, name: 'Microsoft Corporation',   marketCap: 3.1e12, pe: 36.2 },
  GOOGL: { price: 155.80, name: 'Alphabet Inc.',           marketCap: 1.9e12, pe: 25.1 },
  AMZN:  { price: 185.60, name: 'Amazon.com Inc.',         marketCap: 1.9e12, pe: 62.3 },
  NVDA:  { price: 875.40, name: 'NVIDIA Corporation',      marketCap: 2.2e12, pe: 72.1 },
  META:  { price: 505.30, name: 'Meta Platforms Inc.',      marketCap: 1.3e12, pe: 33.4 },
  TSLA:  { price: 245.80, name: 'Tesla Inc.',              marketCap: 780e9,  pe: 58.7 },
  JPM:   { price: 198.40, name: 'JPMorgan Chase & Co.',    marketCap: 570e9,  pe: 11.8 },
  V:     { price: 285.60, name: 'Visa Inc.',               marketCap: 580e9,  pe: 31.2 },
  JNJ:   { price: 156.30, name: 'Johnson & Johnson',       marketCap: 376e9,  pe: 22.1 },
  WMT:   { price: 168.90, name: 'Walmart Inc.',            marketCap: 455e9,  pe: 27.8 },
  HD:    { price: 365.20, name: 'The Home Depot Inc.',      marketCap: 363e9,  pe: 24.6 },
  NFLX:  { price: 625.40, name: 'Netflix Inc.',            marketCap: 270e9,  pe: 45.3 },
  AMD:   { price: 178.90, name: 'Advanced Micro Devices',  marketCap: 289e9,  pe: 48.6 },
  INTC:  { price: 42.50,  name: 'Intel Corporation',       marketCap: 180e9,  pe: 35.2 },
};

// Simple seeded random for deterministic-ish but varied output
function seededRandom(seed: string): number {
  let h = 0;
  for (let i = 0; i < seed.length; i++) {
    h = (Math.imul(31, h) + seed.charCodeAt(i)) | 0;
  }
  h = Math.abs(h);
  return (h % 10000) / 10000;
}

function randomWalk(base: number, ticker: string): number {
  const variance = base * 0.02; // ±2%
  const r = seededRandom(ticker + Date.now().toString().slice(0, -3));
  return base + (r - 0.5) * 2 * variance;
}

/**
 * Generate a realistic QuoteData for any ticker.
 * Returns data in shared type format (bypasses adapter layer).
 */
export function generateQuote(ticker: string): QuoteData {
  const seed = TICKER_SEEDS[ticker.toUpperCase()];
  const basePrice = seed?.price ?? 50 + seededRandom(ticker) * 200;
  const name = seed?.name ?? `${ticker.toUpperCase()} Corp.`;
  const marketCap = seed?.marketCap ?? basePrice * (1e6 + seededRandom(ticker + 'mc') * 1e10);
  const pe = seed?.pe ?? 15 + seededRandom(ticker + 'pe') * 40;

  const price = randomWalk(basePrice, ticker);
  const open = randomWalk(basePrice, ticker + 'o');
  const high = Math.max(price, open) * (1 + seededRandom(ticker + 'h') * 0.015);
  const low = Math.min(price, open) * (1 - seededRandom(ticker + 'l') * 0.015);
  const previousClose = randomWalk(basePrice, ticker + 'pc');
  const change = price - previousClose;
  const changePercent = (change / previousClose) * 100;
  const volume = Math.round(1e6 + seededRandom(ticker + 'v') * 5e7);
  const avgVolume = Math.round(volume * (0.8 + seededRandom(ticker + 'av') * 0.4));

  return {
    ticker: ticker.toUpperCase(),
    name,
    price: Math.round(price * 100) / 100,
    open: Math.round(open * 100) / 100,
    high: Math.round(high * 100) / 100,
    low: Math.round(low * 100) / 100,
    previousClose: Math.round(previousClose * 100) / 100,
    change: Math.round(change * 100) / 100,
    changePercent: Math.round(changePercent * 100) / 100,
    volume,
    avgVolume,
    marketCap,
    peRatio: Math.round(pe * 10) / 10,
    week52High: Math.round(basePrice * 1.3 * 100) / 100,
    week52Low: Math.round(basePrice * 0.7 * 100) / 100,
    timestamp: Date.now(),
  };
}
