import { NextRequest, NextResponse } from 'next/server';
import type { NewsArticle } from '@/shared/types';
import type { FinnhubNewsRaw } from '@/market-data/types';
import { fetchCompanyNews } from '@/market-data/clients/finnhub';
import { analyseSentiment } from '@/market-data/sentiment';
import { shouldUseMockData, generateTickerNews } from '@/market-data/mock';

function mapFinnhubNews(raw: FinnhubNewsRaw[], ticker: string): NewsArticle[] {
  return raw.slice(0, 10).map((item, i) => {
    const { sentiment, sentimentScore } = analyseSentiment(item.headline, item.summary);
    return {
      id: `${ticker}-${item.id ?? i}`,
      headline: item.headline,
      summary: item.summary,
      source: item.source,
      url: item.url,
      publishedAt: new Date(item.datetime * 1000).toISOString(),
      tickers: item.related ? item.related.split(',').map((t) => t.trim()) : [ticker],
      sentiment,
      sentimentScore,
      category: item.category || 'company',
    };
  });
}

export async function GET(
  _request: NextRequest,
  { params }: { params: { ticker: string } }
) {
  const { ticker } = params;
  if (!ticker || ticker.length > 10) {
    return NextResponse.json(
      { error: 'Invalid ticker', code: 'INVALID_TICKER' },
      { status: 400 }
    );
  }

  const symbol = ticker.toUpperCase();

  if (shouldUseMockData()) {
    return NextResponse.json({ data: generateTickerNews(symbol) });
  }

  try {
    const to = new Date().toISOString().split('T')[0];
    const from = new Date(Date.now() - 7 * 86400000).toISOString().split('T')[0];
    const raw = await fetchCompanyNews(symbol, from, to);
    return NextResponse.json({ data: mapFinnhubNews(raw, symbol) });
  } catch (error) {
    console.error(`Finnhub news failed for ${symbol}, falling back to mock:`, error);
    return NextResponse.json({ data: generateTickerNews(symbol) });
  }
}
