'use client';

import { useState, useMemo, useCallback } from 'react';
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  flexRender,
  type SortingState,
  type ColumnFiltersState,
} from '@tanstack/react-table';
import type { DataGridProps } from './types';

export function DataGrid<T>({
  data,
  columns,
  onRowClick,
  sortable = true,
  filterable = false,
  pageSize = 50,
  stickyHeader = true,
  rowClassName,
  emptyMessage = 'No data available',
}: DataGridProps<T>) {
  const [sorting, setSorting] = useState<SortingState>([]);
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);
  const [globalFilter, setGlobalFilter] = useState('');

  const tableColumns = useMemo(() => columns, [columns]);

  const table = useReactTable({
    data,
    columns: tableColumns,
    state: {
      sorting,
      columnFilters,
      globalFilter,
    },
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    onGlobalFilterChange: setGlobalFilter,
    getCoreRowModel: getCoreRowModel(),
    ...(sortable ? { getSortedRowModel: getSortedRowModel() } : {}),
    ...(filterable ? { getFilteredRowModel: getFilteredRowModel() } : {}),
    ...(pageSize < data.length
      ? {
          getPaginationRowModel: getPaginationRowModel(),
          initialState: { pagination: { pageSize } },
        }
      : {}),
    enableSorting: sortable,
    enableFilters: filterable,
  });

  const rows = table.getRowModel().rows;
  const headerGroups = table.getHeaderGroups();
  const pageCount = table.getPageCount();
  const canPrev = table.getCanPreviousPage();
  const canNext = table.getCanNextPage();
  const currentPage = table.getState().pagination.pageIndex;
  const showPagination = pageSize < data.length && pageCount > 1;

  const handleRowClick = useCallback(
    (row: T) => {
      onRowClick?.(row);
    },
    [onRowClick],
  );

  if (data.length === 0) {
    return (
      <div className="flex items-center justify-center h-32 text-bb-muted text-xs font-mono bg-bb-bg border border-bb-border">
        {emptyMessage}
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-bb-bg border border-bb-border overflow-hidden">
      {/* Filter bar */}
      {filterable && (
        <div className="flex items-center px-cell-px py-cell-py border-b border-bb-border shrink-0">
          <input
            type="text"
            value={globalFilter}
            onChange={(e) => setGlobalFilter(e.target.value)}
            placeholder="Filter..."
            className="w-48 bg-bb-bg-alt text-bb-green text-xs font-mono px-cell-px py-cell-py border border-bb-border outline-none placeholder:text-bb-muted-2"
            spellCheck={false}
          />
        </div>
      )}

      {/* Scrollable table container */}
      <div className="flex-1 overflow-auto min-h-0">
        <table className="w-full border-collapse font-mono text-xs">
          {/* Header */}
          <thead
            className={
              stickyHeader
                ? 'sticky top-0 z-10 bg-bb-bg-alt'
                : 'bg-bb-bg-alt'
            }
          >
            {headerGroups.map((headerGroup) => (
              <tr key={headerGroup.id} className="border-b border-bb-border">
                {headerGroup.headers.map((header) => {
                  const canSort = header.column.getCanSort();
                  const sorted = header.column.getIsSorted();

                  return (
                    <th
                      key={header.id}
                      colSpan={header.colSpan}
                      className={`px-cell-px py-cell-py text-left text-bb-amber font-medium whitespace-nowrap border-b border-bb-border ${
                        canSort ? 'cursor-pointer select-none hover:text-bb-white' : ''
                      }`}
                      style={{ width: header.getSize() !== 150 ? header.getSize() : undefined }}
                      onClick={canSort ? header.column.getToggleSortingHandler() : undefined}
                    >
                      <div className="flex items-center gap-1">
                        {header.isPlaceholder
                          ? null
                          : flexRender(header.column.columnDef.header, header.getContext())}
                        {canSort && (
                          <span className="text-bb-muted-2 text-2xs ml-0.5">
                            {sorted === 'asc' ? '▲' : sorted === 'desc' ? '▼' : '⇅'}
                          </span>
                        )}
                      </div>
                    </th>
                  );
                })}
              </tr>
            ))}
          </thead>

          {/* Body */}
          <tbody>
            {rows.map((row, rowIndex) => {
              const original = row.original;
              const customClass = rowClassName ? rowClassName(original) : '';

              return (
                <tr
                  key={row.id}
                  className={`border-b border-bb-border/50 hover:bg-bb-bg-hover transition-colors ${
                    rowIndex % 2 === 1 ? 'bg-bb-bg-row' : 'bg-bb-bg'
                  } ${onRowClick ? 'cursor-pointer' : ''} ${customClass}`}
                  onClick={() => handleRowClick(original)}
                >
                  {row.getVisibleCells().map((cell) => (
                    <td
                      key={cell.id}
                      className="px-cell-px py-cell-py text-bb-white whitespace-nowrap"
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

      {/* Pagination controls */}
      {showPagination && (
        <div className="flex items-center justify-between px-cell-px py-cell-py border-t border-bb-border text-2xs text-bb-muted shrink-0">
          <span>
            Page {currentPage + 1} of {pageCount} ({data.length} rows)
          </span>
          <div className="flex items-center gap-1">
            <button
              onClick={() => table.previousPage()}
              disabled={!canPrev}
              className={`px-1.5 py-0.5 border border-bb-border ${
                canPrev
                  ? 'text-bb-amber hover:bg-bb-bg-hover cursor-pointer'
                  : 'text-bb-muted-2 cursor-not-allowed'
              }`}
            >
              ◀ Prev
            </button>
            <button
              onClick={() => table.nextPage()}
              disabled={!canNext}
              className={`px-1.5 py-0.5 border border-bb-border ${
                canNext
                  ? 'text-bb-amber hover:bg-bb-bg-hover cursor-pointer'
                  : 'text-bb-muted-2 cursor-not-allowed'
              }`}
            >
              Next ▶
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
