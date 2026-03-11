'use client';

import { useState } from 'react';
import type { FunctionScreenProps } from '@/core/types';
import { useNews } from '@/market-data/hooks';
import type { NewsArticle } from '@/shared/types';

// ---------------------------------------------------------------------------
// Category tabs — static list per task spec
// ---------------------------------------------------------------------------

const CATEGORIES = [
  { key: null, label: 'All' },
  { key: 'Markets', label: 'Markets' },
  { key: 'Economy', label: 'Economy' },
  { key: 'Tech', label: 'Tech' },
  { key: 'Crypto', label: 'Crypto' },
  { key: 'Commodities', label: 'Commodities' },
] as const;

// ---------------------------------------------------------------------------
// Relative time formatter
// ---------------------------------------------------------------------------

function formatRelativeTime(publishedAt: string): string {
  const now = Date.now();
  const published = new Date(publishedAt).getTime();
  if (isNaN(published)) return '';

  const diffMs = now - published;
  const diffSec = Math.floor(diffMs / 1000);
  const diffMin = Math.floor(diffSec / 60);
  const diffHr = Math.floor(diffMin / 60);
  const diffDay = Math.floor(diffHr / 24);

  if (diffSec < 60) return 'just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  if (diffHr < 24) return `${diffHr}h ago`;
  if (diffDay < 7) return `${diffDay}d ago`;
  return new Date(publishedAt).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

// ---------------------------------------------------------------------------
// Sentiment badge
// ---------------------------------------------------------------------------

function SentimentBadge({ sentiment }: { sentiment: NewsArticle['sentiment'] }) {
  if (!sentiment) return null;

  const config = {
    bullish: { label: 'Bullish', className: 'bg-bb-green/20 text-bb-green' },
    bearish: { label: 'Bearish', className: 'bg-bb-red/20 text-bb-red' },
    neutral: { label: 'Neutral', className: 'bg-bb-muted/20 text-bb-muted' },
  } as const;

  const { label, className } = config[sentiment];

  return (
    <span className={`px-1.5 py-0.5 text-2xs font-mono ${className}`}>
      {label}
    </span>
  );
}

// ---------------------------------------------------------------------------
// Single article row — headline, source, time, sentiment, expandable summary
// ---------------------------------------------------------------------------

function ArticleRow({
  article,
  isExpanded,
  onToggle,
}: {
  article: NewsArticle;
  isExpanded: boolean;
  onToggle: () => void;
}) {
  return (
    <div className="px-2 py-2 border-b border-bb-border">
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <button
            onClick={onToggle}
            className="text-sm text-bb-white hover:text-bb-blue cursor-pointer text-left font-mono leading-snug w-full"
          >
            {article.headline}
          </button>

          <div className="flex items-center gap-2 mt-1">
            <span className="text-2xs text-bb-muted font-mono">
              {article.source}
            </span>
            <span className="text-2xs text-bb-muted-2">
              {formatRelativeTime(article.publishedAt)}
            </span>
            <SentimentBadge sentiment={article.sentiment} />
          </div>
        </div>
      </div>

      {isExpanded && (
        <div className="mt-2">
          <p className="text-xs text-bb-muted font-mono leading-relaxed">
            {article.summary}
          </p>

          {article.tickers.length > 0 && (
            <div className="flex items-center gap-1 mt-2">
              <span className="text-2xs text-bb-muted-2">Related:</span>
              {article.tickers.map((t) => (
                <span
                  key={t}
                  className="text-2xs text-bb-blue font-mono px-1 py-0.5 bg-bb-blue/10"
                >
                  {t}
                </span>
              ))}
            </div>
          )}

          {article.url && (
            <a
              href={article.url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-2xs text-bb-blue hover:text-bb-white mt-1 inline-block font-mono"
            >
              Read full article
            </a>
          )}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// N — News Search screen
// ---------------------------------------------------------------------------

export default function N({ panelId }: FunctionScreenProps) {
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const { data: articles, isLoading, error } = useNews(
    selectedCategory ? { category: selectedCategory } : {}
  );

  const toggleExpand = (id: string) => {
    setExpandedId((prev) => (prev === id ? null : id));
  };

  return (
    <div className="flex flex-col h-full bg-bb-bg" data-panel={panelId}>
      {/* Header with category tabs */}
      <div className="flex items-center justify-between px-2 py-1 border-b border-bb-border shrink-0">
        <div className="flex items-center gap-2">
          <span className="text-bb-amber text-sm font-mono font-bold">N</span>
          <span className="text-bb-muted text-xs font-mono">News Search</span>
          {articles && (
            <span className="text-2xs text-bb-muted font-mono">
              {articles.length} articles
            </span>
          )}
        </div>
      </div>

      {/* Category filter tabs */}
      <div className="flex items-center gap-0 px-2 border-b border-bb-border shrink-0 overflow-x-auto">
        {CATEGORIES.map((cat) => {
          const isActive = selectedCategory === cat.key;
          return (
            <button
              key={cat.label}
              onClick={() => setSelectedCategory(cat.key)}
              className={`px-3 py-1.5 text-2xs font-mono whitespace-nowrap border-b-2 transition-colors ${
                isActive
                  ? 'text-bb-amber border-bb-amber'
                  : 'text-bb-muted border-transparent hover:text-bb-white hover:bg-bb-bg-hover'
              }`}
            >
              {cat.label}
            </button>
          );
        })}
      </div>

      {/* Content area */}
      <div className="flex-1 overflow-y-auto min-h-0">
        {isLoading && (
          <div className="flex items-center justify-center h-32">
            <span className="text-bb-amber text-xs font-mono animate-pulse">
              Loading news...
            </span>
          </div>
        )}

        {error && (
          <div className="flex items-center justify-center h-32">
            <span className="text-bb-red text-xs font-mono">
              Error loading news: {error instanceof Error ? error.message : 'Unknown error'}
            </span>
          </div>
        )}

        {!isLoading && !error && articles && articles.length === 0 && (
          <div className="flex items-center justify-center h-32">
            <span className="text-bb-muted text-xs font-mono">
              No articles found{selectedCategory ? ` for "${selectedCategory}"` : ''}.
            </span>
          </div>
        )}

        {articles &&
          articles.map((article) => (
            <ArticleRow
              key={article.id}
              article={article}
              isExpanded={expandedId === article.id}
              onToggle={() => toggleExpand(article.id)}
            />
          ))}
      </div>
    </div>
  );
}
