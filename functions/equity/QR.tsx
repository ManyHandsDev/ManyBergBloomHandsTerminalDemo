'use client';

import { useMemo } from 'react';
import type { FunctionScreenProps } from '@/core/types';
import { useQuote, useHistorical } from '@/market-data/hooks';
import {
  formatCurrency,
  formatCompact,
  formatNumber,
  formatVolume,
  formatTime,
} from '@/shared/format';
import type { HistoricalBar } from '@/shared/types';

// ---------------------------------------------------------------------------
// Local formatting helpers
// ---------------------------------------------------------------------------

function fmtPrice(v: number | null | undefined): string {
  if (v == null || isNaN(v)) return '\u2014';
  return v.toFixed(2);
}

function changeColor(v: number): string {
  return v > 0 ? 'text-bb-green' : v < 0 ? 'text-bb-red' : 'text-bb-white';
}

function fmtSignedPrice(v: number): string {
  const sign = v > 0 ? '+' : '';
  return `${sign}${v.toFixed(2)}`;
}

function fmtSignedPct(v: number): string {
  const sign = v > 0 ? '+' : '';
  return `${sign}${v.toFixed(2)}%`;
}

// ---------------------------------------------------------------------------
// SVG Sparkline — pure SVG polyline from close prices
// ---------------------------------------------------------------------------

function IntradaySparkline({
  bars,
  previousClose,
  width = 320,
  height = 120,
}: {
  bars: HistoricalBar[];
  previousClose: number;
  width?: number;
  height?: number;
}) {
  const { points, minY, maxY, isPositive } = useMemo(() => {
    if (bars.length === 0) return { points: '', minY: 0, maxY: 0, isPositive: true };

    const closes = bars.map((b) => b.close);
    const min = Math.min(...closes, previousClose);
    const max = Math.max(...closes, previousClose);
    const range = max - min || 1;
    const padding = 2;
    const chartH = height - padding * 2;
    const chartW = width - padding * 2;

    const pts = bars.map((b, i) => {
      const x = padding + (i / Math.max(bars.length - 1, 1)) * chartW;
      const y = padding + chartH - ((b.close - min) / range) * chartH;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    });

    const lastClose = closes[closes.length - 1] ?? previousClose;
    return {
      points: pts.join(' '),
      minY: min,
      maxY: max,
      isPositive: lastClose >= previousClose,
    };
  }, [bars, previousClose, width, height]);

  if (bars.length < 2) {
    return (
      <div
        className="flex items-center justify-center text-bb-muted text-2xs"
        style={{ width, height }}
      >
        No intraday data
      </div>
    );
  }

  // Previous close reference line Y position
  const range = maxY - minY || 1;
  const padding = 2;
  const chartH = height - padding * 2;
  const refY = padding + chartH - ((previousClose - minY) / range) * chartH;

  const strokeColor = isPositive ? '#00FF00' : '#FF0000';
  const fillColor = isPositive ? 'rgba(0,255,0,0.08)' : 'rgba(255,0,0,0.08)';

  // Build fill polygon: line path + close along bottom
  const firstX = padding;
  const lastX = padding + (width - padding * 2);
  const fillPoints = `${firstX},${refY} ${points} ${lastX},${refY}`;

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className="block"
    >
      {/* Fill area between line and previous close */}
      <polygon points={fillPoints} fill={fillColor} />

      {/* Previous close reference line */}
      <line
        x1={padding}
        y1={refY}
        x2={width - padding}
        y2={refY}
        stroke="#555555"
        strokeWidth="0.5"
        strokeDasharray="3,2"
      />

      {/* Price line */}
      <polyline
        points={points}
        fill="none"
        stroke={strokeColor}
        strokeWidth="1.5"
        strokeLinejoin="round"
        strokeLinecap="round"
      />

      {/* Labels */}
      <text x={width - padding} y={refY - 3} textAnchor="end" fill="#555555" fontSize="8" fontFamily="monospace">
        Prev {fmtPrice(previousClose)}
      </text>
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Stat cell for the key stats grid
// ---------------------------------------------------------------------------

function StatCell({ label, value, cls }: { label: string; value: string; cls?: string }) {
  return (
    <div className="px-2 py-1 border-b border-bb-border/30">
      <div className="text-bb-muted text-2xs uppercase">{label}</div>
      <div className={`text-xs font-mono ${cls ?? 'text-bb-white'}`}>{value}</div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// OHLC row
// ---------------------------------------------------------------------------

function OHLCRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between py-px">
      <span className="text-bb-muted">{label}</span>
      <span className="text-bb-white font-mono">{value}</span>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main Component
// ---------------------------------------------------------------------------

export default function QR({ panelId, ticker, yellowKey }: FunctionScreenProps) {
  const { data: quote, isLoading: quoteLoading, error: quoteError } = useQuote(ticker);
  const { data: bars, isLoading: barsLoading } = useHistorical(ticker, '1D', '5min');

  // ─── No ticker ───
  if (!ticker) {
    return (
      <div className="flex items-center justify-center h-full bg-bb-bg" data-panel={panelId}>
        <div className="text-center">
          <div className="text-bb-amber text-sm font-bold mb-1">QR</div>
          <div className="text-bb-muted text-xs font-mono">
            No security loaded. Type a ticker in the command bar.
          </div>
        </div>
      </div>
    );
  }

  // ─── Loading ───
  if (quoteLoading) {
    return (
      <div className="flex items-center justify-center h-full bg-bb-bg" data-panel={panelId}>
        <div className="text-bb-amber animate-pulse text-xs font-mono">Loading quote for {ticker}...</div>
      </div>
    );
  }

  // ─── Error ───
  if (quoteError) {
    return (
      <div className="flex items-center justify-center h-full bg-bb-bg" data-panel={panelId}>
        <div className="text-bb-red text-xs font-mono">
          Error: {quoteError instanceof Error ? quoteError.message : 'Unknown error'}
        </div>
      </div>
    );
  }

  // ─── No data ───
  if (!quote) {
    return (
      <div className="flex items-center justify-center h-full bg-bb-bg" data-panel={panelId}>
        <div className="text-bb-muted text-xs font-mono">No data available for {ticker}</div>
      </div>
    );
  }

  const chgColor = changeColor(quote.change);
  const intradayBars = bars ?? [];

  return (
    <div className="flex flex-col h-full bg-bb-bg overflow-hidden font-mono" data-panel={panelId}>
      {/* Header */}
      <div className="flex items-center gap-2 px-2 py-1 border-b border-bb-border bg-bb-bg-alt shrink-0">
        <span className="text-bb-amber font-bold text-sm">QR</span>
        <span className="text-bb-amber text-sm font-bold">{quote.ticker}</span>
        <span className="text-bb-muted text-2xs truncate">{quote.name}</span>
        <span className="text-bb-muted-2 text-2xs ml-auto">{yellowKey}</span>
      </div>

      {/* Main content: left quote data + right chart */}
      <div className="flex flex-1 overflow-hidden">
        {/* Left panel: Price, Change, OHLC, Volume */}
        <div className="w-[45%] min-w-[180px] p-2 border-r border-bb-border overflow-y-auto">
          {/* Current price — large */}
          <div className="mb-2">
            <div className={`text-2xl font-bold tabular-nums ${chgColor}`}>
              {fmtPrice(quote.price)}
            </div>
            <div className="flex items-center gap-2 mt-0.5">
              <span className={`text-xs font-bold ${chgColor}`}>
                {fmtSignedPrice(quote.change)}
              </span>
              <span className={`text-xs ${chgColor}`}>
                ({fmtSignedPct(quote.changePercent)})
              </span>
            </div>
          </div>

          {/* OHLC section */}
          <div className="text-2xs border-t border-bb-border pt-1 space-y-0">
            <OHLCRow label="Open" value={fmtPrice(quote.open)} />
            <OHLCRow label="High" value={fmtPrice(quote.high)} />
            <OHLCRow label="Low" value={fmtPrice(quote.low)} />
            <OHLCRow label="Prev Close" value={fmtPrice(quote.previousClose)} />
          </div>

          {/* Volume */}
          <div className="text-2xs border-t border-bb-border pt-1 mt-1 space-y-0">
            <OHLCRow label="Volume" value={formatVolume(quote.volume)} />
            <OHLCRow label="Avg Volume" value={formatVolume(quote.avgVolume)} />
            <OHLCRow
              label="Vol Ratio"
              value={
                quote.avgVolume > 0
                  ? formatNumber(quote.volume / quote.avgVolume, 2) + 'x'
                  : '\u2014'
              }
            />
          </div>

          {/* Timestamp */}
          <div className="text-2xs text-bb-muted-2 border-t border-bb-border pt-1 mt-1">
            As of {formatTime(quote.timestamp)}
          </div>
        </div>

        {/* Right panel: Intraday sparkline */}
        <div className="flex-1 p-2 flex flex-col items-center justify-center overflow-hidden">
          <div className="text-bb-amber text-2xs uppercase mb-1">Intraday</div>
          {barsLoading ? (
            <div className="text-bb-muted text-2xs animate-pulse">Loading chart...</div>
          ) : (
            <IntradaySparkline
              bars={intradayBars}
              previousClose={quote.previousClose}
              width={300}
              height={130}
            />
          )}
        </div>
      </div>

      {/* Bottom section: Key stats grid */}
      <div className="border-t border-bb-border bg-bb-bg-alt shrink-0">
        <div className="grid grid-cols-4">
          <StatCell
            label="Market Cap"
            value={quote.marketCap != null ? formatCompact(quote.marketCap) : '\u2014'}
          />
          <StatCell
            label="P/E Ratio"
            value={quote.peRatio != null ? formatNumber(quote.peRatio, 2) : '\u2014'}
          />
          <StatCell
            label="52w High"
            value={fmtPrice(quote.week52High)}
            cls={quote.price >= quote.week52High ? 'text-bb-green' : 'text-bb-white'}
          />
          <StatCell
            label="52w Low"
            value={fmtPrice(quote.week52Low)}
            cls={quote.price <= quote.week52Low ? 'text-bb-red' : 'text-bb-white'}
          />
        </div>
      </div>
    </div>
  );
}
