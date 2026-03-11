'use client';

import { useState, useMemo } from 'react';
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  type ColumnDef,
  type SortingState,
  flexRender,
} from '@tanstack/react-table';
import type { FunctionScreenProps } from '@/core/types';
import type { HistoricalBar } from '@/shared/types';
import { useHistorical } from '@/market-data/hooks';
import { formatNumber, formatCompact } from '@/shared/format';

const PERIODS = ['1M', '3M', '6M', '1Y', '5Y'] as const;
type Period = (typeof PERIODS)[number];

interface HistoricalRow {
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  change: number;
  changePercent: number;
}

function barsToRows(bars: HistoricalBar[]): HistoricalRow[] {
  // bars are oldest-first from API; reverse so we can compute day-over-day change
  const sorted = [...bars].sort((a, b) => a.time - b.time);
  const rows: HistoricalRow[] = [];
  for (let i = 0; i < sorted.length; i++) {
    const bar = sorted[i];
    const prevClose = i > 0 ? sorted[i - 1].close : bar.open;
    const change = bar.close - prevClose;
    const changePercent = prevClose !== 0 ? (change / prevClose) * 100 : 0;
    const date = new Date(bar.time * 1000);
    rows.push({
      date: date.toISOString().slice(0, 10),
      open: bar.open,
      high: bar.high,
      low: bar.low,
      close: bar.close,
      volume: bar.volume,
      change: parseFloat(change.toFixed(2)),
      changePercent: parseFloat(changePercent.toFixed(2)),
    });
  }
  // Most recent first
  rows.reverse();
  return rows;
}

const columns: ColumnDef<HistoricalRow>[] = [
  {
    accessorKey: 'date',
    header: 'Date',
    cell: (info) => {
      const d = info.getValue<string>();
      const [y, m, day] = d.split('-');
      return `${m}/${day}/${y.slice(2)}`;
    },
    size: 90,
  },
  {
    accessorKey: 'open',
    header: 'Open',
    cell: (info) => formatNumber(info.getValue<number>()),
    meta: { align: 'right' },
    size: 85,
  },
  {
    accessorKey: 'high',
    header: 'High',
    cell: (info) => formatNumber(info.getValue<number>()),
    meta: { align: 'right' },
    size: 85,
  },
  {
    accessorKey: 'low',
    header: 'Low',
    cell: (info) => formatNumber(info.getValue<number>()),
    meta: { align: 'right' },
    size: 85,
  },
  {
    accessorKey: 'close',
    header: 'Close',
    cell: (info) => formatNumber(info.getValue<number>()),
    meta: { align: 'right' },
    size: 85,
  },
  {
    accessorKey: 'volume',
    header: 'Volume',
    cell: (info) => formatCompact(info.getValue<number>()),
    meta: { align: 'right' },
    size: 85,
  },
  {
    accessorKey: 'change',
    header: 'Change',
    cell: (info) => {
      const v = info.getValue<number>();
      const sign = v > 0 ? '+' : '';
      const cls = v > 0 ? 'text-bb-green' : v < 0 ? 'text-bb-red' : 'text-bb-white';
      return <span className={cls}>{sign}{v.toFixed(2)}</span>;
    },
    meta: { align: 'right' },
    size: 85,
  },
  {
    accessorKey: 'changePercent',
    header: 'Change%',
    cell: (info) => {
      const v = info.getValue<number>();
      const sign = v > 0 ? '+' : '';
      const cls = v > 0 ? 'text-bb-green' : v < 0 ? 'text-bb-red' : 'text-bb-white';
      return <span className={cls}>{sign}{v.toFixed(2)}%</span>;
    },
    meta: { align: 'right' },
    size: 85,
  },
];

export default function HP({ ticker }: FunctionScreenProps) {
  const [period, setPeriod] = useState<Period>('1Y');
  const [sorting, setSorting] = useState<SortingState>([
    { id: 'date', desc: true },
  ]);

  const { data: bars, isLoading, error } = useHistorical(ticker, period, 'daily');

  const rows = useMemo(() => (bars ? barsToRows(bars) : []), [bars]);

  const table = useReactTable({
    data: rows,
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
      <div className="flex items-center justify-between px-2 py-1 border-b border-bb-border shrink-0">
        <span className="text-bb-amber text-xs font-bold">
          HP — Historical Prices: {ticker}
        </span>
        <div className="flex gap-0.5">
          {PERIODS.map((p) => (
            <button
              key={p}
              onClick={() => setPeriod(p)}
              className={`px-2 py-0.5 text-2xs ${
                period === p
                  ? 'bg-bb-amber text-bb-bg font-bold'
                  : 'text-bb-muted hover:text-bb-white'
              }`}
            >
              {p}
            </button>
          ))}
        </div>
      </div>

      {/* Loading / Error */}
      {isLoading && (
        <div className="flex items-center justify-center flex-1 text-bb-muted text-xs">
          Loading historical data...
        </div>
      )}
      {error && (
        <div className="flex items-center justify-center flex-1 text-bb-red text-xs">
          Error: {(error as Error).message}
        </div>
      )}

      {/* Table */}
      {!isLoading && !error && (
        <div className="flex-1 overflow-auto">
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
          {rows.length === 0 && (
            <div className="flex items-center justify-center py-8 text-bb-muted text-xs">
              No historical data available for {ticker}.
            </div>
          )}
        </div>
      )}

      {/* Footer */}
      <div className="flex items-center justify-between px-2 py-0.5 border-t border-bb-border text-2xs text-bb-muted shrink-0">
        <span>{rows.length} records</span>
        <span>Period: {period} | Interval: Daily</span>
      </div>
    </div>
  );
}
