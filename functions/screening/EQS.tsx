'use client';

import { useState, useMemo, useCallback } from 'react';
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  flexRender,
  createColumnHelper,
  type SortingState,
} from '@tanstack/react-table';
import { useEquityScreener } from '@/market-data/hooks';
import { formatCurrency, formatCompact, formatNumber } from '@/shared/format';
import type { FunctionScreenProps } from '@/core/types';
import type { ScreenerCriteria, ScreenerResult } from '@/shared/types';

// ---------------------------------------------------------------------------
// Sector options for the dropdown
// ---------------------------------------------------------------------------

const SECTORS = [
  '',
  'Technology',
  'Healthcare',
  'Financial Services',
  'Consumer Cyclical',
  'Consumer Defensive',
  'Industrials',
  'Energy',
  'Utilities',
  'Real Estate',
  'Basic Materials',
  'Communication Services',
] as const;

// ---------------------------------------------------------------------------
// Filter form state
// ---------------------------------------------------------------------------

interface FilterState {
  sector: string;
  marketCapMin: string;
  marketCapMax: string;
  peMin: string;
  peMax: string;
  dividendYieldMin: string;
}

const INITIAL_FILTERS: FilterState = {
  sector: '',
  marketCapMin: '',
  marketCapMax: '',
  peMin: '',
  peMax: '',
  dividendYieldMin: '',
};

function filtersToQuery(f: FilterState): ScreenerCriteria {
  const criteria: ScreenerCriteria = {};
  if (f.sector) criteria.sector = f.sector;
  if (f.marketCapMin) criteria.marketCapMin = Number(f.marketCapMin) * 1e9; // input in billions
  if (f.marketCapMax) criteria.marketCapMax = Number(f.marketCapMax) * 1e9;
  if (f.peMin) criteria.peMin = Number(f.peMin);
  if (f.peMax) criteria.peMax = Number(f.peMax);
  if (f.dividendYieldMin) criteria.dividendYieldMin = Number(f.dividendYieldMin);
  return criteria;
}

// ---------------------------------------------------------------------------
// Column definitions
// ---------------------------------------------------------------------------

const columnHelper = createColumnHelper<ScreenerResult>();

function buildColumns() {
  return [
    columnHelper.accessor('ticker', {
      header: 'Ticker',
      cell: (info) => (
        <span className="text-bb-white font-semibold">{info.getValue()}</span>
      ),
      size: 80,
    }),
    columnHelper.accessor('name', {
      header: 'Name',
      cell: (info) => (
        <span className="text-bb-white truncate block max-w-[200px]" title={info.getValue()}>
          {info.getValue()}
        </span>
      ),
      size: 180,
    }),
    columnHelper.accessor('price', {
      header: 'Price',
      cell: (info) => <span className="text-bb-white">{formatCurrency(info.getValue())}</span>,
      size: 80,
    }),
    columnHelper.accessor('changePercent', {
      header: 'Chg%',
      cell: (info) => {
        const val = info.getValue();
        const color = val > 0 ? 'text-bb-green' : val < 0 ? 'text-bb-red' : 'text-bb-white';
        const sign = val > 0 ? '+' : '';
        return <span className={color}>{sign}{val.toFixed(2)}%</span>;
      },
      size: 70,
    }),
    columnHelper.accessor('marketCap', {
      header: 'Mkt Cap',
      cell: (info) => <span className="text-bb-white">{formatCompact(info.getValue())}</span>,
      size: 90,
    }),
    columnHelper.accessor('peRatio', {
      header: 'P/E',
      cell: (info) => {
        const val = info.getValue();
        if (val == null) return <span className="text-bb-muted">{'\u2014'}</span>;
        return <span className="text-bb-white">{val.toFixed(1)}</span>;
      },
      size: 60,
    }),
    columnHelper.accessor('dividendYield', {
      header: 'Div Yld',
      cell: (info) => {
        const val = info.getValue();
        if (val == null) return <span className="text-bb-muted">{'\u2014'}</span>;
        return <span className="text-bb-cyan">{val.toFixed(2)}%</span>;
      },
      size: 70,
    }),
    columnHelper.accessor('sector', {
      header: 'Sector',
      cell: (info) => (
        <span className="text-bb-muted truncate block max-w-[140px]" title={info.getValue()}>
          {info.getValue()}
        </span>
      ),
      size: 130,
    }),
    columnHelper.accessor('volume', {
      header: 'Volume',
      cell: (info) => <span className="text-bb-white">{formatCompact(info.getValue())}</span>,
      size: 80,
    }),
  ];
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function EquityScreenerScreen({ panelId }: FunctionScreenProps) {
  const [filters, setFilters] = useState<FilterState>(INITIAL_FILTERS);
  const [submittedCriteria, setSubmittedCriteria] = useState<ScreenerCriteria | null>(null);
  const [sorting, setSorting] = useState<SortingState>([]);

  // Only run the screener query when user has submitted
  const {
    data: results,
    isLoading,
    isError,
    error,
    isFetching,
  } = useEquityScreener(submittedCriteria ?? {});

  // Filter update handler
  const updateFilter = useCallback((key: keyof FilterState, value: string) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  }, []);

  // Submit handler
  const handleScreen = useCallback(() => {
    setSubmittedCriteria(filtersToQuery(filters));
  }, [filters]);

  // Reset handler
  const handleReset = useCallback(() => {
    setFilters(INITIAL_FILTERS);
    setSubmittedCriteria(null);
  }, []);

  const columns = useMemo(() => buildColumns(), []);
  const data = useMemo(() => results ?? [], [results]);

  const table = useReactTable({
    data,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  const inputClass =
    'bg-bb-bg border border-bb-border text-bb-white text-2xs px-2 py-1 font-mono focus:outline-none focus:border-bb-amber w-full';

  return (
    <div className="flex flex-col h-full bg-bb-bg overflow-hidden" data-panel={panelId}>
      {/* Header */}
      <div className="flex items-center gap-2 px-2 py-1 border-b border-bb-border bg-bb-bg-alt shrink-0">
        <span className="text-bb-amber font-bold text-sm">EQS</span>
        <span className="text-bb-muted text-xs">Equity Screener</span>
        {submittedCriteria && data.length > 0 && (
          <span className="text-bb-muted text-2xs ml-auto">{data.length} results</span>
        )}
      </div>

      {/* Filter form */}
      <form
        className="px-2 py-2 border-b border-bb-border bg-bb-bg-alt shrink-0"
        onSubmit={(e) => { e.preventDefault(); handleScreen(); }}
      >
        <div className="grid grid-cols-6 gap-2 items-end">
          {/* Sector */}
          <div>
            <label className="block text-bb-amber text-2xs mb-0.5 uppercase">Sector</label>
            <select
              value={filters.sector}
              onChange={(e) => updateFilter('sector', e.target.value)}
              className={inputClass}
            >
              <option value="">All Sectors</option>
              {SECTORS.filter(Boolean).map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>

          {/* Market Cap Min */}
          <div>
            <label className="block text-bb-amber text-2xs mb-0.5 uppercase">Mkt Cap Min (B)</label>
            <input
              type="number"
              step="0.1"
              min="0"
              placeholder="e.g. 10"
              value={filters.marketCapMin}
              onChange={(e) => updateFilter('marketCapMin', e.target.value)}
              className={inputClass}
            />
          </div>

          {/* Market Cap Max */}
          <div>
            <label className="block text-bb-amber text-2xs mb-0.5 uppercase">Mkt Cap Max (B)</label>
            <input
              type="number"
              step="0.1"
              min="0"
              placeholder="e.g. 500"
              value={filters.marketCapMax}
              onChange={(e) => updateFilter('marketCapMax', e.target.value)}
              className={inputClass}
            />
          </div>

          {/* P/E Min */}
          <div>
            <label className="block text-bb-amber text-2xs mb-0.5 uppercase">P/E Min</label>
            <input
              type="number"
              step="0.1"
              min="0"
              placeholder="e.g. 5"
              value={filters.peMin}
              onChange={(e) => updateFilter('peMin', e.target.value)}
              className={inputClass}
            />
          </div>

          {/* P/E Max */}
          <div>
            <label className="block text-bb-amber text-2xs mb-0.5 uppercase">P/E Max</label>
            <input
              type="number"
              step="0.1"
              min="0"
              placeholder="e.g. 30"
              value={filters.peMax}
              onChange={(e) => updateFilter('peMax', e.target.value)}
              className={inputClass}
            />
          </div>

          {/* Div Yield Min */}
          <div>
            <label className="block text-bb-amber text-2xs mb-0.5 uppercase">Div Yld Min (%)</label>
            <input
              type="number"
              step="0.1"
              min="0"
              placeholder="e.g. 2"
              value={filters.dividendYieldMin}
              onChange={(e) => updateFilter('dividendYieldMin', e.target.value)}
              className={inputClass}
            />
          </div>
        </div>

        {/* Buttons */}
        <div className="flex gap-2 mt-2">
          <button
            type="submit"
            disabled={isLoading || isFetching}
            className="px-4 py-1 text-xs font-semibold bg-bb-amber text-bb-bg hover:bg-bb-yellow disabled:opacity-50 transition-colors"
          >
            {isLoading || isFetching ? 'Screening...' : 'Screen'}
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="px-4 py-1 text-xs text-bb-muted border border-bb-border hover:text-bb-white hover:border-bb-muted transition-colors"
          >
            Reset
          </button>
        </div>
      </form>

      {/* Results */}
      <div className="flex-1 overflow-auto">
        {isError ? (
          <div className="flex items-center justify-center h-full">
            <div className="text-bb-red text-xs">
              Error: {error instanceof Error ? error.message : 'Unknown error'}
            </div>
          </div>
        ) : !submittedCriteria ? (
          <div className="flex items-center justify-center h-full">
            <div className="text-bb-muted text-xs">Set filters and click Screen to search equities.</div>
          </div>
        ) : isLoading ? (
          <div className="flex items-center justify-center h-full">
            <div className="text-bb-amber animate-pulse text-xs">Running equity screen...</div>
          </div>
        ) : data.length === 0 ? (
          <div className="flex items-center justify-center h-full">
            <div className="text-bb-muted text-xs">No results match your criteria.</div>
          </div>
        ) : (
          <table className="w-full border-collapse text-xs">
            <thead className="sticky top-0 z-10">
              {table.getHeaderGroups().map((headerGroup) => (
                <tr key={headerGroup.id} className="bg-bb-bg-alt border-b border-bb-border">
                  {headerGroup.headers.map((header) => (
                    <th
                      key={header.id}
                      className="px-cell-px py-cell-py text-right text-bb-amber text-2xs font-semibold uppercase cursor-pointer select-none hover:bg-bb-bg-hover"
                      style={{ width: header.getSize() }}
                      onClick={header.column.getToggleSortingHandler()}
                    >
                      <div className="flex items-center justify-end gap-1">
                        {header.isPlaceholder
                          ? null
                          : flexRender(header.column.columnDef.header, header.getContext())}
                        {header.column.getIsSorted() === 'asc' && (
                          <span className="text-bb-cyan">{'\u25B2'}</span>
                        )}
                        {header.column.getIsSorted() === 'desc' && (
                          <span className="text-bb-cyan">{'\u25BC'}</span>
                        )}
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
                  className="border-b border-bb-border/30 hover:bg-bb-bg-hover transition-colors"
                >
                  {row.getVisibleCells().map((cell) => (
                    <td
                      key={cell.id}
                      className="px-cell-px py-cell-py text-right font-mono"
                      style={{ width: cell.column.getSize() }}
                    >
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
