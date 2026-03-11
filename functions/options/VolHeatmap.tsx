'use client';

import { useMemo, useState, useCallback, useRef, useEffect } from 'react';
import { scaleLinear } from '@visx/scale';
import type { VolatilityGrid } from './VolSurface';

// ============================================================
// VolHeatmap — 2D Implied Volatility Heatmap (SVG)
// Fallback for mobile / no-WebGL / accessibility
// ============================================================

// Color gradient matching the 3D surface: blue → green → yellow → red
function volToColor(vol: number, minVol: number, maxVol: number): string {
  const range = maxVol - minVol || 0.01;
  const t = Math.max(0, Math.min(1, (vol - minVol) / range));

  let r: number, g: number, b: number;
  if (t < 0.33) {
    const u = t / 0.33;
    r = 0;
    g = Math.round((0.4 + u * 0.6) * 255);
    b = Math.round((1 - u * 0.5) * 255);
  } else if (t < 0.67) {
    const u = (t - 0.33) / 0.34;
    r = Math.round(u * 255);
    g = 255;
    b = 0;
  } else {
    const u = (t - 0.67) / 0.33;
    r = 255;
    g = Math.round((1 - u) * 255);
    b = 0;
  }
  return `rgb(${r},${g},${b})`;
}

interface TooltipData {
  strike: number;
  tenor: number;
  vol: number;
  x: number;
  y: number;
}

const MARGIN = { top: 30, right: 20, bottom: 50, left: 60 };

export default function VolHeatmap({
  data,
}: {
  data: VolatilityGrid;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [dims, setDims] = useState({ width: 600, height: 400 });
  const [tooltip, setTooltip] = useState<TooltipData | null>(null);

  // Responsive sizing
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry) {
        setDims({
          width: Math.max(300, entry.contentRect.width),
          height: Math.max(200, entry.contentRect.height),
        });
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const { strikes, tenors, surface } = data;
  const sCount = strikes.length;
  const tCount = tenors.length;

  // Find vol range
  const { minVol, maxVol } = useMemo(() => {
    let min = Infinity;
    let max = -Infinity;
    for (let t = 0; t < tCount; t++) {
      for (let s = 0; s < sCount; s++) {
        const v = surface[t][s];
        if (v < min) min = v;
        if (v > max) max = v;
      }
    }
    return { minVol: min, maxVol: max };
  }, [surface, sCount, tCount]);

  const innerWidth = dims.width - MARGIN.left - MARGIN.right;
  const innerHeight = dims.height - MARGIN.top - MARGIN.bottom;

  const cellWidth = innerWidth / sCount;
  const cellHeight = innerHeight / tCount;

  // Scales for axis ticks
  const xScale = useMemo(
    () =>
      scaleLinear<number>({
        domain: [0, sCount],
        range: [0, innerWidth],
      }),
    [sCount, innerWidth]
  );

  const yScale = useMemo(
    () =>
      scaleLinear<number>({
        domain: [0, tCount],
        range: [0, innerHeight],
      }),
    [tCount, innerHeight]
  );

  const handleMouseMove = useCallback(
    (tIdx: number, sIdx: number, e: React.MouseEvent<SVGRectElement>) => {
      const rect = e.currentTarget.closest('svg')?.getBoundingClientRect();
      if (!rect) return;
      setTooltip({
        strike: strikes[sIdx],
        tenor: tenors[tIdx],
        vol: surface[tIdx][sIdx],
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
      });
    },
    [strikes, tenors, surface]
  );

  const handleMouseLeave = useCallback(() => setTooltip(null), []);

  // Show fewer axis labels if space is tight
  const strikeStep = Math.max(1, Math.floor(sCount / Math.min(12, Math.floor(innerWidth / 40))));
  const tenorStep = Math.max(1, Math.floor(tCount / Math.min(10, Math.floor(innerHeight / 25))));

  return (
    <div ref={containerRef} className="w-full h-full relative">
      <svg width={dims.width} height={dims.height} className="font-mono">
        <g transform={`translate(${MARGIN.left},${MARGIN.top})`}>
          {/* Heatmap cells */}
          {tenors.map((_, tIdx) =>
            strikes.map((_, sIdx) => {
              const vol = surface[tIdx][sIdx];
              return (
                <rect
                  key={`${tIdx}-${sIdx}`}
                  x={xScale(sIdx)}
                  y={yScale(tIdx)}
                  width={cellWidth + 0.5}
                  height={cellHeight + 0.5}
                  fill={volToColor(vol, minVol, maxVol)}
                  stroke="none"
                  onMouseMove={(e) => handleMouseMove(tIdx, sIdx, e)}
                  onMouseLeave={handleMouseLeave}
                  className="cursor-crosshair"
                />
              );
            })
          )}

          {/* Cell value labels (only if cells are large enough) */}
          {cellWidth > 35 && cellHeight > 18 &&
            tenors.map((_, tIdx) =>
              strikes.map((_, sIdx) => {
                const vol = surface[tIdx][sIdx];
                return (
                  <text
                    key={`lbl-${tIdx}-${sIdx}`}
                    x={xScale(sIdx) + cellWidth / 2}
                    y={yScale(tIdx) + cellHeight / 2}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fontSize={9}
                    fill="#000"
                    fontWeight="bold"
                    pointerEvents="none"
                  >
                    {(vol * 100).toFixed(1)}
                  </text>
                );
              })
            )}

          {/* X axis: strikes */}
          {strikes.map((strike, i) => {
            if (i % strikeStep !== 0) return null;
            return (
              <g key={`xt-${i}`} transform={`translate(${xScale(i) + cellWidth / 2}, ${innerHeight})`}>
                <line y1={0} y2={5} stroke="#555" />
                <text y={16} textAnchor="middle" fontSize={10} fill="#888">
                  {strike.toFixed(0)}
                </text>
              </g>
            );
          })}

          {/* Y axis: tenors */}
          {tenors.map((tenor, i) => {
            if (i % tenorStep !== 0) return null;
            return (
              <g key={`yt-${i}`} transform={`translate(0, ${yScale(i) + cellHeight / 2})`}>
                <line x1={-5} x2={0} stroke="#555" />
                <text x={-8} textAnchor="end" dominantBaseline="middle" fontSize={10} fill="#888">
                  {tenor}d
                </text>
              </g>
            );
          })}

          {/* Axis titles */}
          <text
            x={innerWidth / 2}
            y={innerHeight + 38}
            textAnchor="middle"
            fontSize={11}
            fill="#FF8C00"
          >
            Strike
          </text>
          <text
            x={-40}
            y={innerHeight / 2}
            textAnchor="middle"
            dominantBaseline="middle"
            fontSize={11}
            fill="#FF8C00"
            transform={`rotate(-90, -40, ${innerHeight / 2})`}
          >
            Tenor (DTE)
          </text>
        </g>

        {/* Color legend */}
        <defs>
          <linearGradient id="vol-heatmap-grad" x1="0%" x2="100%">
            <stop offset="0%" stopColor={volToColor(minVol, minVol, maxVol)} />
            <stop offset="33%" stopColor={volToColor(minVol + (maxVol - minVol) * 0.33, minVol, maxVol)} />
            <stop offset="67%" stopColor={volToColor(minVol + (maxVol - minVol) * 0.67, minVol, maxVol)} />
            <stop offset="100%" stopColor={volToColor(maxVol, minVol, maxVol)} />
          </linearGradient>
        </defs>
        <g transform={`translate(${MARGIN.left}, ${dims.height - 14})`}>
          <text x={0} y={0} fontSize={9} fill="#888" dominantBaseline="middle">
            {(minVol * 100).toFixed(0)}%
          </text>
          <rect x={30} y={-5} width={100} height={10} fill="url(#vol-heatmap-grad)" stroke="#333" />
          <text x={135} y={0} fontSize={9} fill="#888" dominantBaseline="middle">
            {(maxVol * 100).toFixed(0)}%
          </text>
          <text x={155} y={0} fontSize={9} fill="#555" dominantBaseline="middle">
            IV
          </text>
        </g>
      </svg>

      {/* Tooltip */}
      {tooltip && (
        <div
          className="absolute pointer-events-none bg-bb-bg-alt border border-bb-border px-2 py-1 text-2xs font-mono z-50 shadow-lg"
          style={{
            left: Math.min(tooltip.x + 12, dims.width - 130),
            top: Math.max(tooltip.y - 50, 4),
          }}
        >
          <div className="text-bb-amber font-bold mb-0.5">IV: {(tooltip.vol * 100).toFixed(2)}%</div>
          <div className="text-bb-muted">Strike: {tooltip.strike.toFixed(1)}</div>
          <div className="text-bb-muted">Tenor: {tooltip.tenor}d</div>
        </div>
      )}
    </div>
  );
}
