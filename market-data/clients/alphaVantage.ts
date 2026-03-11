import type {
  AlphaVantageDailyRaw,
  AlphaVantageIntradayRaw,
} from '@/market-data/types';

const BASE_URL = 'https://www.alphavantage.co/query';

function getApiKey(): string {
  const key = process.env.ALPHA_VANTAGE_API_KEY;
  if (!key) throw new Error('ALPHA_VANTAGE_API_KEY is not configured');
  return key;
}

async function fetchAV<T>(params: Record<string, string>): Promise<T> {
  const url = new URL(BASE_URL);
  url.searchParams.set('apikey', getApiKey());
  for (const [k, v] of Object.entries(params)) {
    url.searchParams.set(k, v);
  }

  const res = await fetch(url.toString());
  if (!res.ok) {
    throw new Error(`Alpha Vantage API error: ${res.status} ${res.statusText}`);
  }
  const data = await res.json();

  // Alpha Vantage returns rate limit messages in the response body
  if (data.Note) {
    throw new Error(`Alpha Vantage rate limit: ${data.Note}`);
  }
  if (data['Error Message']) {
    throw new Error(`Alpha Vantage error: ${data['Error Message']}`);
  }

  return data as T;
}

export async function fetchDailyHistory(
  ticker: string,
  outputsize: 'compact' | 'full' = 'compact'
): Promise<AlphaVantageDailyRaw> {
  return fetchAV<AlphaVantageDailyRaw>({
    function: 'TIME_SERIES_DAILY',
    symbol: ticker,
    outputsize,
  });
}

export async function fetchIntradayHistory(
  ticker: string,
  interval: '1min' | '5min' | '15min' | '60min' = '5min'
): Promise<AlphaVantageIntradayRaw> {
  return fetchAV<AlphaVantageIntradayRaw>({
    function: 'TIME_SERIES_INTRADAY',
    symbol: ticker,
    interval,
    outputsize: 'compact',
  });
}
