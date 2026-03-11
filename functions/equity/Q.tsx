'use client';

import type { FunctionScreenProps } from '@/core/types';
import { useQuote } from '@/market-data/hooks';
import {
  formatNumber,
  formatCompact,
  formatVolume,
  formatTime,
} from '@/shared/format';

function fmtPrice(v: number | null | undefined): string {
  if (v == null || isNaN(v)) return '—';
  return v.toFixed(2);
}

function fmtChange(v: number): { text: string; cls: string } {
  const sign = v > 0 ? '+' : '';
  return {
    text: `${sign}${v.toFixed(2)}`,
    cls: v > 0 ? 'text-bb-green' : v < 0 ? 'text-bb-red' : 'text-bb-white',
  };
}

function fmtChangePct(v: number): { text: string; cls: string } {
  const sign = v > 0 ? '+' : '';
  return {
    text: `${sign}${v.toFixed(2)}%`,
    cls: v > 0 ? 'text-bb-green' : v < 0 ? 'text-bb-red' : 'text-bb-white',
  };
}

function RangeBar({
  low,
  high,
  current,
  label,
}: {
  low: number;
  high: number;
  current: number;
  label: string;
}) {
  const range = high - low;
  const pct = range > 0 ? ((current - low) / range) * 100 : 50;
  const clamped = Math.max(0, Math.min(100, pct));

  return (
    <div className="space-y-0.5">
      <div className="flex justify-between text-2xs text-bb-muted">
        <span>{label}</span>
      </div>
      <div className="flex items-center gap-1 text-2xs">
        <span className="text-bb-muted w-14 text-right font-mono">{fmtPrice(low)}</span>
        <div className="flex-1 h-1.5 bg-bb-border rounded-sm relative">
          <div
            className="absolute top-1/2 -translate-y-1/2 w-1.5 h-1.5 rounded-full bg-bb-amber"
            style={{ left: `${clamped}%` }}
          />
        </div>
        <span className="text-bb-muted w-14 font-mono">{fmtPrice(high)}</span>
      </div>
    </div>
  );
}

function Row({ label, value, cls }: { label: string; value: string; cls?: string }) {
  return (
    <div className="flex justify-between py-px">
      <span className="text-bb-muted">{label}</span>
      <span className={cls ?? 'text-bb-white'}>{value}</span>
    </div>
  );
}

export default function Q({ ticker }: FunctionScreenProps) {
  const { data, isLoading, error } = useQuote(ticker);

  if (!ticker) {
    return (
      <div className="flex items-center justify-center h-full text-bb-muted text-xs font-mono">
        No security loaded. Type a ticker in the command bar.
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full text-bb-muted text-xs font-mono">
        Loading...
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center h-full text-bb-red text-xs font-mono">
        Error loading quote: {error.message}
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex items-center justify-center h-full text-bb-muted text-xs font-mono">
        No data available for {ticker}
      </div>
    );
  }

  const chg = fmtChange(data.change);
  const chgPct = fmtChangePct(data.changePercent);

  return (
    <div className="p-1 font-mono text-xs space-y-1">
      {/* Header: Ticker + Name */}
      <div className="flex items-baseline gap-2 border-b border-bb-border pb-1">
        <span className="text-bb-amber text-sm font-bold">{data.ticker}</span>
        <span className="text-bb-muted text-2xs truncate">{data.name}</span>
      </div>

      {/* Price Block */}
      <div className="flex items-baseline gap-3 py-1">
        <span className="text-bb-white text-2xl font-bold tabular-nums">
          {fmtPrice(data.price)}
        </span>
        <span className={`text-sm font-bold ${chg.cls}`}>{chg.text}</span>
        <span className={`text-sm ${chgPct.cls}`}>({chgPct.text})</span>
      </div>

      {/* Grid: Key metrics */}
      <div className="grid grid-cols-2 gap-x-4 gap-y-0 text-2xs border-t border-bb-border pt-1">
        <Row label="Open" value={fmtPrice(data.open)} />
        <Row label="Prev Close" value={fmtPrice(data.previousClose)} />
        <Row label="High" value={fmtPrice(data.high)} />
        <Row label="Low" value={fmtPrice(data.low)} />
        <Row label="Volume" value={formatVolume(data.volume)} />
        <Row label="Avg Volume" value={formatVolume(data.avgVolume)} />
        <Row
          label="Mkt Cap"
          value={data.marketCap != null ? formatCompact(data.marketCap) : '—'}
        />
        <Row
          label="P/E Ratio"
          value={data.peRatio != null ? formatNumber(data.peRatio, 2) : '—'}
        />
      </div>

      {/* Range Bars */}
      <div className="space-y-1 border-t border-bb-border pt-1">
        <RangeBar
          label="Day Range"
          low={data.low}
          high={data.high}
          current={data.price}
        />
        <RangeBar
          label="52-Week Range"
          low={data.week52Low}
          high={data.week52High}
          current={data.price}
        />
      </div>

      {/* Timestamp */}
      <div className="text-2xs text-bb-muted-2 border-t border-bb-border pt-1">
        Last Updated: {formatTime(data.timestamp)}
      </div>
    </div>
  );
}
