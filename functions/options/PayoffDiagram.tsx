'use client';

import { useMemo, useRef, useState, useEffect } from 'react';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface PayoffPoint {
  price: number;
  pnl: number;
}

interface PayoffDiagramProps {
  /** Array of { price, pnl } points defining the payoff curve */
  points: PayoffPoint[];
  /** Current underlying spot price, shown as vertical marker */
  spotPrice: number;
  /** Breakeven price levels */
  breakevens: number[];
  /** Max profit (for annotation), Infinity means unlimited */
  maxProfit?: number;
  /** Max loss (for annotation) */
  maxLoss?: number;
}

// ---------------------------------------------------------------------------
// Layout constants
// ---------------------------------------------------------------------------

const MARGIN = { top: 20, right: 20, bottom: 32, left: 56 };

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function niceStep(range: number, targetTicks: number): number {
  const rough = range / targetTicks;
  const pow10 = Math.pow(10, Math.floor(Math.log10(rough)));
  const fraction = rough / pow10;
  let nice: number;
  if (fraction <= 1.5) nice = 1;
  else if (fraction <= 3) nice = 2;
  else if (fraction <= 7) nice = 5;
  else nice = 10;
  return nice * pow10;
}

function generateTicks(min: number, max: number, targetCount: number): number[] {
  const range = max - min;
  if (range <= 0) return [min];
  const step = niceStep(range, targetCount);
  const ticks: number[] = [];
  const start = Math.ceil(min / step) * step;
  for (let v = start; v <= max + step * 0.01; v += step) {
    ticks.push(parseFloat(v.toPrecision(10)));
  }
  return ticks;
}

function formatAxis(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 1000) return (value / 1000).toFixed(1) + 'K';
  if (abs >= 1) return value.toFixed(0);
  return value.toFixed(2);
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function PayoffDiagram({
  points,
  spotPrice,
  breakevens,
  maxProfit,
  maxLoss,
}: PayoffDiagramProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [dims, setDims] = useState({ width: 400, height: 220 });

  // Responsive sizing
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const { width, height } = entries[0].contentRect;
      if (width > 0 && height > 0) setDims({ width, height });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Compute scales and path
  const chart = useMemo(() => {
    if (points.length < 2) return null;

    const w = dims.width - MARGIN.left - MARGIN.right;
    const h = dims.height - MARGIN.top - MARGIN.bottom;
    if (w <= 0 || h <= 0) return null;

    const xMin = points[0].price;
    const xMax = points[points.length - 1].price;
    const pnls = points.map((p) => p.pnl);
    const yMinRaw = Math.min(...pnls);
    const yMaxRaw = Math.max(...pnls);
    // Ensure zero is visible and add padding
    const yPad = Math.max((yMaxRaw - yMinRaw) * 0.1, 1);
    const yMin = Math.min(yMinRaw - yPad, 0);
    const yMax = Math.max(yMaxRaw + yPad, 0);

    const scaleX = (v: number) => ((v - xMin) / (xMax - xMin)) * w;
    const scaleY = (v: number) => h - ((v - yMin) / (yMax - yMin)) * h;

    // Build path data
    const pathParts = points.map(
      (p, i) => `${i === 0 ? 'M' : 'L'}${(MARGIN.left + scaleX(p.price)).toFixed(2)},${(MARGIN.top + scaleY(p.pnl)).toFixed(2)}`
    );
    const pathD = pathParts.join(' ');

    // Build profit/loss fill areas by splitting at zero crossings
    const zeroY = MARGIN.top + scaleY(0);

    // Build filled area: clip above zero (profit) and below zero (loss) separately
    const profitPoints: string[] = [];
    const lossPoints: string[] = [];
    for (let i = 0; i < points.length; i++) {
      const px = MARGIN.left + scaleX(points[i].price);
      const py = MARGIN.top + scaleY(points[i].pnl);
      profitPoints.push(`${px.toFixed(2)},${Math.min(py, zeroY).toFixed(2)}`);
      lossPoints.push(`${px.toFixed(2)},${Math.max(py, zeroY).toFixed(2)}`);
    }

    // Close profit area along zero line
    const firstX = (MARGIN.left + scaleX(points[0].price)).toFixed(2);
    const lastX = (MARGIN.left + scaleX(points[points.length - 1].price)).toFixed(2);
    const profitPath = `M${firstX},${zeroY.toFixed(2)} L${profitPoints.join(' L')} L${lastX},${zeroY.toFixed(2)} Z`;
    const lossPath = `M${firstX},${zeroY.toFixed(2)} L${lossPoints.join(' L')} L${lastX},${zeroY.toFixed(2)} Z`;

    const xTicks = generateTicks(xMin, xMax, Math.min(8, Math.floor(w / 50)));
    const yTicks = generateTicks(yMin, yMax, Math.min(6, Math.floor(h / 30)));

    return { w, h, xMin, xMax, yMin, yMax, scaleX, scaleY, pathD, profitPath, lossPath, zeroY, xTicks, yTicks };
  }, [points, dims]);

  if (!chart || points.length < 2) {
    return (
      <div ref={containerRef} className="w-full h-full flex items-center justify-center">
        <span className="text-bb-muted text-2xs font-mono">Add legs to see payoff diagram</span>
      </div>
    );
  }

  const { w, h, xMin, xMax, yMin, yMax, scaleX, scaleY, pathD, profitPath, lossPath, zeroY, xTicks, yTicks } = chart;

  return (
    <div ref={containerRef} className="w-full h-full">
      <svg width={dims.width} height={dims.height} className="select-none">
        {/* Profit fill (green) */}
        <path d={profitPath} fill="rgba(0,255,0,0.08)" />
        {/* Loss fill (red) */}
        <path d={lossPath} fill="rgba(255,0,0,0.08)" />

        {/* Grid lines */}
        {yTicks.map((v) => {
          const y = MARGIN.top + scaleY(v);
          return (
            <line
              key={`yg-${v}`}
              x1={MARGIN.left}
              x2={MARGIN.left + w}
              y1={y}
              y2={y}
              stroke="#222"
              strokeWidth={1}
            />
          );
        })}

        {/* Zero line */}
        <line
          x1={MARGIN.left}
          x2={MARGIN.left + w}
          y1={zeroY}
          y2={zeroY}
          stroke="#555"
          strokeWidth={1}
          strokeDasharray="4,3"
        />

        {/* Payoff line */}
        <path d={pathD} fill="none" stroke="#FF8C00" strokeWidth={2} />

        {/* Spot price vertical line */}
        {spotPrice >= xMin && spotPrice <= xMax && (
          <>
            <line
              x1={MARGIN.left + scaleX(spotPrice)}
              x2={MARGIN.left + scaleX(spotPrice)}
              y1={MARGIN.top}
              y2={MARGIN.top + h}
              stroke="#4488FF"
              strokeWidth={1}
              strokeDasharray="3,3"
            />
            <text
              x={MARGIN.left + scaleX(spotPrice)}
              y={MARGIN.top - 4}
              textAnchor="middle"
              className="fill-bb-blue text-2xs font-mono"
              fontSize={9}
            >
              Spot
            </text>
          </>
        )}

        {/* Breakeven markers */}
        {breakevens
          .filter((be) => be >= xMin && be <= xMax)
          .map((be, i) => {
            const bx = MARGIN.left + scaleX(be);
            return (
              <g key={`be-${i}`}>
                <line
                  x1={bx}
                  x2={bx}
                  y1={zeroY - 6}
                  y2={zeroY + 6}
                  stroke="#FFDD00"
                  strokeWidth={2}
                />
                <text
                  x={bx}
                  y={zeroY + 16}
                  textAnchor="middle"
                  className="fill-bb-yellow text-2xs font-mono"
                  fontSize={8}
                >
                  {be.toFixed(1)}
                </text>
              </g>
            );
          })}

        {/* X axis labels */}
        {xTicks.map((v) => {
          const x = MARGIN.left + scaleX(v);
          return (
            <text
              key={`xl-${v}`}
              x={x}
              y={MARGIN.top + h + 16}
              textAnchor="middle"
              className="fill-bb-muted font-mono"
              fontSize={9}
            >
              {formatAxis(v)}
            </text>
          );
        })}

        {/* Y axis labels */}
        {yTicks.map((v) => {
          const y = MARGIN.top + scaleY(v);
          return (
            <text
              key={`yl-${v}`}
              x={MARGIN.left - 6}
              y={y + 3}
              textAnchor="end"
              className="fill-bb-muted font-mono"
              fontSize={9}
            >
              {formatAxis(v)}
            </text>
          );
        })}

        {/* Axis labels */}
        <text
          x={MARGIN.left + w / 2}
          y={dims.height - 2}
          textAnchor="middle"
          className="fill-bb-muted-2 font-mono"
          fontSize={9}
        >
          Underlying Price
        </text>
        <text
          x={12}
          y={MARGIN.top + h / 2}
          textAnchor="middle"
          className="fill-bb-muted-2 font-mono"
          fontSize={9}
          transform={`rotate(-90, 12, ${MARGIN.top + h / 2})`}
        >
          P&L ($)
        </text>

        {/* Max Profit / Max Loss annotations */}
        {maxProfit !== undefined && isFinite(maxProfit) && (
          <text
            x={MARGIN.left + w - 4}
            y={MARGIN.top + 12}
            textAnchor="end"
            className="fill-bb-green font-mono"
            fontSize={9}
          >
            Max Profit: ${maxProfit.toFixed(0)}
          </text>
        )}
        {maxProfit !== undefined && !isFinite(maxProfit) && (
          <text
            x={MARGIN.left + w - 4}
            y={MARGIN.top + 12}
            textAnchor="end"
            className="fill-bb-green font-mono"
            fontSize={9}
          >
            Max Profit: Unlimited
          </text>
        )}
        {maxLoss !== undefined && isFinite(maxLoss) && (
          <text
            x={MARGIN.left + w - 4}
            y={MARGIN.top + 24}
            textAnchor="end"
            className="fill-bb-red font-mono"
            fontSize={9}
          >
            Max Loss: ${maxLoss.toFixed(0)}
          </text>
        )}
      </svg>
    </div>
  );
}
