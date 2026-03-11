'use client';

import { useState, useMemo } from 'react';
import { useCompanyNews } from '@/market-data/hooks';
import type { FunctionScreenProps } from '@/core/types';
import type { NewsArticle } from '@/shared/types';

// ---------------------------------------------------------------------------
// Relative time formatting: "2025-03-15T14:30:00Z" → "3h ago", "2d ago"
// ---------------------------------------------------------------------------

function timeAgo(dateStr: string): string {
  const now = Date.now();
  const then = new Date(dateStr).getTime();
  if (isNaN(then)) return '';

  const diffSec = Math.max(0, Math.floor((now - then) / 1000));

  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 30) return `${diffDay}d ago`;
  const diffMon = Math.floor(diffDay / 30);
  if (diffMon < 12) return `${diffMon}mo ago`;
  return `${Math.floor(diffMon / 12)}y ago`;
}

// ---------------------------------------------------------------------------
// Sentiment badge component
// ---------------------------------------------------------------------------

function SentimentBadge({ sentiment }: { sentiment: NewsArticle['sentiment'] }) {
  if (!sentiment) return null;

  const config: Record<string, { label: string; classes: string }> = {
    bullish: { label: 'BULL', classes: 'bg-bb-green/20 text-bb-green' },
    bearish: { label: 'BEAR', classes: 'bg-bb-red/20 text-bb-red' },
    neutral: { label: 'NTRL', classes: 'bg-bb-muted/20 text-bb-muted' },
  };

  const { label, classes } = config[sentiment] ?? config.neutral;

  return (
    <span className={`inline-block px-1.5 py-0.5 text-2xs uppercase font-semibold rounded-sm shrink-0 ${classes}`}>
      {label}
    </span>
  );
}

// ---------------------------------------------------------------------------
// Single news article row (expandable)
// ---------------------------------------------------------------------------

function NewsRow({
  article,
  isExpanded,
  onToggle,
}: {
  article: NewsArticle;
  isExpanded: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      onClick={onToggle}
      className={`
        w-full text-left px-2 py-1.5 border-b border-bb-border/30
        transition-colors cursor-pointer
        ${isExpanded ? 'bg-bb-bg-row' : 'hover:bg-bb-bg-hover'}
      `}
    >
      {/* Top line: headline + sentiment */}
      <div className="flex items-start gap-2">
        <span className="text-bb-white text-xs leading-snug flex-1">
          {article.headline}
        </span>
        <SentimentBadge sentiment={article.sentiment} />
      </div>

      {/* Meta line: source + time */}
      <div className="flex items-center gap-2 mt-0.5">
        <span className="text-bb-cyan text-2xs">{article.source}</span>
        <span className="text-bb-muted-2 text-2xs">{timeAgo(article.publishedAt)}</span>
        {article.category && (
          <span className="text-bb-muted text-2xs">{article.category}</span>
        )}
      </div>

      {/* Expanded summary */}
      {isExpanded && article.summary && (
        <div className="mt-1.5 pt-1.5 border-t border-bb-border/30">
          <p className="text-bb-muted text-2xs leading-relaxed whitespace-pre-wrap">
            {article.summary}
          </p>
          {article.url && (
            <a
              href={article.url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="inline-block mt-1 text-bb-blue text-2xs hover:underline"
            >
              Read full article &rarr;
            </a>
          )}
          {article.tickers.length > 0 && (
            <div className="flex gap-1 mt-1">
              {article.tickers.map((t) => (
                <span key={t} className="text-bb-amber text-2xs bg-bb-amber/10 px-1 py-0.5 rounded-sm">
                  {t}
                </span>
              ))}
            </div>
          )}
        </div>
      )}
    </button>
  );
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

export default function CompanyNewsScreen({ panelId, ticker }: FunctionScreenProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const { data: articles, isLoading, isError, error } = useCompanyNews(ticker);

  const sortedArticles = useMemo(() => {
    if (!articles) return [];
    return [...articles].sort(
      (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
    );
  }, [articles]);

  const handleToggle = (id: string) => {
    setExpandedId((prev) => (prev === id ? null : id));
  };

  // ─── No ticker ───
  if (!ticker) {
    return (
      <div className="flex items-center justify-center h-full bg-bb-bg" data-panel={panelId}>
        <div className="text-center">
          <div className="text-bb-amber text-sm font-bold mb-1">CN</div>
          <div className="text-bb-muted text-xs">Select a security to view company news.</div>
        </div>
      </div>
    );
  }

  // ─── Loading ───
  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full bg-bb-bg" data-panel={panelId}>
        <div className="text-bb-amber animate-pulse text-xs">Loading news for {ticker}...</div>
      </div>
    );
  }

  // ─── Error ───
  if (isError) {
    return (
      <div className="flex items-center justify-center h-full bg-bb-bg" data-panel={panelId}>
        <div className="text-bb-red text-xs">
          Error loading news: {error instanceof Error ? error.message : 'Unknown error'}
        </div>
      </div>
    );
  }

  // ─── Main render ───
  return (
    <div className="flex flex-col h-full bg-bb-bg overflow-hidden" data-panel={panelId}>
      {/* Header */}
      <div className="flex items-center gap-2 px-2 py-1 border-b border-bb-border bg-bb-bg-alt shrink-0">
        <span className="text-bb-amber font-bold text-sm">CN</span>
        <span className="text-bb-white text-xs">{ticker}</span>
        <span className="text-bb-muted text-2xs">Company News</span>
        <span className="text-bb-muted text-2xs ml-auto">
          {sortedArticles.length} article{sortedArticles.length !== 1 ? 's' : ''}
        </span>
      </div>

      {/* Article list */}
      <div className="flex-1 overflow-y-auto">
        {sortedArticles.length === 0 ? (
          <div className="flex items-center justify-center h-full">
            <div className="text-bb-muted text-xs">No news articles found for {ticker}.</div>
          </div>
        ) : (
          sortedArticles.map((article) => (
            <NewsRow
              key={article.id}
              article={article}
              isExpanded={expandedId === article.id}
              onToggle={() => handleToggle(article.id)}
            />
          ))
        )}
      </div>
    </div>
  );
}
