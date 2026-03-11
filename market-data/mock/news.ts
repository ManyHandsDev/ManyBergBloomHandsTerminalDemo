import type { NewsArticle } from '@/shared/types';

function hash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (Math.imul(31, h) + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

const HEADLINES = [
  { headline: '{TICKER} Reports Strong Quarterly Earnings, Beats Estimates', sentiment: 'bullish' as const, score: 0.7 },
  { headline: '{TICKER} Announces New Product Launch, Stock Surges', sentiment: 'bullish' as const, score: 0.6 },
  { headline: '{TICKER} Raises Full-Year Guidance Amid Strong Demand', sentiment: 'bullish' as const, score: 0.65 },
  { headline: 'Analysts Upgrade {TICKER} on Improved Fundamentals', sentiment: 'bullish' as const, score: 0.5 },
  { headline: '{TICKER} Expands Into New Markets With Strategic Acquisition', sentiment: 'bullish' as const, score: 0.55 },
  { headline: '{TICKER} Misses Revenue Expectations, Shares Fall', sentiment: 'bearish' as const, score: -0.6 },
  { headline: '{TICKER} Warns of Supply Chain Disruptions Impacting Margins', sentiment: 'bearish' as const, score: -0.5 },
  { headline: 'Regulatory Concerns Mount for {TICKER} Business Model', sentiment: 'bearish' as const, score: -0.45 },
  { headline: '{TICKER} CEO Departure Raises Succession Questions', sentiment: 'bearish' as const, score: -0.55 },
  { headline: '{TICKER} Faces Increased Competition in Core Market', sentiment: 'bearish' as const, score: -0.3 },
  { headline: '{TICKER} Trading Flat Ahead of Earnings Report', sentiment: 'neutral' as const, score: 0.0 },
  { headline: '{TICKER} Board Approves Share Buyback Program', sentiment: 'neutral' as const, score: 0.15 },
  { headline: 'Market Outlook: What Analysts Are Saying About {TICKER}', sentiment: 'neutral' as const, score: 0.05 },
  { headline: '{TICKER} Announces Management Restructuring', sentiment: 'neutral' as const, score: -0.1 },
  { headline: 'Sector Rotation: {TICKER} and Peers in Focus', sentiment: 'neutral' as const, score: 0.0 },
];

const SOURCES = ['Bloomberg', 'Reuters', 'CNBC', 'Financial Times', 'Wall Street Journal', 'MarketWatch', 'Barrons', 'Seeking Alpha', 'Motley Fool', 'Yahoo Finance'];
const CATEGORIES = ['earnings', 'markets', 'analysis', 'technology', 'healthcare', 'financials', 'energy', 'commodities', 'economy', 'politics'];

const MARKET_HEADLINES = [
  { headline: 'S&P 500 Hits New Record High on Strong Economic Data', sentiment: 'bullish' as const, score: 0.6 },
  { headline: 'Fed Signals Potential Rate Cut in Coming Months', sentiment: 'bullish' as const, score: 0.5 },
  { headline: 'Treasury Yields Surge as Inflation Concerns Persist', sentiment: 'bearish' as const, score: -0.4 },
  { headline: 'Global Markets Tumble on Geopolitical Tensions', sentiment: 'bearish' as const, score: -0.7 },
  { headline: 'Investors Weigh Mixed Signals from Latest Jobs Report', sentiment: 'neutral' as const, score: 0.0 },
  { headline: 'Tech Sector Leads Market Rally on AI Optimism', sentiment: 'bullish' as const, score: 0.55 },
  { headline: 'Oil Prices Drop on Demand Concerns', sentiment: 'bearish' as const, score: -0.3 },
  { headline: 'Crypto Markets Stabilize After Volatile Week', sentiment: 'neutral' as const, score: 0.1 },
];

/**
 * Generate news articles for a specific ticker.
 */
export function generateTickerNews(ticker: string, count: number = 15): NewsArticle[] {
  const h = hash(ticker);
  let seed = h;
  function nextRandom(): number {
    seed = (seed * 1664525 + 1013904223) & 0xffffffff;
    return (seed >>> 0) / 0xffffffff;
  }

  return Array.from({ length: count }, (_, i) => {
    const tmpl = HEADLINES[Math.floor(nextRandom() * HEADLINES.length)];
    const ageHours = i * 4 + Math.floor(nextRandom() * 8);
    const published = new Date(Date.now() - ageHours * 3600000);

    return {
      id: `news-${ticker}-${i}-${h}`,
      headline: tmpl.headline.replace('{TICKER}', ticker.toUpperCase()),
      summary: `${tmpl.headline.replace('{TICKER}', ticker.toUpperCase())}. Analysts continue to monitor developments as the market reacts to the latest news. Investors are advised to review their positions in light of these developments.`,
      source: SOURCES[Math.floor(nextRandom() * SOURCES.length)],
      url: `https://example.com/news/${ticker.toLowerCase()}-${i}`,
      publishedAt: published.toISOString(),
      tickers: [ticker.toUpperCase()],
      sentiment: tmpl.sentiment,
      sentimentScore: tmpl.score,
      category: CATEGORIES[Math.floor(nextRandom() * CATEGORIES.length)],
    };
  });
}

/**
 * Generate general market news (not ticker-specific).
 */
export function generateMarketNews(count: number = 20): NewsArticle[] {
  let seed = hash('market-news');
  function nextRandom(): number {
    seed = (seed * 1664525 + 1013904223) & 0xffffffff;
    return (seed >>> 0) / 0xffffffff;
  }

  const tickers = ['SPY', 'QQQ', 'DIA', 'IWM', 'AAPL', 'MSFT', 'GOOGL', 'AMZN', 'NVDA', 'META'];

  return Array.from({ length: count }, (_, i) => {
    const tmpl = i < MARKET_HEADLINES.length
      ? MARKET_HEADLINES[i]
      : HEADLINES[Math.floor(nextRandom() * HEADLINES.length)];
    const ageHours = i * 2 + Math.floor(nextRandom() * 6);
    const published = new Date(Date.now() - ageHours * 3600000);
    const headline = tmpl.headline.replace('{TICKER}', tickers[Math.floor(nextRandom() * tickers.length)]);

    return {
      id: `market-news-${i}`,
      headline,
      summary: `${headline}. Market participants are closely watching developments as they assess potential impacts on portfolios and market direction.`,
      source: SOURCES[Math.floor(nextRandom() * SOURCES.length)],
      url: `https://example.com/markets/news-${i}`,
      publishedAt: published.toISOString(),
      tickers: [tickers[Math.floor(nextRandom() * tickers.length)]],
      sentiment: tmpl.sentiment,
      sentimentScore: tmpl.score,
      category: CATEGORIES[Math.floor(nextRandom() * CATEGORIES.length)],
    };
  });
}
