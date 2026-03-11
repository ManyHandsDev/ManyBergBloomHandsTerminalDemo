import { NextResponse } from 'next/server';
import type { YieldCurvePoint } from '@/shared/types';
import { shouldUseMockData, generateYieldCurve } from '@/market-data/mock';

// US Treasury Fiscal Data API — fully free, no key needed
const TREASURY_URL = 'https://api.fiscaldata.treasury.gov/services/api/fiscal_service/v2/accounting/od/avg_interest_rates';

interface TreasuryRow {
  record_date: string;
  security_desc: string;
  avg_interest_rate_amt: string;
}

// Map Treasury security descriptions to maturity labels
const MATURITY_MAP: Record<string, { label: string; years: number }> = {
  'Treasury Bills': { label: '3M', years: 0.25 },
  'Treasury Notes': { label: '5Y', years: 5 },
  'Treasury Bonds': { label: '30Y', years: 30 },
  'Treasury Inflation-Indexed Notes': { label: '10Y TIPS', years: 10 },
  'Treasury Inflation-Protected Securities': { label: '10Y TIPS', years: 10 },
};

// For a proper yield curve, use FRED series which have specific maturities
async function fetchYieldCurveFromFRED(): Promise<YieldCurvePoint[]> {
  const fredKey = process.env.FRED_API_KEY;
  if (!fredKey) throw new Error('FRED_API_KEY not configured');

  const maturities: { id: string; label: string; years: number }[] = [
    { id: 'DGS1MO', label: '1M', years: 1 / 12 },
    { id: 'DGS3MO', label: '3M', years: 0.25 },
    { id: 'DGS6MO', label: '6M', years: 0.5 },
    { id: 'DGS1', label: '1Y', years: 1 },
    { id: 'DGS2', label: '2Y', years: 2 },
    { id: 'DGS3', label: '3Y', years: 3 },
    { id: 'DGS5', label: '5Y', years: 5 },
    { id: 'DGS7', label: '7Y', years: 7 },
    { id: 'DGS10', label: '10Y', years: 10 },
    { id: 'DGS20', label: '20Y', years: 20 },
    { id: 'DGS30', label: '30Y', years: 30 },
  ];

  const results = await Promise.all(
    maturities.map(async (m) => {
      const url = new URL('https://api.stlouisfed.org/fred/series/observations');
      url.searchParams.set('api_key', fredKey);
      url.searchParams.set('file_type', 'json');
      url.searchParams.set('series_id', m.id);
      url.searchParams.set('sort_order', 'desc');
      url.searchParams.set('limit', '1');

      const res = await fetch(url.toString());
      if (!res.ok) return null;
      const json = await res.json();
      const obs = json.observations?.[0];
      if (!obs || obs.value === '.') return null;

      return {
        maturity: m.label,
        maturityYears: m.years,
        yield: parseFloat(obs.value),
        date: obs.date,
      } as YieldCurvePoint;
    })
  );

  return results.filter((r): r is YieldCurvePoint => r !== null);
}

async function fetchFedFundsRate(): Promise<{ rate: number; lower: number; upper: number }> {
  const fredKey = process.env.FRED_API_KEY;
  if (!fredKey) throw new Error('FRED_API_KEY not configured');

  const url = new URL('https://api.stlouisfed.org/fred/series/observations');
  url.searchParams.set('api_key', fredKey);
  url.searchParams.set('file_type', 'json');
  url.searchParams.set('series_id', 'DFF');
  url.searchParams.set('sort_order', 'desc');
  url.searchParams.set('limit', '1');

  const res = await fetch(url.toString());
  if (!res.ok) throw new Error(`FRED DFF: ${res.status}`);
  const json = await res.json();
  const rate = parseFloat(json.observations?.[0]?.value ?? '4.5');

  return { rate, lower: rate - 0.25, upper: rate };
}

export async function GET() {
  if (shouldUseMockData()) {
    return NextResponse.json({
      data: {
        yieldCurve: generateYieldCurve(),
        fedFundsRate: 4.5,
        fedFundsTarget: { lower: 4.25, upper: 4.5 },
      },
    });
  }

  try {
    const [yieldCurve, fedFunds] = await Promise.all([
      fetchYieldCurveFromFRED(),
      fetchFedFundsRate(),
    ]);

    return NextResponse.json({
      data: {
        yieldCurve,
        fedFundsRate: fedFunds.rate,
        fedFundsTarget: { lower: fedFunds.lower, upper: fedFunds.upper },
      },
    });
  } catch (error) {
    console.error('FRED yield curve failed, falling back to mock:', error);
    return NextResponse.json({
      data: {
        yieldCurve: generateYieldCurve(),
        fedFundsRate: 4.5,
        fedFundsTarget: { lower: 4.25, upper: 4.5 },
      },
    });
  }
}
