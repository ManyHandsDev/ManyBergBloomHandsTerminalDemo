import { NextRequest, NextResponse } from 'next/server';
import type { SearchResult } from '@/shared/types';
import { fetchSearchResults } from '@/market-data/clients/finnhub';
import { shouldUseMockData } from '@/market-data/mock';

const MOCK_SECURITIES: SearchResult[] = [
  { ticker: 'AAPL', name: 'Apple Inc', type: 'Common Stock', exchange: 'NASDAQ', currency: 'USD' },
  { ticker: 'MSFT', name: 'Microsoft Corp', type: 'Common Stock', exchange: 'NASDAQ', currency: 'USD' },
  { ticker: 'GOOGL', name: 'Alphabet Inc', type: 'Common Stock', exchange: 'NASDAQ', currency: 'USD' },
  { ticker: 'AMZN', name: 'Amazon.com Inc', type: 'Common Stock', exchange: 'NASDAQ', currency: 'USD' },
  { ticker: 'NVDA', name: 'NVIDIA Corp', type: 'Common Stock', exchange: 'NASDAQ', currency: 'USD' },
  { ticker: 'META', name: 'Meta Platforms Inc', type: 'Common Stock', exchange: 'NASDAQ', currency: 'USD' },
  { ticker: 'TSLA', name: 'Tesla Inc', type: 'Common Stock', exchange: 'NASDAQ', currency: 'USD' },
  { ticker: 'JPM', name: 'JPMorgan Chase & Co', type: 'Common Stock', exchange: 'NYSE', currency: 'USD' },
  { ticker: 'V', name: 'Visa Inc', type: 'Common Stock', exchange: 'NYSE', currency: 'USD' },
  { ticker: 'JNJ', name: 'Johnson & Johnson', type: 'Common Stock', exchange: 'NYSE', currency: 'USD' },
  { ticker: 'SPY', name: 'SPDR S&P 500 ETF Trust', type: 'ETF', exchange: 'NYSE', currency: 'USD' },
  { ticker: 'QQQ', name: 'Invesco QQQ Trust', type: 'ETF', exchange: 'NASDAQ', currency: 'USD' },
];

function mockSearch(q: string): SearchResult[] {
  return MOCK_SECURITIES.filter(
    (s) => s.ticker.includes(q) || s.name.toUpperCase().includes(q)
  ).slice(0, 10);
}

const TYPE_MAP: Record<string, SearchResult['type']> = {
  'Common Stock': 'Common Stock',
  'ETP': 'ETF',
  'ETF': 'ETF',
  'ADR': 'ADR',
  'Crypto': 'Crypto',
};

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const q = (searchParams.get('q') ?? '').toUpperCase();

  if (!q || q.length < 1) {
    return NextResponse.json({ data: [] });
  }

  if (shouldUseMockData()) {
    return NextResponse.json({ data: mockSearch(q) });
  }

  try {
    const rawResults = await fetchSearchResults(q);
    const items = rawResults[0]?.result ?? [];
    const data: SearchResult[] = items.slice(0, 10).map((item) => ({
      ticker: item.symbol,
      name: item.description,
      type: TYPE_MAP[item.type] ?? 'Common Stock',
      exchange: item.displaySymbol?.includes('.') ? item.displaySymbol.split('.')[1] : 'US',
      currency: 'USD',
    }));
    return NextResponse.json({ data });
  } catch (error) {
    console.error('Finnhub search failed, falling back to mock:', error);
    return NextResponse.json({ data: mockSearch(q) });
  }
}
