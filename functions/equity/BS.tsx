'use client';

import { useState, useMemo } from 'react';
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  flexRender,
  type ColumnDef,
  type SortingState,
} from '@tanstack/react-table';
import type { FunctionScreenProps } from '@/core/types';
import { useFinancials } from '@/market-data/hooks';
import { formatCompact, formatDate } from '@/shared/format';
import type { FinancialStatement } from '@/shared/types';

function fmtVal(v: number | null | undefined): string {
  return formatCompact(v);
}

export default function BS({ ticker }: FunctionScreenProps) {
  const [period, setPeriod] = useState<'annual' | 'quarterly'>('annual');
  const [sorting, setSorting] = useState<SortingState>([]);

  const { data, isLoading, error } = useFinancials(ticker, 'balance', period);

  const columns = useMemo<ColumnDef<FinancialStatement>[]>(() => [
    {
      accessorKey: 'date',
      header: 'Date',
      cell: (info) => formatDate(info.getValue<string>(), 'iso'),
      size: 100,
    },
    {
      accessorKey: 'totalAssets',
      header: 'Total Assets',
      cell: (info) => {
        const v = info.getValue<number | null>();
        return <span className={v != null && v < 0 ? 'text-bb-red' : ''}>{fmtVal(v)}</span>;
      },
    },
    {
      accessorKey: 'cashAndEquivalents',
      header: 'Cash & Equiv',
      cell: (info) => {
        const v = info.getValue<number | null>();
        return <span className={v != null && v < 0 ? 'text-bb-red' : ''}>{fmtVal(v)}</span>;
      },
    },
    {
      accessorKey: 'totalLiabilities',
      header: 'Total Liab',
      cell: (info) => {
        const v = info.getValue<number | null>();
        return <span className={v != null && v < 0 ? 'text-bb-red' : ''}>{fmtVal(v)}</span>;
      },
    },
    {
      accessorKey: 'totalDebt',
      header: 'Total Debt',
      cell: (info) => {
        const v = info.getValue<number | null>();
        return <span className={v != null && v < 0 ? 'text-bb-red' : ''}>{fmtVal(v)}</span>;
      },
    },
    {
      accessorKey: 'totalEquity',
      header: 'Total Equity',
      cell: (info) => {
        const v = info.getValue<number | null>();
        return <span className={v != null && v < 0 ? 'text-bb-red' : ''}>{fmtVal(v)}</span>;
      },
    },
  ], []);

  const table = useReactTable({
    data: data ?? [],
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  if (!ticker) {
    return (
      <div className="h-full flex items-center justify-center text-bb-muted-2 text-xs">
        No security loaded — type a ticker in the command bar
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="h-full flex items-center justify-center text-bb-muted text-xs">
        Loading balance sheet for {ticker}...
      </div>
    );
  }

  if (error) {
    return (
      <div className="h-full flex items-center justify-center text-bb-red text-xs">
        Error: {error.message}
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-2 py-1 border-b border-bb-border shrink-0">
        <div className="flex items-center gap-3">
          <span className="text-bb-amber text-sm font-medium">BS</span>
          <span className="text-bb-white text-sm">{ticker}</span>
          <span className="text-bb-muted text-xs">Balance Sheet</span>
        </div>
        <div className="flex gap-1">
          {(['annual', 'quarterly'] as const).map((p) => (
            <button
              key={p}
              onClick={() => setPeriod(p)}
              className={`px-2 py-0.5 text-2xs uppercase tracking-wide border ${
                period === p
                  ? 'text-bb-amber border-bb-amber'
                  : 'text-bb-muted border-bb-border hover:text-bb-white'
              }`}
            >
              {p}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="flex-1 overflow-auto">
        {table.getRowModel().rows.length === 0 ? (
          <div className="text-bb-muted-2 text-xs py-4 text-center">No balance sheet data available</div>
        ) : (
          <table className="w-full text-xs">
            <thead className="sticky top-0 bg-bb-bg z-10">
              {table.getHeaderGroups().map((hg) => (
                <tr key={hg.id} className="border-b border-bb-border">
                  {hg.headers.map((header) => (
                    <th
                      key={header.id}
                      className={`py-1 px-2 text-bb-amber font-normal whitespace-nowrap cursor-pointer select-none ${
                        header.index === 0 ? 'text-left' : 'text-right'
                      }`}
                      style={{ width: header.getSize() !== 150 ? header.getSize() : undefined }}
                      onClick={header.column.getToggleSortingHandler()}
                    >
                      <span className="inline-flex items-center gap-1">
                        {flexRender(header.column.columnDef.header, header.getContext())}
                        {{
                          asc: ' ▲',
                          desc: ' ▼',
                        }[header.column.getIsSorted() as string] ?? ''}
                      </span>
                    </th>
                  ))}
                </tr>
              ))}
            </thead>
            <tbody>
              {table.getRowModel().rows.map((row) => (
                <tr key={row.id} className="border-b border-bb-border/50 hover:bg-bb-bg-hover">
                  {row.getVisibleCells().map((cell) => (
                    <td
                      key={cell.id}
                      className={`py-1 px-2 whitespace-nowrap ${
                        cell.column.getIndex() === 0 ? 'text-left text-bb-white' : 'text-right text-bb-white'
                      }`}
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
