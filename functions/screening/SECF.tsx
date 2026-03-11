'use client';

import { useState, useMemo, useCallback } from 'react';
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  getFilteredRowModel,
  flexRender,
  createColumnHelper,
  type SortingState,
} from '@tanstack/react-table';
import { useSearch } from '@/market-data/hooks';
import type { FunctionScreenProps } from '@/core/types';
import type { SearchResult } from '@/shared/types';

// ---------------------------------------------------------------------------
// Asset class categories for filter tabs
// ---------------------------------------------------------------------------

type AssetFilter = 'All' | 'Common Stock' | 'ETF' | 'Bond' | 'Index' | 'Forex' | 'Crypto' | 'ADR';

const ASSET_FILTERS: AssetFilter[] = [
  'All', 'Common Stock', 'ETF', 'Bond', 'Index', 'Forex', 'Crypto', 'ADR',
];

// Color mapping per asset type
function typeColor(type: SearchResult['type']): string {
  switch (type) {
    case 'Common Stock': return 'text-bb-green';
    case 'ETF': return 'text-bb-cyan';
    case 'Bond': return 'text-bb-yellow';
    case 'Index': return 'text-bb-amber';
    case 'Forex': return 'text-bb-blue';
    case 'Crypto': return 'text-bb-red';
    case 'ADR': return 'text-bb-white';
    default: return 'text-bb-muted';
  }
}

// ---------------------------------------------------------------------------
// Column definitions
// ---------------------------------------------------------------------------

const columnHelper = createColumnHelper<SearchResult>();

function buildColumns() {
  return [
    columnHelper.accessor('ticker', {
      header: 'Symbol',
      cell: (info) => (
        <span className="text-bb-white font-semibold">{info.getValue()}</span>
      ),
      size: 90,
    }),
    columnHelper.accessor('name', {
      header: 'Name',
      cell: (info) => (
        <span className="text-bb-white truncate block max-w-[280px]" title={info.getValue()}>
          {info.getValue()}
        </span>
      ),
      size: 260,
    }),
    columnHelper.accessor('type', {
      header: 'Type',
      cell: (info) => (
        <span className={`${typeColor(info.getValue())} font-medium`}>
          {info.getValue()}
        </span>
      ),
      size: 100,
    }),
    columnHelper.accessor('exchange', {
      header: 'Exchange',
      cell: (info) => <span className="text-bb-muted">{info.getValue()}</span>,
      size: 90,
    }),
    columnHelper.accessor('currency', {
      header: 'Currency',
      cell: (info) => <span className="text-bb-muted">{info.getValue()}</span>,
      size: 70,
    }),
  ];
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function SecurityFinderScreen({ panelId }: FunctionScreenProps) {
  const [query, setQuery] = useState('');
  const [submittedQuery, setSubmittedQuery] = useState('');
  const [assetFilter, setAssetFilter] = useState<AssetFilter>('All');
  const [sorting, setSorting] = useState<SortingState>([]);

  const { data: rawResults, isLoading, isError, error, isFetching } = useSearch(submittedQuery);

  // Filter by asset type
  const filteredResults = useMemo(() => {
    if (!rawResults) return [];
    if (assetFilter === 'All') return rawResults;
    return rawResults.filter((r) => r.type === assetFilter);
  }, [rawResults, assetFilter]);

  // Count per category
  const categoryCounts = useMemo(() => {
    if (!rawResults) return {};
    const counts: Record<string, number> = { All: rawResults.length };
    for (const r of rawResults) {
      counts[r.type] = (counts[r.type] ?? 0) + 1;
    }
    return counts;
  }, [rawResults]);

  const handleSearch = useCallback(() => {
    if (query.trim().length > 0) {
      setSubmittedQuery(query.trim());
      setAssetFilter('All');
    }
  }, [query]);

  const handleClear = useCallback(() => {
    setQuery('');
    setSubmittedQuery('');
    setAssetFilter('All');
  }, []);

  const columns = useMemo(() => buildColumns(), []);

  const table = useReactTable({
    data: filteredResults,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
  });

  return (
    <div className="flex flex-col h-full bg-bb-bg overflow-hidden" data-panel={panelId}>
      {/* Header */}
      <div className="flex items-center gap-2 px-2 py-1 border-b border-bb-border bg-bb-bg-alt shrink-0">
        <span className="text-bb-amber font-bold text-sm">SECF</span>
        <span className="text-bb-muted text-xs">Security Finder</span>
        {submittedQuery && filteredResults.length > 0 && (
          <span className="text-bb-muted text-2xs ml-auto">
            {filteredResults.length} result{filteredResults.length !== 1 ? 's' : ''}
            {assetFilter !== 'All' ? ` (${assetFilter})` : ''}
          </span>
        )}
      </div>

      {/* Search bar */}
      <form
        className="px-2 py-2 border-b border-bb-border bg-bb-bg-alt shrink-0"
        onSubmit={(e) => { e.preventDefault(); handleSearch(); }}
      >
        <div className="flex gap-2 items-center">
          <div className="flex-1 relative">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value.toUpperCase())}
              placeholder="Search by ticker, name, or keyword..."
              className="w-full bg-bb-bg border border-bb-border text-bb-white text-xs px-3 py-1.5 font-mono focus:outline-none focus:border-bb-amber placeholder:text-bb-muted-2"
              spellCheck={false}
              autoComplete="off"
            />
            {isFetching && (
              <span className="absolute right-2 top-1/2 -translate-y-1/2 text-bb-amber text-2xs animate-pulse">
                ...
              </span>
            )}
          </div>
          <button
            type="submit"
            disabled={isLoading || query.trim().length === 0}
            className="px-4 py-1.5 text-xs font-semibold bg-bb-amber text-bb-bg hover:bg-bb-yellow disabled:opacity-50 transition-colors"
          >
            Search
          </button>
          {submittedQuery && (
            <button
              type="button"
              onClick={handleClear}
              className="px-3 py-1.5 text-xs text-bb-muted border border-bb-border hover:text-bb-white hover:border-bb-muted transition-colors"
            >
              Clear
            </button>
          )}
        </div>
      </form>

      {/* Asset class filter tabs */}
      {rawResults && rawResults.length > 0 && (
        <div className="flex gap-0 overflow-x-auto border-b border-bb-border bg-bb-bg-alt shrink-0">
          {ASSET_FILTERS.map((filter) => {
            const count = categoryCounts[filter] ?? 0;
            if (filter !== 'All' && count === 0) return null;
            const isActive = filter === assetFilter;
            return (
              <button
                key={filter}
                onClick={() => setAssetFilter(filter)}
                className={`
                  px-3 py-1.5 text-2xs font-mono whitespace-nowrap
                  border-b-2 transition-colors
                  ${isActive
                    ? 'text-bb-amber border-bb-amber bg-bb-bg-row'
                    : 'text-bb-muted border-transparent hover:text-bb-white hover:bg-bb-bg-hover'
                  }
                `}
              >
                {filter === 'All' ? 'All' : filter}
                {count > 0 && (
                  <span className="ml-1 text-bb-muted-2">({count})</span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* Results */}
      <div className="flex-1 overflow-auto">
        {isError ? (
          <div className="flex items-center justify-center h-full">
            <div className="text-bb-red text-xs">
              Error: {error instanceof Error ? error.message : 'Unknown error'}
            </div>
          </div>
        ) : !submittedQuery ? (
          <div className="flex items-center justify-center h-full">
            <div className="text-center">
              <div className="text-bb-muted text-xs mb-1">Search across all asset classes</div>
              <div className="text-bb-muted-2 text-2xs">
                Equities, ETFs, Bonds, Indices, FX, Crypto, ADRs
              </div>
            </div>
          </div>
        ) : isLoading ? (
          <div className="flex items-center justify-center h-full">
            <div className="text-bb-amber animate-pulse text-xs">
              Searching for &quot;{submittedQuery}&quot;...
            </div>
          </div>
        ) : filteredResults.length === 0 ? (
          <div className="flex items-center justify-center h-full">
            <div className="text-bb-muted text-xs">
              No {assetFilter !== 'All' ? assetFilter + ' ' : ''}results for &quot;{submittedQuery}&quot;.
            </div>
          </div>
        ) : (
          <table className="w-full border-collapse text-xs">
            <thead className="sticky top-0 z-10">
              {table.getHeaderGroups().map((headerGroup) => (
                <tr key={headerGroup.id} className="bg-bb-bg-alt border-b border-bb-border">
                  {headerGroup.headers.map((header) => (
                    <th
                      key={header.id}
                      className="px-cell-px py-cell-py text-left text-bb-amber text-2xs font-semibold uppercase cursor-pointer select-none hover:bg-bb-bg-hover"
                      style={{ width: header.getSize() }}
                      onClick={header.column.getToggleSortingHandler()}
                    >
                      <div className="flex items-center gap-1">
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
                  className="border-b border-bb-border/30 hover:bg-bb-bg-hover transition-colors cursor-pointer"
                >
                  {row.getVisibleCells().map((cell) => (
                    <td
                      key={cell.id}
                      className="px-cell-px py-cell-py text-left font-mono"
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
