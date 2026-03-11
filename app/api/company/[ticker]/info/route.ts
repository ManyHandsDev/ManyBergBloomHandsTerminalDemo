import { NextRequest, NextResponse } from 'next/server';
import type { CompanyProfile } from '@/shared/types';
import { fetchProfile } from '@/market-data/clients/fmp';
import { shouldUseMockData, generateCompanyProfile } from '@/market-data/mock';

function mapFmpToProfile(ticker: string, raw: Record<string, unknown>): CompanyProfile {
  return {
    ticker,
    name: (raw.companyName as string) ?? ticker,
    description: (raw.description as string) ?? '',
    sector: (raw.sector as string) ?? 'Unknown',
    industry: (raw.industry as string) ?? 'Unknown',
    exchange: (raw.exchange as string) ?? 'Unknown',
    ceo: (raw.ceo as string) ?? 'N/A',
    employees: raw.fullTimeEmployees ? parseInt(String(raw.fullTimeEmployees), 10) : null,
    website: (raw.website as string) ?? '',
    country: (raw.country as string) ?? 'US',
    ipoDate: (raw.ipoDate as string) ?? null,
    marketCap: (raw.marketCap as number) ?? (raw.mktCap as number) ?? 0,
    beta: (raw.beta as number) ?? null,
    dividendYield: raw.lastDividend ? (raw.lastDividend as number) : raw.lastDiv ? (raw.lastDiv as number) : null,
    peRatio: raw.price && raw.eps ? parseFloat(((raw.price as number) / (raw.eps as number)).toFixed(2)) : null,
    epsTrailing: (raw.eps as number) ?? null,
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
    return NextResponse.json({ data: generateCompanyProfile(symbol) });
  }

  try {
    const raw = await fetchProfile(symbol);
    return NextResponse.json({ data: mapFmpToProfile(symbol, raw as unknown as Record<string, unknown>) });
  } catch (error) {
    console.error(`FMP profile failed for ${symbol}, falling back to mock:`, error);
    return NextResponse.json({ data: generateCompanyProfile(symbol) });
  }
}
