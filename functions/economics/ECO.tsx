'use client';

import { useState, useMemo } from 'react';
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  getFilteredRowModel,
  flexRender,
  createColumnHelper,
  type SortingState,
  type ColumnFiltersState,
} from '@tanstack/react-table';
import { format, addDays, startOfWeek, endOfWeek, parseISO } from 'date-fns';
import { useEconomicCalendar } from '@/market-data/hooks';
import { formatNumber } from '@/shared/format';
import type { FunctionScreenProps } from '@/core/types';
import type { EconomicEvent } from '@/shared/types';

// Country code → flag emoji mapping
const COUNTRY_FLAGS: Record<string, string> = {
  US: '\u{1F1FA}\u{1F1F8}',
  GB: '\u{1F1EC}\u{1F1E7}',
  UK: '\u{1F1EC}\u{1F1E7}',
  EU: '\u{1F1EA}\u{1F1FA}',
  JP: '\u{1F1EF}\u{1F1F5}',
  CN: '\u{1F1E8}\u{1F1F3}',
  CA: '\u{1F1E8}\u{1F1E6}',
  AU: '\u{1F1E6}\u{1F1FA}',
  DE: '\u{1F1E9}\u{1F1EA}',
  FR: '\u{1F1EB}\u{1F1F7}',
  CH: '\u{1F1E8}\u{1F1ED}',
  NZ: '\u{1F1F3}\u{1F1FF}',
  IN: '\u{1F1EE}\u{1F1F3}',
  BR: '\u{1F1E7}\u{1F1F7}',
  KR: '\u{1F1F0}\u{1F1F7}',
  MX: '\u{1F1F2}\u{1F1FD}',
  IT: '\u{1F1EE}\u{1F1F9}',
  ES: '\u{1F1EA}\u{1F1F8}',
};

function getCountryDisplay(country: string): string {
  const upper = country.toUpperCase();
  return COUNTRY_FLAGS[upper] ?? upper;
}

// Impact level badge component
function ImpactBadge({ impact }: { impact: EconomicEvent['impact'] }) {
  const styles: Record<string, string> = {
    high: 'bg-bb-red/20 text-bb-red',
    medium: 'bg-bb-amber/20 text-bb-amber',
    low: 'bg-bb-muted-2/30 text-bb-muted',
  };
  return (
    <span className={`inline-block px-1.5 py-0.5 text-2xs uppercase font-semibold rounded-sm ${styles[impact] ?? styles.low}`}>
      {impact}
    </span>
  );
}

// Determine color for actual vs forecast comparison
// Simple heuristic: actual > forecast = green, actual < forecast = red
function getActualVsForecastColor(actual: number | null, forecast: number | null): string {
  if (actual == null || forecast == null) return 'text-bb-white';
  if (actual > forecast) return 'text-bb-green';
  if (actual < forecast) return 'text-bb-red';
  return 'text-bb-white';
}

// Check if actual differs significantly from forecast (>10% deviation)
function isSignificantDeviation(actual: number | null, forecast: number | null): boolean {
  if (actual == null || forecast == null) return false;
  if (forecast === 0) return actual !== 0;
  return Math.abs((actual - forecast) / forecast) > 0.1;
}

// Format economic value - these can be percentages, billions, etc.
function formatEconValue(value: number | null): string {
  if (value == null) return '\u2014';
  // If it looks like a percentage (small absolute value), show more precision
  if (Math.abs(value) < 100) {
    return formatNumber(value, 2);
  }
  return formatNumber(value, 1);
}

const columnHelper = createColumnHelper<EconomicEvent>();

export default function EconomicCalendarScreen({ panelId }: FunctionScreenProps) {
  // Date range: current week +/- 1 week
  const today = new Date();
  const [weekOffset, setWeekOffset] = useState(0);
  const baseDate = addDays(today, weekOffset * 7);
  const fromDate = format(startOfWeek(baseDate, { weekStartsOn: 1 }), 'yyyy-MM-dd');
  const toDate = format(endOfWeek(baseDate, { weekStartsOn: 1 }), 'yyyy-MM-dd');

  const { data: events, isLoading, isError, error } = useEconomicCalendar(fromDate, toDate);

  const [sorting, setSorting] = useState<SortingState>([
    { id: 'datetime', desc: false },
  ]);
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);
  const [impactFilter, setImpactFilter] = useState<'all' | 'high' | 'medium' | 'low'>('all');

  // Filter and sort events
  const filteredEvents = useMemo(() => {
    if (!events) return [];
    let filtered = [...events];
    if (impactFilter !== 'all') {
      filtered = filtered.filter((e) => e.impact === impactFilter);
    }
    return filtered;
  }, [events, impactFilter]);

  const columns = useMemo(
    () => [
      columnHelper.accessor(
        (row) => {
          // Combine date + time for sorting
          const timeStr = row.time ?? '23:59';
          return `${row.date}T${timeStr}`;
        },
        {
          id: 'datetime',
          header: 'Date',
          cell: (info) => {
            const row = info.row.original;
            try {
              const d = parseISO(row.date);
              return (
                <span className="text-bb-white whitespace-nowrap">
                  {format(d, 'EEE MM/dd')}
                </span>
              );
            } catch {
              return <span className="text-bb-muted">{row.date}</span>;
            }
          },
          size: 100,
        }
      ),
      columnHelper.accessor('time', {
        header: 'Time (ET)',
        cell: (info) => {
          const val = info.getValue();
          return (
            <span className="text-bb-muted">
              {val ?? '\u2014'}
            </span>
          );
        },
        size: 80,
      }),
      columnHelper.accessor('country', {
        header: 'Country',
        cell: (info) => {
          const val = info.getValue();
          return (
            <span className="text-center" title={val}>
              {getCountryDisplay(val)}
            </span>
          );
        },
        size: 70,
      }),
      columnHelper.accessor('event', {
        header: 'Event',
        cell: (info) => {
          const row = info.row.original;
          const impactColor =
            row.impact === 'high'
              ? 'text-bb-white font-semibold'
              : row.impact === 'medium'
                ? 'text-bb-white'
                : 'text-bb-muted';
          return <span className={`${impactColor} truncate block max-w-[300px]`} title={info.getValue()}>{info.getValue()}</span>;
        },
        size: 250,
      }),
      columnHelper.accessor('actual', {
        header: 'Actual',
        cell: (info) => {
          const row = info.row.original;
          const color = getActualVsForecastColor(row.actual, row.forecast);
          return <span className={`${color} font-semibold`}>{formatEconValue(info.getValue())}</span>;
        },
        size: 80,
      }),
      columnHelper.accessor('forecast', {
        header: 'Forecast',
        cell: (info) => (
          <span className="text-bb-cyan">{formatEconValue(info.getValue())}</span>
        ),
        size: 80,
      }),
      columnHelper.accessor('previous', {
        header: 'Previous',
        cell: (info) => (
          <span className="text-bb-muted">{formatEconValue(info.getValue())}</span>
        ),
        size: 80,
      }),
      columnHelper.accessor('impact', {
        header: 'Impact',
        cell: (info) => <ImpactBadge impact={info.getValue()} />,
        size: 70,
      }),
    ],
    []
  );

  const table = useReactTable({
    data: filteredEvents,
    columns,
    state: {
      sorting,
      columnFilters,
    },
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
  });

  // Loading state
  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full bg-bb-bg" data-panel={panelId}>
        <div className="text-bb-amber animate-pulse">Loading economic calendar...</div>
      </div>
    );
  }

  // Error state
  if (isError) {
    return (
      <div className="flex items-center justify-center h-full bg-bb-bg" data-panel={panelId}>
        <div className="text-bb-red">
          Error loading calendar: {error instanceof Error ? error.message : 'Unknown error'}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-bb-bg overflow-hidden" data-panel={panelId}>
      {/* Header */}
      <div className="flex items-center justify-between px-2 py-1 border-b border-bb-border bg-bb-bg-alt shrink-0">
        <div className="flex items-center gap-2">
          <span className="text-bb-amber font-bold text-sm">ECO</span>
          <span className="text-bb-muted text-xs">Economic Calendar</span>
        </div>

        <div className="flex items-center gap-2">
          {/* Impact filter */}
          <div className="flex items-center gap-1">
            {(['all', 'high', 'medium', 'low'] as const).map((level) => {
              const isActive = impactFilter === level;
              const baseStyle = 'px-1.5 py-0.5 text-2xs uppercase cursor-pointer border';
              const activeStyle =
                level === 'high'
                  ? 'border-bb-red text-bb-red bg-bb-red/10'
                  : level === 'medium'
                    ? 'border-bb-amber text-bb-amber bg-bb-amber/10'
                    : level === 'low'
                      ? 'border-bb-muted text-bb-muted bg-bb-muted/10'
                      : 'border-bb-blue text-bb-blue bg-bb-blue/10';
              const inactiveStyle = 'border-bb-border text-bb-muted-2 hover:text-bb-muted';
              return (
                <button
                  key={level}
                  className={`${baseStyle} ${isActive ? activeStyle : inactiveStyle}`}
                  onClick={() => setImpactFilter(level)}
                >
                  {level}
                </button>
              );
            })}
          </div>

          {/* Week navigation */}
          <div className="flex items-center gap-1 ml-2">
            <button
              className="px-1.5 py-0.5 text-xs text-bb-muted hover:text-bb-white border border-bb-border hover:border-bb-muted"
              onClick={() => setWeekOffset((w) => w - 1)}
            >
              &lt;
            </button>
            <button
              className="px-2 py-0.5 text-xs text-bb-cyan hover:text-bb-white border border-bb-border hover:border-bb-muted"
              onClick={() => setWeekOffset(0)}
            >
              This Week
            </button>
            <button
              className="px-1.5 py-0.5 text-xs text-bb-muted hover:text-bb-white border border-bb-border hover:border-bb-muted"
              onClick={() => setWeekOffset((w) => w + 1)}
            >
              &gt;
            </button>
          </div>
        </div>
      </div>

      {/* Date range display */}
      <div className="px-2 py-0.5 border-b border-bb-border text-2xs text-bb-muted bg-bb-bg-alt shrink-0">
        {fromDate} to {toDate}
        <span className="ml-4">{filteredEvents.length} event{filteredEvents.length !== 1 ? 's' : ''}</span>
      </div>

      {/* Table */}
      <div className="flex-1 overflow-auto">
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
            {table.getRowModel().rows.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="text-center py-8 text-bb-muted">
                  No economic events for this period.
                </td>
              </tr>
            ) : (
              table.getRowModel().rows.map((row) => {
                const event = row.original;
                const hasDeviation = isSignificantDeviation(event.actual, event.forecast);
                const rowBg = hasDeviation
                  ? 'bg-bb-amber/5 hover:bg-bb-amber/10'
                  : 'hover:bg-bb-bg-hover';

                return (
                  <tr
                    key={row.id}
                    className={`${rowBg} border-b border-bb-border/50 transition-colors`}
                  >
                    {row.getVisibleCells().map((cell) => (
                      <td
                        key={cell.id}
                        className="px-cell-px py-cell-py"
                        style={{ width: cell.column.getSize() }}
                      >
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </td>
                    ))}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
