'use client';

import { useMemo } from 'react';
import type { FunctionScreenProps } from '@/core/types';
import { createSeededRng } from '@/shared/seededRng';
import { formatNumber, formatChange, formatChangePercent } from '@/shared/format';

// ---------------------------------------------------------------------------
// Commodity definitions
// ---------------------------------------------------------------------------

interface CommodityDef {
  name: string;
  basePrice: number;
  unit: string;
}

interface CommodityRow extends CommodityDef {
  price: number;
  change: number;
  changePercent: number;
}

const ENERGY: CommodityDef[] = [
  { name: 'Crude Oil WTI', basePrice: 78.45, unit: '$/bbl' },
  { name: 'Brent Crude', basePrice: 82.30, unit: '$/bbl' },
  { name: 'Natural Gas', basePrice: 2.85, unit: '$/MMBtu' },
  { name: 'Heating Oil', basePrice: 2.62, unit: '$/gal' },
  { name: 'Gasoline RBOB', basePrice: 2.48, unit: '$/gal' },
];

const METALS: CommodityDef[] = [
  { name: 'Gold', basePrice: 2045.60, unit: '$/oz' },
  { name: 'Silver', basePrice: 23.15, unit: '$/oz' },
  { name: 'Copper', basePrice: 3.85, unit: '$/lb' },
  { name: 'Platinum', basePrice: 925.40, unit: '$/oz' },
  { name: 'Palladium', basePrice: 985.20, unit: '$/oz' },
];

const AGRICULTURE: CommodityDef[] = [
  { name: 'Wheat', basePrice: 612.50, unit: '¢/bu' },
  { name: 'Corn', basePrice: 475.25, unit: '¢/bu' },
  { name: 'Soybeans', basePrice: 1245.75, unit: '¢/bu' },
  { name: 'Coffee', basePrice: 185.30, unit: '¢/lb' },
  { name: 'Sugar #11', basePrice: 27.45, unit: '¢/lb' },
  { name: 'Cotton #2', basePrice: 82.60, unit: '¢/lb' },
];

const SECTIONS = [
  { label: 'Energy', defs: ENERGY },
  { label: 'Metals', defs: METALS },
  { label: 'Agriculture', defs: AGRICULTURE },
] as const;

// ---------------------------------------------------------------------------
// Generate deterministic mock prices
// ---------------------------------------------------------------------------

function generateRows(defs: CommodityDef[], rng: () => number): CommodityRow[] {
  return defs.map((def) => {
    const pctMove = (rng() - 0.45) * 4; // slight upward bias, range ~-1.8% to +2.2%
    const change = def.basePrice * (pctMove / 100);
    const price = def.basePrice + change;
    return {
      ...def,
      price,
      change,
      changePercent: pctMove,
    };
  });
}

// ---------------------------------------------------------------------------
// Table section component
// ---------------------------------------------------------------------------

function SectionTable({
  label,
  rows,
}: {
  label: string;
  rows: CommodityRow[];
}) {
  return (
    <div className="mb-1">
      {/* Section header */}
      <div className="px-2 py-1 bg-bb-bg-row border-b border-bb-border">
        <span className="text-xs font-bold text-bb-amber uppercase tracking-wider">
          {label}
        </span>
      </div>

      {/* Rows */}
      {rows.map((row) => {
        const chg = formatChange(row.change, 2);
        const chgPct = formatChangePercent(row.changePercent, 2);

        return (
          <div
            key={row.name}
            className="flex items-center px-2 py-cell-py border-b border-bb-border hover:bg-bb-bg-hover text-xs font-mono"
          >
            <span className="flex-1 min-w-0 text-bb-white truncate">
              {row.name}
            </span>
            <span className="w-20 text-right text-bb-white">
              {formatNumber(row.price, row.basePrice < 10 ? 4 : 2)}
            </span>
            <span className={`w-20 text-right ${chg.className}`}>
              {chg.text}
            </span>
            <span className={`w-20 text-right ${chgPct.className}`}>
              {chgPct.text}
            </span>
            <span className="w-16 text-right text-bb-muted-2">
              {row.unit}
            </span>
          </div>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------------------
// GLCO — Global Commodities Screen
// ---------------------------------------------------------------------------

export default function GLCO({ panelId }: FunctionScreenProps) {
  const sections = useMemo(() => {
    const rng = createSeededRng('glco-commodities');
    return SECTIONS.map((s) => ({
      label: s.label,
      rows: generateRows([...s.defs], rng),
    }));
  }, []);

  const totalCount = sections.reduce((sum, s) => sum + s.rows.length, 0);

  return (
    <div className="flex flex-col h-full bg-bb-bg" data-panel={panelId}>
      {/* Header */}
      <div className="flex items-center justify-between px-2 py-1 border-b border-bb-border shrink-0">
        <div className="flex items-center gap-2">
          <span className="text-bb-amber text-sm font-mono font-bold">GLCO</span>
          <span className="text-bb-muted text-xs font-mono">Global Commodities</span>
          <span className="text-2xs text-bb-muted font-mono">
            {totalCount} commodities
          </span>
        </div>
      </div>

      {/* Column headers */}
      <div className="flex items-center px-2 py-1 border-b border-bb-border bg-bb-bg-alt text-2xs font-mono text-bb-muted shrink-0">
        <span className="flex-1 min-w-0">Name</span>
        <span className="w-20 text-right">Last</span>
        <span className="w-20 text-right">Change</span>
        <span className="w-20 text-right">Chg %</span>
        <span className="w-16 text-right">Unit</span>
      </div>

      {/* Scrollable content */}
      <div className="flex-1 overflow-y-auto min-h-0">
        {sections.map((section) => (
          <SectionTable
            key={section.label}
            label={section.label}
            rows={section.rows}
          />
        ))}
      </div>
    </div>
  );
}
