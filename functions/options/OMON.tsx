'use client';

import { useState, useMemo } from 'react';
import {
  useReactTable,
  getCoreRowModel,
  flexRender,
  createColumnHelper,
  type ColumnDef,
} from '@tanstack/react-table';
import { useOptionsChain } from '@/market-data/hooks';
import type { FunctionScreenProps } from '@/core/types';
import type { OptionContract } from '@/shared/types';

// Merged row: one call and one put at the same strike
interface OptionsRow {
  strike: number;
  callBid: number | null;
  callAsk: number | null;
  callLast: number | null;
  callVolume: number | null;
  callOI: number | null;
  callIV: number | null;
  callDelta: number | null;
  callGamma: number | null;
  callTheta: number | null;
  callVega: number | null;
  callITM: boolean;
  putBid: number | null;
  putAsk: number | null;
  putLast: number | null;
  putVolume: number | null;
  putOI: number | null;
  putIV: number | null;
  putDelta: number | null;
  putGamma: number | null;
  putTheta: number | null;
  putVega: number | null;
  putITM: boolean;
}

// ---------------------------------------------------------------------------
// Formatting helpers
// ---------------------------------------------------------------------------

function fmtPrice(v: number | null): string {
  if (v == null) return '\u2014';
  return v.toFixed(2);
}

function fmtIV(v: number | null): string {
  if (v == null) return '\u2014';
  return (v * 100).toFixed(1) + '%';
}

function fmtGreek(v: number | null): string {
  if (v == null) return '\u2014';
  return v.toFixed(4);
}

function fmtInt(v: number | null): string {
  if (v == null) return '\u2014';
  if (v >= 1_000_000) return (v / 1_000_000).toFixed(1) + 'M';
  if (v >= 1_000) return (v / 1_000).toFixed(1) + 'K';
  return String(v);
}

function fmtStrike(v: number): string {
  return v.toFixed(2);
}

// ---------------------------------------------------------------------------
// Build merged rows from separate calls/puts arrays
// ---------------------------------------------------------------------------

function buildOptionsRows(
  calls: OptionContract[],
  puts: OptionContract[],
  expiration: string
): OptionsRow[] {
  const filteredCalls = calls.filter((c) => c.expiration === expiration);
  const filteredPuts = puts.filter((p) => p.expiration === expiration);

  const strikeMap = new Map<number, { call?: OptionContract; put?: OptionContract }>();

  for (const c of filteredCalls) {
    const entry = strikeMap.get(c.strike) ?? {};
    entry.call = c;
    strikeMap.set(c.strike, entry);
  }
  for (const p of filteredPuts) {
    const entry = strikeMap.get(p.strike) ?? {};
    entry.put = p;
    strikeMap.set(p.strike, entry);
  }

  const rows: OptionsRow[] = [];
  for (const [strike, { call, put }] of strikeMap) {
    rows.push({
      strike,
      callBid: call?.bid ?? null,
      callAsk: call?.ask ?? null,
      callLast: call?.lastPrice ?? null,
      callVolume: call?.volume ?? null,
      callOI: call?.openInterest ?? null,
      callIV: call?.impliedVolatility ?? null,
      callDelta: call?.delta ?? null,
      callGamma: call?.gamma ?? null,
      callTheta: call?.theta ?? null,
      callVega: call?.vega ?? null,
      callITM: call?.inTheMoney ?? false,
      putBid: put?.bid ?? null,
      putAsk: put?.ask ?? null,
      putLast: put?.lastPrice ?? null,
      putVolume: put?.volume ?? null,
      putOI: put?.openInterest ?? null,
      putIV: put?.impliedVolatility ?? null,
      putDelta: put?.delta ?? null,
      putGamma: put?.gamma ?? null,
      putTheta: put?.theta ?? null,
      putVega: put?.vega ?? null,
      putITM: put?.inTheMoney ?? false,
    });
  }

  rows.sort((a, b) => a.strike - b.strike);
  return rows;
}

// ---------------------------------------------------------------------------
// Format expiration label for tab display  "2025-03-21" → "Mar 21 '25"
// ---------------------------------------------------------------------------

function formatExpLabel(exp: string): string {
  const d = new Date(exp + 'T00:00:00');
  if (isNaN(d.getTime())) return exp;
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${months[d.getMonth()]} ${d.getDate()} '${String(d.getFullYear()).slice(-2)}`;
}

// ---------------------------------------------------------------------------
// Column definitions — single table with column groups
// ---------------------------------------------------------------------------

const columnHelper = createColumnHelper<OptionsRow>();

function buildColumns(): ColumnDef<OptionsRow, unknown>[] {
  return [
    // ─── CALLS (left) ───
    columnHelper.group({
      id: 'calls',
      header: 'CALLS',
      columns: [
        columnHelper.accessor('callBid', {
          header: 'Bid',
          cell: (info) => fmtPrice(info.getValue()),
          size: 56,
        }),
        columnHelper.accessor('callAsk', {
          header: 'Ask',
          cell: (info) => fmtPrice(info.getValue()),
          size: 56,
        }),
        columnHelper.accessor('callLast', {
          header: 'Last',
          cell: (info) => fmtPrice(info.getValue()),
          size: 56,
        }),
        columnHelper.accessor('callVolume', {
          header: 'Vol',
          cell: (info) => fmtInt(info.getValue()),
          size: 52,
        }),
        columnHelper.accessor('callOI', {
          header: 'OI',
          cell: (info) => fmtInt(info.getValue()),
          size: 52,
        }),
        columnHelper.accessor('callIV', {
          header: 'IV',
          cell: (info) => fmtIV(info.getValue()),
          size: 56,
        }),
        columnHelper.accessor('callDelta', {
          header: '\u0394',
          cell: (info) => fmtGreek(info.getValue()),
          size: 58,
        }),
        columnHelper.accessor('callGamma', {
          header: '\u0393',
          cell: (info) => fmtGreek(info.getValue()),
          size: 58,
        }),
        columnHelper.accessor('callTheta', {
          header: '\u0398',
          cell: (info) => fmtGreek(info.getValue()),
          size: 58,
        }),
        columnHelper.accessor('callVega', {
          header: '\u03BD',
          cell: (info) => fmtGreek(info.getValue()),
          size: 58,
        }),
      ],
    }),

    // ─── STRIKE (center) ───
    columnHelper.group({
      id: 'strike_group',
      header: 'STRIKE',
      columns: [
        columnHelper.accessor('strike', {
          header: 'Strike',
          cell: (info) => (
            <span className="text-bb-amber text-xs font-semibold">
              {fmtStrike(info.getValue())}
            </span>
          ),
          size: 72,
        }),
      ],
    }),

    // ─── PUTS (right) ───
    columnHelper.group({
      id: 'puts',
      header: 'PUTS',
      columns: [
        columnHelper.accessor('putBid', {
          header: 'Bid',
          cell: (info) => fmtPrice(info.getValue()),
          size: 56,
        }),
        columnHelper.accessor('putAsk', {
          header: 'Ask',
          cell: (info) => fmtPrice(info.getValue()),
          size: 56,
        }),
        columnHelper.accessor('putLast', {
          header: 'Last',
          cell: (info) => fmtPrice(info.getValue()),
          size: 56,
        }),
        columnHelper.accessor('putVolume', {
          header: 'Vol',
          cell: (info) => fmtInt(info.getValue()),
          size: 52,
        }),
        columnHelper.accessor('putOI', {
          header: 'OI',
          cell: (info) => fmtInt(info.getValue()),
          size: 52,
        }),
        columnHelper.accessor('putIV', {
          header: 'IV',
          cell: (info) => fmtIV(info.getValue()),
          size: 56,
        }),
        columnHelper.accessor('putDelta', {
          header: '\u0394',
          cell: (info) => fmtGreek(info.getValue()),
          size: 58,
        }),
        columnHelper.accessor('putGamma', {
          header: '\u0393',
          cell: (info) => fmtGreek(info.getValue()),
          size: 58,
        }),
        columnHelper.accessor('putTheta', {
          header: '\u0398',
          cell: (info) => fmtGreek(info.getValue()),
          size: 58,
        }),
        columnHelper.accessor('putVega', {
          header: '\u03BD',
          cell: (info) => fmtGreek(info.getValue()),
          size: 58,
        }),
      ],
    }),
  ] as ColumnDef<OptionsRow, unknown>[];
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function OptionsMonitorScreen({ panelId, ticker, yellowKey }: FunctionScreenProps) {
  const [selectedExpiration, setSelectedExpiration] = useState<string | null>(null);

  // Fetch options chain data
  const { data, isLoading, isError, error } = useOptionsChain(
    ticker,
    selectedExpiration ?? undefined
  );

  // Derive available expirations and resolve selected
  const expirations = data?.expirations ?? [];
  const activeExpiration = selectedExpiration ?? expirations[0] ?? null;

  // Build merged rows for the active expiration
  const rows = useMemo(() => {
    if (!data || !activeExpiration) return [];
    return buildOptionsRows(data.calls, data.puts, activeExpiration);
  }, [data, activeExpiration]);

  // Build column definitions (stable reference)
  const columns = useMemo(() => buildColumns(), []);

  const table = useReactTable({
    data: rows,
    columns,
    getCoreRowModel: getCoreRowModel(),
  });

  // ─── No ticker loaded ───
  if (!ticker) {
    return (
      <div className="flex items-center justify-center h-full bg-bb-bg" data-panel={panelId}>
        <div className="text-center">
          <div className="text-bb-amber text-sm font-bold mb-1">OMON</div>
          <div className="text-bb-muted text-xs">No security loaded. Enter a ticker in the command bar.</div>
        </div>
      </div>
    );
  }

  // ─── Loading state ───
  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full bg-bb-bg" data-panel={panelId}>
        <div className="text-bb-amber animate-pulse text-xs">Loading options chain for {ticker}...</div>
      </div>
    );
  }

  // ─── Error state ───
  if (isError) {
    return (
      <div className="flex items-center justify-center h-full bg-bb-bg" data-panel={panelId}>
        <div className="text-bb-red text-xs">
          Error loading options: {error instanceof Error ? error.message : 'Unknown error'}
        </div>
      </div>
    );
  }

  // ─── No expirations available ───
  if (expirations.length === 0) {
    return (
      <div className="flex flex-col h-full bg-bb-bg" data-panel={panelId}>
        <div className="flex items-center gap-2 px-2 py-1 border-b border-bb-border bg-bb-bg-alt shrink-0">
          <span className="text-bb-amber font-bold text-sm">OMON</span>
          <span className="text-bb-white text-xs">{ticker}</span>
          <span className="text-bb-muted text-2xs">{yellowKey}</span>
        </div>
        <div className="flex items-center justify-center flex-1">
          <div className="text-bb-muted text-xs">No options data available for {ticker}.</div>
        </div>
      </div>
    );
  }

  // ─── Main render ───
  return (
    <div className="flex flex-col h-full bg-bb-bg overflow-hidden" data-panel={panelId}>
      {/* Header bar */}
      <div className="flex items-center gap-2 px-2 py-1 border-b border-bb-border bg-bb-bg-alt shrink-0">
        <span className="text-bb-amber font-bold text-sm">OMON</span>
        <span className="text-bb-white text-xs">{ticker}</span>
        <span className="text-bb-muted text-2xs">{yellowKey}</span>
        <span className="text-bb-muted text-2xs ml-auto">{rows.length} strikes</span>
      </div>

      {/* Expiration tabs */}
      <div className="flex gap-0 overflow-x-auto border-b border-bb-border bg-bb-bg-alt shrink-0">
        {expirations.map((exp) => {
          const isActive = exp === activeExpiration;
          return (
            <button
              key={exp}
              onClick={() => setSelectedExpiration(exp)}
              className={`
                px-3 py-1.5 text-2xs font-mono whitespace-nowrap
                border-b-2 transition-colors
                ${
                  isActive
                    ? 'text-bb-amber border-bb-amber bg-bb-bg-row'
                    : 'text-bb-muted border-transparent hover:text-bb-white hover:bg-bb-bg-hover'
                }
              `}
            >
              {formatExpLabel(exp)}
            </button>
          );
        })}
      </div>

      {/* Options chain table */}
      <div className="flex-1 overflow-auto">
        <table className="w-full border-collapse">
          {/* Header groups (CALLS / STRIKE / PUTS) */}
          <thead className="sticky top-0 z-10">
            {table.getHeaderGroups().map((headerGroup, groupIdx) => (
              <tr key={headerGroup.id} className="bg-bb-bg-alt border-b border-bb-border">
                {headerGroup.headers.map((header) => {
                  // Top-level group headers
                  const isGroupHeader = groupIdx === 0 && header.subHeaders.length > 0;
                  const isStrikeGroup = header.id === 'strike_group';
                  const isCallsGroup = header.id === 'calls';
                  const isPutsGroup = header.id === 'puts';

                  // Strike column in sub-header row
                  const isStrikeCol = header.id === 'strike';

                  let headerClasses = 'px-cell-px py-cell-py text-2xs font-semibold uppercase select-none ';

                  if (isGroupHeader) {
                    // Group header row
                    headerClasses += 'text-center ';
                    if (isCallsGroup) headerClasses += 'text-bb-green border-r border-bb-border ';
                    else if (isStrikeGroup) headerClasses += 'text-bb-amber border-r border-bb-border ';
                    else if (isPutsGroup) headerClasses += 'text-bb-red ';
                  } else {
                    // Individual column headers
                    headerClasses += 'text-right border-r border-bb-border/50 ';
                    if (isStrikeCol) {
                      headerClasses += 'text-bb-amber text-center ';
                    } else {
                      headerClasses += 'text-bb-amber ';
                    }
                  }

                  return (
                    <th
                      key={header.id}
                      colSpan={header.colSpan}
                      className={headerClasses}
                      style={{ width: header.getSize() }}
                    >
                      {header.isPlaceholder
                        ? null
                        : flexRender(header.column.columnDef.header, header.getContext())}
                    </th>
                  );
                })}
              </tr>
            ))}
          </thead>

          {/* Body */}
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td
                  colSpan={table.getAllLeafColumns().length}
                  className="text-center py-8 text-bb-muted text-xs"
                >
                  No options data for this expiration.
                </td>
              </tr>
            ) : (
              table.getRowModel().rows.map((row) => {
                const original = row.original;
                const isCallITM = original.callITM;
                const isPutITM = original.putITM;

                return (
                  <tr
                    key={row.id}
                    className="border-b border-bb-border/30 hover:bg-bb-bg-hover transition-colors"
                  >
                    {row.getVisibleCells().map((cell) => {
                      const colId = cell.column.id;
                      const isStrikeCell = colId === 'strike';
                      const isCallCol = colId.startsWith('call');
                      const isPutCol = colId.startsWith('put');

                      // Determine cell background for ITM highlighting
                      let cellBg = '';
                      if (isCallCol && isCallITM) cellBg = 'bg-bb-bg-row';
                      if (isPutCol && isPutITM) cellBg = 'bg-bb-bg-row';

                      // Strike column gets special center styling
                      let cellClasses = `px-cell-px py-cell-py text-2xs font-mono border-r border-bb-border/30 ${cellBg} `;
                      if (isStrikeCell) {
                        cellClasses += 'text-center bg-bb-bg-alt ';
                      } else {
                        cellClasses += 'text-right text-bb-white ';
                      }

                      return (
                        <td
                          key={cell.id}
                          className={cellClasses}
                          style={{ width: cell.column.getSize() }}
                        >
                          {flexRender(cell.column.columnDef.cell, cell.getContext())}
                        </td>
                      );
                    })}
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
