import { NextRequest, NextResponse } from 'next/server';
import type { ScreenerResult } from '@/shared/types';
import { fetchScreener } from '@/market-data/clients/fmp';
import type { FmpScreenerRaw } from '@/market-data/clients/types';
import { shouldUseMockData, generateScreenerResults } from '@/market-data/mock';

function mapFmpScreener(raw: FmpScreenerRaw): ScreenerResult {
  return {
    ticker: raw.symbol,
    name: raw.companyName,
    price: raw.price,
    change: 0,
    changePercent: 0,
    marketCap: raw.marketCap,
    peRatio: null,
    dividendYield: raw.lastAnnualDividend ? (raw.lastAnnualDividend / raw.price) * 100 : null,
    sector: raw.sector,
    volume: raw.volume,
  };
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const criteria: Record<string, string> = {};
  for (const [key, val] of searchParams.entries()) {
    criteria[key] = val;
  }

  if (shouldUseMockData()) {
    return NextResponse.json({ data: generateScreenerResults() });
  }

  try {
    // Map our filter params to FMP screener params
    const fmpParams: Record<string, unknown> = {};
    if (criteria.sector) fmpParams.sector = criteria.sector;
    if (criteria.marketCapMin) fmpParams.marketCapMoreThan = criteria.marketCapMin;
    if (criteria.marketCapMax) fmpParams.marketCapLowerThan = criteria.marketCapMax;
    if (criteria.dividendYieldMin) fmpParams.dividendMoreThan = criteria.dividendYieldMin;
    fmpParams.limit = '25';
    fmpParams.exchange = 'NYSE,NASDAQ';

    const raw = await fetchScreener(fmpParams);
    const data = raw.map(mapFmpScreener);
    return NextResponse.json({ data });
  } catch (error) {
    console.error('FMP screener failed, falling back to mock:', error);
    return NextResponse.json({ data: generateScreenerResults() });
  }
}

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => ({}));

  if (shouldUseMockData()) {
    return NextResponse.json({ data: generateScreenerResults() });
  }

  try {
    const fmpParams: Record<string, unknown> = { ...body, limit: '25', exchange: 'NYSE,NASDAQ' };
    const raw = await fetchScreener(fmpParams);
    return NextResponse.json({ data: raw.map(mapFmpScreener) });
  } catch (error) {
    console.error('FMP screener failed, falling back to mock:', error);
    return NextResponse.json({ data: generateScreenerResults() });
  }
}
