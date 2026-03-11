import { NextRequest, NextResponse } from 'next/server';
import type { AnalystRating } from '@/shared/types';
import type { FmpAnalystRaw } from '@/market-data/types';
import { fetchAnalystRatings } from '@/market-data/clients/fmp';
import { shouldUseMockData, generateAnalystRatings } from '@/market-data/mock';

const RATING_MAP: Record<string, AnalystRating['rating']> = {
  'Strong Buy': 'Strong Buy',
  'Buy': 'Buy',
  'Outperform': 'Buy',
  'Overweight': 'Buy',
  'Hold': 'Hold',
  'Neutral': 'Hold',
  'Equal-Weight': 'Hold',
  'Underperform': 'Sell',
  'Underweight': 'Sell',
  'Sell': 'Sell',
  'Strong Sell': 'Strong Sell',
};

function mapFmpAnalyst(raw: FmpAnalystRaw): AnalystRating {
  return {
    date: raw.date,
    firm: raw.analystCompany ?? 'Unknown',
    analyst: raw.analystName ?? 'Unknown',
    rating: RATING_MAP[raw.rating] ?? 'Hold',
    priceTarget: raw.priceTarget ?? null,
  };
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

  const symbol = ticker.toUpperCase();

  if (shouldUseMockData()) {
    return NextResponse.json({ data: generateAnalystRatings(symbol) });
  }

  try {
    const raw = await fetchAnalystRatings(symbol);
    const data = raw.slice(0, 15).map(mapFmpAnalyst);
    return NextResponse.json({ data });
  } catch (error) {
    console.error(`FMP analysts failed for ${symbol}, falling back to mock:`, error);
    return NextResponse.json({ data: generateAnalystRatings(symbol) });
  }
}
