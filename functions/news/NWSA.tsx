'use client';

import { useMemo } from 'react';
import { useNews } from '@/market-data/hooks';
import { formatDate } from '@/shared/format';
import { COLORS } from '@/shared/constants';
import type { FunctionScreenProps } from '@/core/types';
import type { NewsArticle } from '@/shared/types';

// ---------------------------------------------------------------------------
// SVG Donut Chart — pure component, no dependencies
// ---------------------------------------------------------------------------

interface DonutSlice {
  label: string;
  value: number;
  color: string;
}

function DonutChart({ slices, size = 160 }: { slices: DonutSlice[]; size?: number }) {
  const total = slices.reduce((sum, s) => sum + s.value, 0);
  if (total === 0) {
    return (
      <svg width={size} height={size} viewBox="0 0 160 160">
        <circle cx="80" cy="80" r="60" fill="none" stroke={COLORS.MUTED_2} strokeWidth="24" />
        <text x="80" y="84" textAnchor="middle" fill={COLORS.MUTED} fontSize="14" fontFamily="monospace">
          No Data
        </text>
      </svg>
    );
  }

  const radius = 60;
  const cx = 80;
  const cy = 80;
  const strokeWidth = 24;

  // Build arc paths
  let cumulativeAngle = -90; // start at top
  const arcs = slices
    .filter((s) => s.value > 0)
    .map((slice) => {
      const angle = (slice.value / total) * 360;
      const startAngle = cumulativeAngle;
      const endAngle = cumulativeAngle + angle;
      cumulativeAngle = endAngle;

      const startRad = (startAngle * Math.PI) / 180;
      const endRad = (endAngle * Math.PI) / 180;
      const x1 = cx + radius * Math.cos(startRad);
      const y1 = cy + radius * Math.sin(startRad);
      const x2 = cx + radius * Math.cos(endRad);
      const y2 = cy + radius * Math.sin(endRad);
      const largeArc = angle > 180 ? 1 : 0;

      // For a single-segment full circle, render a circle instead of an arc
      if (angle >= 359.99) {
        return (
          <circle
            key={slice.label}
            cx={cx}
            cy={cy}
            r={radius}
            fill="none"
            stroke={slice.color}
            strokeWidth={strokeWidth}
          />
        );
      }

      return (
        <path
          key={slice.label}
          d={`M ${x1} ${y1} A ${radius} ${radius} 0 ${largeArc} 1 ${x2} ${y2}`}
          fill="none"
          stroke={slice.color}
          strokeWidth={strokeWidth}
          strokeLinecap="butt"
        />
      );
    });

  return (
    <svg width={size} height={size} viewBox="0 0 160 160">
      {arcs}
      {/* Center text: total count */}
      <text x="80" y="76" textAnchor="middle" fill={COLORS.WHITE} fontSize="22" fontFamily="monospace" fontWeight="bold">
        {total}
      </text>
      <text x="80" y="94" textAnchor="middle" fill={COLORS.MUTED} fontSize="10" fontFamily="monospace">
        articles
      </text>
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Sentiment badge
// ---------------------------------------------------------------------------

function SentimentBadge({ sentiment }: { sentiment: NewsArticle['sentiment'] }) {
  if (!sentiment) {
    return <span className="text-bb-muted-2 text-2xs">N/A</span>;
  }
  const styles: Record<string, string> = {
    bullish: 'bg-bb-green/20 text-bb-green',
    bearish: 'bg-bb-red/20 text-bb-red',
    neutral: 'bg-bb-muted-2/30 text-bb-muted',
  };
  return (
    <span className={`inline-block px-1.5 py-0.5 text-2xs uppercase font-semibold ${styles[sentiment]}`}>
      {sentiment}
    </span>
  );
}

// ---------------------------------------------------------------------------
// Sentiment score bar
// ---------------------------------------------------------------------------

function ScoreBar({ score }: { score: number | null }) {
  if (score == null) return <span className="text-bb-muted-2 text-2xs">{'\u2014'}</span>;

  // score is -1 to 1. Map to 0-100 for bar width
  const pct = ((score + 1) / 2) * 100;
  const color = score > 0.1 ? COLORS.GREEN : score < -0.1 ? COLORS.RED : COLORS.MUTED;

  return (
    <div className="flex items-center gap-1.5 w-full">
      <div className="flex-1 h-1.5 bg-bb-bg-row relative overflow-hidden">
        {/* Center line at 0 */}
        <div className="absolute left-1/2 top-0 h-full w-px bg-bb-muted-2" />
        {/* Score indicator */}
        <div
          className="absolute top-0 h-full"
          style={{
            left: score >= 0 ? '50%' : `${pct}%`,
            width: `${Math.abs(score) * 50}%`,
            backgroundColor: color,
          }}
        />
      </div>
      <span
        className="text-2xs font-mono w-10 text-right"
        style={{ color }}
      >
        {score > 0 ? '+' : ''}{score.toFixed(2)}
      </span>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Aggregation logic
// ---------------------------------------------------------------------------

interface SentimentStats {
  total: number;
  bullish: number;
  bearish: number;
  neutral: number;
  unknown: number;
  avgScore: number | null;
  avgScoreExcludeNull: number | null;
  maxBullish: NewsArticle | null;
  maxBearish: NewsArticle | null;
}

function aggregateSentiment(articles: NewsArticle[]): SentimentStats {
  let bullish = 0;
  let bearish = 0;
  let neutral = 0;
  let unknown = 0;
  let scoreSum = 0;
  let scoreCount = 0;
  let maxBullish: NewsArticle | null = null;
  let maxBearish: NewsArticle | null = null;
  let maxBullishScore = -Infinity;
  let maxBearishScore = Infinity;

  for (const article of articles) {
    switch (article.sentiment) {
      case 'bullish': bullish++; break;
      case 'bearish': bearish++; break;
      case 'neutral': neutral++; break;
      default: unknown++; break;
    }
    if (article.sentimentScore != null) {
      scoreSum += article.sentimentScore;
      scoreCount++;
      if (article.sentimentScore > maxBullishScore) {
        maxBullishScore = article.sentimentScore;
        maxBullish = article;
      }
      if (article.sentimentScore < maxBearishScore) {
        maxBearishScore = article.sentimentScore;
        maxBearish = article;
      }
    }
  }

  return {
    total: articles.length,
    bullish,
    bearish,
    neutral,
    unknown,
    avgScore: articles.length > 0 && scoreCount > 0 ? scoreSum / scoreCount : null,
    avgScoreExcludeNull: scoreCount > 0 ? scoreSum / scoreCount : null,
    maxBullish,
    maxBearish,
  };
}

// Sort by absolute sentiment score magnitude (strongest first)
function sortByScoreMagnitude(articles: NewsArticle[]): NewsArticle[] {
  return [...articles].sort((a, b) => {
    const absA = Math.abs(a.sentimentScore ?? 0);
    const absB = Math.abs(b.sentimentScore ?? 0);
    return absB - absA;
  });
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

export default function NewsSentimentAnalysisScreen({ panelId }: FunctionScreenProps) {
  const { data: articles, isLoading, isError, error } = useNews();

  const stats = useMemo(() => {
    if (!articles || articles.length === 0) return null;
    return aggregateSentiment(articles);
  }, [articles]);

  const sortedArticles = useMemo(() => {
    if (!articles) return [];
    return sortByScoreMagnitude(articles);
  }, [articles]);

  const donutSlices: DonutSlice[] = useMemo(() => {
    if (!stats) return [];
    return [
      { label: 'Bullish', value: stats.bullish, color: COLORS.GREEN },
      { label: 'Bearish', value: stats.bearish, color: COLORS.RED },
      { label: 'Neutral', value: stats.neutral, color: COLORS.MUTED },
    ];
  }, [stats]);

  // Loading
  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full bg-bb-bg" data-panel={panelId}>
        <div className="text-bb-amber animate-pulse text-xs">Loading news sentiment data...</div>
      </div>
    );
  }

  // Error
  if (isError) {
    return (
      <div className="flex items-center justify-center h-full bg-bb-bg" data-panel={panelId}>
        <div className="text-bb-red text-xs">
          Error: {error instanceof Error ? error.message : 'Failed to load news data'}
        </div>
      </div>
    );
  }

  // No data
  if (!articles || articles.length === 0 || !stats) {
    return (
      <div className="flex flex-col h-full bg-bb-bg" data-panel={panelId}>
        <div className="flex items-center gap-2 px-2 py-1 border-b border-bb-border bg-bb-bg-alt shrink-0">
          <span className="text-bb-amber font-bold text-sm">NWSA</span>
          <span className="text-bb-muted text-xs">News Sentiment Analysis</span>
        </div>
        <div className="flex items-center justify-center flex-1">
          <div className="text-bb-muted text-xs">No news articles available.</div>
        </div>
      </div>
    );
  }

  const avgColor = stats.avgScore != null
    ? stats.avgScore > 0.1 ? 'text-bb-green' : stats.avgScore < -0.1 ? 'text-bb-red' : 'text-bb-white'
    : 'text-bb-muted';

  return (
    <div className="flex flex-col h-full bg-bb-bg overflow-hidden" data-panel={panelId}>
      {/* Header */}
      <div className="flex items-center gap-2 px-2 py-1 border-b border-bb-border bg-bb-bg-alt shrink-0">
        <span className="text-bb-amber font-bold text-sm">NWSA</span>
        <span className="text-bb-muted text-xs">News Sentiment Analysis</span>
        <span className="text-bb-muted text-2xs ml-auto">{stats.total} articles</span>
      </div>

      {/* Top section: chart + stats */}
      <div className="flex items-start gap-4 px-3 py-3 border-b border-bb-border bg-bb-bg-alt shrink-0">
        {/* Donut chart */}
        <div className="shrink-0">
          <DonutChart slices={donutSlices} size={140} />
        </div>

        {/* Stats panel */}
        <div className="flex-1 min-w-0">
          {/* Sentiment breakdown */}
          <div className="text-bb-amber text-2xs font-semibold uppercase mb-1.5">Sentiment Breakdown</div>
          <div className="grid grid-cols-3 gap-2 mb-3">
            <div className="border border-bb-border px-2 py-1.5 bg-bb-bg">
              <div className="text-bb-green text-lg font-bold font-mono">{stats.bullish}</div>
              <div className="text-bb-green text-2xs uppercase">Bullish</div>
              <div className="text-bb-muted-2 text-2xs">
                {stats.total > 0 ? ((stats.bullish / stats.total) * 100).toFixed(0) : 0}%
              </div>
            </div>
            <div className="border border-bb-border px-2 py-1.5 bg-bb-bg">
              <div className="text-bb-red text-lg font-bold font-mono">{stats.bearish}</div>
              <div className="text-bb-red text-2xs uppercase">Bearish</div>
              <div className="text-bb-muted-2 text-2xs">
                {stats.total > 0 ? ((stats.bearish / stats.total) * 100).toFixed(0) : 0}%
              </div>
            </div>
            <div className="border border-bb-border px-2 py-1.5 bg-bb-bg">
              <div className="text-bb-muted text-lg font-bold font-mono">{stats.neutral}</div>
              <div className="text-bb-muted text-2xs uppercase">Neutral</div>
              <div className="text-bb-muted-2 text-2xs">
                {stats.total > 0 ? ((stats.neutral / stats.total) * 100).toFixed(0) : 0}%
              </div>
            </div>
          </div>

          {/* Summary stats */}
          <div className="text-bb-amber text-2xs font-semibold uppercase mb-1">Summary</div>
          <div className="grid grid-cols-2 gap-x-4 gap-y-0.5 text-xs">
            <div className="flex justify-between">
              <span className="text-bb-muted">Total Articles</span>
              <span className="text-bb-white font-mono">{stats.total}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-bb-muted">Avg Score</span>
              <span className={`font-mono ${avgColor}`}>
                {stats.avgScore != null
                  ? `${stats.avgScore > 0 ? '+' : ''}${stats.avgScore.toFixed(3)}`
                  : '\u2014'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-bb-muted">Unclassified</span>
              <span className="text-bb-muted-2 font-mono">{stats.unknown}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-bb-muted">Bull/Bear Ratio</span>
              <span className="text-bb-white font-mono">
                {stats.bearish > 0 ? (stats.bullish / stats.bearish).toFixed(2) : stats.bullish > 0 ? '\u221E' : '\u2014'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Article list header */}
      <div className="flex items-center px-2 py-1 border-b border-bb-border bg-bb-bg-alt shrink-0">
        <span className="text-bb-amber text-2xs font-semibold uppercase">
          Articles by Sentiment Strength
        </span>
      </div>

      {/* Article list - scrollable */}
      <div className="flex-1 overflow-y-auto">
        {sortedArticles.map((article) => (
          <div
            key={article.id}
            className="flex items-start gap-2 px-2 py-1.5 border-b border-bb-border/30 hover:bg-bb-bg-hover transition-colors"
          >
            {/* Sentiment badge + score */}
            <div className="shrink-0 w-16 pt-0.5">
              <SentimentBadge sentiment={article.sentiment} />
            </div>

            {/* Article content */}
            <div className="flex-1 min-w-0">
              <div className="text-bb-white text-xs leading-tight truncate" title={article.headline}>
                {article.headline}
              </div>
              <div className="flex items-center gap-2 mt-0.5">
                <span className="text-bb-muted-2 text-2xs">{article.source}</span>
                <span className="text-bb-muted-2 text-2xs">{formatDate(article.publishedAt, 'short')}</span>
                {article.tickers.length > 0 && (
                  <span className="text-bb-cyan text-2xs">
                    {article.tickers.slice(0, 3).join(', ')}
                    {article.tickers.length > 3 ? ` +${article.tickers.length - 3}` : ''}
                  </span>
                )}
              </div>
            </div>

            {/* Score bar */}
            <div className="shrink-0 w-28 pt-0.5">
              <ScoreBar score={article.sentimentScore} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
