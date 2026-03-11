'use client';

import { useMemo, useState } from 'react';
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  type ColumnDef,
  type SortingState,
  flexRender,
} from '@tanstack/react-table';
import type { FunctionScreenProps } from '@/core/types';
import type { AnalystRating } from '@/shared/types';
import { useAnalystRatings, useQuote } from '@/market-data/hooks';
import { formatCurrency } from '@/shared/format';

type RatingCategory = 'Strong Buy' | 'Buy' | 'Hold' | 'Sell' | 'Strong Sell';

const RATING_ORDER: RatingCategory[] = ['Strong Buy', 'Buy', 'Hold', 'Sell', 'Strong Sell'];

const RATING_COLORS: Record<RatingCategory, string> = {
  'Strong Buy': 'bg-bb-green',
  'Buy': 'bg-emerald-600',
  'Hold': 'bg-bb-amber',
  'Sell': 'bg-orange-600',
  'Strong Sell': 'bg-bb-red',
};

const RATING_TEXT_COLORS: Record<RatingCategory, string> = {
  'Strong Buy': 'text-bb-green',
  'Buy': 'text-bb-green',
  'Hold': 'text-bb-amber',
  'Sell': 'text-bb-red',
  'Strong Sell': 'text-bb-red',
};

function getConsensus(counts: Record<RatingCategory, number>): string {
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  if (total === 0) return '—';

  // Weighted score: Strong Buy=5, Buy=4, Hold=3, Sell=2, Strong Sell=1
  const weights: Record<RatingCategory, number> = {
    'Strong Buy': 5,
    'Buy': 4,
    'Hold': 3,
    'Sell': 2,
    'Strong Sell': 1,
  };
  let weighted = 0;
  for (const [rating, count] of Object.entries(counts)) {
    weighted += weights[rating as RatingCategory] * count;
  }
  const avg = weighted / total;

  if (avg >= 4.5) return 'Strong Buy';
  if (avg >= 3.5) return 'Buy';
  if (avg >= 2.5) return 'Hold';
  if (avg >= 1.5) return 'Sell';
  return 'Strong Sell';
}

const columns: ColumnDef<AnalystRating>[] = [
  {
    accessorKey: 'date',
    header: 'Date',
    cell: (info) => {
      const d = info.getValue<string>();
      if (!d) return '—';
      const parts = d.slice(0, 10).split('-');
      return `${parts[1]}/${parts[2]}/${parts[0].slice(2)}`;
    },
    size: 80,
  },
  {
    accessorKey: 'firm',
    header: 'Firm',
    cell: (info) => (
      <span className="text-bb-white">{info.getValue<string>()}</span>
    ),
    size: 160,
  },
  {
    accessorKey: 'analyst',
    header: 'Analyst',
    cell: (info) => (
      <span className="text-bb-muted">{info.getValue<string>() || '—'}</span>
    ),
    size: 140,
  },
  {
    accessorKey: 'rating',
    header: 'Rating',
    cell: (info) => {
      const rating = info.getValue<RatingCategory>();
      const cls = RATING_TEXT_COLORS[rating] ?? 'text-bb-white';
      return <span className={`font-bold ${cls}`}>{rating}</span>;
    },
    size: 100,
  },
  {
    accessorKey: 'priceTarget',
    header: 'Price Target',
    cell: (info) => {
      const v = info.getValue<number | null>();
      return v != null ? formatCurrency(v) : '—';
    },
    meta: { align: 'right' },
    size: 100,
  },
];

export default function ANR({ ticker }: FunctionScreenProps) {
  const [sorting, setSorting] = useState<SortingState>([
    { id: 'date', desc: true },
  ]);

  const { data: ratings, isLoading, error } = useAnalystRatings(ticker);
  const { data: quote } = useQuote(ticker);

  const { counts, total, consensus, targets } = useMemo(() => {
    const c: Record<RatingCategory, number> = {
      'Strong Buy': 0, 'Buy': 0, 'Hold': 0, 'Sell': 0, 'Strong Sell': 0,
    };
    const pts: number[] = [];
    if (ratings) {
      for (const r of ratings) {
        if (r.rating in c) c[r.rating as RatingCategory]++;
        if (r.priceTarget != null) pts.push(r.priceTarget);
      }
    }
    const t = Object.values(c).reduce((a, b) => a + b, 0);
    return {
      counts: c,
      total: t,
      consensus: getConsensus(c),
      targets: {
        low: pts.length > 0 ? Math.min(...pts) : null,
        avg: pts.length > 0 ? pts.reduce((a, b) => a + b, 0) / pts.length : null,
        high: pts.length > 0 ? Math.max(...pts) : null,
      },
    };
  }, [ratings]);

  const currentPrice = quote?.price ?? null;

  const table = useReactTable({
    data: ratings ?? [],
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  if (!ticker) {
    return (
      <div className="flex items-center justify-center h-full text-bb-muted text-sm">
        No security loaded. Enter a ticker in the command bar.
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Header */}
      <div className="px-2 py-1 border-b border-bb-border shrink-0">
        <span className="text-bb-amber text-xs font-bold">
          ANR — Analyst Recommendations: {ticker}
        </span>
      </div>

      {/* Loading / Error */}
      {isLoading && (
        <div className="flex items-center justify-center flex-1 text-bb-muted text-xs">
          Loading analyst data...
        </div>
      )}
      {error && (
        <div className="flex items-center justify-center flex-1 text-bb-red text-xs">
          Error: {(error as Error).message}
        </div>
      )}

      {!isLoading && !error && (
        <div className="flex-1 overflow-auto">
          {/* Summary Section */}
          <div className="px-2 py-2 border-b border-bb-border space-y-2">
            {/* Consensus */}
            <div className="flex items-center gap-3">
              <span className="text-bb-muted text-xs uppercase w-20">Consensus</span>
              <span className={`text-sm font-bold ${RATING_TEXT_COLORS[consensus as RatingCategory] ?? 'text-bb-white'}`}>
                {consensus}
              </span>
              <span className="text-bb-muted text-2xs">
                ({total} analyst{total !== 1 ? 's' : ''})
              </span>
            </div>

            {/* Distribution Bar */}
            {total > 0 && (
              <div className="space-y-1">
                <div className="flex h-4 w-full overflow-hidden rounded-sm">
                  {RATING_ORDER.map((rating) => {
                    const pct = (counts[rating] / total) * 100;
                    if (pct === 0) return null;
                    return (
                      <div
                        key={rating}
                        className={`${RATING_COLORS[rating]} flex items-center justify-center text-2xs text-bb-bg font-bold`}
                        style={{ width: `${pct}%` }}
                        title={`${rating}: ${counts[rating]}`}
                      >
                        {counts[rating] > 0 ? counts[rating] : ''}
                      </div>
                    );
                  })}
                </div>
                <div className="flex justify-between text-2xs text-bb-muted">
                  {RATING_ORDER.map((rating) => (
                    <span key={rating} className="flex flex-col items-center">
                      <span className={RATING_TEXT_COLORS[rating]}>{counts[rating]}</span>
                      <span className="text-bb-muted-2">{rating.replace('Strong ', 'Str ')}</span>
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Price Target Section */}
            <div className="grid grid-cols-4 gap-2 pt-1">
              <div className="flex flex-col">
                <span className="text-bb-muted text-2xs uppercase">Low Target</span>
                <span className="text-bb-red text-xs font-mono">
                  {targets.low != null ? formatCurrency(targets.low) : '—'}
                </span>
              </div>
              <div className="flex flex-col">
                <span className="text-bb-muted text-2xs uppercase">Avg Target</span>
                <span className="text-bb-amber text-xs font-mono font-bold">
                  {targets.avg != null ? formatCurrency(targets.avg) : '—'}
                </span>
              </div>
              <div className="flex flex-col">
                <span className="text-bb-muted text-2xs uppercase">High Target</span>
                <span className="text-bb-green text-xs font-mono">
                  {targets.high != null ? formatCurrency(targets.high) : '—'}
                </span>
              </div>
              <div className="flex flex-col">
                <span className="text-bb-muted text-2xs uppercase">Current</span>
                <span className="text-bb-white text-xs font-mono">
                  {currentPrice != null ? formatCurrency(currentPrice) : '—'}
                </span>
              </div>
            </div>

            {/* Price Target Visual Bar */}
            {targets.low != null && targets.high != null && currentPrice != null && targets.high > targets.low && (
              <div className="relative h-3 bg-bb-bg-row rounded-sm mt-1">
                {/* Range bar from low to high */}
                <div className="absolute inset-y-0 bg-bb-muted-2 rounded-sm" style={{ left: '0%', right: '0%' }} />
                {/* Average marker */}
                {targets.avg != null && (
                  <div
                    className="absolute top-0 bottom-0 w-0.5 bg-bb-amber"
                    style={{
                      left: `${((targets.avg - targets.low) / (targets.high - targets.low)) * 100}%`,
                    }}
                    title={`Avg: ${formatCurrency(targets.avg)}`}
                  />
                )}
                {/* Current price marker */}
                <div
                  className="absolute top-0 bottom-0 w-1 bg-bb-white rounded-sm"
                  style={{
                    left: `${Math.min(100, Math.max(0, ((currentPrice - targets.low) / (targets.high - targets.low)) * 100))}%`,
                  }}
                  title={`Current: ${formatCurrency(currentPrice)}`}
                />
              </div>
            )}
          </div>

          {/* Ratings Table */}
          <table className="w-full text-xs font-mono border-collapse">
            <thead className="sticky top-0 bg-bb-bg z-10">
              {table.getHeaderGroups().map((hg) => (
                <tr key={hg.id} className="border-b border-bb-amber">
                  {hg.headers.map((header) => {
                    const align =
                      (header.column.columnDef.meta as { align?: string })?.align === 'right'
                        ? 'text-right'
                        : 'text-left';
                    return (
                      <th
                        key={header.id}
                        onClick={header.column.getToggleSortingHandler()}
                        className={`px-cell-px py-cell-py text-bb-muted uppercase cursor-pointer select-none hover:text-bb-amber ${align}`}
                        style={{ width: header.getSize() }}
                      >
                        {flexRender(header.column.columnDef.header, header.getContext())}
                        {{ asc: ' ▲', desc: ' ▼' }[header.column.getIsSorted() as string] ?? ''}
                      </th>
                    );
                  })}
                </tr>
              ))}
            </thead>
            <tbody>
              {table.getRowModel().rows.map((row, idx) => (
                <tr
                  key={row.id}
                  className={`border-b border-bb-border hover:bg-bb-bg-hover ${
                    idx % 2 === 0 ? 'bg-bb-bg' : 'bg-bb-bg-row'
                  }`}
                >
                  {row.getVisibleCells().map((cell) => {
                    const align =
                      (cell.column.columnDef.meta as { align?: string })?.align === 'right'
                        ? 'text-right'
                        : 'text-left';
                    return (
                      <td
                        key={cell.id}
                        className={`px-cell-px py-cell-py text-bb-white ${align}`}
                      >
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
          {(!ratings || ratings.length === 0) && (
            <div className="flex items-center justify-center py-8 text-bb-muted text-xs">
              No analyst ratings available for {ticker}.
            </div>
          )}
        </div>
      )}

      {/* Footer */}
      <div className="flex items-center justify-between px-2 py-0.5 border-t border-bb-border text-2xs text-bb-muted shrink-0">
        <span>{ratings?.length ?? 0} ratings</span>
        <span>Consensus: {consensus}</span>
      </div>
    </div>
  );
}
