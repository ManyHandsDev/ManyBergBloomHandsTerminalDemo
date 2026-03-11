'use client';

import { useState, useMemo, Suspense } from 'react';
import type { FunctionScreenProps } from '@/core/types';
import { useOptionsChain } from '@/market-data/hooks';
import { createSeededRng } from '@/shared/seededRng';
import type { VolatilityGrid } from './VolSurface';
import VolSurface from './VolSurface';
import VolHeatmap from './VolHeatmap';

// ============================================================
// GV — Implied Volatility Surface
// Renders 3D vol surface (Three.js) with 2D heatmap fallback
// ============================================================

// ---------------------------------------------------------------------------
// Mock surface generator using seeded RNG
// Produces realistic vol smile/skew with term structure
// ---------------------------------------------------------------------------

function generateMockSurface(ticker: string, spotPrice: number): VolatilityGrid {
  const rng = createSeededRng(`gv-surface-${ticker}`);

  // Generate strikes around spot (-20% to +20%)
  const strikeCount = 11;
  const strikes: number[] = [];
  for (let i = 0; i < strikeCount; i++) {
    const moneyness = -0.20 + (i / (strikeCount - 1)) * 0.40;
    strikes.push(Math.round(spotPrice * (1 + moneyness) * 100) / 100);
  }

  // Tenors in days
  const tenors = [7, 14, 30, 60, 90, 120, 180, 270, 365];

  // Base ATM vol: ~25% with some randomness from ticker
  const baseATMVol = 0.18 + rng() * 0.15;

  const surface: number[][] = [];
  for (let t = 0; t < tenors.length; t++) {
    const row: number[] = [];
    const tenor = tenors[t];

    // Term structure: vol generally decreases with tenor (contango), with noise
    const termFactor = 1 + 0.15 * Math.exp(-tenor / 60);

    for (let s = 0; s < strikeCount; s++) {
      const moneyness = (strikes[s] - spotPrice) / spotPrice;

      // Vol smile: quadratic in moneyness (higher OTM put & call vol)
      const smileEffect = 1.5 * moneyness * moneyness;

      // Skew: OTM puts have higher vol than OTM calls
      const skewEffect = -0.15 * moneyness;

      // Compute IV
      let iv = baseATMVol * termFactor + smileEffect + skewEffect;

      // Add small random noise
      iv += (rng() - 0.5) * 0.01;

      // Clamp to reasonable range
      iv = Math.max(0.05, Math.min(0.90, iv));

      row.push(Math.round(iv * 10000) / 10000);
    }
    surface.push(row);
  }

  return { strikes, tenors, surface };
}

// ---------------------------------------------------------------------------
// Build surface from real options chain data
// ---------------------------------------------------------------------------

function buildSurfaceFromChain(
  chain: { calls: Array<{ strike: number; expiration: string; impliedVolatility: number }>; puts: Array<{ strike: number; expiration: string; impliedVolatility: number }> }
): VolatilityGrid | null {
  // Collect unique strikes and expirations
  const allContracts = [...chain.calls, ...chain.puts];
  if (allContracts.length === 0) return null;

  const strikeSet = new Set<number>();
  const expSet = new Set<string>();

  allContracts.forEach((c) => {
    if (c.impliedVolatility > 0) {
      strikeSet.add(c.strike);
      expSet.add(c.expiration);
    }
  });

  const strikes = Array.from(strikeSet).sort((a, b) => a - b);
  const expirations = Array.from(expSet).sort();

  if (strikes.length < 3 || expirations.length < 2) return null;

  // Build IV map: key = `${exp}-${strike}` → avg IV
  const ivMap = new Map<string, number[]>();
  allContracts.forEach((c) => {
    if (c.impliedVolatility <= 0) return;
    const key = `${c.expiration}-${c.strike}`;
    const arr = ivMap.get(key) || [];
    arr.push(c.impliedVolatility);
    ivMap.set(key, arr);
  });

  // Compute tenors in days from today
  const now = Date.now();
  const tenors = expirations.map((exp) => {
    const days = Math.max(1, Math.round((new Date(exp).getTime() - now) / (1000 * 60 * 60 * 24)));
    return days;
  });

  // Build surface matrix, interpolating missing cells
  const surface: number[][] = [];
  for (let t = 0; t < expirations.length; t++) {
    const row: number[] = [];
    for (let s = 0; s < strikes.length; s++) {
      const key = `${expirations[t]}-${strikes[s]}`;
      const vals = ivMap.get(key);
      if (vals && vals.length > 0) {
        row.push(vals.reduce((a, b) => a + b, 0) / vals.length);
      } else {
        // Simple interpolation: use nearest neighbor
        let nearest = 0.25;
        let bestDist = Infinity;
        for (const [k, v] of ivMap) {
          const [kExp, kStr] = k.split('-');
          if (kExp === expirations[t]) {
            const dist = Math.abs(parseFloat(kStr) - strikes[s]);
            if (dist < bestDist) {
              bestDist = dist;
              nearest = v.reduce((a, b) => a + b, 0) / v.length;
            }
          }
        }
        row.push(nearest);
      }
    }
    surface.push(row);
  }

  return { strikes, tenors, surface };
}

// ---------------------------------------------------------------------------
// View mode toggle tabs
// ---------------------------------------------------------------------------

type ViewMode = '3d' | '2d';

function ViewTabs({
  mode,
  setMode,
  wireframe,
  setWireframe,
}: {
  mode: ViewMode;
  setMode: (m: ViewMode) => void;
  wireframe: boolean;
  setWireframe: (w: boolean) => void;
}) {
  return (
    <div className="flex items-center gap-1">
      <button
        onClick={() => setMode('3d')}
        className={`px-2 py-0.5 text-2xs font-mono border transition-colors ${
          mode === '3d'
            ? 'bg-bb-amber text-black border-bb-amber'
            : 'bg-transparent text-bb-muted border-bb-border hover:text-bb-white'
        }`}
      >
        3D Surface
      </button>
      <button
        onClick={() => setMode('2d')}
        className={`px-2 py-0.5 text-2xs font-mono border transition-colors ${
          mode === '2d'
            ? 'bg-bb-amber text-black border-bb-amber'
            : 'bg-transparent text-bb-muted border-bb-border hover:text-bb-white'
        }`}
      >
        2D Heatmap
      </button>
      {mode === '3d' && (
        <button
          onClick={() => setWireframe(!wireframe)}
          className={`px-2 py-0.5 text-2xs font-mono border transition-colors ml-2 ${
            wireframe
              ? 'bg-bb-blue text-black border-bb-blue'
              : 'bg-transparent text-bb-muted border-bb-border hover:text-bb-white'
          }`}
        >
          Wireframe
        </button>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Stats bar: summary of surface data
// ---------------------------------------------------------------------------

function SurfaceStats({ data }: { data: VolatilityGrid }) {
  const stats = useMemo(() => {
    let min = Infinity;
    let max = -Infinity;
    let sum = 0;
    let count = 0;
    for (const row of data.surface) {
      for (const v of row) {
        if (v < min) min = v;
        if (v > max) max = v;
        sum += v;
        count++;
      }
    }
    const avg = count > 0 ? sum / count : 0;

    // ATM vol (middle strike, shortest tenor)
    const midStrike = Math.floor(data.strikes.length / 2);
    const atmVol = data.surface[0]?.[midStrike] ?? 0;

    return { min, max, avg, atmVol, points: count };
  }, [data]);

  return (
    <div className="flex items-center gap-4 text-2xs font-mono text-bb-muted">
      <span>
        ATM: <span className="text-bb-white">{(stats.atmVol * 100).toFixed(1)}%</span>
      </span>
      <span>
        Min: <span className="text-bb-green">{(stats.min * 100).toFixed(1)}%</span>
      </span>
      <span>
        Max: <span className="text-bb-red">{(stats.max * 100).toFixed(1)}%</span>
      </span>
      <span>
        Avg: <span className="text-bb-white">{(stats.avg * 100).toFixed(1)}%</span>
      </span>
      <span className="text-bb-muted-2">
        {data.strikes.length}×{data.tenors.length} = {stats.points} pts
      </span>
    </div>
  );
}

// ---------------------------------------------------------------------------
// GV Screen
// ---------------------------------------------------------------------------

export default function GV({ panelId, ticker }: FunctionScreenProps) {
  const [viewMode, setViewMode] = useState<ViewMode>('3d');
  const [wireframe, setWireframe] = useState(false);

  // Fetch real options data if ticker available
  const { data: chain, isLoading, error } = useOptionsChain(ticker);

  // Build surface from chain or generate mock
  const surfaceData = useMemo((): VolatilityGrid => {
    // Try to build from real data
    if (chain) {
      const built = buildSurfaceFromChain(chain);
      if (built) return built;
    }

    // Fallback to mock data
    const spotPrice = ticker
      ? // Generate a deterministic spot price from ticker name
        100 + Array.from(ticker).reduce((s, c) => s + c.charCodeAt(0), 0) % 200
      : 150;

    return generateMockSurface(ticker || 'SPY', spotPrice);
  }, [chain, ticker]);

  // No ticker state
  if (!ticker) {
    return (
      <div className="flex flex-col h-full bg-bb-bg" data-panel={panelId}>
        <div className="flex items-center gap-2 px-2 py-1 border-b border-bb-border shrink-0">
          <span className="text-bb-amber text-sm font-mono font-bold">GV</span>
          <span className="text-bb-muted text-xs font-mono">Volatility Surface</span>
        </div>
        <div className="flex-1 flex items-center justify-center">
          <div className="text-bb-muted text-xs font-mono">Load a security to view its volatility surface</div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-bb-bg" data-panel={panelId}>
      {/* Header */}
      <div className="flex items-center justify-between px-2 py-1 border-b border-bb-border shrink-0">
        <div className="flex items-center gap-2">
          <span className="text-bb-amber text-sm font-mono font-bold">GV</span>
          <span className="text-bb-muted text-xs font-mono">Volatility Surface</span>
          <span className="text-bb-white text-xs font-mono font-bold">{ticker}</span>
          {isLoading && (
            <span className="text-bb-muted-2 text-2xs font-mono animate-pulse">Loading...</span>
          )}
          {error && (
            <span className="text-bb-muted-2 text-2xs font-mono">(mock data)</span>
          )}
        </div>
        <ViewTabs
          mode={viewMode}
          setMode={setViewMode}
          wireframe={wireframe}
          setWireframe={setWireframe}
        />
      </div>

      {/* Stats bar */}
      <div className="px-2 py-1 border-b border-bb-border bg-bb-bg-alt shrink-0">
        <SurfaceStats data={surfaceData} />
      </div>

      {/* Visualization */}
      <div className="flex-1 min-h-0 overflow-hidden">
        {viewMode === '3d' ? (
          <Suspense
            fallback={
              <div className="flex items-center justify-center h-full text-bb-muted text-xs font-mono animate-pulse">
                Loading 3D surface...
              </div>
            }
          >
            <VolSurface data={surfaceData} wireframe={wireframe} />
          </Suspense>
        ) : (
          <VolHeatmap data={surfaceData} />
        )}
      </div>

      {/* Footer */}
      <div className="px-2 py-1 border-t border-bb-border bg-bb-bg-alt text-2xs text-bb-muted shrink-0 font-mono">
        <div className="flex justify-between">
          <span>
            {viewMode === '3d'
              ? 'Drag: rotate | Scroll: zoom | Shift+drag: pan'
              : 'Hover cells for details'}
          </span>
          <span>
            Strikes: {surfaceData.strikes[0].toFixed(0)}–{surfaceData.strikes[surfaceData.strikes.length - 1].toFixed(0)}
            {' | '}
            Tenors: {surfaceData.tenors[0]}d–{surfaceData.tenors[surfaceData.tenors.length - 1]}d
          </span>
        </div>
      </div>
    </div>
  );
}
