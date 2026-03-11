'use client';

import { useMemo, useState } from 'react';
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  flexRender,
  createColumnHelper,
  type SortingState,
} from '@tanstack/react-table';
import type { FunctionScreenProps } from '@/core/types';
import { useCompanyProfile, useQuote } from '@/market-data/hooks';
import { formatNumber, formatCompact } from '@/shared/format';
import { createSeededRng } from '@/shared/seededRng';

// ============================================================
// RV — Relative Valuation (Peer Comparison)
// Valuation multiples comparison with DataGrid + bar charts
// ============================================================

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface PeerValuation {
  ticker: string;
  name: string;
  price: number;
  marketCap: number;
  peRatio: number | null;
  pbRatio: number | null;
  psRatio: number | null;
  evEbitda: number | null;
  dividendYield: number | null;
  isTarget: boolean; // true for the loaded ticker
}

// ---------------------------------------------------------------------------
// Mock peer generation
// ---------------------------------------------------------------------------

const SECTOR_PEERS: Record<string, { ticker: string; name: string }[]> = {
  Technology: [
    { ticker: 'MSFT', name: 'Microsoft Corp' },
    { ticker: 'GOOGL', name: 'Alphabet Inc' },
    { ticker: 'META', name: 'Meta Platforms' },
    { ticker: 'AMZN', name: 'Amazon.com Inc' },
    { ticker: 'NVDA', name: 'NVIDIA Corp' },
    { ticker: 'CRM', name: 'Salesforce Inc' },
    { ticker: 'ADBE', name: 'Adobe Inc' },
    { ticker: 'ORCL', name: 'Oracle Corp' },
  ],
  'Financial Services': [
    { ticker: 'JPM', name: 'JPMorgan Chase' },
    { ticker: 'BAC', name: 'Bank of America' },
    { ticker: 'WFC', name: 'Wells Fargo' },
    { ticker: 'GS', name: 'Goldman Sachs' },
    { ticker: 'MS', name: 'Morgan Stanley' },
    { ticker: 'C', name: 'Citigroup Inc' },
  ],
  Healthcare: [
    { ticker: 'JNJ', name: 'Johnson & Johnson' },
    { ticker: 'UNH', name: 'UnitedHealth' },
    { ticker: 'PFE', name: 'Pfizer Inc' },
    { ticker: 'ABBV', name: 'AbbVie Inc' },
    { ticker: 'MRK', name: 'Merck & Co' },
    { ticker: 'LLY', name: 'Eli Lilly' },
  ],
  'Consumer Cyclical': [
    { ticker: 'TSLA', name: 'Tesla Inc' },
    { ticker: 'HD', name: 'Home Depot' },
    { ticker: 'NKE', name: 'Nike Inc' },
    { ticker: 'MCD', name: "McDonald's" },
    { ticker: 'SBUX', name: 'Starbucks' },
    { ticker: 'TGT', name: 'Target Corp' },
  ],
  default: [
    { ticker: 'SPY', name: 'S&P 500 ETF' },
    { ticker: 'AAPL', name: 'Apple Inc' },
    { ticker: 'MSFT', name: 'Microsoft Corp' },
    { ticker: 'GOOGL', name: 'Alphabet Inc' },
    { ticker: 'AMZN', name: 'Amazon.com Inc' },
    { ticker: 'NVDA', name: 'NVIDIA Corp' },
  ],
};

function generatePeers(
  ticker: string,
  profile: { name: string; sector: string; marketCap: number; peRatio: number | null; dividendYield: number | null } | null,
  quote: { price: number } | null,
): PeerValuation[] {
  const rng = createSeededRng(`rv-${ticker}`);
  const randRange = (min: number, max: number) => min + rng() * (max - min);

  // Target company
  const targetPrice = quote?.price ?? 150;
  const targetMktCap = profile?.marketCap ?? 2_500_000_000_000;
  const targetPE = profile?.peRatio ?? 25 + (rng() - 0.5) * 10;
  const targetDivYield = profile?.dividendYield;

  const target: PeerValuation = {
    ticker,
    name: profile?.name ?? ticker,
    price: targetPrice,
    marketCap: targetMktCap,
    peRatio: targetPE,
    pbRatio: parseFloat(randRange(5, 50).toFixed(2)),
    psRatio: parseFloat(randRange(3, 15).toFixed(2)),
    evEbitda: parseFloat(randRange(12, 35).toFixed(2)),
    dividendYield: targetDivYield ?? (rng() > 0.4 ? parseFloat(randRange(0.3, 3.0).toFixed(2)) : null),
    isTarget: true,
  };

  // Get peers based on sector
  const sector = profile?.sector ?? 'default';
  const peerDefs = (SECTOR_PEERS[sector] ?? SECTOR_PEERS.default)
    .filter((p) => p.ticker !== ticker)
    .slice(0, 6);

  const peers: PeerValuation[] = peerDefs.map((def) => ({
    ticker: def.ticker,
    name: def.name,
    price: parseFloat(randRange(50, 500).toFixed(2)),
    marketCap: parseFloat((randRange(100, 3000) * 1_000_000_000).toFixed(0)),
    peRatio: rng() > 0.1 ? parseFloat(randRange(10, 50).toFixed(2)) : null,
    pbRatio: rng() > 0.1 ? parseFloat(randRange(2, 40).toFixed(2)) : null,
    psRatio: rng() > 0.1 ? parseFloat(randRange(1, 20).toFixed(2)) : null,
    evEbitda: rng() > 0.1 ? parseFloat(randRange(8, 40).toFixed(2)) : null,
    dividendYield: rng() > 0.3 ? parseFloat(randRange(0.2, 4.5).toFixed(2)) : null,
    isTarget: false,
  }));

  return [target, ...peers];
}

// ---------------------------------------------------------------------------
// Column definitions
// ---------------------------------------------------------------------------

const columnHelper = createColumnHelper<PeerValuation>();

function buildColumns(targetTicker: string) {
  return [
    columnHelper.accessor('ticker', {
      header: 'Ticker',
      cell: (info) => {
        const isTarget = info.row.original.isTarget;
        return (
          <span className={`font-bold ${isTarget ? 'text-bb-amber' : 'text-bb-white'}`}>
            {info.getValue()}
          </span>
        );
      },
      size: 70,
    }),
    columnHelper.accessor('name', {
      header: 'Company',
      cell: (info) => (
        <span className="text-bb-muted truncate block max-w-[180px]" title={info.getValue()}>
          {info.getValue()}
        </span>
      ),
      size: 160,
    }),
    columnHelper.accessor('price', {
      header: 'Price',
      cell: (info) => <span className="text-bb-white">{formatNumber(info.getValue())}</span>,
      size: 80,
    }),
    columnHelper.accessor('marketCap', {
      header: 'Mkt Cap',
      cell: (info) => <span className="text-bb-white">{formatCompact(info.getValue())}</span>,
      size: 85,
    }),
    columnHelper.accessor('peRatio', {
      header: 'P/E',
      cell: (info) => {
        const val = info.getValue();
        if (val == null) return <span className="text-bb-muted-2">{'\u2014'}</span>;
        return <span className="text-bb-cyan">{val.toFixed(1)}</span>;
      },
      size: 65,
    }),
    columnHelper.accessor('pbRatio', {
      header: 'P/B',
      cell: (info) => {
        const val = info.getValue();
        if (val == null) return <span className="text-bb-muted-2">{'\u2014'}</span>;
        return <span className="text-bb-cyan">{val.toFixed(1)}</span>;
      },
      size: 60,
    }),
    columnHelper.accessor('psRatio', {
      header: 'P/S',
      cell: (info) => {
        const val = info.getValue();
        if (val == null) return <span className="text-bb-muted-2">{'\u2014'}</span>;
        return <span className="text-bb-cyan">{val.toFixed(1)}</span>;
      },
      size: 60,
    }),
    columnHelper.accessor('evEbitda', {
      header: 'EV/EBITDA',
      cell: (info) => {
        const val = info.getValue();
        if (val == null) return <span className="text-bb-muted-2">{'\u2014'}</span>;
        return <span className="text-bb-cyan">{val.toFixed(1)}</span>;
      },
      size: 80,
    }),
    columnHelper.accessor('dividendYield', {
      header: 'Div Yield',
      cell: (info) => {
        const val = info.getValue();
        if (val == null) return <span className="text-bb-muted-2">{'\u2014'}</span>;
        return <span className="text-bb-green">{val.toFixed(2)}%</span>;
      },
      size: 75,
    }),
  ];
}

// ---------------------------------------------------------------------------
// Horizontal bar chart for a single metric
// ---------------------------------------------------------------------------

type MetricKey = 'peRatio' | 'pbRatio' | 'psRatio' | 'evEbitda';

function MetricBarChart({
  peers,
  metric,
  label,
}: {
  peers: PeerValuation[];
  metric: MetricKey;
  label: string;
}) {
  const validPeers = peers.filter((p) => p[metric] != null);
  if (validPeers.length === 0) return null;

  const maxVal = Math.max(...validPeers.map((p) => p[metric] as number));

  return (
    <div>
      <div className="text-2xs font-mono text-bb-muted mb-0.5">{label}</div>
      <div className="space-y-0.5">
        {validPeers.map((peer) => {
          const val = peer[metric] as number;
          const pct = maxVal > 0 ? (val / maxVal) * 100 : 0;
          return (
            <div key={peer.ticker} className="flex items-center gap-1 text-2xs font-mono">
              <span className={`w-10 shrink-0 text-right ${peer.isTarget ? 'text-bb-amber font-bold' : 'text-bb-muted'}`}>
                {peer.ticker}
              </span>
              <div className="flex-1 h-3 bg-bb-bg-row relative overflow-hidden">
                <div
                  className={`absolute inset-y-0 left-0 ${peer.isTarget ? 'bg-bb-amber/50' : 'bg-bb-cyan/30'}`}
                  style={{ width: `${pct}%` }}
                />
              </div>
              <span className={`w-10 text-right shrink-0 ${peer.isTarget ? 'text-bb-amber' : 'text-bb-cyan'}`}>
                {val.toFixed(1)}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Summary stats row
// ---------------------------------------------------------------------------

function SummaryStats({ peers, targetTicker }: { peers: PeerValuation[]; targetTicker: string }) {
  const target = peers.find((p) => p.isTarget);
  const peerOnly = peers.filter((p) => !p.isTarget);

  const calcAvg = (metric: MetricKey): number | null => {
    const vals = peerOnly.map((p) => p[metric]).filter((v): v is number => v != null);
    if (vals.length === 0) return null;
    return vals.reduce((a, b) => a + b, 0) / vals.length;
  };

  const calcMedian = (metric: MetricKey): number | null => {
    const vals = peerOnly.map((p) => p[metric]).filter((v): v is number => v != null).sort((a, b) => a - b);
    if (vals.length === 0) return null;
    const mid = Math.floor(vals.length / 2);
    return vals.length % 2 ? vals[mid] : (vals[mid - 1] + vals[mid]) / 2;
  };

  const metrics: { key: MetricKey; label: string }[] = [
    { key: 'peRatio', label: 'P/E' },
    { key: 'pbRatio', label: 'P/B' },
    { key: 'psRatio', label: 'P/S' },
    { key: 'evEbitda', label: 'EV/EBITDA' },
  ];

  return (
    <div className="mb-3">
      <div className="px-2 py-1 bg-bb-bg-row border-b border-bb-border">
        <span className="text-xs font-bold text-bb-amber uppercase tracking-wider">
          Valuation Summary
        </span>
      </div>
      <table className="w-full text-2xs font-mono border-collapse">
        <thead>
          <tr>
            <th className="px-cell-px py-cell-py text-left text-bb-muted bg-bb-bg-alt border-b border-bb-border">Metric</th>
            <th className="px-cell-px py-cell-py text-right text-bb-amber bg-bb-bg-alt border-b border-bb-border">{targetTicker}</th>
            <th className="px-cell-px py-cell-py text-right text-bb-muted bg-bb-bg-alt border-b border-bb-border">Peer Avg</th>
            <th className="px-cell-px py-cell-py text-right text-bb-muted bg-bb-bg-alt border-b border-bb-border">Peer Median</th>
            <th className="px-cell-px py-cell-py text-right text-bb-muted bg-bb-bg-alt border-b border-bb-border">Premium/Disc.</th>
          </tr>
        </thead>
        <tbody>
          {metrics.map(({ key, label }) => {
            const targetVal = target?.[key] ?? null;
            const avg = calcAvg(key);
            const median = calcMedian(key);
            const premDisc = targetVal != null && avg != null && avg > 0
              ? ((targetVal - avg) / avg) * 100
              : null;
            const premColor = premDisc != null
              ? premDisc > 5 ? 'text-bb-red' : premDisc < -5 ? 'text-bb-green' : 'text-bb-white'
              : 'text-bb-muted-2';

            return (
              <tr key={key} className="border-b border-bb-border hover:bg-bb-bg-hover">
                <td className="px-cell-px py-cell-py text-bb-white">{label}</td>
                <td className="px-cell-px py-cell-py text-right text-bb-amber font-bold">
                  {targetVal != null ? targetVal.toFixed(1) : '\u2014'}
                </td>
                <td className="px-cell-px py-cell-py text-right text-bb-cyan">
                  {avg != null ? avg.toFixed(1) : '\u2014'}
                </td>
                <td className="px-cell-px py-cell-py text-right text-bb-cyan">
                  {median != null ? median.toFixed(1) : '\u2014'}
                </td>
                <td className={`px-cell-px py-cell-py text-right ${premColor}`}>
                  {premDisc != null ? `${premDisc > 0 ? '+' : ''}${premDisc.toFixed(1)}%` : '\u2014'}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main screen
// ---------------------------------------------------------------------------

export default function RV({ panelId, ticker }: FunctionScreenProps) {
  const { data: profile, isLoading: profileLoading } = useCompanyProfile(ticker);
  const { data: quote } = useQuote(ticker);
  const [sorting, setSorting] = useState<SortingState>([]);

  const peers = useMemo(
    () => generatePeers(
      ticker ?? 'AAPL',
      profile ? { name: profile.name, sector: profile.sector, marketCap: profile.marketCap, peRatio: profile.peRatio, dividendYield: profile.dividendYield } : null,
      quote ? { price: quote.price } : null,
    ),
    [ticker, profile, quote],
  );

  const columns = useMemo(() => buildColumns(ticker ?? ''), [ticker]);

  const table = useReactTable({
    data: peers,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  if (!ticker) {
    return (
      <div className="flex h-full items-center justify-center bg-bb-bg">
        <span className="text-bb-muted text-xs font-mono">No security loaded. Enter a ticker in the command bar.</span>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-bb-bg" data-panel={panelId}>
      {/* Header */}
      <div className="flex items-center justify-between px-2 py-1 border-b border-bb-border shrink-0">
        <div className="flex items-center gap-2">
          <span className="text-bb-amber text-sm font-mono font-bold">RV</span>
          <span className="text-bb-muted text-xs font-mono">Relative Valuation</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-bb-white text-xs font-mono font-bold">{ticker}</span>
          {profile && <span className="text-bb-muted text-2xs font-mono">{profile.sector}</span>}
        </div>
      </div>

      {profileLoading && (
        <div className="flex items-center justify-center py-4">
          <span className="text-bb-muted text-xs font-mono animate-pulse">Loading valuation data...</span>
        </div>
      )}

      <div className="flex-1 overflow-y-auto min-h-0">
        {/* Summary stats */}
        <div className="p-2">
          <SummaryStats peers={peers} targetTicker={ticker} />
        </div>

        {/* Bar charts */}
        <div className="px-2 pb-2 grid grid-cols-2 gap-3">
          <MetricBarChart peers={peers} metric="peRatio" label="P/E Ratio" />
          <MetricBarChart peers={peers} metric="pbRatio" label="P/B Ratio" />
          <MetricBarChart peers={peers} metric="psRatio" label="P/S Ratio" />
          <MetricBarChart peers={peers} metric="evEbitda" label="EV/EBITDA" />
        </div>

        {/* Peer comparison table */}
        <div className="px-2 pb-2">
          <div className="px-2 py-1 bg-bb-bg-row border-b border-bb-border">
            <span className="text-xs font-bold text-bb-amber uppercase tracking-wider">
              Peer Comparison ({peers.length} companies)
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs font-mono border-collapse">
              <thead>
                {table.getHeaderGroups().map((headerGroup) => (
                  <tr key={headerGroup.id}>
                    {headerGroup.headers.map((header) => (
                      <th
                        key={header.id}
                        className="px-cell-px py-cell-py text-left text-bb-muted bg-bb-bg-alt border-b border-bb-border cursor-pointer select-none hover:text-bb-amber"
                        style={{ width: header.getSize() }}
                        onClick={header.column.getToggleSortingHandler()}
                      >
                        <div className="flex items-center gap-1">
                          {flexRender(header.column.columnDef.header, header.getContext())}
                          {header.column.getIsSorted() === 'asc' && <span className="text-bb-amber">▲</span>}
                          {header.column.getIsSorted() === 'desc' && <span className="text-bb-amber">▼</span>}
                        </div>
                      </th>
                    ))}
                  </tr>
                ))}
              </thead>
              <tbody>
                {table.getRowModel().rows.map((row) => (
                  <tr
                    key={row.id}
                    className={`border-b border-bb-border hover:bg-bb-bg-hover transition-colors ${
                      row.original.isTarget ? 'bg-bb-bg-row' : ''
                    }`}
                  >
                    {row.getVisibleCells().map((cell) => (
                      <td
                        key={cell.id}
                        className="px-cell-px py-cell-py"
                        style={{ width: cell.column.getSize() }}
                      >
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
