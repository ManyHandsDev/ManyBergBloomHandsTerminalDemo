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
import { useHolders } from '@/market-data/hooks';
import { formatNumber, formatCompact, formatDate } from '@/shared/format';
import type { FunctionScreenProps } from '@/core/types';
import type { HolderRecord } from '@/shared/types';

// ---------------------------------------------------------------------------
// Column definitions
// ---------------------------------------------------------------------------

const columnHelper = createColumnHelper<HolderRecord>();

function buildColumns() {
  return [
    columnHelper.accessor('name', {
      header: 'Name',
      cell: (info) => (
        <span className="text-bb-white truncate block max-w-[280px]" title={info.getValue()}>
          {info.getValue()}
        </span>
      ),
      size: 240,
    }),
    columnHelper.accessor('shares', {
      header: 'Shares',
      cell: (info) => (
        <span className="text-bb-white">{formatCompact(info.getValue())}</span>
      ),
      size: 100,
    }),
    columnHelper.accessor('percentOwnership', {
      header: '% Ownership',
      cell: (info) => {
        const val = info.getValue();
        return <span className="text-bb-cyan">{val.toFixed(2)}%</span>;
      },
      size: 95,
    }),
    columnHelper.accessor('changeShares', {
      header: 'Change',
      cell: (info) => {
        const val = info.getValue();
        if (val == null) return <span className="text-bb-muted">{'\u2014'}</span>;
        const color = val > 0 ? 'text-bb-green' : val < 0 ? 'text-bb-red' : 'text-bb-white';
        const sign = val > 0 ? '+' : '';
        return <span className={color}>{sign}{formatCompact(val)}</span>;
      },
      size: 100,
    }),
    columnHelper.accessor('dateReported', {
      header: 'Date Reported',
      cell: (info) => (
        <span className="text-bb-muted">{formatDate(info.getValue())}</span>
      ),
      size: 100,
    }),
  ];
}

// ---------------------------------------------------------------------------
// Section table component
// ---------------------------------------------------------------------------

function HoldersSection({
  title,
  holders,
  totalOwnership,
}: {
  title: string;
  holders: HolderRecord[];
  totalOwnership: number;
}) {
  const [sorting, setSorting] = useState<SortingState>([
    { id: 'percentOwnership', desc: true },
  ]);

  const columns = useMemo(() => buildColumns(), []);

  const table = useReactTable({
    data: holders,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  return (
    <div className="flex flex-col">
      {/* Section header with summary */}
      <div className="flex items-center justify-between px-2 py-1 bg-bb-bg-alt border-b border-bb-border">
        <span className="text-bb-amber text-xs font-bold uppercase">{title}</span>
        <div className="flex items-center gap-3">
          <span className="text-bb-muted text-2xs">
            {holders.length} holder{holders.length !== 1 ? 's' : ''}
          </span>
          <span className="text-bb-cyan text-2xs font-semibold">
            Total: {totalOwnership.toFixed(2)}%
          </span>
        </div>
      </div>

      {/* Table */}
      {holders.length === 0 ? (
        <div className="px-2 py-4 text-bb-muted text-xs text-center">
          No {title.toLowerCase()} data available.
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
  );
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

export default function HoldersScreen({ panelId, ticker, yellowKey }: FunctionScreenProps) {
  const { data: holders, isLoading, isError, error } = useHolders(ticker);

  // Split by type
  const institutional = useMemo(
    () => (holders ?? []).filter((h) => h.type === 'institutional'),
    [holders]
  );
  const insiders = useMemo(
    () => (holders ?? []).filter((h) => h.type === 'insider'),
    [holders]
  );

  // Total ownership percentages
  const totalInstitutional = useMemo(
    () => institutional.reduce((sum, h) => sum + h.percentOwnership, 0),
    [institutional]
  );
  const totalInsider = useMemo(
    () => insiders.reduce((sum, h) => sum + h.percentOwnership, 0),
    [insiders]
  );

  // ─── No ticker loaded ───
  if (!ticker) {
    return (
      <div className="flex items-center justify-center h-full bg-bb-bg" data-panel={panelId}>
        <div className="text-center">
          <div className="text-bb-amber text-sm font-bold mb-1">HDS</div>
          <div className="text-bb-muted text-xs">No security loaded. Enter a ticker in the command bar.</div>
        </div>
      </div>
    );
  }

  // ─── Loading ───
  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full bg-bb-bg" data-panel={panelId}>
        <div className="text-bb-amber animate-pulse text-xs">Loading holders for {ticker}...</div>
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

  return (
    <div className="flex flex-col h-full bg-bb-bg overflow-hidden" data-panel={panelId}>
      {/* Header */}
      <div className="flex items-center gap-2 px-2 py-1 border-b border-bb-border bg-bb-bg-alt shrink-0">
        <span className="text-bb-amber font-bold text-sm">HDS</span>
        <span className="text-bb-white text-xs">{ticker}</span>
        <span className="text-bb-muted text-2xs">{yellowKey}</span>
        <span className="text-bb-muted text-2xs ml-auto">Holders</span>
      </div>

      {/* Summary bar */}
      <div className="flex items-center gap-4 px-2 py-1 border-b border-bb-border bg-bb-bg-row shrink-0">
        <div className="flex items-center gap-1.5">
          <span className="text-bb-muted text-2xs uppercase">Institutional:</span>
          <span className="text-bb-cyan text-xs font-semibold">{totalInstitutional.toFixed(2)}%</span>
          <span className="text-bb-muted-2 text-2xs">({institutional.length})</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="text-bb-muted text-2xs uppercase">Insider:</span>
          <span className="text-bb-cyan text-xs font-semibold">{totalInsider.toFixed(2)}%</span>
          <span className="text-bb-muted-2 text-2xs">({insiders.length})</span>
        </div>
        <div className="flex items-center gap-1.5 ml-auto">
          <span className="text-bb-muted text-2xs uppercase">Total:</span>
          <span className="text-bb-white text-xs font-semibold">{(totalInstitutional + totalInsider).toFixed(2)}%</span>
        </div>
      </div>

      {/* Scrollable content with both sections */}
      <div className="flex-1 overflow-auto">
        <HoldersSection
          title="Institutional Holders"
          holders={institutional}
          totalOwnership={totalInstitutional}
        />
        <div className="border-t border-bb-border" />
        <HoldersSection
          title="Insider Holders"
          holders={insiders}
          totalOwnership={totalInsider}
        />
      </div>
    </div>
  );
}
