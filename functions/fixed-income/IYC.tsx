'use client';

import { useState, useMemo, useCallback } from 'react';
import type { FunctionScreenProps } from '@/core/types';
import { useYieldCurve } from '@/market-data/hooks';
import { COLORS } from '@/shared/constants';
import { formatDate } from '@/shared/format';
import type { YieldCurvePoint } from '@/shared/types';
import { createSeededRng } from '@/shared/seededRng';
import YieldCurveChart, { type CurveDataSet } from './YieldCurveChart';

// ============================================================
// IYC — Interactive Yield Curve
// Historical comparison with date overlays and steepness metrics
// ============================================================

// Pre-defined historical date labels for comparison
const HISTORICAL_PRESETS = [
  { label: '1 Month Ago', offset: 30 },
  { label: '3 Months Ago', offset: 90 },
  { label: '6 Months Ago', offset: 180 },
  { label: '1 Year Ago', offset: 365 },
  { label: '2 Years Ago', offset: 730 },
] as const;

const COMPARISON_COLORS = [
  COLORS.CYAN,
  COLORS.GREEN,
  COLORS.BLUE,
  COLORS.YELLOW,
  COLORS.RED,
];

// Standard maturity keys used in the mock generator
const MATURITY_DEFS = [
  { maturity: '1M', maturityYears: 1 / 12 },
  { maturity: '3M', maturityYears: 0.25 },
  { maturity: '6M', maturityYears: 0.5 },
  { maturity: '1Y', maturityYears: 1 },
  { maturity: '2Y', maturityYears: 2 },
  { maturity: '3Y', maturityYears: 3 },
  { maturity: '5Y', maturityYears: 5 },
  { maturity: '7Y', maturityYears: 7 },
  { maturity: '10Y', maturityYears: 10 },
  { maturity: '20Y', maturityYears: 20 },
  { maturity: '30Y', maturityYears: 30 },
];

/**
 * Generate a mock historical yield curve for a given date offset.
 * Uses seeded RNG for consistency and applies realistic perturbations
 * to the base curve.
 */
function generateHistoricalCurve(
  baseCurve: YieldCurvePoint[],
  dateOffset: number
): YieldCurvePoint[] {
  const baseDate = new Date(baseCurve[0]?.date ?? '2026-02-28');
  const histDate = new Date(baseDate);
  histDate.setDate(histDate.getDate() - dateOffset);
  const dateStr = histDate.toISOString().slice(0, 10);

  const rng = createSeededRng(`iyc-hist-${dateOffset}`);

  // Historical rates were typically higher short-end, flatter curve
  // The further back, the more the curve shape differs
  const yearsFactor = dateOffset / 365;
  const shortEndShift = yearsFactor * (0.3 + rng() * 0.4); // rates were higher short-end
  const longEndShift = yearsFactor * (-0.1 + rng() * 0.3);

  return MATURITY_DEFS.map((def) => {
    const basePt = baseCurve.find((p) => p.maturity === def.maturity);
    const baseYield = basePt?.yield ?? 4.0;

    // Blend shift: short end gets shortEndShift, long end gets longEndShift
    const blendFactor = Math.min(def.maturityYears / 10, 1);
    const shift =
      shortEndShift * (1 - blendFactor) + longEndShift * blendFactor;
    const noise = (rng() - 0.5) * 0.15;

    return {
      maturity: def.maturity,
      maturityYears: def.maturityYears,
      yield: Math.max(0.01, baseYield + shift + noise),
      date: dateStr,
    };
  });
}

/**
 * Compute spread between two maturities in basis points.
 */
function getSpread(
  data: YieldCurvePoint[],
  shortMat: string,
  longMat: string
): number | null {
  const s = data.find((d) => d.maturity === shortMat)?.yield;
  const l = data.find((d) => d.maturity === longMat)?.yield;
  if (s == null || l == null) return null;
  return Math.round((l - s) * 100);
}

/**
 * Small spread indicator badge.
 */
function SpreadBadge({
  label,
  value,
}: {
  label: string;
  value: number | null;
}) {
  if (value == null) return null;
  const color =
    value > 0 ? 'text-bb-green' : value < 0 ? 'text-bb-red' : 'text-bb-white';
  return (
    <div className="border border-bb-border bg-bb-bg p-2 text-center">
      <div className="text-2xs text-bb-muted">{label}</div>
      <div className={`text-sm font-bold font-mono ${color}`}>
        {value >= 0 ? '+' : ''}
        {value} bps
      </div>
    </div>
  );
}

export default function IYCScreen({
  panelId,
}: FunctionScreenProps) {
  const { data: currentCurve, isLoading, error } = useYieldCurve();
  const [selectedPresets, setSelectedPresets] = useState<number[]>([]);

  const togglePreset = useCallback(
    (offset: number) => {
      setSelectedPresets((prev) =>
        prev.includes(offset)
          ? prev.filter((o) => o !== offset)
          : prev.length >= 4
            ? prev
            : [...prev, offset]
      );
    },
    []
  );

  // Build comparison curves from selected presets
  const historicalCurves = useMemo(() => {
    if (!currentCurve || currentCurve.length === 0) return [];
    return selectedPresets.map((offset, idx) => {
      const preset = HISTORICAL_PRESETS.find((p) => p.offset === offset);
      const data = generateHistoricalCurve(currentCurve, offset);
      return {
        label: preset?.label ?? `${offset}d ago`,
        data,
        color: COMPARISON_COLORS[idx % COMPARISON_COLORS.length],
        dashed: true,
      } satisfies CurveDataSet;
    });
  }, [currentCurve, selectedPresets]);

  // All curves for the chart
  const allCurves = useMemo<CurveDataSet[]>(() => {
    if (!currentCurve || currentCurve.length === 0) return [];
    return [
      { label: 'Current', data: currentCurve, color: COLORS.AMBER },
      ...historicalCurves,
    ];
  }, [currentCurve, historicalCurves]);

  // Steepness metrics for current curve
  const spread2s10s = currentCurve ? getSpread(currentCurve, '2Y', '10Y') : null;
  const spread2s30s = currentCurve ? getSpread(currentCurve, '2Y', '30Y') : null;
  const spread3m10y = currentCurve ? getSpread(currentCurve, '3M', '10Y') : null;
  const spread5s30s = currentCurve ? getSpread(currentCurve, '5Y', '30Y') : null;

  // Curve shape label
  const curveShape = useMemo(() => {
    if (spread2s10s == null) return { label: 'N/A', className: 'text-bb-muted' };
    if (spread2s10s > 10) return { label: 'Normal', className: 'text-bb-green' };
    if (spread2s10s < -10) return { label: 'Inverted', className: 'text-bb-red' };
    return { label: 'Flat', className: 'text-bb-amber' };
  }, [spread2s10s]);

  // Loading
  if (isLoading) {
    return (
      <div className="flex h-full items-center justify-center bg-bb-bg" data-panel={panelId}>
        <div className="text-bb-muted text-xs animate-pulse">
          Loading yield curve data...
        </div>
      </div>
    );
  }

  // Error
  if (error) {
    return (
      <div className="flex h-full items-center justify-center bg-bb-bg" data-panel={panelId}>
        <div className="text-bb-red text-xs">
          Error: {(error as Error).message}
        </div>
      </div>
    );
  }

  // No data
  if (!currentCurve || currentCurve.length === 0) {
    return (
      <div className="flex h-full items-center justify-center bg-bb-bg" data-panel={panelId}>
        <div className="text-bb-muted text-xs">No yield curve data available</div>
      </div>
    );
  }

  const observationDate = currentCurve[0]?.date;

  return (
    <div
      className="flex flex-col h-full overflow-hidden bg-bb-bg"
      data-panel={panelId}
    >
      {/* Header */}
      <div className="flex items-center justify-between px-2 py-1 border-b border-bb-border shrink-0">
        <div className="flex items-center gap-2">
          <span className="text-bb-amber text-sm font-mono font-bold">IYC</span>
          <span className="text-bb-muted text-xs font-mono">
            Interactive Yield Curve
          </span>
          {observationDate && (
            <span className="text-bb-muted-2 text-2xs font-mono">
              As of {formatDate(observationDate, 'full')}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <span className="text-2xs text-bb-muted font-mono">Shape:</span>
          <span className={`text-xs font-bold font-mono ${curveShape.className}`}>
            {curveShape.label}
          </span>
        </div>
      </div>

      {/* Comparison date selector */}
      <div className="flex items-center gap-1 px-2 py-1.5 border-b border-bb-border shrink-0 bg-bb-bg-alt overflow-x-auto">
        <span className="text-2xs text-bb-muted font-mono mr-1 shrink-0">
          Compare:
        </span>
        {HISTORICAL_PRESETS.map((preset, idx) => {
          const isActive = selectedPresets.includes(preset.offset);
          return (
            <button
              key={preset.offset}
              onClick={() => togglePreset(preset.offset)}
              className={`px-2 py-0.5 text-2xs font-mono border transition-colors shrink-0 ${
                isActive
                  ? 'border-bb-amber bg-bb-bg-hover text-bb-white'
                  : 'border-bb-border text-bb-muted hover:text-bb-white hover:border-bb-muted'
              }`}
              style={
                isActive
                  ? {
                      borderColor:
                        COMPARISON_COLORS[
                          selectedPresets.indexOf(preset.offset) %
                            COMPARISON_COLORS.length
                        ],
                    }
                  : undefined
              }
            >
              {preset.label}
            </button>
          );
        })}
        {selectedPresets.length > 0 && (
          <button
            onClick={() => setSelectedPresets([])}
            className="px-2 py-0.5 text-2xs font-mono text-bb-red border border-bb-border hover:bg-bb-bg-hover shrink-0"
          >
            Clear
          </button>
        )}
      </div>

      {/* Chart */}
      <div className="flex-1 min-h-0 overflow-y-auto px-2 pt-2">
        <YieldCurveChart curves={allCurves} showLabels={historicalCurves.length === 0} />

        {/* Steepness metrics */}
        <div className="mt-2 mb-2">
          <h3 className="text-xs font-bold text-bb-muted font-mono mb-1.5 uppercase tracking-wider">
            Curve Steepness
          </h3>
          <div className="grid grid-cols-4 gap-1">
            <SpreadBadge label="2s10s" value={spread2s10s} />
            <SpreadBadge label="2s30s" value={spread2s30s} />
            <SpreadBadge label="3m10y" value={spread3m10y} />
            <SpreadBadge label="5s30s" value={spread5s30s} />
          </div>
        </div>

        {/* Rate table */}
        <div className="mb-2">
          <h3 className="text-xs font-bold text-bb-muted font-mono mb-1.5 uppercase tracking-wider">
            Rate Comparison
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-2xs font-mono">
              <thead>
                <tr className="border-b border-bb-border bg-bb-bg-alt">
                  <th className="px-cell-px py-cell-py text-left text-bb-muted">
                    Maturity
                  </th>
                  <th className="px-cell-px py-cell-py text-right text-bb-amber">
                    Current
                  </th>
                  {historicalCurves.map((hc) => (
                    <th
                      key={hc.label}
                      className="px-cell-px py-cell-py text-right"
                      style={{ color: hc.color }}
                    >
                      {hc.label}
                    </th>
                  ))}
                  {historicalCurves.length > 0 && (
                    <th className="px-cell-px py-cell-py text-right text-bb-muted">
                      Chg (bps)
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {currentCurve.map((pt) => {
                  // Compute change vs first historical comparison
                  const firstHist = historicalCurves[0]?.data.find(
                    (h) => h.maturity === pt.maturity
                  );
                  const change =
                    firstHist != null
                      ? Math.round((pt.yield - firstHist.yield) * 100)
                      : null;
                  const changeColor =
                    change != null
                      ? change > 0
                        ? 'text-bb-red'
                        : change < 0
                          ? 'text-bb-green'
                          : 'text-bb-white'
                      : '';

                  return (
                    <tr
                      key={pt.maturity}
                      className="border-b border-bb-border/30 hover:bg-bb-bg-hover"
                    >
                      <td className="px-cell-px py-cell-py text-bb-amber">
                        {pt.maturity}
                      </td>
                      <td className="px-cell-px py-cell-py text-right text-bb-white">
                        {pt.yield.toFixed(2)}%
                      </td>
                      {historicalCurves.map((hc) => {
                        const hpt = hc.data.find(
                          (h) => h.maturity === pt.maturity
                        );
                        return (
                          <td
                            key={hc.label}
                            className="px-cell-px py-cell-py text-right"
                            style={{ color: hc.color }}
                          >
                            {hpt ? `${hpt.yield.toFixed(2)}%` : '\u2014'}
                          </td>
                        );
                      })}
                      {historicalCurves.length > 0 && (
                        <td
                          className={`px-cell-px py-cell-py text-right ${changeColor}`}
                        >
                          {change != null
                            ? `${change >= 0 ? '+' : ''}${change}`
                            : '\u2014'}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
