import { NextRequest, NextResponse } from 'next/server';
import type { EconomicSeries } from '@/shared/types';
import { fetchSeries, fetchSeriesInfo } from '@/market-data/clients/fred';
import { shouldUseMockData, generateEconomicSeries } from '@/market-data/mock';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const id = (searchParams.get('id') ?? 'GDP').toUpperCase();

  if (shouldUseMockData()) {
    return NextResponse.json({ data: generateEconomicSeries(id) });
  }

  try {
    const end = new Date().toISOString().split('T')[0];
    const start = new Date(Date.now() - 5 * 365 * 86400000).toISOString().split('T')[0];

    const [seriesData, seriesInfo] = await Promise.all([
      fetchSeries(id, start, end),
      fetchSeriesInfo(id).catch(() => null),
    ]);

    const info = seriesInfo?.seriess?.[0];
    const observations = seriesData.observations
      .filter((o) => o.value !== '.')
      .map((o) => ({
        date: o.date,
        value: parseFloat(o.value),
      }));

    const data: EconomicSeries = {
      id,
      title: info?.title ?? id,
      units: info?.units ?? 'Units',
      frequency: info?.frequency ?? 'Monthly',
      observations,
    };

    return NextResponse.json({ data });
  } catch (error) {
    console.error(`FRED series failed for ${id}, falling back to mock:`, error);
    return NextResponse.json({ data: generateEconomicSeries(id) });
  }
}
