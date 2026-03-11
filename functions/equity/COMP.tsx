'use client';

import { useState, useMemo, useCallback, useRef, useEffect } from 'react';
import { useHistorical } from '@/market-data/hooks';
import type { FunctionScreenProps } from '@/core/types';
import type { HistoricalBar } from '@/shared/types';

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const PERIODS = ['1W', '1M', '3M', '6M', '1Y', '3Y', '5Y'] as const;
type Period = (typeof PERIODS)[number];

const LINE_COLORS = ['#00FF00', '#4488FF', '#FF8C00', '#00DDDD'] as const;

const CHART_PADDING = { top: 20, right: 60, bottom: 30, left: 50 };

// ---------------------------------------------------------------------------
// Normalize bars to rebased % change (first bar = 100)
// ---------------------------------------------------------------------------

interface NormalizedPoint {
  time: number;
  value: number; // rebased value where first = 100
}

function normalizeBars(bars: HistoricalBar[]): NormalizedPoint[] {
  if (bars.length === 0) return [];
  const basePrice = bars[0].close;
  if (basePrice === 0) return [];
  return bars.map((bar) => ({
    time: bar.time,
    value: (bar.close / basePrice) * 100,
  }));
}

// ---------------------------------------------------------------------------
// Format date for axis label
// ---------------------------------------------------------------------------

function formatAxisDate(unixSec: number): string {
  const d = new Date(unixSec * 1000);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${months[d.getMonth()]} ${d.getDate().toString().padStart(2, '0')}`;
}

function formatAxisDateShort(unixSec: number): string {
  const d = new Date(unixSec * 1000);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${months[d.getMonth()]} '${String(d.getFullYear()).slice(-2)}`;
}

// ---------------------------------------------------------------------------
// Individual ticker data fetcher hook wrapper (allows calling in a list)
// ---------------------------------------------------------------------------

function useTickerData(ticker: string | null, period: Period) {
  return useHistorical(ticker, period, 'daily');
}

// ---------------------------------------------------------------------------
// Multi-ticker data fetcher: up to 4 tickers
// ---------------------------------------------------------------------------

function useMultiTickerData(tickers: (string | null)[], period: Period) {
  const d0 = useTickerData(tickers[0] ?? null, period);
  const d1 = useTickerData(tickers[1] ?? null, period);
  const d2 = useTickerData(tickers[2] ?? null, period);
  const d3 = useTickerData(tickers[3] ?? null, period);
  return [d0, d1, d2, d3] as const;
}

// ---------------------------------------------------------------------------
// SVG Chart component
// ---------------------------------------------------------------------------

interface ChartSeries {
  ticker: string;
  points: NormalizedPoint[];
  color: string;
}

interface ComparisonChartProps {
  series: ChartSeries[];
  period: Period;
}

function ComparisonChart({ series, period }: ComparisonChartProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [dimensions, setDimensions] = useState({ width: 600, height: 350 });
  const [crosshairX, setCrosshairX] = useState<number | null>(null);

  // Resize observer
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        if (width > 0 && height > 0) {
          setDimensions({ width: Math.floor(width), height: Math.floor(height) });
        }
      }
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  const { width, height } = dimensions;
  const plotWidth = width - CHART_PADDING.left - CHART_PADDING.right;
  const plotHeight = height - CHART_PADDING.top - CHART_PADDING.bottom;

  // Compute unified time range and value range
  const { allTimes, minVal, maxVal } = useMemo(() => {
    const timeSet = new Set<number>();
    let min = Infinity;
    let max = -Infinity;

    for (const s of series) {
      for (const p of s.points) {
        timeSet.add(p.time);
        if (p.value < min) min = p.value;
        if (p.value > max) max = p.value;
      }
    }

    const sorted = Array.from(timeSet).sort((a, b) => a - b);
    // Add some padding to the value range
    const range = max - min || 1;
    return {
      allTimes: sorted,
      minVal: min - range * 0.05,
      maxVal: max + range * 0.05,
    };
  }, [series]);

  if (allTimes.length === 0 || plotWidth <= 0 || plotHeight <= 0) {
    return (
      <div ref={containerRef} className="w-full h-full flex items-center justify-center">
        <div className="text-bb-muted text-xs">No chart data available.</div>
      </div>
    );
  }

  const timeMin = allTimes[0];
  const timeMax = allTimes[allTimes.length - 1];
  const timeRange = timeMax - timeMin || 1;
  const valRange = maxVal - minVal || 1;

  // Scale helpers
  const scaleX = (t: number) => CHART_PADDING.left + ((t - timeMin) / timeRange) * plotWidth;
  const scaleY = (v: number) => CHART_PADDING.top + (1 - (v - minVal) / valRange) * plotHeight;

  // Build SVG paths for each series
  const paths = series.map((s) => {
    if (s.points.length === 0) return '';
    const parts: string[] = [];
    s.points.forEach((p, i) => {
      const x = scaleX(p.time);
      const y = scaleY(p.value);
      parts.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`);
    });
    return parts.join(' ');
  });

  // Y-axis tick marks (5-7 ticks)
  const yTicks: number[] = [];
  const yStep = valRange / 6;
  for (let v = Math.ceil(minVal / yStep) * yStep; v <= maxVal; v += yStep) {
    yTicks.push(v);
  }

  // X-axis date labels (~5-8 labels spaced evenly)
  const labelCount = Math.min(7, allTimes.length);
  const xLabels: { time: number; x: number }[] = [];
  if (allTimes.length > 1) {
    const step = Math.max(1, Math.floor(allTimes.length / labelCount));
    for (let i = 0; i < allTimes.length; i += step) {
      xLabels.push({ time: allTimes[i], x: scaleX(allTimes[i]) });
    }
  }

  const useLongFormat = period === '1W' || period === '1M' || period === '3M';

  // Crosshair: find nearest time index
  const crosshairInfo = useMemo(() => {
    if (crosshairX == null || allTimes.length === 0) return null;
    const chartX = crosshairX - CHART_PADDING.left;
    if (chartX < 0 || chartX > plotWidth) return null;
    const t = timeMin + (chartX / plotWidth) * timeRange;
    // Find nearest time
    let bestIdx = 0;
    let bestDist = Infinity;
    for (let i = 0; i < allTimes.length; i++) {
      const dist = Math.abs(allTimes[i] - t);
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = i;
      }
    }
    const nearestTime = allTimes[bestIdx];
    const x = scaleX(nearestTime);

    // Get values for each series at this time
    const values = series.map((s) => {
      const pt = s.points.find((p) => p.time === nearestTime);
      return pt ? pt.value : null;
    });

    return { x, time: nearestTime, values };
  }, [crosshairX, allTimes, series, plotWidth, timeMin, timeRange, scaleX]);

  const handleMouseMove = useCallback((e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    setCrosshairX(e.clientX - rect.left);
  }, []);

  const handleMouseLeave = useCallback(() => {
    setCrosshairX(null);
  }, []);

  return (
    <div ref={containerRef} className="w-full h-full">
      <svg
        width={width}
        height={height}
        className="block"
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
      >
        {/* Grid lines */}
        {yTicks.map((v, i) => {
          const y = scaleY(v);
          return (
            <g key={`ytick-${i}`}>
              <line
                x1={CHART_PADDING.left}
                y1={y}
                x2={width - CHART_PADDING.right}
                y2={y}
                stroke="#333333"
                strokeWidth={0.5}
                strokeDasharray="2,3"
              />
              <text
                x={width - CHART_PADDING.right + 4}
                y={y + 3}
                fill="#888888"
                fontSize={9}
                fontFamily="monospace"
              >
                {v.toFixed(1)}
              </text>
            </g>
          );
        })}

        {/* 100 baseline (zero-change line) */}
        {minVal <= 100 && maxVal >= 100 && (
          <line
            x1={CHART_PADDING.left}
            y1={scaleY(100)}
            x2={width - CHART_PADDING.right}
            y2={scaleY(100)}
            stroke="#555555"
            strokeWidth={1}
            strokeDasharray="4,3"
          />
        )}

        {/* X-axis labels */}
        {xLabels.map((label, i) => (
          <text
            key={`xlabel-${i}`}
            x={label.x}
            y={height - 5}
            fill="#888888"
            fontSize={9}
            fontFamily="monospace"
            textAnchor="middle"
          >
            {useLongFormat ? formatAxisDate(label.time) : formatAxisDateShort(label.time)}
          </text>
        ))}

        {/* Data lines */}
        {paths.map((d, i) => (
          d && (
            <path
              key={`line-${i}`}
              d={d}
              fill="none"
              stroke={series[i].color}
              strokeWidth={1.5}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          )
        ))}

        {/* Crosshair */}
        {crosshairInfo && (
          <>
            <line
              x1={crosshairInfo.x}
              y1={CHART_PADDING.top}
              x2={crosshairInfo.x}
              y2={height - CHART_PADDING.bottom}
              stroke="#555555"
              strokeWidth={0.5}
              strokeDasharray="3,2"
            />
            {crosshairInfo.values.map((val, i) => {
              if (val == null) return null;
              const cy = scaleY(val);
              return (
                <circle
                  key={`dot-${i}`}
                  cx={crosshairInfo.x}
                  cy={cy}
                  r={3}
                  fill={series[i].color}
                  stroke="#000000"
                  strokeWidth={1}
                />
              );
            })}
          </>
        )}

        {/* Plot border */}
        <rect
          x={CHART_PADDING.left}
          y={CHART_PADDING.top}
          width={plotWidth}
          height={plotHeight}
          fill="none"
          stroke="#333333"
          strokeWidth={0.5}
        />
      </svg>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main COMP Screen
// ---------------------------------------------------------------------------

export default function COMP({ panelId, ticker, yellowKey }: FunctionScreenProps) {
  const [period, setPeriod] = useState<Period>('1Y');
  const [compTickers, setCompTickers] = useState<string[]>([]);
  const [inputValue, setInputValue] = useState('');

  // Build the full ticker list: main ticker + up to 3 comparison tickers
  const allTickers = useMemo(() => {
    const list: (string | null)[] = [ticker];
    for (let i = 0; i < 3; i++) {
      list.push(compTickers[i] ?? null);
    }
    return list;
  }, [ticker, compTickers]);

  // Fetch data for all tickers (up to 4)
  const results = useMultiTickerData(allTickers, period);

  // Build chart series from successful fetches
  const chartSeries = useMemo(() => {
    const out: ChartSeries[] = [];
    for (let i = 0; i < allTickers.length; i++) {
      const t = allTickers[i];
      const result = results[i];
      if (!t || !result.data || result.data.length === 0) continue;
      out.push({
        ticker: t,
        points: normalizeBars(result.data),
        color: LINE_COLORS[i % LINE_COLORS.length],
      });
    }
    return out;
  }, [allTickers, results]);

  // Last values for legend
  const lastValues = useMemo(() => {
    return chartSeries.map((s) => {
      const last = s.points[s.points.length - 1];
      return last ? last.value - 100 : null; // percentage change from start
    });
  }, [chartSeries]);

  // Any loading?
  const isAnyLoading = results.some((r, i) => allTickers[i] && r.isLoading);
  const mainError = results[0].error;

  // Add comparison ticker
  const handleAddTicker = useCallback(() => {
    const val = inputValue.trim().toUpperCase();
    if (!val) return;
    if (val === ticker?.toUpperCase()) return;
    if (compTickers.includes(val)) return;
    if (compTickers.length >= 3) return;
    setCompTickers((prev) => [...prev, val]);
    setInputValue('');
  }, [inputValue, ticker, compTickers]);

  const handleRemoveTicker = useCallback((t: string) => {
    setCompTickers((prev) => prev.filter((x) => x !== t));
  }, []);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        handleAddTicker();
      }
    },
    [handleAddTicker]
  );

  // ─── No ticker loaded ───
  if (!ticker) {
    return (
      <div className="flex items-center justify-center h-full bg-bb-bg" data-panel={panelId}>
        <div className="text-center">
          <div className="text-bb-amber text-sm font-bold mb-1">COMP</div>
          <div className="text-bb-muted text-xs">No security loaded. Enter a ticker in the command bar.</div>
        </div>
      </div>
    );
  }

  // ─── Error state ───
  if (mainError && !results[0].data) {
    return (
      <div className="flex items-center justify-center h-full bg-bb-bg" data-panel={panelId}>
        <div className="text-bb-red text-xs">
          Error: {mainError instanceof Error ? mainError.message : 'Failed to load data'}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-bb-bg overflow-hidden" data-panel={panelId}>
      {/* Header */}
      <div className="flex items-center gap-2 px-2 py-1 border-b border-bb-border bg-bb-bg-alt shrink-0">
        <span className="text-bb-amber font-bold text-sm">COMP</span>
        <span className="text-bb-white text-xs">{ticker}</span>
        <span className="text-bb-muted text-2xs">{yellowKey}</span>
        <span className="text-bb-muted text-2xs ml-auto">Comparison Chart</span>
      </div>

      {/* Controls bar: period selector + add ticker input */}
      <div className="flex items-center gap-2 px-2 py-1 border-b border-bb-border bg-bb-bg-alt shrink-0 flex-wrap">
        {/* Period buttons */}
        <div className="flex gap-0.5">
          {PERIODS.map((p) => {
            const isActive = p === period;
            return (
              <button
                key={p}
                onClick={() => setPeriod(p)}
                className={`
                  px-2 py-0.5 text-2xs font-mono
                  border transition-colors
                  ${
                    isActive
                      ? 'text-bb-amber border-bb-amber bg-bb-bg-row'
                      : 'text-bb-muted border-bb-border hover:text-bb-white hover:border-bb-muted'
                  }
                `}
              >
                {p}
              </button>
            );
          })}
        </div>

        {/* Add ticker input */}
        <div className="flex items-center gap-1 ml-2">
          <input
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={compTickers.length >= 3 ? 'Max 3 added' : 'Add ticker...'}
            disabled={compTickers.length >= 3}
            maxLength={10}
            className="bg-bb-bg border border-bb-border text-bb-white text-2xs px-1.5 py-0.5 font-mono w-[90px] placeholder:text-bb-muted-2 focus:outline-none focus:border-bb-amber disabled:opacity-40"
          />
          <button
            onClick={handleAddTicker}
            disabled={!inputValue.trim() || compTickers.length >= 3}
            className="px-1.5 py-0.5 text-2xs font-semibold bg-bb-amber text-bb-bg hover:bg-bb-yellow disabled:opacity-40 transition-colors"
          >
            +
          </button>
        </div>

        {/* Loading indicator */}
        {isAnyLoading && (
          <span className="text-bb-amber text-2xs animate-pulse ml-1">Loading...</span>
        )}
      </div>

      {/* Legend bar */}
      <div className="flex items-center gap-3 px-2 py-1 border-b border-bb-border bg-bb-bg-alt shrink-0 flex-wrap min-h-[22px]">
        {/* Main ticker — cannot be removed */}
        {chartSeries.length > 0 && (
          <div className="flex items-center gap-1">
            <span
              className="inline-block w-3 h-[2px]"
              style={{ backgroundColor: LINE_COLORS[0] }}
            />
            <span className="text-2xs font-mono font-semibold" style={{ color: LINE_COLORS[0] }}>
              {ticker}
            </span>
            {lastValues[0] != null && (
              <span
                className={`text-2xs font-mono ${lastValues[0] >= 0 ? 'text-bb-green' : 'text-bb-red'}`}
              >
                {lastValues[0] >= 0 ? '+' : ''}{lastValues[0].toFixed(2)}%
              </span>
            )}
          </div>
        )}

        {/* Comparison tickers — removable */}
        {compTickers.map((ct, i) => {
          const seriesIdx = chartSeries.findIndex((s) => s.ticker === ct);
          const color = seriesIdx >= 0 ? chartSeries[seriesIdx].color : LINE_COLORS[(i + 1) % LINE_COLORS.length];
          const lastVal = seriesIdx >= 0 ? lastValues[seriesIdx] : null;
          const queryResult = results[i + 1];
          const isLoadingThis = queryResult?.isLoading;
          const hasError = queryResult?.error && !queryResult?.data;

          return (
            <div key={ct} className="flex items-center gap-1">
              <span className="inline-block w-3 h-[2px]" style={{ backgroundColor: color }} />
              <span className="text-2xs font-mono font-semibold" style={{ color }}>
                {ct}
              </span>
              {isLoadingThis && <span className="text-bb-muted text-2xs animate-pulse">...</span>}
              {hasError && <span className="text-bb-red text-2xs">err</span>}
              {lastVal != null && (
                <span
                  className={`text-2xs font-mono ${lastVal >= 0 ? 'text-bb-green' : 'text-bb-red'}`}
                >
                  {lastVal >= 0 ? '+' : ''}{lastVal.toFixed(2)}%
                </span>
              )}
              <button
                onClick={() => handleRemoveTicker(ct)}
                className="text-bb-muted hover:text-bb-red text-2xs ml-0.5 leading-none"
                title={`Remove ${ct}`}
              >
                {'\u00D7'}
              </button>
            </div>
          );
        })}
      </div>

      {/* Chart area */}
      <div className="flex-1 overflow-hidden">
        {results[0].isLoading && !results[0].data ? (
          <div className="flex items-center justify-center h-full">
            <div className="text-bb-amber animate-pulse text-xs">Loading {ticker} data...</div>
          </div>
        ) : chartSeries.length === 0 ? (
          <div className="flex items-center justify-center h-full">
            <div className="text-bb-muted text-xs">No data available for {ticker}.</div>
          </div>
        ) : (
          <ComparisonChart series={chartSeries} period={period} />
        )}
      </div>

      {/* Crosshair tooltip: rendered as overlay based on chart state */}
    </div>
  );
}
