'use client';

import { useMemo } from 'react';
import type { FunctionScreenProps } from '@/core/types';
import { useYieldCurve } from '@/market-data/hooks';
import {
  bondPrice,
  bondYTM,
  duration,
  modifiedDuration,
  convexity,
  spreadToTreasury,
  estimatePriceChange,
} from '@/calculations/financial';
import { formatNumber, formatBps } from '@/shared/format';
import type { YieldCurvePoint } from '@/shared/types';

// ============================================================
// YAS — Yield & Spread Analysis
// Bond analytics screen with key metrics in Bloomberg grid format.
// When no bond ticker is loaded, shows US Treasury analysis.
// ============================================================

// ---------------------------------------------------------------------------
// Treasury bond definitions for analysis when no specific bond is loaded
// ---------------------------------------------------------------------------

interface TreasuryBond {
  label: string;
  maturity: string;       // matches YieldCurvePoint maturity key
  yearsToMaturity: number;
  couponRate: number;
  faceValue: number;
}

const TREASURY_BONDS: TreasuryBond[] = [
  { label: '2Y Note',  maturity: '2Y',  yearsToMaturity: 2,  couponRate: 0.04375, faceValue: 1000 },
  { label: '5Y Note',  maturity: '5Y',  yearsToMaturity: 5,  couponRate: 0.04125, faceValue: 1000 },
  { label: '10Y Note', maturity: '10Y', yearsToMaturity: 10, couponRate: 0.04000, faceValue: 1000 },
  { label: '30Y Bond', maturity: '30Y', yearsToMaturity: 30, couponRate: 0.04250, faceValue: 1000 },
];

// ---------------------------------------------------------------------------
// Computed analytics for a single bond
// ---------------------------------------------------------------------------

interface BondAnalytics {
  label: string;
  maturity: string;
  couponRate: number;
  ytm: number;
  price: number;
  macDuration: number;
  modDuration: number;
  convex: number;
  spreadOAS: number;       // spread vs short-rate (3M) in bps
  dv01: number;            // dollar value of 1bp
  priceChg25bps: number;   // estimated % price change for +25bps
  priceChgNeg25bps: number;// estimated % price change for -25bps
}

function computeAnalytics(
  bond: TreasuryBond,
  curveData: YieldCurvePoint[]
): BondAnalytics | null {
  const curvePoint = curveData.find((p) => p.maturity === bond.maturity);
  if (!curvePoint) return null;

  const ytm = curvePoint.yield / 100; // convert percentage to decimal
  const freq = 2; // semi-annual for Treasuries

  const price = bondPrice(bond.faceValue, bond.couponRate, ytm, bond.yearsToMaturity, freq);
  const macDur = duration(bond.faceValue, bond.couponRate, ytm, bond.yearsToMaturity, freq);
  const modDur = modifiedDuration(bond.faceValue, bond.couponRate, ytm, bond.yearsToMaturity, freq);
  const convex = convexity(bond.faceValue, bond.couponRate, ytm, bond.yearsToMaturity, freq);

  // OAS: spread vs 3M T-Bill rate
  const shortRate = curveData.find((p) => p.maturity === '3M');
  const spreadOAS = shortRate ? spreadToTreasury(ytm, shortRate.yield / 100) : 0;

  // DV01: dollar value of 1bp move = modDur * price * 0.0001
  const dv01 = modDur * (price / 100) * 0.01; // per $100 face

  // Price changes for +-25bps
  const priceChg25bps = estimatePriceChange(modDur, convex, 0.0025) * 100;
  const priceChgNeg25bps = estimatePriceChange(modDur, convex, -0.0025) * 100;

  return {
    label: bond.label,
    maturity: bond.maturity,
    couponRate: bond.couponRate,
    ytm,
    price,
    macDuration: macDur,
    modDuration: modDur,
    convex,
    spreadOAS,
    dv01,
    priceChg25bps,
    priceChgNeg25bps,
  };
}

// ---------------------------------------------------------------------------
// Metric cell component
// ---------------------------------------------------------------------------

function MetricCell({
  label,
  value,
  colorClass,
}: {
  label: string;
  value: string;
  colorClass?: string;
}) {
  return (
    <div className="border border-bb-border bg-bb-bg p-2">
      <div className="text-2xs text-bb-amber font-mono uppercase tracking-wider mb-0.5">
        {label}
      </div>
      <div className={`text-sm font-mono font-bold ${colorClass ?? 'text-bb-white'}`}>
        {value}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Bond analytics card for a single bond
// ---------------------------------------------------------------------------

function BondCard({ analytics }: { analytics: BondAnalytics }) {
  const priceVsPar = analytics.price - 1000;
  const priceColor =
    priceVsPar > 0 ? 'text-bb-green' : priceVsPar < 0 ? 'text-bb-red' : 'text-bb-white';

  return (
    <div className="mb-2">
      {/* Bond header */}
      <div className="flex items-center justify-between px-2 py-1 bg-bb-bg-alt border border-bb-border border-b-0">
        <div className="flex items-center gap-2">
          <span className="text-xs font-mono font-bold text-bb-amber">
            {analytics.label}
          </span>
          <span className="text-2xs font-mono text-bb-muted">
            UST {analytics.maturity}
          </span>
        </div>
        <span className="text-2xs font-mono text-bb-muted">
          Cpn: {(analytics.couponRate * 100).toFixed(3)}% | Freq: Semi-Annual
        </span>
      </div>

      {/* Metrics grid */}
      <div className="grid grid-cols-6 gap-px bg-bb-border border border-bb-border">
        <MetricCell
          label="Price"
          value={formatNumber(analytics.price, 4)}
          colorClass={priceColor}
        />
        <MetricCell
          label="Yield (YTM)"
          value={`${(analytics.ytm * 100).toFixed(3)}%`}
        />
        <MetricCell
          label="Duration"
          value={formatNumber(analytics.macDuration, 3)}
        />
        <MetricCell
          label="Mod Duration"
          value={formatNumber(analytics.modDuration, 3)}
        />
        <MetricCell
          label="Convexity"
          value={formatNumber(analytics.convex, 2)}
        />
        <MetricCell
          label="Spread (OAS)"
          value={formatBps(analytics.spreadOAS)}
        />
      </div>

      {/* Risk metrics row */}
      <div className="grid grid-cols-6 gap-px bg-bb-border border border-bb-border border-t-0">
        <MetricCell
          label="DV01"
          value={`$${formatNumber(analytics.dv01, 4)}`}
        />
        <MetricCell
          label="Chg +25bps"
          value={`${analytics.priceChg25bps >= 0 ? '+' : ''}${analytics.priceChg25bps.toFixed(3)}%`}
          colorClass={analytics.priceChg25bps >= 0 ? 'text-bb-green' : 'text-bb-red'}
        />
        <MetricCell
          label="Chg -25bps"
          value={`${analytics.priceChgNeg25bps >= 0 ? '+' : ''}${analytics.priceChgNeg25bps.toFixed(3)}%`}
          colorClass={analytics.priceChgNeg25bps >= 0 ? 'text-bb-green' : 'text-bb-red'}
        />
        <MetricCell
          label="Face Value"
          value="$1,000"
        />
        <MetricCell
          label="Price/Par"
          value={`${(analytics.price / 10).toFixed(3)}%`}
          colorClass={priceColor}
        />
        <MetricCell
          label="Curr Yield"
          value={`${((analytics.couponRate * 1000 / analytics.price) * 100).toFixed(3)}%`}
        />
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Yield curve summary table
// ---------------------------------------------------------------------------

function CurveSummaryTable({ data }: { data: YieldCurvePoint[] }) {
  return (
    <div className="border border-bb-border">
      {/* Header */}
      <div className="grid grid-cols-[4rem_1fr_1fr] px-2 py-1 bg-bb-bg-alt border-b border-bb-border">
        <span className="text-2xs font-mono text-bb-amber uppercase">Tenor</span>
        <span className="text-2xs font-mono text-bb-amber uppercase text-right">Yield</span>
        <span className="text-2xs font-mono text-bb-amber uppercase text-right">vs 3M</span>
      </div>

      {/* Rows */}
      {data.map((point) => {
        const shortRate = data.find((p) => p.maturity === '3M');
        const spread = shortRate
          ? Math.round((point.yield - shortRate.yield) * 100)
          : 0;
        const spreadColor =
          spread > 0 ? 'text-bb-green' : spread < 0 ? 'text-bb-red' : 'text-bb-muted';

        return (
          <div
            key={point.maturity}
            className="grid grid-cols-[4rem_1fr_1fr] px-2 py-0.5 border-b border-bb-border hover:bg-bb-bg-hover transition-colors"
          >
            <span className="text-xs font-mono text-bb-white">{point.maturity}</span>
            <span className="text-xs font-mono text-bb-white text-right">
              {point.yield.toFixed(3)}%
            </span>
            <span className={`text-xs font-mono text-right ${spreadColor}`}>
              {spread === 0 ? '—' : `${spread > 0 ? '+' : ''}${spread} bps`}
            </span>
          </div>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main YAS screen component
// ---------------------------------------------------------------------------

export default function YAS({ panelId, ticker }: FunctionScreenProps) {
  const { data: curveData, isLoading, error } = useYieldCurve();

  const analytics = useMemo(() => {
    if (!curveData || curveData.length === 0) return [];
    return TREASURY_BONDS
      .map((bond) => computeAnalytics(bond, curveData))
      .filter((a): a is BondAnalytics => a !== null);
  }, [curveData]);

  // Key spread metrics
  const spreads = useMemo(() => {
    if (!curveData || curveData.length === 0) return null;
    const y2 = curveData.find((p) => p.maturity === '2Y')?.yield;
    const y5 = curveData.find((p) => p.maturity === '5Y')?.yield;
    const y10 = curveData.find((p) => p.maturity === '10Y')?.yield;
    const y30 = curveData.find((p) => p.maturity === '30Y')?.yield;

    return {
      s2s10: y2 != null && y10 != null ? Math.round((y10 - y2) * 100) : null,
      s2s30: y2 != null && y30 != null ? Math.round((y30 - y2) * 100) : null,
      s5s30: y5 != null && y30 != null ? Math.round((y30 - y5) * 100) : null,
      s2s5: y2 != null && y5 != null ? Math.round((y5 - y2) * 100) : null,
    };
  }, [curveData]);

  // Loading state
  if (isLoading) {
    return (
      <div className="flex h-full items-center justify-center bg-bb-bg">
        <div className="text-bb-muted text-sm font-mono animate-pulse">
          Loading yield curve data...
        </div>
      </div>
    );
  }

  // Error state
  if (error) {
    return (
      <div className="flex h-full items-center justify-center bg-bb-bg">
        <div className="text-bb-red text-sm font-mono">
          Error: {(error as Error).message}
        </div>
      </div>
    );
  }

  // Empty state
  if (!curveData || curveData.length === 0) {
    return (
      <div className="flex h-full items-center justify-center bg-bb-bg">
        <div className="text-bb-muted text-sm font-mono">
          No yield curve data available
        </div>
      </div>
    );
  }

  const spreadColor = (val: number | null) =>
    val == null ? 'text-bb-muted' : val > 0 ? 'text-bb-green' : val < 0 ? 'text-bb-red' : 'text-bb-white';

  return (
    <div className="flex flex-col h-full bg-bb-bg overflow-hidden" data-panel={panelId}>
      {/* Header */}
      <div className="flex items-center justify-between px-2 py-1 border-b border-bb-border shrink-0">
        <div className="flex items-center gap-2">
          <span className="text-bb-amber text-sm font-mono font-bold">YAS</span>
          <span className="text-bb-muted text-xs font-mono">
            Yield &amp; Spread Analysis
          </span>
          {ticker && (
            <span className="text-bb-white text-xs font-mono ml-1">{ticker}</span>
          )}
        </div>
        <span className="text-2xs font-mono text-bb-muted">
          US Treasury Curve | {curveData[0]?.date ?? ''}
        </span>
      </div>

      {/* Scrollable content */}
      <div className="flex-1 overflow-y-auto min-h-0 p-2">
        {/* Key Spread Metrics Bar */}
        {spreads && (
          <div className="grid grid-cols-4 gap-px bg-bb-border border border-bb-border mb-3">
            <MetricCell
              label="2s10s Spread"
              value={spreads.s2s10 != null ? `${spreads.s2s10 >= 0 ? '+' : ''}${spreads.s2s10} bps` : '—'}
              colorClass={spreadColor(spreads.s2s10)}
            />
            <MetricCell
              label="2s30s Spread"
              value={spreads.s2s30 != null ? `${spreads.s2s30 >= 0 ? '+' : ''}${spreads.s2s30} bps` : '—'}
              colorClass={spreadColor(spreads.s2s30)}
            />
            <MetricCell
              label="5s30s Spread"
              value={spreads.s5s30 != null ? `${spreads.s5s30 >= 0 ? '+' : ''}${spreads.s5s30} bps` : '—'}
              colorClass={spreadColor(spreads.s5s30)}
            />
            <MetricCell
              label="2s5s Spread"
              value={spreads.s2s5 != null ? `${spreads.s2s5 >= 0 ? '+' : ''}${spreads.s2s5} bps` : '—'}
              colorClass={spreadColor(spreads.s2s5)}
            />
          </div>
        )}

        {/* Bond Analytics Cards */}
        {analytics.map((a) => (
          <BondCard key={a.maturity} analytics={a} />
        ))}

        {/* Full Curve Table */}
        <div className="mt-2">
          <div className="text-xs font-mono font-bold text-bb-amber mb-1 uppercase tracking-wider">
            Full Yield Curve
          </div>
          <CurveSummaryTable data={curveData} />
        </div>
      </div>
    </div>
  );
}
