'use client';

import { useRef, useEffect, useState, useCallback } from 'react';
import * as d3 from 'd3';
import type { FunctionScreenProps } from '@/core/types';
import { useYieldCurve } from '@/market-data/hooks';
import { COLORS } from '@/shared/constants';
import { formatDate } from '@/shared/format';
import type { YieldCurvePoint } from '@/shared/types';

// ============================================================
// GC — US Treasury Yield Curve Screen
// ============================================================

/**
 * Determine the yield curve shape based on 2Y vs 10Y spread.
 */
function getCurveShape(data: YieldCurvePoint[]): {
  label: string;
  className: string;
  spread: number;
} {
  const y2 = data.find((d) => d.maturity === '2Y');
  const y10 = data.find((d) => d.maturity === '10Y');

  if (!y2 || !y10) {
    return { label: 'N/A', className: 'text-bb-muted', spread: 0 };
  }

  const spread = y10.yield - y2.yield;
  const spreadBps = Math.round(spread * 100);

  if (spread > 0.1) {
    return {
      label: `Normal (+${spreadBps} bps)`,
      className: 'text-bb-green',
      spread,
    };
  } else if (spread < -0.1) {
    return {
      label: `Inverted (${spreadBps} bps)`,
      className: 'text-bb-red',
      spread,
    };
  } else {
    return {
      label: `Flat (${spread >= 0 ? '+' : ''}${spreadBps} bps)`,
      className: 'text-bb-amber',
      spread,
    };
  }
}

/**
 * Renders the D3 yield curve chart into the given container element.
 */
function renderChart(
  container: HTMLDivElement,
  data: YieldCurvePoint[],
  width: number
): void {
  // Clear previous render
  d3.select(container).selectAll('*').remove();

  const height = Math.min(400, Math.max(280, width * 0.5));
  const margin = { top: 30, right: 50, bottom: 45, left: 55 };
  const innerWidth = width - margin.left - margin.right;
  const innerHeight = height - margin.top - margin.bottom;

  if (innerWidth <= 0 || innerHeight <= 0) return;

  const svg = d3
    .select(container)
    .append('svg')
    .attr('width', width)
    .attr('height', height)
    .style('background', 'transparent');

  const g = svg
    .append('g')
    .attr('transform', `translate(${margin.left},${margin.top})`);

  // Scales
  const maturities = data.map((d) => d.maturity);
  const xScale = d3
    .scalePoint<string>()
    .domain(maturities)
    .range([0, innerWidth])
    .padding(0.3);

  const yMin = d3.min(data, (d) => d.yield) ?? 0;
  const yMax = d3.max(data, (d) => d.yield) ?? 5;
  const yPad = (yMax - yMin) * 0.15 || 0.5;
  const yScale = d3
    .scaleLinear()
    .domain([Math.max(0, yMin - yPad), yMax + yPad])
    .range([innerHeight, 0])
    .nice();

  // Horizontal grid lines
  const yTicks = yScale.ticks(6);
  g.selectAll('.grid-line')
    .data(yTicks)
    .join('line')
    .attr('class', 'grid-line')
    .attr('x1', 0)
    .attr('x2', innerWidth)
    .attr('y1', (d) => yScale(d))
    .attr('y2', (d) => yScale(d))
    .attr('stroke', COLORS.BORDER)
    .attr('stroke-width', 0.5)
    .attr('stroke-dasharray', '3,3');

  // X axis
  const xAxis = d3.axisBottom(xScale).tickSize(0).tickPadding(10);
  g.append('g')
    .attr('transform', `translate(0,${innerHeight})`)
    .call(xAxis)
    .call((g) => g.select('.domain').attr('stroke', COLORS.BORDER))
    .selectAll('text')
    .attr('fill', COLORS.MUTED)
    .attr('font-size', '11px')
    .attr('font-family', 'monospace');

  // Y axis
  const yAxis = d3
    .axisLeft(yScale)
    .ticks(6)
    .tickFormat((d) => `${d3.format('.2f')(d as number)}%`)
    .tickSize(0)
    .tickPadding(8);
  g.append('g')
    .call(yAxis)
    .call((g) => g.select('.domain').attr('stroke', COLORS.BORDER))
    .selectAll('text')
    .attr('fill', COLORS.MUTED)
    .attr('font-size', '11px')
    .attr('font-family', 'monospace');

  // Line generator
  const line = d3
    .line<YieldCurvePoint>()
    .x((d) => xScale(d.maturity)!)
    .y((d) => yScale(d.yield))
    .curve(d3.curveMonotoneX);

  // Yield curve line
  g.append('path')
    .datum(data)
    .attr('fill', 'none')
    .attr('stroke', COLORS.AMBER)
    .attr('stroke-width', 2.5)
    .attr('d', line);

  // Data point circles
  g.selectAll('.data-point')
    .data(data)
    .join('circle')
    .attr('class', 'data-point')
    .attr('cx', (d) => xScale(d.maturity)!)
    .attr('cy', (d) => yScale(d.yield))
    .attr('r', 4)
    .attr('fill', COLORS.AMBER)
    .attr('stroke', COLORS.BG)
    .attr('stroke-width', 1.5);

  // Data labels above each point
  g.selectAll('.data-label')
    .data(data)
    .join('text')
    .attr('class', 'data-label')
    .attr('x', (d) => xScale(d.maturity)!)
    .attr('y', (d) => yScale(d.yield) - 12)
    .attr('text-anchor', 'middle')
    .attr('fill', COLORS.WHITE)
    .attr('font-size', '10px')
    .attr('font-family', 'monospace')
    .text((d) => `${d.yield.toFixed(2)}%`);

  // X axis label
  svg
    .append('text')
    .attr('x', width / 2)
    .attr('y', height - 4)
    .attr('text-anchor', 'middle')
    .attr('fill', COLORS.MUTED)
    .attr('font-size', '10px')
    .attr('font-family', 'monospace')
    .text('Maturity');
}

const KEY_MATURITIES = ['2Y', '5Y', '10Y', '30Y'] as const;

export default function YieldCurveScreen({
  panelId: _panelId,
  ticker: _ticker,
  yellowKey: _yellowKey,
}: FunctionScreenProps) {
  const { data, isLoading, error } = useYieldCurve();
  const chartRef = useRef<HTMLDivElement>(null);
  const [containerWidth, setContainerWidth] = useState(0);

  // ResizeObserver to track container width
  const resizeCallback = useCallback((entries: ResizeObserverEntry[]) => {
    for (const entry of entries) {
      const width = entry.contentRect.width;
      if (width > 0) {
        setContainerWidth(width);
      }
    }
  }, []);

  useEffect(() => {
    const container = chartRef.current;
    if (!container) return;

    const observer = new ResizeObserver(resizeCallback);
    observer.observe(container);

    return () => observer.disconnect();
  }, [resizeCallback]);

  // Render D3 chart when data or container size changes
  useEffect(() => {
    const container = chartRef.current;
    if (!container || !data || data.length === 0 || containerWidth <= 0) return;

    renderChart(container, data, containerWidth);
  }, [data, containerWidth]);

  // Loading state
  if (isLoading) {
    return (
      <div className="flex h-full items-center justify-center bg-bb-bg-alt">
        <div className="text-bb-muted text-sm">Loading yield curve data...</div>
      </div>
    );
  }

  // Error state
  if (error) {
    return (
      <div className="flex h-full items-center justify-center bg-bb-bg-alt">
        <div className="text-bb-red text-sm">
          Error loading yield curve: {(error as Error).message}
        </div>
      </div>
    );
  }

  // Empty data state
  if (!data || data.length === 0) {
    return (
      <div className="flex h-full items-center justify-center bg-bb-bg-alt">
        <div className="text-bb-muted text-sm">No yield curve data available</div>
      </div>
    );
  }

  const observationDate = data[0]?.date;
  const curveShape = getCurveShape(data);
  const keyRates = KEY_MATURITIES.map((mat) => {
    const point = data.find((d) => d.maturity === mat);
    return { maturity: mat, yield: point?.yield ?? null };
  });

  // Compute 2s10s spread
  const y2 = data.find((d) => d.maturity === '2Y')?.yield;
  const y10 = data.find((d) => d.maturity === '10Y')?.yield;
  const spread2s10s =
    y2 != null && y10 != null ? Math.round((y10 - y2) * 100) : null;

  return (
    <div className="flex h-full flex-col overflow-auto bg-bb-bg-alt p-3">
      {/* Header */}
      <div className="mb-3 flex items-center justify-between border-b border-bb-border pb-2">
        <div>
          <h2 className="text-sm font-bold text-bb-amber">
            US Treasury Yield Curve
          </h2>
          {observationDate && (
            <span className="text-2xs text-bb-muted">
              As of {formatDate(observationDate, 'full')}
            </span>
          )}
        </div>
        <div className="text-right">
          <span className="text-2xs text-bb-muted">Curve Shape: </span>
          <span className={`text-xs font-bold ${curveShape.className}`}>
            {curveShape.label}
          </span>
        </div>
      </div>

      {/* D3 Chart Container */}
      <div ref={chartRef} className="mb-3 w-full min-h-[280px]" />

      {/* Key Rates Table */}
      <div className="border-t border-bb-border pt-2">
        <h3 className="mb-2 text-xs font-bold text-bb-muted">KEY RATES</h3>
        <div className="grid grid-cols-5 gap-1">
          {keyRates.map(({ maturity, yield: yld }) => (
            <div
              key={maturity}
              className="rounded-none border border-bb-border bg-bb-bg p-2 text-center"
            >
              <div className="text-2xs text-bb-muted">{maturity}</div>
              <div className="text-sm font-bold text-bb-white">
                {yld != null ? `${yld.toFixed(2)}%` : '—'}
              </div>
            </div>
          ))}
          {/* 2s10s Spread */}
          <div className="rounded-none border border-bb-border bg-bb-bg p-2 text-center">
            <div className="text-2xs text-bb-muted">2s10s</div>
            <div
              className={`text-sm font-bold ${
                spread2s10s != null
                  ? spread2s10s > 0
                    ? 'text-bb-green'
                    : spread2s10s < 0
                      ? 'text-bb-red'
                      : 'text-bb-white'
                  : 'text-bb-muted'
              }`}
            >
              {spread2s10s != null
                ? `${spread2s10s >= 0 ? '+' : ''}${spread2s10s} bps`
                : '—'}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
