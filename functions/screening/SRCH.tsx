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
import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '@/shared/queryKeys';
import { formatNumber } from '@/shared/format';
import type { FunctionScreenProps } from '@/core/types';
import type { BondData } from '@/shared/types';

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const BOND_TYPES = ['', 'treasury', 'corporate', 'municipal', 'agency'] as const;

const RATINGS = [
  '', 'AAA', 'AA+', 'AA', 'AA-', 'A+', 'A', 'A-',
  'BBB+', 'BBB', 'BBB-', 'BB+', 'BB', 'BB-', 'B+', 'B', 'B-',
  'CCC+', 'CCC', 'CCC-', 'CC', 'C', 'D',
] as const;

// Numeric rank for rating comparisons (lower = better)
const RATING_RANK: Record<string, number> = {};
RATINGS.forEach((r, i) => { if (r) RATING_RANK[r] = i; });

// ---------------------------------------------------------------------------
// Filter form state
// ---------------------------------------------------------------------------

interface FilterState {
  bondType: string;
  couponMin: string;
  couponMax: string;
  maturityMin: string;
  maturityMax: string;
  yieldMin: string;
  yieldMax: string;
  ratingMin: string;
  ratingMax: string;
}

const INITIAL_FILTERS: FilterState = {
  bondType: '',
  couponMin: '',
  couponMax: '',
  maturityMin: '',
  maturityMax: '',
  yieldMin: '',
  yieldMax: '',
  ratingMin: '',
  ratingMax: '',
};

// ---------------------------------------------------------------------------
// Bond screener hook
// ---------------------------------------------------------------------------

interface BondScreenerCriteria {
  type?: string;
  couponMin?: number;
  couponMax?: number;
  maturityMin?: string;
  maturityMax?: string;
  yieldMin?: number;
  yieldMax?: number;
  ratingMin?: string;
  ratingMax?: string;
}

function useBondScreener(criteria: BondScreenerCriteria | null) {
  return useQuery<BondData[]>({
    queryKey: queryKeys.bondScreener(criteria ?? {}),
    queryFn: async () => {
      const res = await fetch('/api/screener/bonds', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(criteria ?? {}),
      });
      if (!res.ok) throw new Error('Bond screener request failed');
      const json = await res.json();
      return json.data ?? json;
    },
    enabled: criteria !== null,
    staleTime: 5 * 60_000,
  });
}

function filtersToQuery(f: FilterState): BondScreenerCriteria {
  const c: BondScreenerCriteria = {};
  if (f.bondType) c.type = f.bondType;
  if (f.couponMin) c.couponMin = Number(f.couponMin);
  if (f.couponMax) c.couponMax = Number(f.couponMax);
  if (f.maturityMin) c.maturityMin = f.maturityMin;
  if (f.maturityMax) c.maturityMax = f.maturityMax;
  if (f.yieldMin) c.yieldMin = Number(f.yieldMin);
  if (f.yieldMax) c.yieldMax = Number(f.yieldMax);
  if (f.ratingMin) c.ratingMin = f.ratingMin;
  if (f.ratingMax) c.ratingMax = f.ratingMax;
  return c;
}

// ---------------------------------------------------------------------------
// Client-side filtering (supplements server-side)
// ---------------------------------------------------------------------------

function applyClientFilters(bonds: BondData[], criteria: BondScreenerCriteria): BondData[] {
  return bonds.filter((b) => {
    if (criteria.couponMin != null && b.coupon < criteria.couponMin) return false;
    if (criteria.couponMax != null && b.coupon > criteria.couponMax) return false;
    if (criteria.yieldMin != null && b.yieldToMaturity < criteria.yieldMin) return false;
    if (criteria.yieldMax != null && b.yieldToMaturity > criteria.yieldMax) return false;
    if (criteria.maturityMin && b.maturityDate < criteria.maturityMin) return false;
    if (criteria.maturityMax && b.maturityDate > criteria.maturityMax) return false;
    if (criteria.ratingMin && b.rating) {
      const minRank = RATING_RANK[criteria.ratingMin];
      const bondRank = RATING_RANK[b.rating];
      if (minRank != null && bondRank != null && bondRank < minRank) return false;
    }
    if (criteria.ratingMax && b.rating) {
      const maxRank = RATING_RANK[criteria.ratingMax];
      const bondRank = RATING_RANK[b.rating];
      if (maxRank != null && bondRank != null && bondRank > maxRank) return false;
    }
    return true;
  });
}

// ---------------------------------------------------------------------------
// Column definitions
// ---------------------------------------------------------------------------

const columnHelper = createColumnHelper<BondData>();

function buildColumns() {
  return [
    columnHelper.accessor('cusip', {
      header: 'CUSIP',
      cell: (info) => <span className="text-bb-white font-semibold">{info.getValue()}</span>,
      size: 100,
    }),
    columnHelper.accessor('issuer', {
      header: 'Issuer',
      cell: (info) => (
        <span className="text-bb-white truncate block max-w-[180px]" title={info.getValue()}>
          {info.getValue()}
        </span>
      ),
      size: 160,
    }),
    columnHelper.accessor('type', {
      header: 'Type',
      cell: (info) => (
        <span className="text-bb-cyan capitalize">{info.getValue()}</span>
      ),
      size: 80,
    }),
    columnHelper.accessor('coupon', {
      header: 'Coupon',
      cell: (info) => <span className="text-bb-white">{info.getValue().toFixed(3)}%</span>,
      size: 70,
    }),
    columnHelper.accessor('maturityDate', {
      header: 'Maturity',
      cell: (info) => <span className="text-bb-white">{info.getValue()}</span>,
      size: 90,
    }),
    columnHelper.accessor('yieldToMaturity', {
      header: 'YTM',
      cell: (info) => <span className="text-bb-green">{info.getValue().toFixed(3)}%</span>,
      size: 70,
    }),
    columnHelper.accessor('price', {
      header: 'Price',
      cell: (info) => <span className="text-bb-white">{formatNumber(info.getValue(), 3)}</span>,
      size: 70,
    }),
    columnHelper.accessor('rating', {
      header: 'Rating',
      cell: (info) => {
        const val = info.getValue();
        if (!val) return <span className="text-bb-muted">{'\u2014'}</span>;
        return <span className="text-bb-amber">{val}</span>;
      },
      size: 60,
    }),
    columnHelper.accessor('duration', {
      header: 'Duration',
      cell: (info) => <span className="text-bb-white">{info.getValue().toFixed(2)}</span>,
      size: 70,
    }),
    columnHelper.accessor('spread', {
      header: 'OAS (bp)',
      cell: (info) => {
        const val = info.getValue();
        if (val == null) return <span className="text-bb-muted">{'\u2014'}</span>;
        return <span className="text-bb-white">{val}</span>;
      },
      size: 70,
    }),
  ];
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function BondScreenerScreen({ panelId }: FunctionScreenProps) {
  const [filters, setFilters] = useState<FilterState>(INITIAL_FILTERS);
  const [submittedCriteria, setSubmittedCriteria] = useState<BondScreenerCriteria | null>(null);
  const [sorting, setSorting] = useState<SortingState>([]);

  const { data: rawResults, isLoading, isError, error, isFetching } = useBondScreener(submittedCriteria);

  // Apply client-side filters on top of server results
  const results = useMemo(() => {
    if (!rawResults || !submittedCriteria) return [];
    return applyClientFilters(rawResults, submittedCriteria);
  }, [rawResults, submittedCriteria]);

  const updateFilter = useCallback((key: keyof FilterState, value: string) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  }, []);

  const handleScreen = useCallback(() => {
    setSubmittedCriteria(filtersToQuery(filters));
  }, [filters]);

  const handleReset = useCallback(() => {
    setFilters(INITIAL_FILTERS);
    setSubmittedCriteria(null);
  }, []);

  const columns = useMemo(() => buildColumns(), []);

  const table = useReactTable({
    data: results,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  const inputCls =
    'bg-bb-bg border border-bb-border text-bb-white text-2xs px-2 py-1 font-mono focus:outline-none focus:border-bb-amber w-full';

  return (
    <div className="flex flex-col h-full bg-bb-bg overflow-hidden" data-panel={panelId}>
      {/* Header */}
      <div className="flex items-center gap-2 px-2 py-1 border-b border-bb-border bg-bb-bg-alt shrink-0">
        <span className="text-bb-amber font-bold text-sm">SRCH</span>
        <span className="text-bb-muted text-xs">Bond Screener</span>
        {submittedCriteria && results.length > 0 && (
          <span className="text-bb-muted text-2xs ml-auto">{results.length} results</span>
        )}
      </div>

      {/* Filter form */}
      <form
        className="px-2 py-2 border-b border-bb-border bg-bb-bg-alt shrink-0"
        onSubmit={(e) => { e.preventDefault(); handleScreen(); }}
      >
        <div className="grid grid-cols-5 gap-2 items-end">
          {/* Bond Type */}
          <div>
            <label className="block text-bb-amber text-2xs mb-0.5 uppercase">Type</label>
            <select
              value={filters.bondType}
              onChange={(e) => updateFilter('bondType', e.target.value)}
              className={inputCls}
            >
              <option value="">All Types</option>
              {BOND_TYPES.filter(Boolean).map((t) => (
                <option key={t} value={t} className="capitalize">{t}</option>
              ))}
            </select>
          </div>

          {/* Coupon Range */}
          <div className="grid grid-cols-2 gap-1">
            <div>
              <label className="block text-bb-amber text-2xs mb-0.5 uppercase">Cpn Min</label>
              <input type="number" step="0.25" min="0" placeholder="0.0"
                value={filters.couponMin}
                onChange={(e) => updateFilter('couponMin', e.target.value)}
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-bb-amber text-2xs mb-0.5 uppercase">Cpn Max</label>
              <input type="number" step="0.25" min="0" placeholder="10.0"
                value={filters.couponMax}
                onChange={(e) => updateFilter('couponMax', e.target.value)}
                className={inputCls}
              />
            </div>
          </div>

          {/* Yield Range */}
          <div className="grid grid-cols-2 gap-1">
            <div>
              <label className="block text-bb-amber text-2xs mb-0.5 uppercase">Yld Min</label>
              <input type="number" step="0.25" min="0" placeholder="0.0"
                value={filters.yieldMin}
                onChange={(e) => updateFilter('yieldMin', e.target.value)}
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-bb-amber text-2xs mb-0.5 uppercase">Yld Max</label>
              <input type="number" step="0.25" min="0" placeholder="10.0"
                value={filters.yieldMax}
                onChange={(e) => updateFilter('yieldMax', e.target.value)}
                className={inputCls}
              />
            </div>
          </div>

          {/* Maturity Range */}
          <div className="grid grid-cols-2 gap-1">
            <div>
              <label className="block text-bb-amber text-2xs mb-0.5 uppercase">Mat From</label>
              <input type="date"
                value={filters.maturityMin}
                onChange={(e) => updateFilter('maturityMin', e.target.value)}
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-bb-amber text-2xs mb-0.5 uppercase">Mat To</label>
              <input type="date"
                value={filters.maturityMax}
                onChange={(e) => updateFilter('maturityMax', e.target.value)}
                className={inputCls}
              />
            </div>
          </div>

          {/* Rating Range */}
          <div className="grid grid-cols-2 gap-1">
            <div>
              <label className="block text-bb-amber text-2xs mb-0.5 uppercase">Rating Min</label>
              <select
                value={filters.ratingMin}
                onChange={(e) => updateFilter('ratingMin', e.target.value)}
                className={inputCls}
              >
                <option value="">Any</option>
                {RATINGS.filter(Boolean).map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-bb-amber text-2xs mb-0.5 uppercase">Rating Max</label>
              <select
                value={filters.ratingMax}
                onChange={(e) => updateFilter('ratingMax', e.target.value)}
                className={inputCls}
              >
                <option value="">Any</option>
                {RATINGS.filter(Boolean).map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            </div>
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
            <div className="text-bb-muted text-xs">Set filters and click Screen to search bonds.</div>
          </div>
        ) : isLoading ? (
          <div className="flex items-center justify-center h-full">
            <div className="text-bb-amber animate-pulse text-xs">Running bond screen...</div>
          </div>
        ) : results.length === 0 ? (
          <div className="flex items-center justify-center h-full">
            <div className="text-bb-muted text-xs">No bonds match your criteria.</div>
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
