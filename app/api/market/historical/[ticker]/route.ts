import { NextRequest, NextResponse } from 'next/server';
import type { HistoricalBar } from '@/shared/types';
import { shouldUseMockData, generateHistorical } from '@/market-data/mock';

// Yahoo Finance chart API — free, no key required
const YAHOO_BASE = 'https://query1.finance.yahoo.com/v8/finance/chart';

// Map our period codes to Yahoo range + interval params
const PERIOD_MAP: Record<string, { range: string; interval: string; days: number }> = {
  '1D': { range: '1d', interval: '5m', days: 1 },
  '1W': { range: '5d', interval: '15m', days: 5 },
  '1M': { range: '1mo', interval: '1d', days: 22 },
  '3M': { range: '3mo', interval: '1d', days: 66 },
  '6M': { range: '6mo', interval: '1d', days: 132 },
  '1Y': { range: '1y', interval: '1d', days: 252 },
  '5Y': { range: '5y', interval: '1wk', days: 1260 },
};

interface YahooChartRaw {
  chart: {
    result: {
      timestamp: number[];
      indicators: {
        quote: {
          open: (number | null)[];
          high: (number | null)[];
          low: (number | null)[];
          close: (number | null)[];
          volume: (number | null)[];
        }[];
      };
    }[] | null;
    error: { code: string; description: string } | null;
  };
}

function mapYahooChart(raw: YahooChartRaw): HistoricalBar[] {
  const result = raw.chart?.result?.[0];
  if (!result?.timestamp?.length) return [];

  const q = result.indicators.quote[0];
  const bars: HistoricalBar[] = [];

  for (let i = 0; i < result.timestamp.length; i++) {
    const o = q.open[i];
    const h = q.high[i];
    const l = q.low[i];
    const c = q.close[i];
    const v = q.volume[i];
    // Yahoo returns null for missing bars (e.g. market holidays)
    if (o == null || h == null || l == null || c == null) continue;
    bars.push({ time: result.timestamp[i], open: o, high: h, low: l, close: c, volume: v ?? 0 });
  }

  return bars;
}

export async function GET(
  request: NextRequest,
  { params }: { params: { ticker: string } }
) {
  const { ticker } = params;
  const { searchParams } = new URL(request.url);
  const period = searchParams.get('period') ?? '1Y';

  if (!ticker || ticker.length > 10) {
    return NextResponse.json(
      { error: 'Invalid ticker', code: 'INVALID_TICKER' },
      { status: 400 }
    );
  }

  const symbol = ticker.toUpperCase();
  const cfg = PERIOD_MAP[period] ?? PERIOD_MAP['1Y'];

  if (shouldUseMockData()) {
    return NextResponse.json({ data: generateHistorical(symbol, cfg.days) });
  }

  try {
    const url = `${YAHOO_BASE}/${encodeURIComponent(symbol)}?range=${cfg.range}&interval=${cfg.interval}`;
    const res = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0' },
    });
    if (!res.ok) throw new Error(`Yahoo Finance chart: ${res.status}`);

    const raw: YahooChartRaw = await res.json();
    if (raw.chart.error) throw new Error(`Yahoo: ${raw.chart.error.description}`);

    const bars = mapYahooChart(raw);
    if (bars.length === 0) throw new Error('No chart data returned');

    return NextResponse.json({ data: bars });
  } catch (error) {
    console.error(`Yahoo chart failed for ${symbol}, falling back to mock:`, error);
    return NextResponse.json({ data: generateHistorical(symbol, cfg.days) });
  }
}
