import { NextResponse } from 'next/server';
import type { FxRate } from '@/shared/types';
import { shouldUseMockData, generateFxRates } from '@/market-data/mock';

// Yahoo Finance provides free FX quotes — no key required
const YAHOO_BASE = 'https://query1.finance.yahoo.com/v8/finance/chart';

const FX_PAIRS: { pair: string; yahoo: string }[] = [
  { pair: 'EUR/USD', yahoo: 'EURUSD=X' },
  { pair: 'GBP/USD', yahoo: 'GBPUSD=X' },
  { pair: 'USD/JPY', yahoo: 'USDJPY=X' },
  { pair: 'USD/CHF', yahoo: 'USDCHF=X' },
  { pair: 'AUD/USD', yahoo: 'AUDUSD=X' },
  { pair: 'USD/CAD', yahoo: 'USDCAD=X' },
  { pair: 'NZD/USD', yahoo: 'NZDUSD=X' },
];

export async function GET() {
  if (shouldUseMockData()) {
    return NextResponse.json({ data: generateFxRates() });
  }

  try {
    const results = await Promise.all(
      FX_PAIRS.map(async ({ pair, yahoo }) => {
        const url = `${YAHOO_BASE}/${yahoo}?range=1d&interval=1m`;
        const res = await fetch(url, {
          headers: { 'User-Agent': 'Mozilla/5.0' },
        });
        if (!res.ok) return null;

        const raw = await res.json();
        const meta = raw.chart?.result?.[0]?.meta;
        if (!meta?.regularMarketPrice) return null;

        const price = meta.regularMarketPrice;
        const prevClose = meta.chartPreviousClose ?? meta.previousClose ?? price;
        const change = price - prevClose;
        const changePct = prevClose !== 0 ? (change / prevClose) * 100 : 0;
        const spread = price * 0.0003; // ~3 pip spread

        return {
          pair,
          bid: parseFloat((price - spread / 2).toFixed(5)),
          ask: parseFloat((price + spread / 2).toFixed(5)),
          mid: parseFloat(price.toFixed(5)),
          change: parseFloat(change.toFixed(5)),
          changePercent: parseFloat(changePct.toFixed(2)),
          timestamp: Date.now(),
        } as FxRate;
      })
    );

    const data = results.filter((r): r is FxRate => r !== null);
    if (data.length === 0) throw new Error('No FX data returned');

    return NextResponse.json({ data });
  } catch (error) {
    console.error('Yahoo FX failed, falling back to mock:', error);
    return NextResponse.json({ data: generateFxRates() });
  }
}
