'use client';

import { useState, useMemo } from 'react';
import type { FunctionScreenProps } from '@/core/types';
import { createSeededRng } from '@/shared/seededRng';
import { formatNumber } from '@/shared/format';

// ============================================================
// SPLC — Supply Chain
// Table of key suppliers and customers with company name,
// relationship type, revenue exposure %, and geographic region
// ============================================================

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type RelationType = 'Supplier' | 'Customer';

interface SupplyChainEntry {
  company: string;
  ticker: string;
  type: RelationType;
  product: string;
  revenueExposure: number; // percentage 0-100
  region: string;
  riskLevel: 'Low' | 'Medium' | 'High';
}

// ---------------------------------------------------------------------------
// Mock data
// ---------------------------------------------------------------------------

const SUPPLIER_TEMPLATES: Omit<SupplyChainEntry, 'revenueExposure' | 'riskLevel'>[] = [
  { company: 'Taiwan Semiconductor', ticker: 'TSM', type: 'Supplier', product: 'Semiconductor Fab', region: 'Asia-Pacific' },
  { company: 'Samsung Electronics', ticker: '005930.KS', type: 'Supplier', product: 'Memory & Display', region: 'Asia-Pacific' },
  { company: 'Foxconn Technology', ticker: '2354.TW', type: 'Supplier', product: 'Assembly & Manufacturing', region: 'Asia-Pacific' },
  { company: 'Intel Corporation', ticker: 'INTC', type: 'Supplier', product: 'Processors & Chips', region: 'North America' },
  { company: 'Broadcom Inc', ticker: 'AVGO', type: 'Supplier', product: 'Network Semiconductors', region: 'North America' },
  { company: 'Corning Inc', ticker: 'GLW', type: 'Supplier', product: 'Glass & Optics', region: 'North America' },
  { company: 'Murata Manufacturing', ticker: '6981.T', type: 'Supplier', product: 'Electronic Components', region: 'Asia-Pacific' },
  { company: 'Texas Instruments', ticker: 'TXN', type: 'Supplier', product: 'Analog Chips', region: 'North America' },
  { company: 'SK Hynix', ticker: '000660.KS', type: 'Supplier', product: 'DRAM & NAND', region: 'Asia-Pacific' },
  { company: 'Infineon Technologies', ticker: 'IFX.DE', type: 'Supplier', product: 'Power Semiconductors', region: 'Europe' },
  { company: 'STMicroelectronics', ticker: 'STM', type: 'Supplier', product: 'Mixed-Signal ICs', region: 'Europe' },
  { company: 'Jabil Inc', ticker: 'JBL', type: 'Supplier', product: 'EMS Manufacturing', region: 'North America' },
];

const CUSTOMER_TEMPLATES: Omit<SupplyChainEntry, 'revenueExposure' | 'riskLevel'>[] = [
  { company: 'Amazon.com Inc', ticker: 'AMZN', type: 'Customer', product: 'Cloud & Enterprise', region: 'North America' },
  { company: 'Best Buy Co', ticker: 'BBY', type: 'Customer', product: 'Retail Distribution', region: 'North America' },
  { company: 'Verizon Communications', ticker: 'VZ', type: 'Customer', product: 'Telecom Services', region: 'North America' },
  { company: 'AT&T Inc', ticker: 'T', type: 'Customer', product: 'Telecom Distribution', region: 'North America' },
  { company: 'Walmart Inc', ticker: 'WMT', type: 'Customer', product: 'Retail Channel', region: 'North America' },
  { company: 'Deutsche Telekom', ticker: 'DTE.DE', type: 'Customer', product: 'European Telecom', region: 'Europe' },
  { company: 'SoftBank Group', ticker: '9984.T', type: 'Customer', product: 'Asian Distribution', region: 'Asia-Pacific' },
  { company: 'Alphabet Inc', ticker: 'GOOGL', type: 'Customer', product: 'Cloud & Ad Platform', region: 'North America' },
  { company: 'Microsoft Corp', ticker: 'MSFT', type: 'Customer', product: 'Enterprise Software', region: 'North America' },
  { company: 'Tencent Holdings', ticker: '0700.HK', type: 'Customer', product: 'Tech Platform', region: 'Asia-Pacific' },
];

function generateSupplyChain(ticker: string): SupplyChainEntry[] {
  const rng = createSeededRng(`splc-${ticker}`);

  // Pick random subset of suppliers and customers
  const supplierCount = 5 + Math.floor(rng() * 4); // 5-8 suppliers
  const customerCount = 4 + Math.floor(rng() * 4); // 4-7 customers

  const shuffled = <T,>(arr: T[]): T[] => {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };

  const suppliers = shuffled(SUPPLIER_TEMPLATES)
    .filter((s) => s.ticker !== ticker)
    .slice(0, supplierCount)
    .map((s) => {
      const exposure = 2 + rng() * 18; // 2-20%
      const risk = exposure > 12 ? 'High' : exposure > 6 ? 'Medium' : 'Low';
      return { ...s, revenueExposure: exposure, riskLevel: risk } as SupplyChainEntry;
    });

  const customers = shuffled(CUSTOMER_TEMPLATES)
    .filter((c) => c.ticker !== ticker)
    .slice(0, customerCount)
    .map((c) => {
      const exposure = 3 + rng() * 22; // 3-25%
      const risk = exposure > 15 ? 'High' : exposure > 8 ? 'Medium' : 'Low';
      return { ...c, revenueExposure: exposure, riskLevel: risk } as SupplyChainEntry;
    });

  return [...suppliers, ...customers].sort((a, b) => b.revenueExposure - a.revenueExposure);
}

// ---------------------------------------------------------------------------
// Visual helpers
// ---------------------------------------------------------------------------

function riskColor(risk: 'Low' | 'Medium' | 'High'): string {
  switch (risk) {
    case 'Low': return 'text-bb-green';
    case 'Medium': return 'text-bb-amber';
    case 'High': return 'text-bb-red';
  }
}

function typeColor(type: RelationType): string {
  return type === 'Supplier' ? 'text-bb-cyan' : 'text-bb-yellow';
}

// ---------------------------------------------------------------------------
// Main SPLC Screen
// ---------------------------------------------------------------------------

export default function SPLC({ panelId, ticker }: FunctionScreenProps) {
  const [filter, setFilter] = useState<'all' | 'Supplier' | 'Customer'>('all');
  const [sortBy, setSortBy] = useState<'exposure' | 'name' | 'region'>('exposure');

  const entries = useMemo(() => (ticker ? generateSupplyChain(ticker) : []), [ticker]);

  const filtered = useMemo(() => {
    let result = filter === 'all' ? entries : entries.filter((e) => e.type === filter);
    switch (sortBy) {
      case 'exposure':
        result = [...result].sort((a, b) => b.revenueExposure - a.revenueExposure);
        break;
      case 'name':
        result = [...result].sort((a, b) => a.company.localeCompare(b.company));
        break;
      case 'region':
        result = [...result].sort((a, b) => a.region.localeCompare(b.region));
        break;
    }
    return result;
  }, [entries, filter, sortBy]);

  const supplierCount = entries.filter((e) => e.type === 'Supplier').length;
  const customerCount = entries.filter((e) => e.type === 'Customer').length;
  const totalExposure = filtered.reduce((s, e) => s + e.revenueExposure, 0);

  if (!ticker) {
    return (
      <div className="flex items-center justify-center h-full text-bb-muted text-xs font-mono">
        No security loaded. Type a ticker in the command bar.
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-bb-bg" data-panel={panelId}>
      {/* Header */}
      <div className="flex items-center justify-between px-2 py-1 border-b border-bb-border shrink-0">
        <div className="flex items-center gap-2">
          <span className="text-bb-amber text-sm font-mono font-bold">SPLC</span>
          <span className="text-bb-muted text-xs font-mono">Supply Chain</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-bb-muted text-2xs font-mono">{ticker}</span>
          <span className="text-bb-muted-2 text-2xs font-mono">
            {supplierCount} suppliers / {customerCount} customers
          </span>
        </div>
      </div>

      {/* Filter bar */}
      <div className="flex items-center gap-2 px-2 py-1 border-b border-bb-border bg-bb-bg-alt shrink-0">
        <span className="text-bb-muted text-2xs font-mono">Filter:</span>
        {(['all', 'Supplier', 'Customer'] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`px-1.5 py-0.5 text-2xs font-mono border ${
              filter === f ? 'border-bb-amber text-bb-amber' : 'border-bb-border text-bb-muted-2'
            }`}
          >
            {f === 'all' ? 'All' : f + 's'}
          </button>
        ))}
        <span className="text-bb-muted-2 text-2xs mx-1">|</span>
        <span className="text-bb-muted text-2xs font-mono">Sort:</span>
        {(['exposure', 'name', 'region'] as const).map((s) => (
          <button
            key={s}
            onClick={() => setSortBy(s)}
            className={`px-1.5 py-0.5 text-2xs font-mono border ${
              sortBy === s ? 'border-bb-amber text-bb-amber' : 'border-bb-border text-bb-muted-2'
            }`}
          >
            {s === 'exposure' ? 'Exposure' : s === 'name' ? 'Name' : 'Region'}
          </button>
        ))}
      </div>

      {/* Table */}
      <div className="flex-1 overflow-y-auto min-h-0">
        {/* Column headers */}
        <div className="flex items-center px-2 py-1 border-b border-bb-border bg-bb-bg-alt text-2xs font-mono text-bb-muted shrink-0 sticky top-0">
          <span className="w-36 shrink-0">Company</span>
          <span className="w-16 shrink-0">Ticker</span>
          <span className="w-16 shrink-0">Type</span>
          <span className="flex-1 min-w-0">Product / Service</span>
          <span className="w-20 text-right shrink-0">Exposure</span>
          <span className="w-24 text-right shrink-0">Region</span>
          <span className="w-12 text-right shrink-0">Risk</span>
        </div>

        {/* Rows */}
        {filtered.map((entry) => (
          <div
            key={`${entry.ticker}-${entry.type}`}
            className="flex items-center px-2 py-cell-py border-b border-bb-border hover:bg-bb-bg-hover text-xs font-mono"
          >
            <span className="w-36 shrink-0 text-bb-white truncate">{entry.company}</span>
            <span className="w-16 shrink-0 text-bb-amber">{entry.ticker}</span>
            <span className={`w-16 shrink-0 ${typeColor(entry.type)}`}>{entry.type}</span>
            <span className="flex-1 min-w-0 text-bb-muted truncate">{entry.product}</span>
            <span className="w-20 text-right shrink-0 text-bb-white">
              {/* Exposure bar */}
              <span className="inline-flex items-center gap-1">
                <span
                  className="inline-block h-2 bg-bb-amber"
                  style={{ width: `${Math.min(60, entry.revenueExposure * 3)}px`, opacity: 0.6 }}
                />
                {formatNumber(entry.revenueExposure, 1)}%
              </span>
            </span>
            <span className="w-24 text-right shrink-0 text-bb-muted">{entry.region}</span>
            <span className={`w-12 text-right shrink-0 ${riskColor(entry.riskLevel)}`}>
              {entry.riskLevel}
            </span>
          </div>
        ))}

        {/* Summary row */}
        <div className="flex items-center px-2 py-1 border-t border-bb-border bg-bb-bg-alt text-xs font-mono">
          <span className="text-bb-muted flex-1">
            {filtered.length} relationships shown
          </span>
          <span className="text-bb-muted">
            Total Exposure: <span className="text-bb-white">{formatNumber(totalExposure, 1)}%</span>
          </span>
        </div>
      </div>
    </div>
  );
}
