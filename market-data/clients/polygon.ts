import type {
  PolygonSnapshotRaw,
  PolygonAggregateRaw,
  PolygonOptionsRaw,
} from '@/market-data/types';

const BASE_URL = 'https://api.polygon.io';

function getApiKey(): string {
  const key = process.env.POLYGON_API_KEY;
  if (!key) throw new Error('POLYGON_API_KEY is not configured');
  return key;
}

async function fetchPolygon<T>(path: string, params: Record<string, string> = {}): Promise<T> {
  const url = new URL(`${BASE_URL}${path}`);
  url.searchParams.set('apiKey', getApiKey());
  for (const [k, v] of Object.entries(params)) {
    url.searchParams.set(k, v);
  }

  const res = await fetch(url.toString());
  if (!res.ok) {
    throw new Error(`Polygon API error: ${res.status} ${res.statusText}`);
  }
  return res.json() as Promise<T>;
}

export async function fetchSnapshot(ticker: string): Promise<PolygonSnapshotRaw> {
  return fetchPolygon<PolygonSnapshotRaw>(`/v2/snapshot/locale/us/markets/stocks/tickers/${ticker}`);
}

export async function fetchAggregates(
  ticker: string,
  from: string,
  to: string,
  timespan: string = 'day'
): Promise<PolygonAggregateRaw> {
  return fetchPolygon<PolygonAggregateRaw>(
    `/v2/aggs/ticker/${ticker}/range/1/${timespan}/${from}/${to}`,
    { adjusted: 'true', sort: 'asc', limit: '5000' }
  );
}

export async function fetchOptionsChain(ticker: string, expDate: string): Promise<PolygonOptionsRaw> {
  return fetchPolygon<PolygonOptionsRaw>('/v3/snapshot/options/' + ticker, {
    'expiration_date': expDate,
    limit: '250',
  });
}
