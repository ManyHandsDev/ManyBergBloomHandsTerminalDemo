import type {
  FinnhubQuoteRaw,
  FinnhubProfileRaw,
  FinnhubNewsRaw,
  FinnhubSearchRaw,
} from '@/market-data/types';

const BASE_URL = 'https://finnhub.io/api/v1';

function getApiKey(): string {
  const key = process.env.FINNHUB_API_KEY;
  if (!key) throw new Error('FINNHUB_API_KEY is not configured');
  return key;
}

async function fetchFinnhub<T>(endpoint: string, params: Record<string, string> = {}): Promise<T> {
  const url = new URL(`${BASE_URL}${endpoint}`);
  url.searchParams.set('token', getApiKey());
  for (const [k, v] of Object.entries(params)) {
    url.searchParams.set(k, v);
  }

  const res = await fetch(url.toString());
  if (!res.ok) {
    throw new Error(`Finnhub API error: ${res.status} ${res.statusText}`);
  }
  return res.json() as Promise<T>;
}

export async function fetchQuote(ticker: string): Promise<FinnhubQuoteRaw> {
  return fetchFinnhub<FinnhubQuoteRaw>('/quote', { symbol: ticker });
}

export async function fetchCompanyProfile(ticker: string): Promise<FinnhubProfileRaw> {
  return fetchFinnhub<FinnhubProfileRaw>('/stock/profile2', { symbol: ticker });
}

export async function fetchCompanyNews(ticker: string, from: string, to: string): Promise<FinnhubNewsRaw[]> {
  return fetchFinnhub<FinnhubNewsRaw[]>('/company-news', { symbol: ticker, from, to });
}

export async function fetchSearchResults(query: string): Promise<FinnhubSearchRaw[]> {
  const raw = await fetchFinnhub<{ count: number; result: FinnhubSearchRaw['result'] }>('/search', { q: query });
  // Wrap into the expected array format — each result item becomes a FinnhubSearchRaw
  return [raw as unknown as FinnhubSearchRaw];
}
