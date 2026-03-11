import { NextRequest, NextResponse } from 'next/server';
import type { NewsArticle } from '@/shared/types';
import type { FinnhubNewsRaw } from '@/market-data/types';
import { analyseSentiment } from '@/market-data/sentiment';
import { shouldUseMockData, generateMarketNews } from '@/market-data/mock';

const FINNHUB_BASE = 'https://finnhub.io/api/v1';

async function fetchMarketNews(): Promise<FinnhubNewsRaw[]> {
  const key = process.env.FINNHUB_API_KEY;
  if (!key) throw new Error('FINNHUB_API_KEY not configured');

  const url = new URL(`${FINNHUB_BASE}/news`);
  url.searchParams.set('token', key);
  url.searchParams.set('category', 'general');

  const res = await fetch(url.toString());
  if (!res.ok) throw new Error(`Finnhub news: ${res.status}`);
  return res.json();
}

function mapFinnhubNews(raw: FinnhubNewsRaw[]): NewsArticle[] {
  return raw.slice(0, 15).map((item, i) => {
    const { sentiment, sentimentScore } = analyseSentiment(item.headline, item.summary);
    return {
      id: `mkt-${item.id ?? i}`,
      headline: item.headline,
      summary: item.summary,
      source: item.source,
      url: item.url,
      publishedAt: new Date(item.datetime * 1000).toISOString(),
      tickers: item.related ? item.related.split(',').map((t) => t.trim()).filter(Boolean) : [],
      sentiment,
      sentimentScore,
      category: item.category || 'markets',
    };
  });
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const topic = searchParams.get('topic');
  const sentiment = searchParams.get('sentiment');

  if (shouldUseMockData()) {
    let data = generateMarketNews();
    if (topic) data = data.filter((n) => n.category === topic);
    if (sentiment) data = data.filter((n) => n.sentiment === sentiment);
    return NextResponse.json({ data });
  }

  try {
    const raw = await fetchMarketNews();
    let data = mapFinnhubNews(raw);
    if (topic) data = data.filter((n) => n.category === topic);
    if (sentiment) data = data.filter((n) => n.sentiment === sentiment);
    return NextResponse.json({ data });
  } catch (error) {
    console.error('Finnhub market news failed, falling back to mock:', error);
    let data = generateMarketNews();
    if (topic) data = data.filter((n) => n.category === topic);
    if (sentiment) data = data.filter((n) => n.sentiment === sentiment);
    return NextResponse.json({ data });
  }
}
