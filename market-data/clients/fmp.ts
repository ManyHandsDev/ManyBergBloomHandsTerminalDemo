import type {
  FmpProfileRaw,
  FmpFinancialRaw,
  FmpAnalystRaw,
  FmpEconEventRaw,
} from '@/market-data/types';
import type { FmpScreenerRaw } from './types';

// FMP migrated from /api/v3 (legacy, dead for new accounts) to /stable/ endpoints.
// Key difference: ticker is now a `symbol` query param, not a path param.
const BASE_URL = 'https://financialmodelingprep.com/stable';

function getApiKey(): string {
  const key = process.env.FMP_API_KEY;
  if (!key) throw new Error('FMP_API_KEY is not configured');
  return key;
}

async function fetchFmp<T>(path: string, params: Record<string, string> = {}): Promise<T> {
  const url = new URL(`${BASE_URL}${path}`);
  url.searchParams.set('apikey', getApiKey());
  for (const [k, v] of Object.entries(params)) {
    url.searchParams.set(k, v);
  }

  const res = await fetch(url.toString(), {
    headers: { 'User-Agent': 'Mozilla/5.0' },
  });
  if (!res.ok) {
    throw new Error(`FMP API error: ${res.status} ${res.statusText}`);
  }
  return res.json() as Promise<T>;
}

export async function fetchProfile(ticker: string): Promise<FmpProfileRaw> {
  const data = await fetchFmp<FmpProfileRaw[]>('/profile', { symbol: ticker });
  if (!data.length) throw new Error(`No profile found for ${ticker}`);
  return data[0];
}

export async function fetchIncomeStatement(
  ticker: string,
  period: 'annual' | 'quarterly' = 'annual',
  limit: number = 5
): Promise<FmpFinancialRaw[]> {
  return fetchFmp<FmpFinancialRaw[]>('/income-statement', {
    symbol: ticker,
    period,
    limit: String(limit),
  });
}

export async function fetchBalanceSheet(
  ticker: string,
  period: 'annual' | 'quarterly' = 'annual',
  limit: number = 5
): Promise<FmpFinancialRaw[]> {
  return fetchFmp<FmpFinancialRaw[]>('/balance-sheet-statement', {
    symbol: ticker,
    period,
    limit: String(limit),
  });
}

export async function fetchCashFlow(
  ticker: string,
  period: 'annual' | 'quarterly' = 'annual',
  limit: number = 5
): Promise<FmpFinancialRaw[]> {
  return fetchFmp<FmpFinancialRaw[]>('/cash-flow-statement', {
    symbol: ticker,
    period,
    limit: String(limit),
  });
}

export async function fetchAnalystRatings(ticker: string): Promise<FmpAnalystRaw[]> {
  return fetchFmp<FmpAnalystRaw[]>('/analyst-estimates', {
    symbol: ticker,
    period: 'annual',
  });
}

export async function fetchScreener(criteria: Record<string, unknown>): Promise<FmpScreenerRaw[]> {
  const params: Record<string, string> = {};
  for (const [k, v] of Object.entries(criteria)) {
    if (v !== undefined && v !== null) {
      params[k] = String(v);
    }
  }
  return fetchFmp<FmpScreenerRaw[]>('/stock-screener', params);
}

export async function fetchEconomicCalendar(from: string, to: string): Promise<FmpEconEventRaw[]> {
  return fetchFmp<FmpEconEventRaw[]>('/economic-calendar', { from, to });
}
