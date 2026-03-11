'use client';

import { useState, useMemo, useCallback, useRef } from 'react';
import { scaleLinear } from 'd3-scale';
import { line, curveMonotoneX } from 'd3-shape';
import type { FunctionScreenProps } from '@/core/types';
import { useOptionsChain } from '@/market-data/hooks';
import { useQuote } from '@/market-data/hooks';
import { createSeededRng } from '@/shared/seededRng';
import type { OptionContract } from '@/shared/types';

// ============================================================
// SKEW — Volatility Skew Chart
// 2D chart of implied volatility vs strike for multiple expiries
// ============================================================

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface SkewPoint {
  strike: number;
  callIV: number;
  putIV: number;
  avgIV: number;
}

interface ExpirySkew {
  expiration: string;
  label: string;
  points: SkewPoint[];
  color: string;
}

// Expiry colors for overlaid curves
const EXPIRY_COLORS = [
  '#00FF00', // green
  '#FF8C00', // amber
  '#4488FF', // blue
  '#FF0000', // red
  '#00DDDD', // cyan
  '#FFDD00', // yellow
];

// ---------------------------------------------------------------------------
// Generate mock skew data when API data is insufficient
// ---------------------------------------------------------------------------

function generateMockSkews(ticker: string, spotPrice: number): ExpirySkew[] {
  const rng = createSeededRng(`skew-${ticker}`);
  const expirations = ['7d', '30d', '60d', '90d', '180d'];
  const dtes = [7, 30, 60, 90, 180];

  // Generate strikes around spot: from 80% to 120%
  const strikeStart = Math.floor(spotPrice * 0.8);
  const strikeEnd = Math.ceil(spotPrice * 1.2);
  const strikeStep = Math.max(1, Math.round((strikeEnd - strikeStart) / 20));
  const strikes: number[] = [];
  for (let s = strikeStart; s <= strikeEnd; s += strikeStep) {
    strikes.push(s);
  }

  return expirations.map((exp, ei) => {
    const dte = dtes[ei];
    // Base ATM vol decreases with time (term structure)
    const baseVol = 0.25 + (rng() - 0.5) * 0.08 - dte * 0.0002;

    const points: SkewPoint[] = strikes.map((strike) => {
      const moneyness = Math.log(strike / spotPrice);

      // Volatility smile/skew: higher vol for OTM puts, mild smile for OTM calls
      const skewFactor = -0.12 * moneyness; // negative skew (puts are more expensive)
      const smileFactor = 0.15 * moneyness * moneyness; // convexity / smile
      const noise = (rng() - 0.5) * 0.01;

      const iv = Math.max(0.05, baseVol + skewFactor + smileFactor + noise);

      // Put vol is slightly higher than call vol for OTM puts
      const putBias = moneyness < 0 ? 0.005 + Math.abs(moneyness) * 0.02 : 0;
      const callIV = iv;
      const putIV = iv + putBias;

      return {
        strike,
        callIV,
        putIV,
        avgIV: (callIV + putIV) / 2,
      };
    });

    return {
      expiration: exp,
      label: `${dte}d`,
      points,
      color: EXPIRY_COLORS[ei % EXPIRY_COLORS.length],
    };
  });
}

/** Extract skew data from real options chain response */
function extractSkewFromChain(
  calls: OptionContract[],
  puts: OptionContract[],
  expiration: string,
  color: string,
): ExpirySkew | null {
  const callByStrike = new Map<number, OptionContract>();
  const putByStrike = new Map<number, OptionContract>();

  for (const c of calls) {
    if (c.expiration === expiration && c.impliedVolatility > 0) {
      callByStrike.set(c.strike, c);
    }
  }
  for (const p of puts) {
    if (p.expiration === expiration && p.impliedVolatility > 0) {
      putByStrike.set(p.strike, p);
    }
  }

  const allStrikes = [...new Set([...callByStrike.keys(), ...putByStrike.keys()])].sort(
    (a, b) => a - b,
  );

  if (allStrikes.length < 3) return null;

  const points: SkewPoint[] = allStrikes.map((strike) => {
    const callIV = callByStrike.get(strike)?.impliedVolatility ?? 0;
    const putIV = putByStrike.get(strike)?.impliedVolatility ?? 0;
    const avgIV = callIV > 0 && putIV > 0 ? (callIV + putIV) / 2 : callIV || putIV;
    return { strike, callIV, putIV, avgIV };
  });

  // Format label from date string
  const expDate = new Date(expiration);
  const now = new Date();
  const dte = Math.max(1, Math.round((expDate.getTime() - now.getTime()) / 86400000));
  const label = `${dte}d (${expiration.slice(5)})`;

  return { expiration, label, points, color };
}

// ---------------------------------------------------------------------------
// Chart dimensions & margins
// ---------------------------------------------------------------------------

const MARGIN = { top: 20, right: 20, bottom: 40, left: 55 };

// ---------------------------------------------------------------------------
// SVG Chart Component
// ---------------------------------------------------------------------------

function SkewChart({
  skews,
  spotPrice,
  width,
  height,
  activeExpiries,
  showPutCall,
}: {
  skews: ExpirySkew[];
  spotPrice: number;
  width: number;
  height: number;
  activeExpiries: Set<string>;
  showPutCall: boolean;
}) {
  const [tooltip, setTooltip] = useState<{
    x: number;
    y: number;
    strike: number;
    ivs: { label: string; iv: number; color: string }[];
  } | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  const innerWidth = width - MARGIN.left - MARGIN.right;
  const innerHeight = height - MARGIN.top - MARGIN.bottom;

  const visibleSkews = useMemo(
    () => skews.filter((s) => activeExpiries.has(s.expiration)),
    [skews, activeExpiries],
  );

  // Compute scales
  const { xScale, yScale } = useMemo(() => {
    const allStrikes = visibleSkews.flatMap((s) => s.points.map((p) => p.strike));
    const allIVs = visibleSkews.flatMap((s) =>
      s.points.flatMap((p) => (showPutCall ? [p.callIV, p.putIV] : [p.avgIV])),
    );

    if (allStrikes.length === 0 || allIVs.length === 0) {
      return {
        xScale: scaleLinear().domain([0, 100]).range([0, innerWidth]),
        yScale: scaleLinear().domain([0, 1]).range([innerHeight, 0]),
      };
    }

    const xMin = Math.min(...allStrikes);
    const xMax = Math.max(...allStrikes);
    const yMin = Math.max(0, Math.min(...allIVs.filter((v) => v > 0)) - 0.02);
    const yMax = Math.max(...allIVs) + 0.02;

    return {
      xScale: scaleLinear().domain([xMin, xMax]).range([0, innerWidth]).nice(),
      yScale: scaleLinear().domain([yMin, yMax]).range([innerHeight, 0]).nice(),
    };
  }, [visibleSkews, innerWidth, innerHeight, showPutCall]);

  // Path generators
  const lineGen = useMemo(
    () =>
      line<SkewPoint>()
        .x((d) => xScale(d.strike))
        .y((d) => yScale(d.avgIV))
        .curve(curveMonotoneX),
    [xScale, yScale],
  );

  const callLineGen = useMemo(
    () =>
      line<SkewPoint>()
        .x((d) => xScale(d.strike))
        .y((d) => yScale(d.callIV))
        .defined((d) => d.callIV > 0)
        .curve(curveMonotoneX),
    [xScale, yScale],
  );

  const putLineGen = useMemo(
    () =>
      line<SkewPoint>()
        .x((d) => xScale(d.strike))
        .y((d) => yScale(d.putIV))
        .defined((d) => d.putIV > 0)
        .curve(curveMonotoneX),
    [xScale, yScale],
  );

  // X axis ticks
  const xTicks = useMemo(() => xScale.ticks(8), [xScale]);
  const yTicks = useMemo(() => yScale.ticks(6), [yScale]);

  // Mouse handler for tooltip
  const handleMouseMove = useCallback(
    (e: React.MouseEvent<SVGSVGElement>) => {
      if (!svgRef.current || visibleSkews.length === 0) return;
      const rect = svgRef.current.getBoundingClientRect();
      const mx = e.clientX - rect.left - MARGIN.left;

      if (mx < 0 || mx > innerWidth) {
        setTooltip(null);
        return;
      }

      const strikeValue = xScale.invert(mx);

      // For each visible skew, find the nearest point
      const ivs = visibleSkews.map((skew) => {
        let closest = skew.points[0];
        let minDist = Infinity;
        for (const p of skew.points) {
          const dist = Math.abs(p.strike - strikeValue);
          if (dist < minDist) {
            minDist = dist;
            closest = p;
          }
        }
        return {
          label: skew.label,
          iv: showPutCall ? closest.avgIV : closest.avgIV,
          color: skew.color,
        };
      });

      // Snap to nearest strike across all skews
      let snapStrike = strikeValue;
      let minDist = Infinity;
      for (const skew of visibleSkews) {
        for (const p of skew.points) {
          const dist = Math.abs(p.strike - strikeValue);
          if (dist < minDist) {
            minDist = dist;
            snapStrike = p.strike;
          }
        }
      }

      setTooltip({
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
        strike: snapStrike,
        ivs,
      });
    },
    [visibleSkews, xScale, innerWidth, showPutCall],
  );

  const spotX = xScale(spotPrice);
  const spotInRange = spotX >= 0 && spotX <= innerWidth;

  return (
    <div className="relative">
      <svg
        ref={svgRef}
        width={width}
        height={height}
        className="bg-bb-bg"
        onMouseMove={handleMouseMove}
        onMouseLeave={() => setTooltip(null)}
      >
        <g transform={`translate(${MARGIN.left},${MARGIN.top})`}>
          {/* Grid lines */}
          {yTicks.map((tick) => (
            <line
              key={`y-${tick}`}
              x1={0}
              x2={innerWidth}
              y1={yScale(tick)}
              y2={yScale(tick)}
              stroke="#222"
              strokeDasharray="2,4"
            />
          ))}
          {xTicks.map((tick) => (
            <line
              key={`x-${tick}`}
              x1={xScale(tick)}
              x2={xScale(tick)}
              y1={0}
              y2={innerHeight}
              stroke="#222"
              strokeDasharray="2,4"
            />
          ))}

          {/* Spot price vertical line */}
          {spotInRange && (
            <>
              <line
                x1={spotX}
                x2={spotX}
                y1={0}
                y2={innerHeight}
                stroke="#FF8C00"
                strokeWidth={1}
                strokeDasharray="4,3"
              />
              <text
                x={spotX}
                y={-6}
                textAnchor="middle"
                fontSize={9}
                fill="#FF8C00"
                fontFamily="monospace"
              >
                Spot
              </text>
            </>
          )}

          {/* Skew curves */}
          {visibleSkews.map((skew) =>
            showPutCall ? (
              <g key={skew.expiration}>
                {/* Call IV — solid line */}
                <path
                  d={callLineGen(skew.points) ?? ''}
                  fill="none"
                  stroke={skew.color}
                  strokeWidth={1.5}
                />
                {/* Put IV — dashed line */}
                <path
                  d={putLineGen(skew.points) ?? ''}
                  fill="none"
                  stroke={skew.color}
                  strokeWidth={1.5}
                  strokeDasharray="4,3"
                  opacity={0.7}
                />
              </g>
            ) : (
              <path
                key={skew.expiration}
                d={lineGen(skew.points) ?? ''}
                fill="none"
                stroke={skew.color}
                strokeWidth={2}
              />
            ),
          )}

          {/* X axis */}
          <line x1={0} x2={innerWidth} y1={innerHeight} y2={innerHeight} stroke="#555" />
          {xTicks.map((tick) => (
            <g key={`xt-${tick}`} transform={`translate(${xScale(tick)},${innerHeight})`}>
              <line y1={0} y2={5} stroke="#555" />
              <text
                y={16}
                textAnchor="middle"
                fontSize={9}
                fill="#888"
                fontFamily="monospace"
              >
                {tick}
              </text>
            </g>
          ))}
          <text
            x={innerWidth / 2}
            y={innerHeight + 32}
            textAnchor="middle"
            fontSize={10}
            fill="#888"
            fontFamily="monospace"
          >
            Strike Price
          </text>

          {/* Y axis */}
          <line x1={0} x2={0} y1={0} y2={innerHeight} stroke="#555" />
          {yTicks.map((tick) => (
            <g key={`yt-${tick}`} transform={`translate(0,${yScale(tick)})`}>
              <line x1={-5} x2={0} stroke="#555" />
              <text
                x={-8}
                textAnchor="end"
                dominantBaseline="middle"
                fontSize={9}
                fill="#888"
                fontFamily="monospace"
              >
                {(tick * 100).toFixed(0)}%
              </text>
            </g>
          ))}
          <text
            x={-40}
            y={innerHeight / 2}
            textAnchor="middle"
            fontSize={10}
            fill="#888"
            fontFamily="monospace"
            transform={`rotate(-90,-40,${innerHeight / 2})`}
          >
            Implied Vol
          </text>

          {/* Tooltip crosshair */}
          {tooltip && (
            <line
              x1={xScale(tooltip.strike)}
              x2={xScale(tooltip.strike)}
              y1={0}
              y2={innerHeight}
              stroke="#555"
              strokeWidth={1}
            />
          )}
        </g>
      </svg>

      {/* Tooltip overlay */}
      {tooltip && (
        <div
          className="absolute pointer-events-none bg-bb-bg border border-bb-border px-2 py-1 z-50 font-mono"
          style={{
            left: Math.min(tooltip.x + 12, width - 160),
            top: Math.max(tooltip.y - 60, 0),
          }}
        >
          <div className="text-bb-amber text-2xs mb-0.5">
            Strike: {tooltip.strike.toFixed(0)}
          </div>
          {tooltip.ivs.map((iv) => (
            <div
              key={iv.label}
              className="text-2xs flex items-center gap-1"
            >
              <span
                className="inline-block w-2 h-2 shrink-0"
                style={{ backgroundColor: iv.color }}
              />
              <span className="text-bb-muted">{iv.label}:</span>
              <span className="text-bb-white">{(iv.iv * 100).toFixed(1)}%</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Put-Call Vol Differential Table
// ---------------------------------------------------------------------------

function PutCallDiffTable({ skews, activeExpiries }: { skews: ExpirySkew[]; activeExpiries: Set<string> }) {
  const visible = skews.filter((s) => activeExpiries.has(s.expiration));
  if (visible.length === 0) return null;

  // Find shared strike range
  const first = visible[0];
  const step = Math.max(1, Math.round(first.points.length / 10));
  const sampledPoints = first.points.filter((_, i) => i % step === 0 || i === first.points.length - 1);

  return (
    <div className="overflow-auto">
      <table className="w-full text-2xs font-mono border-collapse">
        <thead>
          <tr>
            <th className="px-1 py-0.5 text-bb-amber border border-bb-border bg-bb-bg-alt text-right">
              Strike
            </th>
            {visible.map((s) => (
              <th
                key={s.expiration}
                className="px-1 py-0.5 border border-bb-border bg-bb-bg-alt text-right"
                style={{ color: s.color }}
              >
                {s.label} Diff
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sampledPoints.map((sp) => (
            <tr key={sp.strike}>
              <td className="px-1 py-0.5 border border-bb-border text-bb-muted text-right">
                {sp.strike.toFixed(0)}
              </td>
              {visible.map((skew) => {
                const pt = skew.points.find((p) => p.strike === sp.strike);
                if (!pt || pt.callIV === 0 || pt.putIV === 0) {
                  return (
                    <td key={skew.expiration} className="px-1 py-0.5 border border-bb-border text-bb-muted-2 text-right">
                      —
                    </td>
                  );
                }
                const diff = (pt.putIV - pt.callIV) * 100; // in percentage points
                const color = diff > 0.1 ? 'text-bb-red' : diff < -0.1 ? 'text-bb-green' : 'text-bb-white';
                return (
                  <td key={skew.expiration} className={`px-1 py-0.5 border border-bb-border text-right ${color}`}>
                    {diff > 0 ? '+' : ''}{diff.toFixed(2)}pp
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main SKEW Screen
// ---------------------------------------------------------------------------

export default function SKEW({ panelId, ticker }: FunctionScreenProps) {
  const { data: chain, isLoading } = useOptionsChain(ticker);
  const { data: quote } = useQuote(ticker);
  const [showPutCall, setShowPutCall] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const spotPrice = quote?.price ?? 100;

  // Build skew data from chain or mock
  const skews = useMemo(() => {
    if (chain && chain.expirations.length > 0 && chain.calls.length > 0) {
      const results: ExpirySkew[] = [];
      // Take up to 5 expirations
      const exps = chain.expirations.slice(0, 5);
      for (let i = 0; i < exps.length; i++) {
        const skew = extractSkewFromChain(
          chain.calls,
          chain.puts,
          exps[i],
          EXPIRY_COLORS[i % EXPIRY_COLORS.length],
        );
        if (skew) results.push(skew);
      }
      if (results.length > 0) return results;
    }
    // Fallback to mock data
    return generateMockSkews(ticker ?? 'AAPL', spotPrice);
  }, [chain, ticker, spotPrice]);

  // Active expiries selection state
  const [activeExpiries, setActiveExpiries] = useState<Set<string>>(new Set());

  // Initialize active expiries when skews change
  const skewKeys = skews.map((s) => s.expiration).join(',');
  useMemo(() => {
    setActiveExpiries(new Set(skews.map((s) => s.expiration)));
  }, [skewKeys]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggleExpiry = useCallback((exp: string) => {
    setActiveExpiries((prev) => {
      const next = new Set(prev);
      if (next.has(exp)) {
        next.delete(exp);
      } else {
        next.add(exp);
      }
      return next;
    });
  }, []);

  // Responsive chart width
  const [chartWidth, setChartWidth] = useState(600);
  useMemo(() => {
    if (typeof window !== 'undefined') {
      const updateWidth = () => {
        if (containerRef.current) {
          setChartWidth(containerRef.current.clientWidth);
        }
      };
      updateWidth();
      // No resize observer needed — width updates on re-render
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="flex flex-col h-full bg-bb-bg" data-panel={panelId}>
      {/* Header */}
      <div className="flex items-center justify-between px-2 py-1 border-b border-bb-border shrink-0">
        <div className="flex items-center gap-2">
          <span className="text-bb-amber text-sm font-mono font-bold">SKEW</span>
          <span className="text-bb-muted text-xs font-mono">Volatility Skew</span>
        </div>
        <div className="flex items-center gap-2">
          {ticker && <span className="text-bb-muted text-2xs font-mono">{ticker}</span>}
        </div>
      </div>

      {/* Controls bar */}
      <div className="flex items-center gap-2 px-2 py-1 border-b border-bb-border bg-bb-bg-alt shrink-0 flex-wrap">
        {/* Expiry toggles */}
        <span className="text-bb-muted text-2xs font-mono">Expiries:</span>
        {skews.map((skew) => (
          <button
            key={skew.expiration}
            onClick={() => toggleExpiry(skew.expiration)}
            className={`px-1.5 py-0.5 text-2xs font-mono border ${
              activeExpiries.has(skew.expiration)
                ? 'border-current'
                : 'border-bb-border opacity-40'
            }`}
            style={{ color: skew.color }}
          >
            {skew.label}
          </button>
        ))}
        <span className="text-bb-muted-2 text-2xs">|</span>
        {/* Put/Call split toggle */}
        <button
          onClick={() => setShowPutCall((v) => !v)}
          className={`px-1.5 py-0.5 text-2xs font-mono border ${
            showPutCall ? 'border-bb-amber text-bb-amber' : 'border-bb-border text-bb-muted-2'
          }`}
        >
          {showPutCall ? 'Put/Call Split' : 'Average IV'}
        </button>
      </div>

      {/* Loading state */}
      {isLoading && (
        <div className="flex items-center justify-center py-4">
          <span className="text-bb-muted text-xs font-mono animate-pulse">Loading options data...</span>
        </div>
      )}

      {/* Chart + Table */}
      <div className="flex-1 overflow-y-auto min-h-0" ref={containerRef}>
        {/* Chart */}
        <SkewChart
          skews={skews}
          spotPrice={spotPrice}
          width={chartWidth}
          height={Math.max(280, Math.min(400, chartWidth * 0.5))}
          activeExpiries={activeExpiries}
          showPutCall={showPutCall}
        />

        {/* Legend */}
        <div className="flex items-center gap-3 px-2 py-1 border-t border-bb-border text-2xs font-mono">
          {showPutCall && (
            <>
              <span className="text-bb-muted">
                <span className="inline-block w-4 border-t border-current mr-1" />
                Solid = Call IV
              </span>
              <span className="text-bb-muted">
                <span className="inline-block w-4 border-t border-dashed border-current mr-1" />
                Dashed = Put IV
              </span>
              <span className="text-bb-muted-2">|</span>
            </>
          )}
          <span className="text-bb-amber">
            <span className="inline-block w-4 border-t border-dashed border-bb-amber mr-1" />
            Spot Price
          </span>
        </div>

        {/* Put-Call Differential Table */}
        <div className="px-2 py-1">
          <div className="text-xs text-bb-amber font-mono font-bold mb-1 uppercase tracking-wider">
            Put-Call Vol Differential (pp)
          </div>
          <PutCallDiffTable skews={skews} activeExpiries={activeExpiries} />
        </div>
      </div>
    </div>
  );
}
