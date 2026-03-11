import type { OptionsChain, OptionContract } from '@/shared/types';

function hash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (Math.imul(31, h) + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

function generateContracts(
  ticker: string,
  expiration: string,
  basePrice: number,
  type: 'call' | 'put',
  count: number = 10
): OptionContract[] {
  const h = hash(ticker + expiration + type);
  const daysToExp = Math.max(1, Math.round((new Date(expiration).getTime() - Date.now()) / 86400000));
  const contracts: OptionContract[] = [];

  for (let i = 0; i < count; i++) {
    // Strikes spaced around the base price
    const strikeOffset = (i - Math.floor(count / 2)) * Math.max(1, Math.round(basePrice * 0.025));
    const strike = Math.round((basePrice + strikeOffset) * 100) / 100;
    if (strike <= 0) continue;

    const moneyness = (basePrice - strike) / basePrice;
    const itm = type === 'call' ? moneyness > 0 : moneyness < 0;
    const iv = 0.2 + Math.abs(moneyness) * 0.3 + (h + i) % 10 / 100;
    const timeVal = iv * basePrice * Math.sqrt(daysToExp / 365);
    const intrinsic = type === 'call' ? Math.max(0, basePrice - strike) : Math.max(0, strike - basePrice);
    const lastPrice = Math.round((intrinsic + timeVal * 0.3) * 100) / 100;
    const spread = Math.max(0.01, lastPrice * 0.02);

    // Simplified Greeks
    const delta = type === 'call'
      ? Math.round((0.5 + moneyness * 2) * 1000) / 1000
      : Math.round((-0.5 + moneyness * 2) * 1000) / 1000;

    contracts.push({
      contractSymbol: `${ticker}${expiration.replace(/-/g, '')}${type === 'call' ? 'C' : 'P'}${String(Math.round(strike * 1000)).padStart(8, '0')}`,
      strike,
      expiration,
      type,
      lastPrice: Math.max(0.01, lastPrice),
      bid: Math.max(0, Math.round((lastPrice - spread / 2) * 100) / 100),
      ask: Math.round((lastPrice + spread / 2) * 100) / 100,
      volume: Math.round(100 + (h + i) % 5000),
      openInterest: Math.round(500 + (h + i) % 20000),
      impliedVolatility: Math.round(iv * 10000) / 10000,
      delta: Math.max(-1, Math.min(1, delta)),
      gamma: Math.round(0.01 + (1 - Math.abs(moneyness)) * 0.05 * 1000) / 1000,
      theta: Math.round(-lastPrice / daysToExp * 100) / 100,
      vega: Math.round(basePrice * Math.sqrt(daysToExp / 365) * 0.01 * 100) / 100,
      rho: Math.round((type === 'call' ? 0.05 : -0.05) * strike * daysToExp / 365 * 100) / 100,
      inTheMoney: itm,
    });
  }

  return contracts;
}

/**
 * Generate a synthetic options chain for a given ticker.
 */
export function generateOptionsChain(ticker: string, basePrice?: number): OptionsChain {
  const h = hash(ticker);
  const price = basePrice ?? 50 + (h % 500);

  // Generate 4 monthly expirations
  const expirations: string[] = [];
  const now = new Date();
  for (let i = 1; i <= 4; i++) {
    const exp = new Date(now);
    exp.setMonth(exp.getMonth() + i);
    // Third Friday of the month
    exp.setDate(15);
    while (exp.getDay() !== 5) exp.setDate(exp.getDate() + 1);
    expirations.push(exp.toISOString().slice(0, 10));
  }

  const calls: OptionContract[] = [];
  const puts: OptionContract[] = [];

  for (const exp of expirations) {
    calls.push(...generateContracts(ticker, exp, price, 'call'));
    puts.push(...generateContracts(ticker, exp, price, 'put'));
  }

  return {
    ticker: ticker.toUpperCase(),
    expirations,
    calls,
    puts,
  };
}
