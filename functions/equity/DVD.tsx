'use client';

import { useMemo } from 'react';
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  flexRender,
  createColumnHelper,
  type SortingState,
} from '@tanstack/react-table';
import { useState } from 'react';
import { useDividends } from '@/market-data/hooks';
import { formatCurrency, formatDate } from '@/shared/format';
import type { FunctionScreenProps } from '@/core/types';
import type { DividendRecord } from '@/shared/types';

// ---------------------------------------------------------------------------
// Frequency display label
// ---------------------------------------------------------------------------

const FREQ_LABEL: Record<DividendRecord['frequency'], string> = {
  annual: 'Annual',
  'semi-annual': 'Semi-Annual',
  quarterly: 'Quarterly',
  monthly: 'Monthly',
};

const FREQ_MULTIPLIER: Record<DividendRecord['frequency'], number> = {
  annual: 1,
  'semi-annual': 2,
  quarterly: 4,
  monthly: 12,
};

// ---------------------------------------------------------------------------
// Column definitions
// ---------------------------------------------------------------------------

const columnHelper = createColumnHelper<DividendRecord>();

function buildColumns() {
  return [
    columnHelper.accessor('date', {
      header: 'Ex-Date',
      cell: (info) => (
        <span className="text-bb-white whitespace-nowrap">{formatDate(info.getValue(), 'full')}</span>
      ),
      size: 130,
    }),
    columnHelper.accessor('paymentDate', {
      header: 'Payment Date',
      cell: (info) => (
        <span className="text-bb-white whitespace-nowrap">{formatDate(info.getValue(), 'full')}</span>
      ),
      size: 130,
    }),
    columnHelper.accessor('amount', {
      header: 'Amount',
      cell: (info) => (
        <span className="text-bb-green">{formatCurrency(info.getValue(), 'USD', 4)}</span>
      ),
      size: 100,
    }),
    columnHelper.accessor('frequency', {
      header: 'Frequency',
      cell: (info) => (
        <span className="text-bb-white">{FREQ_LABEL[info.getValue()] ?? info.getValue()}</span>
      ),
      size: 100,
    }),
    columnHelper.accessor('yield', {
      header: 'Yield',
      cell: (info) => {
        const val = info.getValue();
        if (val == null) return <span className="text-bb-muted">{'\u2014'}</span>;
        return <span className="text-bb-cyan">{val.toFixed(2)}%</span>;
      },
      size: 80,
    }),
  ];
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function DividendScreen({ panelId, ticker, yellowKey }: FunctionScreenProps) {
  const [sorting, setSorting] = useState<SortingState>([
    { id: 'date', desc: true },
  ]);

  const { data: dividends, isLoading, isError, error } = useDividends(ticker);

  // Compute summary stats from the most recent dividend
  const summary = useMemo(() => {
    if (!dividends || dividends.length === 0) return null;

    const latest = dividends[0];
    const freq = latest.frequency;
    const annualDividend = latest.amount * FREQ_MULTIPLIER[freq];
    const currentYield = latest.yield;

    // Count total dividends and compute total paid
    let totalPaid = 0;
    for (const d of dividends) {
      totalPaid += d.amount;
    }

    return {
      latestAmount: latest.amount,
      annualDividend,
      currentYield,
      frequency: freq,
      totalRecords: dividends.length,
      totalPaid,
      latestExDate: latest.date,
    };
  }, [dividends]);

  const columns = useMemo(() => buildColumns(), []);
  const data = useMemo(() => dividends ?? [], [dividends]);

  const table = useReactTable({
    data,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  // ─── No ticker loaded ───
  if (!ticker) {
    return (
      <div className="flex items-center justify-center h-full bg-bb-bg" data-panel={panelId}>
        <div className="text-center">
          <div className="text-bb-amber text-sm font-bold mb-1">DVD</div>
          <div className="text-bb-muted text-xs">No security loaded. Enter a ticker in the command bar.</div>
        </div>
      </div>
    );
  }

  // ─── Loading state ───
  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full bg-bb-bg" data-panel={panelId}>
        <div className="text-bb-amber animate-pulse text-xs">Loading dividend history for {ticker}...</div>
      </div>
    );
  }

  // ─── Error state ───
  if (isError) {
    return (
      <div className="flex items-center justify-center h-full bg-bb-bg" data-panel={panelId}>
        <div className="text-bb-red text-xs">
          Error: {error instanceof Error ? error.message : 'Unknown error'}
        </div>
      </div>
    );
  }

  // ─── No dividend data ───
  if (!dividends || dividends.length === 0) {
    return (
      <div className="flex flex-col h-full bg-bb-bg" data-panel={panelId}>
        <div className="flex items-center gap-2 px-2 py-1 border-b border-bb-border bg-bb-bg-alt shrink-0">
          <span className="text-bb-amber font-bold text-sm">DVD</span>
          <span className="text-bb-white text-xs">{ticker}</span>
          <span className="text-bb-muted text-2xs">{yellowKey}</span>
        </div>
        <div className="flex items-center justify-center flex-1">
          <div className="text-bb-muted text-xs">No dividend history available for {ticker}.</div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-bb-bg overflow-hidden" data-panel={panelId}>
      {/* Header */}
      <div className="flex items-center gap-2 px-2 py-1 border-b border-bb-border bg-bb-bg-alt shrink-0">
        <span className="text-bb-amber font-bold text-sm">DVD</span>
        <span className="text-bb-white text-xs">{ticker}</span>
        <span className="text-bb-muted text-2xs">{yellowKey}</span>
        <span className="text-bb-muted text-2xs ml-auto">{data.length} records</span>
      </div>

      {/* Summary section */}
      {summary && (
        <div className="grid grid-cols-4 gap-4 px-3 py-2 border-b border-bb-border bg-bb-bg-alt shrink-0">
          <div>
            <div className="text-bb-amber text-2xs uppercase mb-0.5">Annual Dividend</div>
            <div className="text-bb-green text-sm font-mono font-semibold">
              {formatCurrency(summary.annualDividend, 'USD', 2)}
            </div>
          </div>
          <div>
            <div className="text-bb-amber text-2xs uppercase mb-0.5">Yield</div>
            <div className="text-bb-cyan text-sm font-mono font-semibold">
              {summary.currentYield != null ? `${summary.currentYield.toFixed(2)}%` : '\u2014'}
            </div>
          </div>
          <div>
            <div className="text-bb-amber text-2xs uppercase mb-0.5">Frequency</div>
            <div className="text-bb-white text-sm font-mono font-semibold">
              {FREQ_LABEL[summary.frequency]}
            </div>
          </div>
          <div>
            <div className="text-bb-amber text-2xs uppercase mb-0.5">Last Ex-Date</div>
            <div className="text-bb-white text-sm font-mono font-semibold">
              {formatDate(summary.latestExDate, 'short')}
            </div>
          </div>
        </div>
      )}

      {/* Dividend table */}
      <div className="flex-1 overflow-auto">
        <table className="w-full border-collapse text-xs">
          <thead className="sticky top-0 z-10">
            {table.getHeaderGroups().map((headerGroup) => (
              <tr key={headerGroup.id} className="bg-bb-bg-alt border-b border-bb-border">
                {headerGroup.headers.map((header) => (
                  <th
                    key={header.id}
                    className="px-cell-px py-cell-py text-right text-bb-amber text-2xs font-semibold uppercase cursor-pointer select-none hover:bg-bb-bg-hover font-mono"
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
      </div>
    </div>
  );
}
