import type {
  FredSeriesRaw,
  FredSeriesInfoRaw,
} from '@/market-data/types';

const BASE_URL = 'https://api.stlouisfed.org/fred';

function getApiKey(): string {
  const key = process.env.FRED_API_KEY;
  if (!key) throw new Error('FRED_API_KEY is not configured');
  return key;
}

async function fetchFred<T>(endpoint: string, params: Record<string, string> = {}): Promise<T> {
  const url = new URL(`${BASE_URL}${endpoint}`);
  url.searchParams.set('api_key', getApiKey());
  url.searchParams.set('file_type', 'json');
  for (const [k, v] of Object.entries(params)) {
    url.searchParams.set(k, v);
  }

  const res = await fetch(url.toString());
  if (!res.ok) {
    throw new Error(`FRED API error: ${res.status} ${res.statusText}`);
  }
  return res.json() as Promise<T>;
}

export async function fetchSeries(seriesId: string, start: string, end: string): Promise<FredSeriesRaw> {
  return fetchFred<FredSeriesRaw>('/series/observations', {
    series_id: seriesId,
    observation_start: start,
    observation_end: end,
  });
}

export async function fetchSeriesInfo(seriesId: string): Promise<FredSeriesInfoRaw> {
  return fetchFred<FredSeriesInfoRaw>('/series', {
    series_id: seriesId,
  });
}
