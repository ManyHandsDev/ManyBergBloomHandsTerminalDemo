'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import {
  createChart,
  CandlestickData,
  HistogramData,
  IChartApi,
  ISeriesApi,
  UTCTimestamp,
  CrosshairMode,
  ColorType,
} from 'lightweight-charts';
import type { FunctionScreenProps } from '@/core/types';
import { useHistorical, useQuote } from '@/market-data/hooks';
import { formatNumber, formatVolume, formatChangePercent } from '@/shared/format';

const PERIODS = ['1D', '1W', '1M', '3M', '6M', '1Y', '5Y'] as const;
type Period = (typeof PERIODS)[number];

const PERIOD_TO_INTERVAL: Record<Period, string> = {
  '1D': '5min',
  '1W': 'daily',
  '1M': 'daily',
  '3M': 'daily',
  '6M': 'daily',
  '1Y': 'daily',
  '5Y': 'daily',
};

export default function GP({ panelId, ticker, yellowKey }: FunctionScreenProps) {
  const [period, setPeriod] = useState<Period>('1Y');

  const interval = PERIOD_TO_INTERVAL[period];
  const { data: bars, isLoading: barsLoading, error: barsError } = useHistorical(ticker, period, interval);
  const { data: quote } = useQuote(ticker);

  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const candleSeriesRef = useRef<ISeriesApi<'Candlestick'> | null>(null);
  const volumeSeriesRef = useRef<ISeriesApi<'Histogram'> | null>(null);

  // Create chart on mount, dispose on unmount
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const chart = createChart(container, {
      layout: {
        background: { type: ColorType.Solid, color: '#000000' },
        textColor: '#888888',
        fontFamily: '"SF Mono", "Cascadia Code", "Fira Code", Consolas, monospace',
        fontSize: 11,
      },
      grid: {
        vertLines: { color: '#333333' },
        horzLines: { color: '#333333' },
      },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: { color: '#555555', labelBackgroundColor: '#333333' },
        horzLine: { color: '#555555', labelBackgroundColor: '#333333' },
      },
      rightPriceScale: {
        borderColor: '#333333',
        scaleMargins: { top: 0.05, bottom: 0.25 },
      },
      timeScale: {
        borderColor: '#333333',
        timeVisible: interval !== 'daily',
        secondsVisible: false,
      },
      width: container.clientWidth,
      height: container.clientHeight,
    });

    const candleSeries = chart.addCandlestickSeries({
      upColor: '#00CC00',
      downColor: '#FF0000',
      borderUpColor: '#00CC00',
      borderDownColor: '#FF0000',
      wickUpColor: '#00CC00',
      wickDownColor: '#FF0000',
    });

    const volumeSeries = chart.addHistogramSeries({
      priceFormat: { type: 'volume' },
      priceScaleId: 'volume',
    });

    chart.priceScale('volume').applyOptions({
      scaleMargins: { top: 0.8, bottom: 0 },
    });

    chartRef.current = chart;
    candleSeriesRef.current = candleSeries;
    volumeSeriesRef.current = volumeSeries;

    // ResizeObserver for responsive sizing
    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        if (width > 0 && height > 0) {
          chart.applyOptions({ width, height });
        }
      }
    });
    resizeObserver.observe(container);

    return () => {
      resizeObserver.disconnect();
      chart.remove();
      chartRef.current = null;
      candleSeriesRef.current = null;
      volumeSeriesRef.current = null;
    };
  }, []); // Create once on mount

  // Update chart options when interval changes (for timeVisible)
  useEffect(() => {
    if (!chartRef.current) return;
    chartRef.current.applyOptions({
      timeScale: {
        timeVisible: interval !== 'daily',
      },
    });
  }, [interval]);

  // Update data when bars change
  useEffect(() => {
    if (!bars || bars.length === 0 || !candleSeriesRef.current || !volumeSeriesRef.current) return;

    const candleData: CandlestickData[] = bars.map((bar) => ({
      time: bar.time as UTCTimestamp,
      open: bar.open,
      high: bar.high,
      low: bar.low,
      close: bar.close,
    }));

    const volumeData: HistogramData[] = bars.map((bar) => ({
      time: bar.time as UTCTimestamp,
      value: bar.volume,
      color: bar.close >= bar.open ? '#00CC0066' : '#FF000066',
    }));

    candleSeriesRef.current.setData(candleData);
    volumeSeriesRef.current.setData(volumeData);

    // Fit content to show all data
    chartRef.current?.timeScale().fitContent();
  }, [bars]);

  // No ticker state
  if (!ticker) {
    return (
      <div className="flex items-center justify-center h-full text-bb-muted text-sm">
        No security loaded. Type a ticker in the command bar.
      </div>
    );
  }

  const changeInfo = quote ? formatChangePercent(quote.changePercent) : null;

  return (
    <div className="flex flex-col h-full bg-bb-bg">
      {/* Header */}
      <div className="flex items-center justify-between px-2 py-1 border-b border-bb-border shrink-0">
        <div className="flex items-center gap-3">
          <span className="text-bb-amber text-sm font-mono">{ticker}</span>
          {quote && (
            <>
              <span className="text-bb-white text-sm font-mono">
                {formatNumber(quote.price)}
              </span>
              {changeInfo && (
                <span className={`text-xs font-mono ${changeInfo.className}`}>
                  {changeInfo.text}
                </span>
              )}
              <span className="text-bb-muted text-2xs">
                Vol: {formatVolume(quote.volume)}
              </span>
            </>
          )}
        </div>

        {/* Period selector */}
        <div className="flex gap-0.5">
          {PERIODS.map((p) => (
            <button
              key={p}
              onClick={() => setPeriod(p)}
              className={`px-2 py-0.5 text-2xs font-mono ${
                period === p
                  ? 'text-bb-amber'
                  : 'text-bb-muted hover:text-bb-white'
              }`}
            >
              {p}
            </button>
          ))}
        </div>
      </div>

      {/* Chart area */}
      <div className="flex-1 relative min-h-0">
        {barsLoading && (
          <div className="absolute inset-0 flex items-center justify-center z-10">
            <span className="text-bb-muted text-sm">Loading...</span>
          </div>
        )}
        {barsError && (
          <div className="absolute inset-0 flex items-center justify-center z-10">
            <span className="text-bb-red text-sm">
              Error loading data
            </span>
          </div>
        )}
        <div ref={containerRef} className="w-full h-full" />
      </div>

      {/* Footer with quote details */}
      {quote && (
        <div className="grid grid-cols-6 gap-2 px-2 py-1 border-t border-bb-border text-2xs font-mono shrink-0">
          <div>
            <span className="text-bb-muted">Open </span>
            <span className="text-bb-white">{formatNumber(quote.open)}</span>
          </div>
          <div>
            <span className="text-bb-muted">High </span>
            <span className="text-bb-white">{formatNumber(quote.high)}</span>
          </div>
          <div>
            <span className="text-bb-muted">Low </span>
            <span className="text-bb-white">{formatNumber(quote.low)}</span>
          </div>
          <div>
            <span className="text-bb-muted">Prev </span>
            <span className="text-bb-white">{formatNumber(quote.previousClose)}</span>
          </div>
          <div>
            <span className="text-bb-muted">AvgVol </span>
            <span className="text-bb-white">{formatVolume(quote.avgVolume)}</span>
          </div>
          <div>
            <span className="text-bb-muted">MktCap </span>
            <span className="text-bb-white">{formatVolume(quote.marketCap)}</span>
          </div>
        </div>
      )}
    </div>
  );
}
