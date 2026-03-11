import { NextResponse } from 'next/server';
import type { EconomicEvent } from '@/shared/types';
import type { FmpEconEventRaw } from '@/market-data/types';
import { fetchEconomicCalendar } from '@/market-data/clients/fmp';
import { shouldUseMockData, generateEconomicCalendar } from '@/market-data/mock';

function mapFmpEvent(raw: FmpEconEventRaw): EconomicEvent {
  return {
    date: raw.date,
    time: null,
    country: raw.country ?? 'US',
    event: raw.event,
    actual: raw.actual,
    forecast: raw.estimate,
    previous: raw.previous,
    impact: (raw.impact?.toLowerCase() as 'low' | 'medium' | 'high') ?? 'medium',
  };
}

export async function GET() {
  if (shouldUseMockData()) {
    return NextResponse.json({ data: generateEconomicCalendar() });
  }

  try {
    const to = new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0];
    const from = new Date(Date.now() - 7 * 86400000).toISOString().split('T')[0];
    const raw = await fetchEconomicCalendar(from, to);
    const data = raw.slice(0, 20).map(mapFmpEvent);
    return NextResponse.json({ data });
  } catch (error) {
    console.error('FMP economic calendar failed, falling back to mock:', error);
    return NextResponse.json({ data: generateEconomicCalendar() });
  }
}
