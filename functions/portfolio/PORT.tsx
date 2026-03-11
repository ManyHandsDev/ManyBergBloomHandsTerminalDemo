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
import { useQueries } from '@tanstack/react-query';
import { queryKeys } from '@/shared/queryKeys';
import { usePortfolios, useQuote } from '@/market-data/hooks';
import { usePortfolioStore } from './portfolioStore';
import { formatCurrency, formatNumber } from '@/shared/format';
import type { FunctionScreenProps } from '@/core/types';
import type { Position, QuoteData } from '@/shared/types';

// ---------------------------------------------------------------------------
// Enriched row type: position + live quote data
// ---------------------------------------------------------------------------

interface PortfolioRow {
  ticker: string;
  shares: number;
  avgCost: number;
  side: 'long' | 'short';
  currentPrice: number | null;
  marketValue: number | null;
  costBasis: number;
  pnl: number | null;
  pnlPercent: number | null;
  weight: number | null; // percentage of total portfolio
  isLoading: boolean;
}

// ---------------------------------------------------------------------------
// Helper to build enriched rows from positions + quotes
// ---------------------------------------------------------------------------

function buildPortfolioRows(
  positions: Position[],
  quotes: Record<string, QuoteData | undefined>,
  totalValue: number
): PortfolioRow[] {
  return positions.map((pos) => {
    const quote = quotes[pos.ticker];
    const currentPrice = quote?.price ?? null;
    const costBasis = pos.shares * pos.avgCost;
    const marketValue = currentPrice != null ? pos.shares * currentPrice : null;
    // Long positions profit when price rises; short positions profit when price drops
    const pnl = marketValue != null
      ? (pos.side === 'short' ? costBasis - marketValue : marketValue - costBasis)
      : null;
    const pnlPercent = costBasis !== 0 && pnl != null ? (pnl / costBasis) * 100 : null;
    const weight = totalValue > 0 && marketValue != null ? (marketValue / totalValue) * 100 : null;

    return {
      ticker: pos.ticker,
      shares: pos.shares,
      avgCost: pos.avgCost,
      side: pos.side,
      currentPrice,
      marketValue,
      costBasis,
      pnl,
      pnlPercent,
      weight,
      isLoading: !quote,
    };
  });
}

// ---------------------------------------------------------------------------
// Column helper
// ---------------------------------------------------------------------------

const columnHelper = createColumnHelper<PortfolioRow>();

function buildColumns() {
  return [
    columnHelper.accessor('ticker', {
      header: 'Ticker',
      cell: (info) => (
        <span className="text-bb-white font-semibold">{info.getValue()}</span>
      ),
      size: 80,
    }),
    columnHelper.accessor('side', {
      header: 'Side',
      cell: (info) => {
        const side = info.getValue();
        return (
          <span className={side === 'long' ? 'text-bb-green' : 'text-bb-red'}>
            {side.toUpperCase()}
          </span>
        );
      },
      size: 60,
    }),
    columnHelper.accessor('shares', {
      header: 'Shares',
      cell: (info) => formatNumber(info.getValue(), 0),
      size: 70,
    }),
    columnHelper.accessor('avgCost', {
      header: 'Avg Cost',
      cell: (info) => formatCurrency(info.getValue()),
      size: 90,
    }),
    columnHelper.accessor('currentPrice', {
      header: 'Price',
      cell: (info) => {
        const val = info.getValue();
        if (info.row.original.isLoading) {
          return <span className="text-bb-muted animate-pulse">...</span>;
        }
        return <span className="text-bb-white">{formatCurrency(val)}</span>;
      },
      size: 90,
    }),
    columnHelper.accessor('marketValue', {
      header: 'Mkt Value',
      cell: (info) => {
        const val = info.getValue();
        if (val == null) return <span className="text-bb-muted">{'\u2014'}</span>;
        return <span className="text-bb-white">{formatCurrency(val)}</span>;
      },
      size: 110,
    }),
    columnHelper.accessor('pnl', {
      header: 'P&L',
      cell: (info) => {
        const val = info.getValue();
        if (val == null) return <span className="text-bb-muted">{'\u2014'}</span>;
        const color = val > 0 ? 'text-bb-green' : val < 0 ? 'text-bb-red' : 'text-bb-white';
        const sign = val > 0 ? '+' : '';
        return <span className={color}>{sign}{formatCurrency(val)}</span>;
      },
      size: 100,
    }),
    columnHelper.accessor('pnlPercent', {
      header: 'P&L%',
      cell: (info) => {
        const val = info.getValue();
        if (val == null) return <span className="text-bb-muted">{'\u2014'}</span>;
        const color = val > 0 ? 'text-bb-green' : val < 0 ? 'text-bb-red' : 'text-bb-white';
        const sign = val > 0 ? '+' : '';
        return <span className={color}>{sign}{val.toFixed(2)}%</span>;
      },
      size: 80,
    }),
    columnHelper.accessor('weight', {
      header: 'Weight',
      cell: (info) => {
        const val = info.getValue();
        if (val == null) return <span className="text-bb-muted">{'\u2014'}</span>;
        return <span className="text-bb-cyan">{val.toFixed(1)}%</span>;
      },
      size: 70,
    }),
  ];
}

// ---------------------------------------------------------------------------
// Fetch helper for quote queries (shared pattern)
// ---------------------------------------------------------------------------

async function fetchApi<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error ?? `API error ${res.status}: ${res.statusText}`);
  }
  const json = await res.json();
  return (json.data ?? json) as T;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function PortfolioScreen({ panelId }: FunctionScreenProps) {
  const [sorting, setSorting] = useState<SortingState>([]);
  const selectedPortfolioId = usePortfolioStore((s) => s.selectedPortfolioId);

  // Fetch all portfolios via shared hook (SQLite-backed)
  const {
    data: portfolios,
    isLoading: portfoliosLoading,
    isError: portfoliosError,
    error: portfoliosErr,
  } = usePortfolios();

  // Select portfolio: use store's selection, or fall back to first
  const portfolio = useMemo(() => {
    if (!portfolios || portfolios.length === 0) return null;
    if (selectedPortfolioId) {
      const found = portfolios.find((p) => p.id === selectedPortfolioId);
      if (found) return found;
    }
    return portfolios[0];
  }, [portfolios, selectedPortfolioId]);

  const positions = portfolio?.positions ?? [];
  const tickers = useMemo(() => positions.map((p) => p.ticker), [positions]);

  // Fetch quotes for all position tickers in parallel
  const quoteQueries = useQueries({
    queries: tickers.map((ticker) => ({
      queryKey: queryKeys.quote(ticker),
      queryFn: () => fetchApi<QuoteData>(`/api/market/quote/${ticker}`),
      staleTime: 15_000,
      refetchInterval: 15_000,
      enabled: true,
    })),
  });

  // Build quotes map: ticker → QuoteData
  const quotesMap = useMemo(() => {
    const map: Record<string, QuoteData | undefined> = {};
    tickers.forEach((ticker, i) => {
      map[ticker] = quoteQueries[i]?.data;
    });
    return map;
  }, [tickers, quoteQueries]);

  // Calculate total portfolio value
  const totalMarketValue = useMemo(() => {
    let total = 0;
    for (const pos of positions) {
      const quote = quotesMap[pos.ticker];
      if (quote) {
        total += pos.shares * quote.price;
      }
    }
    return total;
  }, [positions, quotesMap]);

  // Build enriched rows
  const rows = useMemo(
    () => buildPortfolioRows(positions, quotesMap, totalMarketValue),
    [positions, quotesMap, totalMarketValue]
  );

  // Summary calculations
  const summary = useMemo(() => {
    let totalCost = 0;
    let totalMV = 0;
    let loaded = 0;

    for (const row of rows) {
      totalCost += row.costBasis;
      if (row.marketValue != null) {
        totalMV += row.marketValue;
        loaded++;
      }
    }

    const totalPnl = loaded > 0 ? totalMV - totalCost : null;
    const totalPnlPct = totalCost !== 0 && totalPnl != null ? (totalPnl / totalCost) * 100 : null;

    return { totalCost, totalMV, totalPnl, totalPnlPct, loaded, total: rows.length };
  }, [rows]);

  const columns = useMemo(() => buildColumns(), []);

  const table = useReactTable({
    data: rows,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  // ─── Loading state ───
  if (portfoliosLoading) {
    return (
      <div className="flex items-center justify-center h-full bg-bb-bg" data-panel={panelId}>
        <div className="text-bb-amber animate-pulse text-xs">Loading portfolios...</div>
      </div>
    );
  }

  // ─── Error state ───
  if (portfoliosError) {
    return (
      <div className="flex items-center justify-center h-full bg-bb-bg" data-panel={panelId}>
        <div className="text-bb-red text-xs">
          Error: {portfoliosErr instanceof Error ? portfoliosErr.message : 'Unknown error'}
        </div>
      </div>
    );
  }

  // ─── No portfolio found ───
  if (!portfolio) {
    return (
      <div className="flex flex-col h-full bg-bb-bg" data-panel={panelId}>
        <div className="flex items-center gap-2 px-2 py-1 border-b border-bb-border bg-bb-bg-alt shrink-0">
          <span className="text-bb-amber font-bold text-sm">PORT</span>
          <span className="text-bb-muted text-xs">Portfolio Analytics</span>
        </div>
        <div className="flex items-center justify-center flex-1">
          <div className="text-bb-muted text-xs">No portfolio found. Create a portfolio in PRTU to get started.</div>
        </div>
      </div>
    );
  }

  // ─── No positions ───
  if (positions.length === 0) {
    return (
      <div className="flex flex-col h-full bg-bb-bg" data-panel={panelId}>
        <div className="flex items-center gap-2 px-2 py-1 border-b border-bb-border bg-bb-bg-alt shrink-0">
          <span className="text-bb-amber font-bold text-sm">PORT</span>
          <span className="text-bb-white text-xs">{portfolio.name}</span>
        </div>
        <div className="flex items-center justify-center flex-1">
          <div className="text-bb-muted text-xs">Portfolio has no positions. Add positions in PRTU.</div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-bb-bg overflow-hidden" data-panel={panelId}>
      {/* Header */}
      <div className="flex items-center gap-2 px-2 py-1 border-b border-bb-border bg-bb-bg-alt shrink-0">
        <span className="text-bb-amber font-bold text-sm">PORT</span>
        <span className="text-bb-white text-xs">{portfolio.name}</span>
        <span className="text-bb-muted text-2xs">{positions.length} positions</span>
        <span className="text-bb-muted text-2xs ml-auto">
          {summary.loaded}/{summary.total} quotes loaded
        </span>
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

            {/* Summary row */}
            <tr className="bg-bb-bg-alt border-t-2 border-bb-amber font-semibold">
              <td className="px-cell-px py-cell-py text-right text-bb-amber text-xs">TOTAL</td>
              <td className="px-cell-px py-cell-py" />
              <td className="px-cell-px py-cell-py" />
              <td className="px-cell-px py-cell-py" />
              <td className="px-cell-px py-cell-py" />
              <td className="px-cell-px py-cell-py text-right text-bb-white font-mono text-xs">
                {formatCurrency(summary.totalMV)}
              </td>
              <td className="px-cell-px py-cell-py text-right font-mono text-xs">
                {summary.totalPnl != null ? (
                  <span className={summary.totalPnl > 0 ? 'text-bb-green' : summary.totalPnl < 0 ? 'text-bb-red' : 'text-bb-white'}>
                    {summary.totalPnl > 0 ? '+' : ''}{formatCurrency(summary.totalPnl)}
                  </span>
                ) : (
                  <span className="text-bb-muted">{'\u2014'}</span>
                )}
              </td>
              <td className="px-cell-px py-cell-py text-right font-mono text-xs">
                {summary.totalPnlPct != null ? (
                  <span className={summary.totalPnlPct > 0 ? 'text-bb-green' : summary.totalPnlPct < 0 ? 'text-bb-red' : 'text-bb-white'}>
                    {summary.totalPnlPct > 0 ? '+' : ''}{summary.totalPnlPct.toFixed(2)}%
                  </span>
                ) : (
                  <span className="text-bb-muted">{'\u2014'}</span>
                )}
              </td>
              <td className="px-cell-px py-cell-py text-right text-bb-cyan font-mono text-xs">100.0%</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
