import { NextRequest, NextResponse } from 'next/server';
import type { OptionsChain, OptionContract } from '@/shared/types';
import { createSeededRng } from '@/shared/seededRng';

// Seed prices matching the quote route for consistent mock data
const SEED_PRICES: Record<string, number> = {
  AAPL: 185, MSFT: 420, GOOGL: 175, AMZN: 190, NVDA: 880,
  META: 500, TSLA: 250, JPM: 195, V: 280, SPY: 510,
};

function generateOptionsChain(ticker: string): OptionsChain {
  const rng = createSeededRng(`${ticker}-options`);
  const basePrice = SEED_PRICES[ticker] ?? (100 + (ticker.charCodeAt(0) * 7) % 200);
  const expirations = ['2026-03-21', '2026-04-17', '2026-05-15', '2026-06-19', '2026-09-18'];
  // Strike spacing is 2.5% of the base price, giving realistic strike intervals
  const strikeStep = Math.max(1, Math.round(basePrice * 0.025));
  const strikes = [-4, -3, -2, -1, 0, 1, 2, 3, 4].map((offset) =>
    parseFloat((basePrice + offset * strikeStep).toFixed(0))
  );

  const makeContract = (strike: number, exp: string, type: 'call' | 'put'): OptionContract => {
    const itm = type === 'call' ? basePrice > strike : basePrice < strike;
    const intrinsic = itm ? Math.abs(basePrice - strike) : 0;
    const timeValue = 2 + rng() * 5;
    const lastPrice = parseFloat((intrinsic + timeValue).toFixed(2));
    return {
      contractSymbol: `${ticker}${exp.replace(/-/g, '')}${type === 'call' ? 'C' : 'P'}${strike * 1000}`,
      strike,
      expiration: exp,
      type,
      lastPrice,
      bid: parseFloat((lastPrice - 0.1).toFixed(2)),
      ask: parseFloat((lastPrice + 0.1).toFixed(2)),
      volume: Math.floor(rng() * 5000),
      openInterest: Math.floor(rng() * 20000),
      impliedVolatility: parseFloat((0.2 + rng() * 0.3).toFixed(4)),
      delta: type === 'call' ? parseFloat((itm ? 0.6 + rng() * 0.3 : rng() * 0.4).toFixed(4)) : parseFloat((-1 * (itm ? 0.6 + rng() * 0.3 : rng() * 0.4)).toFixed(4)),
      gamma: parseFloat((rng() * 0.05).toFixed(4)),
      theta: parseFloat((-rng() * 0.5).toFixed(4)),
      vega: parseFloat((rng() * 0.3).toFixed(4)),
      rho: parseFloat((rng() * 0.1).toFixed(4)),
      inTheMoney: itm,
    };
  };

  const calls: OptionContract[] = [];
  const puts: OptionContract[] = [];
  for (const exp of expirations) {
    for (const strike of strikes) {
      calls.push(makeContract(strike, exp, 'call'));
      puts.push(makeContract(strike, exp, 'put'));
    }
  }

  return { ticker, expirations, calls, puts };
}

export async function GET(
  _request: NextRequest,
  { params }: { params: { ticker: string } }
) {
  const { ticker } = params;
  if (!ticker || ticker.length > 10) {
    return NextResponse.json(
      { error: 'Invalid ticker', code: 'INVALID_TICKER' },
      { status: 400 }
    );
  }
  const data = generateOptionsChain(ticker.toUpperCase());
  return NextResponse.json({ data });
}
