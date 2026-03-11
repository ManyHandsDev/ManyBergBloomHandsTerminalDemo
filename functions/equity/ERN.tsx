'use client';

import { useState, useMemo } from 'react';
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  flexRender,
  createColumnHelper,
  type SortingState,
} from '@tanstack/react-table';
import { useEarnings } from '@/market-data/hooks';
import { formatNumber, formatCompact, formatDate } from '@/shared/format';
import type { FunctionScreenProps } from '@/core/types';
import type { EarningsRecord } from '@/shared/types';

// ---------------------------------------------------------------------------
// Formatting helpers
// ---------------------------------------------------------------------------

function fmtEps(val: number | null): string {
  if (val == null) return '\u2014';
  const sign = val > 0 ? '' : '';
  return `${sign}${val.toFixed(2)}`;
}

function fmtRevenue(val: number | null): string {
  if (val == null) return '\u2014';
  return formatCompact(val);
}

function fmtSurprise(val: number | null): string {
  if (val == null) return '\u2014';
  const sign = val > 0 ? '+' : '';
  return `${sign}${val.toFixed(2)}%`;
}

function surpriseColor(val: number | null): string {
  if (val == null) return 'text-bb-muted';
  if (val > 0) return 'text-bb-green';
  if (val < 0) return 'text-bb-red';
  return 'text-bb-white';
}

// ---------------------------------------------------------------------------
// Column definitions
// ---------------------------------------------------------------------------

const columnHelper = createColumnHelper<EarningsRecord>();

function buildColumns() {
  return [
    columnHelper.accessor('quarter', {
      header: 'Quarter',
      cell: (info) => (
        <span className="text-bb-white font-semibold">{info.getValue()}</span>
      ),
      size: 90,
    }),
    columnHelper.accessor('date', {
      header: 'Date',
      cell: (info) => (
        <span className="text-bb-muted">{formatDate(info.getValue())}</span>
      ),
      size: 90,
    }),
    columnHelper.accessor('epsEstimate', {
      header: 'EPS Est',
      cell: (info) => (
        <span className="text-bb-cyan">{fmtEps(info.getValue())}</span>
      ),
      size: 80,
    }),
    columnHelper.accessor('epsActual', {
      header: 'EPS Act',
      cell: (info) => {
        const actual = info.getValue();
        const estimate = info.row.original.epsEstimate;
        let color = 'text-bb-white';
        if (actual != null && estimate != null) {
          color = actual > estimate ? 'text-bb-green' : actual < estimate ? 'text-bb-red' : 'text-bb-white';
        }
        return <span className={color}>{fmtEps(actual)}</span>;
      },
      size: 80,
    }),
    columnHelper.accessor('revenueEstimate', {
      header: 'Rev Est',
      cell: (info) => (
        <span className="text-bb-cyan">{fmtRevenue(info.getValue())}</span>
      ),
      size: 90,
    }),
    columnHelper.accessor('revenueActual', {
      header: 'Rev Act',
      cell: (info) => {
        const actual = info.getValue();
        const estimate = info.row.original.revenueEstimate;
        let color = 'text-bb-white';
        if (actual != null && estimate != null) {
          color = actual > estimate ? 'text-bb-green' : actual < estimate ? 'text-bb-red' : 'text-bb-white';
        }
        return <span className={color}>{fmtRevenue(actual)}</span>;
      },
      size: 90,
    }),
    columnHelper.accessor('surprise', {
      header: 'Surprise %',
      cell: (info) => {
        const val = info.getValue();
        return <span className={surpriseColor(val)}>{fmtSurprise(val)}</span>;
      },
      size: 90,
    }),
  ];
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function EarningsScreen({ panelId, ticker }: FunctionScreenProps) {
  const [sorting, setSorting] = useState<SortingState>([]);

  const { data: earnings, isLoading, isError, error } = useEarnings(ticker);

  const columns = useMemo(() => buildColumns(), []);
  const data = useMemo(() => earnings ?? [], [earnings]);

  const table = useReactTable({
    data,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  // Beat/miss summary
  const summary = useMemo(() => {
    if (!data.length) return null;
    let beats = 0;
    let misses = 0;
    let inline = 0;
    for (const rec of data) {
      if (rec.surprise == null) continue;
      if (rec.surprise > 0) beats++;
      else if (rec.surprise < 0) misses++;
      else inline++;
    }
    return { beats, misses, inline, total: data.length };
  }, [data]);

  // ─── No ticker ───
  if (!ticker) {
    return (
      <div className="flex items-center justify-center h-full bg-bb-bg" data-panel={panelId}>
        <div className="text-center">
          <div className="text-bb-amber text-sm font-bold mb-1">ERN</div>
          <div className="text-bb-muted text-xs">No security loaded. Enter a ticker in the command bar.</div>
        </div>
      </div>
    );
  }

  // ─── Loading ───
  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full bg-bb-bg" data-panel={panelId}>
        <div className="text-bb-amber animate-pulse text-xs">Loading earnings for {ticker}...</div>
      </div>
    );
  }

  // ─── Error ───
  if (isError) {
    return (
      <div className="flex items-center justify-center h-full bg-bb-bg" data-panel={panelId}>
        <div className="text-bb-red text-xs">
          Error: {error instanceof Error ? error.message : 'Unknown error'}
        </div>
      </div>
    );
  }

  // ─── No data ───
  if (data.length === 0) {
    return (
      <div className="flex flex-col h-full bg-bb-bg" data-panel={panelId}>
        <div className="flex items-center gap-2 px-2 py-1 border-b border-bb-border bg-bb-bg-alt shrink-0">
          <span className="text-bb-amber font-bold text-sm">ERN</span>
          <span className="text-bb-white text-xs">{ticker}</span>
        </div>
        <div className="flex items-center justify-center flex-1">
          <div className="text-bb-muted text-xs">No earnings data available for {ticker}.</div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-bb-bg overflow-hidden" data-panel={panelId}>
      {/* Header */}
      <div className="flex items-center gap-2 px-2 py-1 border-b border-bb-border bg-bb-bg-alt shrink-0">
        <span className="text-bb-amber font-bold text-sm">ERN</span>
        <span className="text-bb-white text-xs">{ticker}</span>
        <span className="text-bb-muted text-2xs">Earnings History</span>
        {summary && (
          <div className="flex items-center gap-2 ml-auto text-2xs font-mono">
            <span className="text-bb-green">{summary.beats} Beat{summary.beats !== 1 ? 's' : ''}</span>
            <span className="text-bb-red">{summary.misses} Miss{summary.misses !== 1 ? 'es' : ''}</span>
            <span className="text-bb-muted">{summary.total} Qtrs</span>
          </div>
        )}
      </div>

      {/* Table */}
      <div className="flex-1 overflow-auto">
        <table className="w-full border-collapse font-mono text-xs">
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
            {table.getRowModel().rows.map((row) => {
              const surprise = row.original.surprise;
              const rowHighlight =
                surprise != null && surprise > 0
                  ? 'border-l-2 border-l-bb-green/40'
                  : surprise != null && surprise < 0
                    ? 'border-l-2 border-l-bb-red/40'
                    : '';

              return (
                <tr
                  key={row.id}
                  className={`border-b border-bb-border/30 hover:bg-bb-bg-hover transition-colors ${rowHighlight}`}
                >
                  {row.getVisibleCells().map((cell) => (
                    <td
                      key={cell.id}
                      className="px-cell-px py-cell-py text-right"
                      style={{ width: cell.column.getSize() }}
                    >
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
