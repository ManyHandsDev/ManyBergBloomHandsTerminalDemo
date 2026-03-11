import { NextRequest, NextResponse } from 'next/server';
import type { QuoteData } from '@/shared/types';
import type { FinnhubQuoteRaw } from '@/market-data/types';
import { fetchQuote, fetchCompanyProfile } from '@/market-data/clients/finnhub';
import { shouldUseMockData, generateQuote } from '@/market-data/mock';

function mapFinnhubToQuote(ticker: string, raw: FinnhubQuoteRaw, name: string): QuoteData {
  return {
    ticker,
    name,
    price: raw.c,
    open: raw.o,
    high: raw.h,
    low: raw.l,
    previousClose: raw.pc,
    change: raw.d,
    changePercent: raw.dp,
    volume: 0, // Finnhub quote endpoint doesn't return volume
    avgVolume: 0,
    marketCap: null,
    peRatio: null,
    week52High: raw.h, // Approximation from daily high
    week52Low: raw.l,
    timestamp: raw.t * 1000,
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
    return NextResponse.json({ data: generateQuote(symbol) });
  }

  try {
    const [raw, profile] = await Promise.all([
      fetchQuote(symbol),
      fetchCompanyProfile(symbol).catch(() => null),
    ]);
    const data = mapFinnhubToQuote(symbol, raw, profile?.name ?? symbol);
    if (profile) {
      data.marketCap = profile.marketCapitalization ? profile.marketCapitalization * 1e6 : null;
    }
    return NextResponse.json({ data });
  } catch (error) {
    console.error(`Finnhub quote failed for ${symbol}, falling back to mock:`, error);
    return NextResponse.json({ data: generateQuote(symbol) });
  }
}
