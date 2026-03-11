import type {
  CoinGeckoQuoteRaw,
  CoinGeckoHistoryRaw,
} from '@/market-data/types';

const API_KEY = process.env.COINGECKO_API_KEY;
// Demo keys (CG-...) use the free URL; paid keys use the pro URL
const IS_DEMO = !API_KEY || API_KEY.startsWith('CG-');
const BASE_URL = API_KEY && !IS_DEMO
  ? 'https://pro-api.coingecko.com/api/v3'
  : 'https://api.coingecko.com/api/v3';

async function fetchCG<T>(path: string, params: Record<string, string> = {}): Promise<T> {
  const url = new URL(`${BASE_URL}${path}`);
  for (const [k, v] of Object.entries(params)) {
    url.searchParams.set(k, v);
  }

  const headers: Record<string, string> = {};
  if (API_KEY && IS_DEMO) {
    headers['x-cg-demo-api-key'] = API_KEY;
  } else if (API_KEY) {
    headers['x-cg-pro-api-key'] = API_KEY;
  }

  const res = await fetch(url.toString(), { headers });
  if (!res.ok) {
    throw new Error(`CoinGecko API error: ${res.status} ${res.statusText}`);
  }
  return res.json() as Promise<T>;
}

export async function fetchCryptoQuotes(ids: string[]): Promise<CoinGeckoQuoteRaw[]> {
  return fetchCG<CoinGeckoQuoteRaw[]>('/coins/markets', {
    vs_currency: 'usd',
    ids: ids.join(','),
    order: 'market_cap_desc',
    sparkline: 'false',
  });
}

export async function fetchCryptoHistory(id: string, days: number): Promise<CoinGeckoHistoryRaw> {
  return fetchCG<CoinGeckoHistoryRaw>(`/coins/${id}/market_chart`, {
    vs_currency: 'usd',
    days: String(days),
  });
}
