'use client';

import { useState, useMemo } from 'react';
import { useEconomicSeries } from '@/market-data/hooks';
import { formatNumber, formatDate } from '@/shared/format';
import { COLORS } from '@/shared/constants';
import type { FunctionScreenProps } from '@/core/types';

// Common FRED series for the selector
const SERIES_OPTIONS = [
  { id: 'GDP', label: 'GDP', description: 'Gross Domestic Product' },
  { id: 'CPIAUCSL', label: 'CPI', description: 'Consumer Price Index' },
  { id: 'UNRATE', label: 'Unemployment', description: 'Unemployment Rate' },
  { id: 'FEDFUNDS', label: 'Fed Funds', description: 'Federal Funds Rate' },
  { id: 'DGS10', label: '10Y Treasury', description: '10-Year Treasury Yield' },
  { id: 'RSAFS', label: 'Retail Sales', description: 'Advance Retail Sales' },
] as const;

// Chart dimensions
const CHART_PADDING = { top: 16, right: 16, bottom: 28, left: 60 };

interface ObservationRow {
  date: string;
  value: number;
  change: number | null;
  changePercent: number | null;
}

function buildTableRows(observations: { date: string; value: number | null }[]): ObservationRow[] {
  // Filter out null values, keep chronological order for change calculation
  const valid = observations.filter(
    (o): o is { date: string; value: number } => o.value != null
  );

  const rows: ObservationRow[] = [];
  for (let i = 0; i < valid.length; i++) {
    const prev = i > 0 ? valid[i - 1].value : null;
    const change = prev != null ? valid[i].value - prev : null;
    const changePercent = prev != null && prev !== 0 ? (change! / prev) * 100 : null;
    rows.push({
      date: valid[i].date,
      value: valid[i].value,
      change,
      changePercent,
    });
  }

  // Return newest first for the table
  return rows.reverse();
}

// SVG Line Chart component
function LineChart({
  observations,
  units,
  width,
  height,
}: {
  observations: { date: string; value: number | null }[];
  units: string;
  width: number;
  height: number;
}) {
  const points = useMemo(() => {
    return observations
      .map((o, i) => ({ index: i, date: o.date, value: o.value }))
      .filter((p): p is { index: number; date: string; value: number } => p.value != null);
  }, [observations]);

  if (points.length < 2) {
    return (
      <div
        className="flex items-center justify-center text-bb-muted text-xs"
        style={{ width, height }}
      >
        Insufficient data for chart
      </div>
    );
  }

  const chartW = width - CHART_PADDING.left - CHART_PADDING.right;
  const chartH = height - CHART_PADDING.top - CHART_PADDING.bottom;

  const values = points.map((p) => p.value);
  const minVal = Math.min(...values);
  const maxVal = Math.max(...values);
  const valRange = maxVal - minVal || 1;

  // Add 5% padding to Y axis
  const yMin = minVal - valRange * 0.05;
  const yMax = maxVal + valRange * 0.05;
  const yRange = yMax - yMin;

  // Map points to SVG coordinates
  const svgPoints = points.map((p, i) => {
    const x = CHART_PADDING.left + (i / (points.length - 1)) * chartW;
    const y = CHART_PADDING.top + chartH - ((p.value - yMin) / yRange) * chartH;
    return { x, y, date: p.date, value: p.value };
  });

  const polylineStr = svgPoints.map((p) => `${p.x},${p.y}`).join(' ');

  // Y axis: 5 tick marks
  const yTicks = Array.from({ length: 5 }, (_, i) => {
    const frac = i / 4;
    const val = yMin + frac * yRange;
    const y = CHART_PADDING.top + chartH - frac * chartH;
    return { val, y };
  });

  // X axis: show ~5 date labels
  const xLabelCount = Math.min(5, points.length);
  const xLabels = Array.from({ length: xLabelCount }, (_, i) => {
    const idx = Math.round((i / (xLabelCount - 1)) * (svgPoints.length - 1));
    return svgPoints[idx];
  });

  // Format Y tick value based on magnitude
  function formatYTick(val: number): string {
    if (Math.abs(val) >= 1_000_000) return `${(val / 1_000_000).toFixed(1)}M`;
    if (Math.abs(val) >= 1_000) return `${(val / 1_000).toFixed(1)}K`;
    if (Math.abs(val) < 10) return val.toFixed(2);
    return val.toFixed(1);
  }

  // Gradient fill area under the line
  const areaPath = `M${svgPoints[0].x},${CHART_PADDING.top + chartH} ` +
    svgPoints.map((p) => `L${p.x},${p.y}`).join(' ') +
    ` L${svgPoints[svgPoints.length - 1].x},${CHART_PADDING.top + chartH} Z`;

  return (
    <svg width={width} height={height} className="block">
      <defs>
        <linearGradient id={`ecst-fill`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={COLORS.CYAN} stopOpacity={0.2} />
          <stop offset="100%" stopColor={COLORS.CYAN} stopOpacity={0.02} />
        </linearGradient>
      </defs>

      {/* Grid lines */}
      {yTicks.map((tick, i) => (
        <line
          key={`grid-${i}`}
          x1={CHART_PADDING.left}
          y1={tick.y}
          x2={width - CHART_PADDING.right}
          y2={tick.y}
          stroke={COLORS.BORDER}
          strokeWidth={0.5}
        />
      ))}

      {/* Y axis labels */}
      {yTicks.map((tick, i) => (
        <text
          key={`y-${i}`}
          x={CHART_PADDING.left - 6}
          y={tick.y}
          textAnchor="end"
          dominantBaseline="middle"
          fill={COLORS.MUTED}
          fontSize={9}
          fontFamily="monospace"
        >
          {formatYTick(tick.val)}
        </text>
      ))}

      {/* X axis labels */}
      {xLabels.map((pt, i) => (
        <text
          key={`x-${i}`}
          x={pt.x}
          y={height - 4}
          textAnchor="middle"
          fill={COLORS.MUTED}
          fontSize={9}
          fontFamily="monospace"
        >
          {pt.date.slice(0, 7)}
        </text>
      ))}

      {/* Filled area */}
      <path d={areaPath} fill="url(#ecst-fill)" />

      {/* Line */}
      <polyline
        points={polylineStr}
        fill="none"
        stroke={COLORS.CYAN}
        strokeWidth={1.5}
        strokeLinejoin="round"
        strokeLinecap="round"
      />

      {/* Latest point dot */}
      <circle
        cx={svgPoints[svgPoints.length - 1].x}
        cy={svgPoints[svgPoints.length - 1].y}
        r={3}
        fill={COLORS.CYAN}
      />

      {/* Units label */}
      <text
        x={CHART_PADDING.left + 4}
        y={CHART_PADDING.top - 4}
        fill={COLORS.MUTED}
        fontSize={9}
        fontFamily="monospace"
      >
        {units}
      </text>
    </svg>
  );
}

export default function EconomicStatisticsScreen({ panelId }: FunctionScreenProps) {
  const [selectedSeries, setSelectedSeries] = useState('GDP');
  const { data: series, isLoading, isError, error } = useEconomicSeries(selectedSeries);

  const tableRows = useMemo(() => {
    if (!series?.observations) return [];
    return buildTableRows(series.observations);
  }, [series]);

  // Latest value and change for summary header
  const latestRow = tableRows[0] ?? null;

  const seriesInfo = SERIES_OPTIONS.find((s) => s.id === selectedSeries);

  // Loading state
  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full bg-bb-bg" data-panel={panelId}>
        <div className="text-bb-amber animate-pulse">Loading {seriesInfo?.label ?? selectedSeries}...</div>
      </div>
    );
  }

  // Error state
  if (isError) {
    return (
      <div className="flex flex-col h-full bg-bb-bg" data-panel={panelId}>
        {/* Keep header visible in error state so user can switch series */}
        <Header
          selectedSeries={selectedSeries}
          onSelect={setSelectedSeries}
          title={seriesInfo?.description}
        />
        <div className="flex items-center justify-center flex-1">
          <div className="text-bb-red text-xs">
            Error: {error instanceof Error ? error.message : 'Failed to load data'}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-bb-bg overflow-hidden" data-panel={panelId}>
      {/* Header with selector */}
      <Header
        selectedSeries={selectedSeries}
        onSelect={setSelectedSeries}
        title={series?.title ?? seriesInfo?.description}
        frequency={series?.frequency}
        units={series?.units}
      />

      {/* Summary bar */}
      {latestRow && (
        <div className="flex items-center gap-4 px-2 py-1 border-b border-bb-border bg-bb-bg-alt shrink-0">
          <div className="flex items-center gap-1.5">
            <span className="text-bb-muted text-2xs">Latest:</span>
            <span className="text-bb-white text-sm font-semibold">
              {formatNumber(latestRow.value, Math.abs(latestRow.value) < 100 ? 2 : 1)}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-bb-muted text-2xs">Date:</span>
            <span className="text-bb-cyan text-xs">{formatDate(latestRow.date, 'full')}</span>
          </div>
          {latestRow.change != null && (
            <div className="flex items-center gap-1.5">
              <span className="text-bb-muted text-2xs">Chg:</span>
              <span
                className={`text-xs font-semibold ${
                  latestRow.change > 0
                    ? 'text-bb-green'
                    : latestRow.change < 0
                      ? 'text-bb-red'
                      : 'text-bb-white'
                }`}
              >
                {latestRow.change > 0 ? '+' : ''}
                {formatNumber(latestRow.change, Math.abs(latestRow.change) < 10 ? 4 : 2)}
              </span>
              {latestRow.changePercent != null && (
                <span
                  className={`text-2xs ${
                    latestRow.changePercent > 0
                      ? 'text-bb-green'
                      : latestRow.changePercent < 0
                        ? 'text-bb-red'
                        : 'text-bb-muted'
                  }`}
                >
                  ({latestRow.changePercent > 0 ? '+' : ''}
                  {latestRow.changePercent.toFixed(2)}%)
                </span>
              )}
            </div>
          )}
          <div className="ml-auto text-2xs text-bb-muted">
            {tableRows.length} observations
          </div>
        </div>
      )}

      {/* Chart */}
      <div className="shrink-0 border-b border-bb-border">
        <LineChart
          observations={series?.observations ?? []}
          units={series?.units ?? ''}
          width={800}
          height={200}
        />
      </div>

      {/* Observations table */}
      <div className="flex-1 overflow-auto">
        <table className="w-full border-collapse text-xs">
          <thead className="sticky top-0 z-10">
            <tr className="bg-bb-bg-alt border-b border-bb-border">
              <th className="px-cell-px py-cell-py text-left text-bb-amber text-2xs font-semibold uppercase w-[120px]">
                Date
              </th>
              <th className="px-cell-px py-cell-py text-right text-bb-amber text-2xs font-semibold uppercase w-[120px]">
                Value
              </th>
              <th className="px-cell-px py-cell-py text-right text-bb-amber text-2xs font-semibold uppercase w-[100px]">
                Change
              </th>
              <th className="px-cell-px py-cell-py text-right text-bb-amber text-2xs font-semibold uppercase w-[90px]">
                Chg %
              </th>
            </tr>
          </thead>
          <tbody>
            {tableRows.length === 0 ? (
              <tr>
                <td colSpan={4} className="text-center py-8 text-bb-muted">
                  No observations available.
                </td>
              </tr>
            ) : (
              tableRows.map((row) => {
                const changeColor =
                  row.change == null
                    ? 'text-bb-muted'
                    : row.change > 0
                      ? 'text-bb-green'
                      : row.change < 0
                        ? 'text-bb-red'
                        : 'text-bb-white';

                return (
                  <tr
                    key={row.date}
                    className="border-b border-bb-border/50 hover:bg-bb-bg-hover transition-colors"
                  >
                    <td className="px-cell-px py-cell-py text-bb-white">
                      {formatDate(row.date, 'full')}
                    </td>
                    <td className="px-cell-px py-cell-py text-right text-bb-white font-semibold">
                      {formatNumber(row.value, Math.abs(row.value) < 100 ? 2 : 1)}
                    </td>
                    <td className={`px-cell-px py-cell-py text-right ${changeColor}`}>
                      {row.change != null
                        ? `${row.change > 0 ? '+' : ''}${formatNumber(
                            row.change,
                            Math.abs(row.change) < 10 ? 4 : 2
                          )}`
                        : '\u2014'}
                    </td>
                    <td className={`px-cell-px py-cell-py text-right ${changeColor}`}>
                      {row.changePercent != null
                        ? `${row.changePercent > 0 ? '+' : ''}${row.changePercent.toFixed(2)}%`
                        : '\u2014'}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// Header sub-component with series selector
function Header({
  selectedSeries,
  onSelect,
  title,
  frequency,
  units,
}: {
  selectedSeries: string;
  onSelect: (id: string) => void;
  title?: string;
  frequency?: string;
  units?: string;
}) {
  return (
    <div className="flex items-center justify-between px-2 py-1 border-b border-bb-border bg-bb-bg-alt shrink-0">
      <div className="flex items-center gap-2">
        <span className="text-bb-amber font-bold text-sm">ECST</span>
        <span className="text-bb-muted text-xs">{title ?? 'Economic Statistics'}</span>
        {frequency && (
          <span className="text-bb-muted-2 text-2xs uppercase">({frequency})</span>
        )}
        {units && (
          <span className="text-bb-muted-2 text-2xs">[{units}]</span>
        )}
      </div>

      <div className="flex items-center gap-1">
        {SERIES_OPTIONS.map((opt) => {
          const isActive = selectedSeries === opt.id;
          return (
            <button
              key={opt.id}
              className={`px-1.5 py-0.5 text-2xs border cursor-pointer transition-colors ${
                isActive
                  ? 'border-bb-cyan text-bb-cyan bg-bb-cyan/10'
                  : 'border-bb-border text-bb-muted-2 hover:text-bb-muted hover:border-bb-muted'
              }`}
              onClick={() => onSelect(opt.id)}
              title={opt.description}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
