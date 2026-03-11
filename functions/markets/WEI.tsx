'use client';

import { useMemo } from 'react';
import type { FunctionScreenProps } from '@/core/types';
import { createSeededRng } from '@/shared/seededRng';
import { formatNumber, formatChangePercent } from '@/shared/format';

// ---------------------------------------------------------------------------
// World index definitions grouped by region
// ---------------------------------------------------------------------------

interface IndexDef {
  symbol: string;
  name: string;
  basePrice: number;
}

interface RegionGroup {
  region: string;
  indices: IndexDef[];
}

const REGIONS: RegionGroup[] = [
  {
    region: 'Americas',
    indices: [
      { symbol: 'SPX', name: 'S&P 500', basePrice: 5320 },
      { symbol: 'INDU', name: 'Dow Jones Ind Avg', basePrice: 39875 },
      { symbol: 'CCMP', name: 'NASDAQ Composite', basePrice: 16742 },
      { symbol: 'SPTSX', name: 'S&P/TSX Composite', basePrice: 22145 },
      { symbol: 'IBOV', name: 'Bovespa', basePrice: 127430 },
    ],
  },
  {
    region: 'Europe',
    indices: [
      { symbol: 'UKX', name: 'FTSE 100', basePrice: 8275 },
      { symbol: 'DAX', name: 'DAX', basePrice: 18350 },
      { symbol: 'CAC', name: 'CAC 40', basePrice: 8050 },
      { symbol: 'SX5E', name: 'Euro Stoxx 50', basePrice: 4985 },
      { symbol: 'IBEX', name: 'IBEX 35', basePrice: 11240 },
    ],
  },
  {
    region: 'Asia-Pacific',
    indices: [
      { symbol: 'NKY', name: 'Nikkei 225', basePrice: 38420 },
      { symbol: 'HSI', name: 'Hang Seng', basePrice: 18530 },
      { symbol: 'SHCOMP', name: 'Shanghai Composite', basePrice: 3088 },
      { symbol: 'KOSPI', name: 'KOSPI', basePrice: 2715 },
      { symbol: 'AS51', name: 'S&P/ASX 200', basePrice: 7820 },
    ],
  },
];

// ---------------------------------------------------------------------------
// Generate deterministic mock data
// ---------------------------------------------------------------------------

interface IndexData {
  symbol: string;
  name: string;
  last: number;
  change: number;
  changePercent: number;
}

function generateMockData(): IndexData[] {
  const rng = createSeededRng('wei-indices-2026');
  const results: IndexData[] = [];

  for (const group of REGIONS) {
    for (const idx of group.indices) {
      const changePct = (rng() - 0.45) * 3; // slight upward bias, range ~-1.35% to +1.65%
      const change = idx.basePrice * (changePct / 100);
      const last = idx.basePrice + change;
      results.push({
        symbol: idx.symbol,
        name: idx.name,
        last,
        change,
        changePercent: changePct,
      });
    }
  }

  return results;
}

// ---------------------------------------------------------------------------
// Region table component
// ---------------------------------------------------------------------------

function RegionTable({
  region,
  indices,
  data,
}: {
  region: string;
  indices: IndexDef[];
  data: Map<string, IndexData>;
}) {
  return (
    <div className="mb-1">
      {/* Region header */}
      <div className="px-2 py-1 bg-bb-bg-alt border-b border-bb-border">
        <span className="text-xs font-bold text-bb-amber uppercase tracking-wider">
          {region}
        </span>
      </div>

      {/* Column headers */}
      <div className="grid grid-cols-[1fr_5rem_6rem_5rem_2rem] px-2 py-0.5 border-b border-bb-border bg-bb-bg-row text-2xs text-bb-muted font-mono">
        <span>Index</span>
        <span className="text-right">Last</span>
        <span className="text-right">Change</span>
        <span className="text-right">Chg%</span>
        <span />
      </div>

      {/* Rows */}
      {indices.map((idx) => {
        const d = data.get(idx.symbol);
        if (!d) return null;

        const chgPct = formatChangePercent(d.changePercent);
        const isUp = d.change > 0;
        const isDown = d.change < 0;
        const colorClass = isUp ? 'text-bb-green' : isDown ? 'text-bb-red' : 'text-bb-white';
        const arrow = isUp ? '▲' : isDown ? '▼' : '';

        return (
          <div
            key={idx.symbol}
            className="grid grid-cols-[1fr_5rem_6rem_5rem_2rem] px-2 py-1 border-b border-bb-border hover:bg-bb-bg-hover transition-colors"
          >
            <div className="min-w-0">
              <span className="text-xs text-bb-white font-mono">{d.name}</span>
              <span className="text-2xs text-bb-muted ml-2 font-mono">{d.symbol}</span>
            </div>
            <span className={`text-xs font-mono text-right ${colorClass}`}>
              {formatNumber(d.last, d.last >= 10000 ? 0 : 2)}
            </span>
            <span className={`text-xs font-mono text-right ${colorClass}`}>
              {d.change > 0 ? '+' : ''}{formatNumber(d.change, d.last >= 10000 ? 0 : 2)}
            </span>
            <span className={`text-xs font-mono text-right ${chgPct.className}`}>
              {chgPct.text}
            </span>
            <span className={`text-xs text-right ${colorClass}`}>
              {arrow}
            </span>
          </div>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------------------
// WEI — World Equity Indices screen
// ---------------------------------------------------------------------------

export default function WEI({ panelId }: FunctionScreenProps) {
  const dataMap = useMemo(() => {
    const items = generateMockData();
    const map = new Map<string, IndexData>();
    for (const item of items) {
      map.set(item.symbol, item);
    }
    return map;
  }, []);

  // Summary stats
  const allItems = useMemo(() => Array.from(dataMap.values()), [dataMap]);
  const advancers = allItems.filter((d) => d.change > 0).length;
  const decliners = allItems.filter((d) => d.change < 0).length;
  const unchanged = allItems.length - advancers - decliners;

  return (
    <div className="flex flex-col h-full bg-bb-bg" data-panel={panelId}>
      {/* Header */}
      <div className="flex items-center justify-between px-2 py-1 border-b border-bb-border shrink-0">
        <div className="flex items-center gap-2">
          <span className="text-bb-amber text-sm font-mono font-bold">WEI</span>
          <span className="text-bb-muted text-xs font-mono">World Equity Indices</span>
        </div>
        <div className="flex items-center gap-3 text-2xs font-mono">
          <span className="text-bb-green">{advancers} Adv</span>
          <span className="text-bb-red">{decliners} Dec</span>
          <span className="text-bb-muted">{unchanged} Unch</span>
        </div>
      </div>

      {/* Scrollable content */}
      <div className="flex-1 overflow-y-auto min-h-0">
        {REGIONS.map((group) => (
          <RegionTable
            key={group.region}
            region={group.region}
            indices={group.indices}
            data={dataMap}
          />
        ))}
      </div>
    </div>
  );
}
