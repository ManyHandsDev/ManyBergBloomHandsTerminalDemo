'use client';

import type { FunctionScreenProps } from '@/core/types';
import { useQuote, useNews, useWatchlists, usePortfolios } from '@/market-data/hooks';
import { INDICES } from '@/shared/constants';
import { formatNumber, formatChangePercent, formatVolume } from '@/shared/format';
import type { NewsArticle, Portfolio, QuoteData } from '@/shared/types';

// ============================================================
// Shared Widget Shell
// ============================================================

function WidgetCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col border border-bb-border overflow-hidden min-h-0">
      <div className="px-2 py-1 bg-bb-bg-alt border-b border-bb-border shrink-0">
        <span className="text-bb-amber text-2xs font-mono uppercase tracking-wide">
          {title}
        </span>
      </div>
      <div className="flex-1 overflow-y-auto p-2 min-h-0">{children}</div>
    </div>
  );
}

function WidgetLoading() {
  return <span className="text-bb-muted text-2xs font-mono">Loading...</span>;
}

function WidgetError({ message }: { message?: string }) {
  return (
    <span className="text-bb-red text-2xs font-mono">
      {message || 'Failed to load'}
    </span>
  );
}

// ============================================================
// Index Quote Row
// ============================================================

function IndexRow({ ticker, name }: { ticker: string; name: string }) {
  const { data: quote, isLoading, error } = useQuote(ticker);

  if (isLoading) {
    return (
      <div className="flex justify-between py-0.5">
        <span className="text-bb-white text-2xs font-mono">{name}</span>
        <span className="text-bb-muted text-2xs font-mono">...</span>
      </div>
    );
  }

  if (error || !quote) {
    return (
      <div className="flex justify-between py-0.5">
        <span className="text-bb-white text-2xs font-mono">{name}</span>
        <span className="text-bb-muted-2 text-2xs font-mono">--</span>
      </div>
    );
  }

  const change = formatChangePercent(quote.changePercent);

  return (
    <div className="flex items-center justify-between py-0.5">
      <span className="text-bb-white text-2xs font-mono w-24 truncate">{name}</span>
      <span className="text-bb-white text-2xs font-mono w-20 text-right">
        {formatNumber(quote.price)}
      </span>
      <span className={`text-2xs font-mono w-20 text-right ${change.className}`}>
        {change.text}
      </span>
    </div>
  );
}

// ============================================================
// Market Summary Widget
// ============================================================

function MarketSummaryWidget() {
  return (
    <WidgetCard title="Market Summary">
      <div className="flex flex-col gap-0.5">
        {INDICES.map((idx) => (
          <IndexRow key={idx.ticker} ticker={idx.ticker} name={idx.name} />
        ))}
      </div>
    </WidgetCard>
  );
}

// ============================================================
// Watchlist Widget
// ============================================================

function WatchlistTickerRow({ ticker }: { ticker: string }) {
  const { data: quote } = useQuote(ticker);

  const change = quote ? formatChangePercent(quote.changePercent) : null;

  return (
    <div className="flex items-center justify-between py-0.5">
      <span className="text-bb-blue text-2xs font-mono w-16">{ticker}</span>
      <span className="text-bb-white text-2xs font-mono w-20 text-right">
        {quote ? formatNumber(quote.price) : '...'}
      </span>
      {change ? (
        <span className={`text-2xs font-mono w-20 text-right ${change.className}`}>
          {change.text}
        </span>
      ) : (
        <span className="text-bb-muted text-2xs font-mono w-20 text-right">--</span>
      )}
    </div>
  );
}

function WatchlistWidget() {
  const { data: watchlists, isLoading, error } = useWatchlists();

  if (isLoading) return <WidgetCard title="Watchlist"><WidgetLoading /></WidgetCard>;
  if (error) return <WidgetCard title="Watchlist"><WidgetError /></WidgetCard>;

  const watchlist = watchlists && watchlists.length > 0 ? watchlists[0] : null;

  if (!watchlist || watchlist.tickers.length === 0) {
    return (
      <WidgetCard title="Watchlist">
        <span className="text-bb-muted text-2xs font-mono">
          No watchlist configured. Add tickers via the command bar.
        </span>
      </WidgetCard>
    );
  }

  return (
    <WidgetCard title={`Watchlist — ${watchlist.name}`}>
      <div className="flex flex-col gap-0.5">
        {watchlist.tickers.slice(0, 10).map((ticker) => (
          <WatchlistTickerRow key={ticker} ticker={ticker} />
        ))}
      </div>
    </WidgetCard>
  );
}

// ============================================================
// Recent News Widget
// ============================================================

function formatRelativeTime(publishedAt: string): string {
  const now = Date.now();
  const published = new Date(publishedAt).getTime();
  if (isNaN(published)) return '';

  const diffMs = now - published;
  const diffMin = Math.floor(diffMs / 60000);
  const diffHr = Math.floor(diffMin / 60);
  const diffDay = Math.floor(diffHr / 24);

  if (diffMin < 1) return 'now';
  if (diffMin < 60) return `${diffMin}m`;
  if (diffHr < 24) return `${diffHr}h`;
  return `${diffDay}d`;
}

function RecentNewsWidget() {
  const { data: articles, isLoading, error } = useNews({});

  if (isLoading) return <WidgetCard title="Recent News"><WidgetLoading /></WidgetCard>;
  if (error) return <WidgetCard title="Recent News"><WidgetError /></WidgetCard>;

  if (!articles || articles.length === 0) {
    return (
      <WidgetCard title="Recent News">
        <span className="text-bb-muted text-2xs font-mono">No recent news</span>
      </WidgetCard>
    );
  }

  return (
    <WidgetCard title="Recent News">
      <div className="flex flex-col">
        {articles.slice(0, 5).map((article) => (
          <div
            key={article.id}
            className="py-1 border-b border-bb-border last:border-b-0"
          >
            <div className="flex items-start justify-between gap-2">
              <span className="text-bb-white text-2xs font-mono leading-snug flex-1">
                {article.headline}
              </span>
              <span className="text-bb-muted-2 text-2xs font-mono shrink-0">
                {formatRelativeTime(article.publishedAt)}
              </span>
            </div>
            <div className="flex items-center gap-2 mt-0.5">
              <span className="text-bb-muted-2 text-2xs font-mono">
                {article.source}
              </span>
              {article.sentiment && article.sentiment !== 'neutral' && (
                <span
                  className={`text-2xs font-mono px-1 ${
                    article.sentiment === 'bullish'
                      ? 'text-bb-green bg-bb-green/10'
                      : 'text-bb-red bg-bb-red/10'
                  }`}
                >
                  {article.sentiment === 'bullish' ? 'Bull' : 'Bear'}
                </span>
              )}
            </div>
          </div>
        ))}
      </div>
    </WidgetCard>
  );
}

// ============================================================
// Portfolio Summary Widget
// ============================================================

function PortfolioSummaryWidget() {
  const { data: portfolios, isLoading, error } = usePortfolios();

  if (isLoading) return <WidgetCard title="Portfolio"><WidgetLoading /></WidgetCard>;
  if (error) return <WidgetCard title="Portfolio"><WidgetError /></WidgetCard>;

  if (!portfolios || portfolios.length === 0) {
    return (
      <WidgetCard title="Portfolio">
        <span className="text-bb-muted text-2xs font-mono">
          No portfolios. Create one in PRTU.
        </span>
      </WidgetCard>
    );
  }

  return (
    <WidgetCard title="Portfolio">
      <div className="flex flex-col gap-1">
        {portfolios.map((portfolio) => (
          <PortfolioRow key={portfolio.id} portfolio={portfolio} />
        ))}
      </div>
    </WidgetCard>
  );
}

function PortfolioRow({ portfolio }: { portfolio: Portfolio }) {
  const posCount = portfolio.positions.length;
  const tickers = portfolio.positions.map((p) => p.ticker).join(', ');

  return (
    <div className="py-1 border-b border-bb-border last:border-b-0">
      <div className="flex items-center justify-between">
        <span className="text-bb-white text-2xs font-mono">{portfolio.name}</span>
        <span className="text-bb-muted text-2xs font-mono">
          {posCount} position{posCount !== 1 ? 's' : ''}
        </span>
      </div>
      {posCount > 0 && (
        <div className="mt-0.5">
          {portfolio.positions.slice(0, 5).map((pos) => (
            <div key={pos.ticker} className="flex items-center justify-between py-0.5">
              <span className="text-bb-blue text-2xs font-mono w-16">{pos.ticker}</span>
              <span className="text-bb-muted text-2xs font-mono">
                {pos.shares} shares @ {formatNumber(pos.avgCost)}
              </span>
            </div>
          ))}
          {posCount > 5 && (
            <span className="text-bb-muted-2 text-2xs font-mono">
              +{posCount - 5} more
            </span>
          )}
        </div>
      )}
    </div>
  );
}

// ============================================================
// Launchpad Screen
// ============================================================

export default function BLP({ panelId, ticker, yellowKey }: FunctionScreenProps) {
  return (
    <div className="flex flex-col h-full bg-bb-bg">
      {/* Header */}
      <div className="flex items-center px-2 py-1 border-b border-bb-border shrink-0">
        <span className="text-bb-amber text-sm font-mono">LAUNCHPAD</span>
        <span className="text-bb-muted text-2xs font-mono ml-3">Dashboard</span>
      </div>

      {/* 2x2 Widget Grid */}
      <div className="flex-1 grid grid-cols-2 grid-rows-2 gap-px bg-bb-border p-px min-h-0">
        <MarketSummaryWidget />
        <WatchlistWidget />
        <RecentNewsWidget />
        <PortfolioSummaryWidget />
      </div>
    </div>
  );
}
