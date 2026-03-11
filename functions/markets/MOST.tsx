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
import type { FunctionScreenProps } from '@/core/types';
import { useQuote } from '@/market-data/hooks';
import { formatNumber, formatCompact } from '@/shared/format';
import type { QuoteData } from '@/shared/types';

// ============================================================
// MOST — Most Active
// Volume leaders, top gainers, and top losers
// ============================================================

/** Broad universe of high-volume tickers */
const ACTIVE_TICKERS = [
  'AAPL', 'MSFT', 'GOOGL', 'AMZN', 'NVDA', 'META', 'TSLA', 'BRK.B',
  'JPM', 'V', 'JNJ', 'WMT', 'PG', 'MA', 'UNH', 'HD',
  'DIS', 'NFLX', 'PYPL', 'ADBE', 'CRM', 'INTC', 'AMD', 'QCOM',
  'BA', 'GS', 'MS', 'C', 'BAC', 'XOM',
] as const;

type Tab = 'active' | 'gainers' | 'losers';

/**
 * Custom hook: fetch quotes for all tracked tickers using individual useQuote calls.
 * Hooks must be called unconditionally, so we call all 30.
 */
function useActiveQuotes() {
  const q0 = useQuote(ACTIVE_TICKERS[0]);
  const q1 = useQuote(ACTIVE_TICKERS[1]);
  const q2 = useQuote(ACTIVE_TICKERS[2]);
  const q3 = useQuote(ACTIVE_TICKERS[3]);
  const q4 = useQuote(ACTIVE_TICKERS[4]);
  const q5 = useQuote(ACTIVE_TICKERS[5]);
  const q6 = useQuote(ACTIVE_TICKERS[6]);
  const q7 = useQuote(ACTIVE_TICKERS[7]);
  const q8 = useQuote(ACTIVE_TICKERS[8]);
  const q9 = useQuote(ACTIVE_TICKERS[9]);
  const q10 = useQuote(ACTIVE_TICKERS[10]);
  const q11 = useQuote(ACTIVE_TICKERS[11]);
  const q12 = useQuote(ACTIVE_TICKERS[12]);
  const q13 = useQuote(ACTIVE_TICKERS[13]);
  const q14 = useQuote(ACTIVE_TICKERS[14]);
  const q15 = useQuote(ACTIVE_TICKERS[15]);
  const q16 = useQuote(ACTIVE_TICKERS[16]);
  const q17 = useQuote(ACTIVE_TICKERS[17]);
  const q18 = useQuote(ACTIVE_TICKERS[18]);
  const q19 = useQuote(ACTIVE_TICKERS[19]);
  const q20 = useQuote(ACTIVE_TICKERS[20]);
  const q21 = useQuote(ACTIVE_TICKERS[21]);
  const q22 = useQuote(ACTIVE_TICKERS[22]);
  const q23 = useQuote(ACTIVE_TICKERS[23]);
  const q24 = useQuote(ACTIVE_TICKERS[24]);
  const q25 = useQuote(ACTIVE_TICKERS[25]);
  const q26 = useQuote(ACTIVE_TICKERS[26]);
  const q27 = useQuote(ACTIVE_TICKERS[27]);
  const q28 = useQuote(ACTIVE_TICKERS[28]);
  const q29 = useQuote(ACTIVE_TICKERS[29]);

  const queries = [
    q0, q1, q2, q3, q4, q5, q6, q7, q8, q9,
    q10, q11, q12, q13, q14, q15, q16, q17, q18, q19,
    q20, q21, q22, q23, q24, q25, q26, q27, q28, q29,
  ];

  const isLoading = queries.some((q) => q.isLoading);
  const quotes: QuoteData[] = useMemo(
    () => queries.filter((q) => q.data).map((q) => q.data!),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    queries.map((q) => q.data)
  );

  return { quotes, isLoading };
}

const columnHelper = createColumnHelper<QuoteData>();

const columns = [
  columnHelper.accessor('ticker', {
    header: 'TICKER',
    cell: (info) => (
      <span className="font-bold text-bb-amber">{info.getValue()}</span>
    ),
    size: 80,
  }),
  columnHelper.accessor('name', {
    header: 'NAME',
    cell: (info) => (
      <span className="text-bb-white truncate">{info.getValue()}</span>
    ),
    size: 160,
  }),
  columnHelper.accessor('price', {
    header: 'LAST',
    cell: (info) => {
      const row = info.row.original;
      const color =
        row.change > 0
          ? 'text-bb-green'
          : row.change < 0
            ? 'text-bb-red'
            : 'text-bb-white';
      return <span className={`font-bold ${color}`}>{formatNumber(info.getValue())}</span>;
    },
    size: 90,
    meta: { align: 'right' },
  }),
  columnHelper.accessor('change', {
    header: 'CHG',
    cell: (info) => {
      const val = info.getValue();
      const sign = val > 0 ? '+' : '';
      const color =
        val > 0 ? 'text-bb-green' : val < 0 ? 'text-bb-red' : 'text-bb-white';
      return <span className={color}>{sign}{formatNumber(val)}</span>;
    },
    size: 80,
    meta: { align: 'right' },
  }),
  columnHelper.accessor('changePercent', {
    header: 'CHG%',
    cell: (info) => {
      const val = info.getValue();
      const sign = val > 0 ? '+' : '';
      const color =
        val > 0 ? 'text-bb-green' : val < 0 ? 'text-bb-red' : 'text-bb-white';
      return (
        <span className={`font-bold ${color}`}>
          {sign}{val.toFixed(2)}%
        </span>
      );
    },
    size: 80,
    meta: { align: 'right' },
  }),
  columnHelper.accessor('volume', {
    header: 'VOLUME',
    cell: (info) => (
      <span className="text-bb-muted">{formatCompact(info.getValue())}</span>
    ),
    size: 90,
    meta: { align: 'right' },
  }),
];

function ActiveTable({ data }: { data: QuoteData[] }) {
  const [sorting, setSorting] = useState<SortingState>([]);

  const table = useReactTable({
    data,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  if (data.length === 0) {
    return (
      <div className="flex items-center justify-center py-8 text-bb-muted text-sm">
        No data available
      </div>
    );
  }

  return (
    <div className="overflow-auto">
      <table className="w-full text-xs">
        <thead className="sticky top-0 bg-bb-bg">
          {table.getHeaderGroups().map((hg) => (
            <tr key={hg.id} className="border-b border-bb-amber/40">
              {hg.headers.map((header) => {
                const align = (header.column.columnDef.meta as { align?: string })?.align;
                return (
                  <th
                    key={header.id}
                    className={`px-cell-px py-cell-py text-bb-muted uppercase font-bold cursor-pointer select-none hover:text-bb-amber ${
                      align === 'right' ? 'text-right' : 'text-left'
                    }`}
                    style={{ width: header.getSize() }}
                    onClick={header.column.getToggleSortingHandler()}
                  >
                    <span className="flex items-center gap-1">
                      {align === 'right' && <span className="flex-1" />}
                      {flexRender(header.column.columnDef.header, header.getContext())}
                      {{
                        asc: ' \u25B2',
                        desc: ' \u25BC',
                      }[header.column.getIsSorted() as string] ?? ''}
                    </span>
                  </th>
                );
              })}
            </tr>
          ))}
        </thead>
        <tbody>
          {table.getRowModel().rows.map((row, i) => (
            <tr
              key={row.id}
              className={`border-b border-bb-border/50 hover:bg-bb-bg-hover ${
                i % 2 === 0 ? 'bg-bb-bg' : 'bg-bb-bg-row'
              }`}
            >
              {row.getVisibleCells().map((cell) => {
                const align = (cell.column.columnDef.meta as { align?: string })?.align;
                return (
                  <td
                    key={cell.id}
                    className={`px-cell-px py-cell-py ${
                      align === 'right' ? 'text-right' : 'text-left'
                    }`}
                  >
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function MostActiveScreen({
  panelId: _panelId,
  ticker: _ticker,
  yellowKey: _yellowKey,
}: FunctionScreenProps) {
  const [activeTab, setActiveTab] = useState<Tab>('active');
  const { quotes, isLoading } = useActiveQuotes();

  const mostActive = useMemo(
    () =>
      [...quotes]
        .sort((a, b) => b.volume - a.volume)
        .slice(0, 20),
    [quotes]
  );

  const gainers = useMemo(
    () =>
      quotes
        .filter((q) => q.changePercent > 0)
        .sort((a, b) => b.changePercent - a.changePercent)
        .slice(0, 20),
    [quotes]
  );

  const losers = useMemo(
    () =>
      quotes
        .filter((q) => q.changePercent < 0)
        .sort((a, b) => a.changePercent - b.changePercent)
        .slice(0, 20),
    [quotes]
  );

  if (isLoading && quotes.length === 0) {
    return (
      <div className="flex h-full items-center justify-center bg-bb-bg-alt">
        <div className="text-bb-muted text-sm animate-pulse">
          Loading most active...
        </div>
      </div>
    );
  }

  const tabData: Record<Tab, QuoteData[]> = {
    active: mostActive,
    gainers,
    losers,
  };

  const data = tabData[activeTab];

  return (
    <div className="flex h-full flex-col overflow-hidden bg-bb-bg">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-bb-border px-3 py-2">
        <h2 className="text-sm font-bold text-bb-amber">MOST — Most Active</h2>
        <div className="flex gap-3 text-2xs text-bb-muted">
          <span>{quotes.length} Securities</span>
          {isLoading && <span className="animate-pulse">Updating...</span>}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-bb-border">
        <button
          className={`px-4 py-1.5 text-xs font-bold transition-colors ${
            activeTab === 'active'
              ? 'text-bb-amber border-b-2 border-bb-amber bg-bb-bg-alt'
              : 'text-bb-muted hover:text-bb-white'
          }`}
          onClick={() => setActiveTab('active')}
        >
          Most Active
        </button>
        <button
          className={`px-4 py-1.5 text-xs font-bold transition-colors ${
            activeTab === 'gainers'
              ? 'text-bb-green border-b-2 border-bb-green bg-bb-bg-alt'
              : 'text-bb-muted hover:text-bb-white'
          }`}
          onClick={() => setActiveTab('gainers')}
        >
          % Gainers
        </button>
        <button
          className={`px-4 py-1.5 text-xs font-bold transition-colors ${
            activeTab === 'losers'
              ? 'text-bb-red border-b-2 border-bb-red bg-bb-bg-alt'
              : 'text-bb-muted hover:text-bb-white'
          }`}
          onClick={() => setActiveTab('losers')}
        >
          % Losers
        </button>
      </div>

      {/* Table */}
      <div className="flex-1 overflow-auto">
        <ActiveTable data={data} />
      </div>
    </div>
  );
}
