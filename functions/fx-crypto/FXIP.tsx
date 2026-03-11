'use client';

import { useMemo } from 'react';
import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
  SortingState,
} from '@tanstack/react-table';
import { useState } from 'react';
import type { FunctionScreenProps } from '@/core/types';
import { useFxRates } from '@/market-data/hooks';
import { formatChange, formatChangePercent, formatTime } from '@/shared/format';
import type { FxRate } from '@/shared/types';

const MAJOR_PAIRS = [
  'EURUSD', 'GBPUSD', 'USDJPY', 'USDCHF', 'AUDUSD', 'USDCAD', 'NZDUSD',
];

const CROSS_PAIRS = [
  'EURGBP', 'EURJPY', 'GBPJPY',
];

const ALL_PAIRS = [...MAJOR_PAIRS, ...CROSS_PAIRS];

/** Determine pip decimal places based on pair (JPY pairs use 3, others use 5) */
function getPipDecimals(pair: string): number {
  return pair.includes('JPY') ? 3 : 5;
}

function formatFxPrice(value: number | null | undefined, pair: string): string {
  if (value == null || isNaN(value)) return '—';
  return value.toFixed(getPipDecimals(pair));
}

const columnHelper = createColumnHelper<FxRate>();

function buildColumns() {
  return [
    columnHelper.accessor('pair', {
      header: 'Pair',
      cell: (info) => (
        <span className="text-bb-white font-mono">{info.getValue()}</span>
      ),
      size: 100,
    }),
    columnHelper.accessor('bid', {
      header: 'Bid',
      cell: (info) => (
        <span className="text-bb-white font-mono">
          {formatFxPrice(info.getValue(), info.row.original.pair)}
        </span>
      ),
      size: 100,
    }),
    columnHelper.accessor('ask', {
      header: 'Ask',
      cell: (info) => (
        <span className="text-bb-white font-mono">
          {formatFxPrice(info.getValue(), info.row.original.pair)}
        </span>
      ),
      size: 100,
    }),
    columnHelper.accessor('mid', {
      header: 'Mid',
      cell: (info) => (
        <span className="text-bb-muted font-mono">
          {formatFxPrice(info.getValue(), info.row.original.pair)}
        </span>
      ),
      size: 100,
    }),
    columnHelper.display({
      id: 'spread',
      header: 'Spread',
      cell: (info) => {
        const { bid, ask, pair } = info.row.original;
        const decimals = getPipDecimals(pair);
        const pipMultiplier = pair.includes('JPY') ? 100 : 10000;
        const spread = ((ask - bid) * pipMultiplier).toFixed(1);
        return <span className="text-bb-muted font-mono">{spread}</span>;
      },
      size: 80,
    }),
    columnHelper.accessor('change', {
      header: 'Change',
      cell: (info) => {
        const decimals = getPipDecimals(info.row.original.pair);
        const val = info.getValue();
        const result = formatChange(val, decimals);
        return <span className={`font-mono ${result.className}`}>{result.text}</span>;
      },
      size: 100,
    }),
    columnHelper.accessor('changePercent', {
      header: 'Chg%',
      cell: (info) => {
        const result = formatChangePercent(info.getValue());
        return <span className={`font-mono ${result.className}`}>{result.text}</span>;
      },
      size: 80,
    }),
    columnHelper.accessor('timestamp', {
      header: 'Updated',
      cell: (info) => (
        <span className="text-bb-muted-2 font-mono">{formatTime(info.getValue())}</span>
      ),
      size: 90,
    }),
  ];
}

function FxTable({
  data,
  label,
  sorting,
  onSortingChange,
}: {
  data: FxRate[];
  label: string;
  sorting: SortingState;
  onSortingChange: (s: SortingState) => void;
}) {
  const columns = useMemo(() => buildColumns(), []);

  const table = useReactTable({
    data,
    columns,
    state: { sorting },
    onSortingChange: (updater) => {
      onSortingChange(typeof updater === 'function' ? updater(sorting) : updater);
    },
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  return (
    <div className="mb-3">
      <div className="text-bb-cyan text-xs font-mono px-1 py-1 border-b border-bb-border">
        {label}
      </div>
      <table className="w-full text-xs font-mono">
        <thead>
          {table.getHeaderGroups().map((headerGroup) => (
            <tr key={headerGroup.id} className="border-b border-bb-border">
              {headerGroup.headers.map((header) => (
                <th
                  key={header.id}
                  className="text-left text-bb-muted px-2 py-1 cursor-pointer select-none hover:text-bb-white"
                  style={{ width: header.getSize() }}
                  onClick={header.column.getToggleSortingHandler()}
                >
                  <span className="flex items-center gap-1">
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
            <tr
              key={row.id}
              className="border-b border-bb-border hover:bg-bb-bg-hover"
            >
              {row.getVisibleCells().map((cell) => (
                <td key={cell.id} className="px-2 py-1">
                  {flexRender(cell.column.columnDef.cell, cell.getContext())}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function FXIP({ panelId, ticker, yellowKey }: FunctionScreenProps) {
  const { data: rates, isLoading, error } = useFxRates(ALL_PAIRS);
  const [sorting, setSorting] = useState<SortingState>([]);

  const { majors, crosses } = useMemo(() => {
    if (!rates) return { majors: [], crosses: [] };
    const majorSet = new Set(MAJOR_PAIRS.map((p) => `${p.slice(0, 3)}/${p.slice(3)}`));
    const majors: FxRate[] = [];
    const crosses: FxRate[] = [];
    for (const rate of rates) {
      const normalized = rate.pair.replace('/', '');
      if (MAJOR_PAIRS.includes(normalized)) {
        majors.push(rate);
      } else {
        crosses.push(rate);
      }
    }
    return { majors, crosses };
  }, [rates]);

  return (
    <div className="flex flex-col h-full bg-bb-bg overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-2 py-1 border-b border-bb-border shrink-0">
        <span className="text-bb-amber text-sm font-mono">
          FXIP — Foreign Exchange Rates
        </span>
        <span className="text-bb-muted text-2xs font-mono">
          {rates ? `${rates.length} pairs` : ''}
        </span>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto min-h-0 p-1">
        {isLoading && (
          <div className="flex items-center justify-center h-full">
            <span className="text-bb-muted text-sm">Loading FX rates...</span>
          </div>
        )}

        {error && (
          <div className="flex items-center justify-center h-full">
            <span className="text-bb-red text-sm">
              Error loading FX data
            </span>
          </div>
        )}

        {rates && rates.length === 0 && (
          <div className="flex items-center justify-center h-full">
            <span className="text-bb-muted text-sm">No FX data available</span>
          </div>
        )}

        {rates && rates.length > 0 && (
          <>
            {majors.length > 0 && (
              <FxTable
                data={majors}
                label="Major Pairs"
                sorting={sorting}
                onSortingChange={setSorting}
              />
            )}
            {crosses.length > 0 && (
              <FxTable
                data={crosses}
                label="Cross Rates"
                sorting={sorting}
                onSortingChange={setSorting}
              />
            )}
          </>
        )}
      </div>
    </div>
  );
}
