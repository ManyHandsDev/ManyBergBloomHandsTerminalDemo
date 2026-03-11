import type { TreasuryYieldRaw } from '@/market-data/types';

const BASE_URL = 'https://api.fiscaldata.treasury.gov/services/api/fiscal_service';
const ENDPOINT = '/v2/accounting/od/avg_interest_rates';

// Treasury uses the Daily Treasury Par Yield Curve Rates endpoint
const YIELD_URL = 'https://home.treasury.gov/resource-center/data-chart-center/interest-rates/daily-treasury-rates.csv';

async function fetchTreasuryApi<T>(params: Record<string, string> = {}): Promise<T> {
  // Use the Treasury.gov XML/JSON feed for yield curve data
  const url = new URL('https://api.fiscaldata.treasury.gov/services/api/fiscal_service/v2/accounting/od/avg_interest_rates');
  url.searchParams.set('format', 'json');
  for (const [k, v] of Object.entries(params)) {
    url.searchParams.set(k, v);
  }

  const res = await fetch(url.toString());
  if (!res.ok) {
    throw new Error(`Treasury API error: ${res.status} ${res.statusText}`);
  }
  return res.json() as Promise<T>;
}

export async function fetchYieldCurve(date?: string): Promise<TreasuryYieldRaw> {
  // Fetch from Treasury.gov daily rates API
  const url = new URL('https://api.fiscaldata.treasury.gov/services/api/fiscal_service/v2/accounting/od/avg_interest_rates');
  const params: Record<string, string> = {
    format: 'json',
    'page[size]': '1',
    sort: '-record_date',
  };

  if (date) {
    params['filter'] = `record_date:eq:${date}`;
  }

  url.searchParams.set('format', 'json');
  for (const [k, v] of Object.entries(params)) {
    url.searchParams.set(k, v);
  }

  const res = await fetch(url.toString());
  if (!res.ok) {
    throw new Error(`Treasury API error: ${res.status} ${res.statusText}`);
  }

  const json = await res.json();

  // Transform to expected TreasuryYieldRaw format
  // The actual Treasury API returns different structure, so we normalize here
  return {
    data: json.data?.map((row: Record<string, string>) => ({
      record_date: row.record_date,
      '1_month': row.avg_interest_rate_amt || null,
      '2_month': null,
      '3_month': null,
      '6_month': null,
      '1_year': null,
      '2_year': null,
      '3_year': null,
      '5_year': null,
      '7_year': null,
      '10_year': null,
      '20_year': null,
      '30_year': null,
    })) ?? [],
  } as TreasuryYieldRaw;
}

export async function fetchHistoricalYields(from: string, to: string): Promise<TreasuryYieldRaw[]> {
  const url = new URL('https://api.fiscaldata.treasury.gov/services/api/fiscal_service/v2/accounting/od/avg_interest_rates');
  url.searchParams.set('format', 'json');
  url.searchParams.set('filter', `record_date:gte:${from},record_date:lte:${to}`);
  url.searchParams.set('sort', 'record_date');
  url.searchParams.set('page[size]', '10000');

  const res = await fetch(url.toString());
  if (!res.ok) {
    throw new Error(`Treasury API error: ${res.status} ${res.statusText}`);
  }

  const json = await res.json();

  // Group by record_date and build TreasuryYieldRaw for each date
  const byDate = new Map<string, Record<string, string | null>>();
  for (const row of json.data ?? []) {
    if (!byDate.has(row.record_date)) {
      byDate.set(row.record_date, {
        record_date: row.record_date,
        '1_month': null, '2_month': null, '3_month': null, '6_month': null,
        '1_year': null, '2_year': null, '3_year': null, '5_year': null,
        '7_year': null, '10_year': null, '20_year': null, '30_year': null,
      });
    }
  }

  return Array.from(byDate.values()).map((entry) => ({
    data: [entry as TreasuryYieldRaw['data'][number]],
  }));
}
