'use client';

import { useState, useMemo, useCallback } from 'react';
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
import {
  usePortfolios,
  useCreatePortfolio,
  useUpdatePortfolio,
  useDeletePortfolio,
} from '@/market-data/hooks';
import { usePortfolioStore } from './portfolioStore';
import { formatCurrency, formatNumber } from '@/shared/format';
import type { FunctionScreenProps } from '@/core/types';
import type { Position, QuoteData } from '@/shared/types';

// ---------------------------------------------------------------------------
// Fetch helper for quote queries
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
// Position form state
// ---------------------------------------------------------------------------

interface PositionForm {
  ticker: string;
  side: 'long' | 'short';
  shares: string;
  avgCost: string;
}

const EMPTY_FORM: PositionForm = { ticker: '', side: 'long', shares: '', avgCost: '' };

function validatePosition(form: PositionForm): string | null {
  if (!form.ticker.trim()) return 'Ticker is required';
  if (!/^[A-Z0-9.]{1,10}$/.test(form.ticker.trim())) return 'Invalid ticker format';
  const shares = parseFloat(form.shares);
  if (isNaN(shares) || shares <= 0) return 'Shares must be a positive number';
  const cost = parseFloat(form.avgCost);
  if (isNaN(cost) || cost <= 0) return 'Avg cost must be a positive number';
  return null;
}

// ---------------------------------------------------------------------------
// Enriched row type for the DataGrid
// ---------------------------------------------------------------------------

interface PositionRow {
  idx: number;
  ticker: string;
  side: 'long' | 'short';
  shares: number;
  avgCost: number;
  costBasis: number;
  currentPrice: number | null;
  marketValue: number | null;
  pnl: number | null;
  pnlPercent: number | null;
  isLoading: boolean;
}

// ---------------------------------------------------------------------------
// Column definitions
// ---------------------------------------------------------------------------

const columnHelper = createColumnHelper<PositionRow>();

function buildColumns(onRemove: (idx: number) => void) {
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
    columnHelper.accessor('costBasis', {
      header: 'Cost Basis',
      cell: (info) => formatCurrency(info.getValue()),
      size: 100,
    }),
    columnHelper.accessor('currentPrice', {
      header: 'Price',
      cell: (info) => {
        if (info.row.original.isLoading) {
          return <span className="text-bb-muted animate-pulse">...</span>;
        }
        return <span className="text-bb-white">{formatCurrency(info.getValue())}</span>;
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
      size: 100,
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
    columnHelper.display({
      id: 'actions',
      header: '',
      cell: (info) => (
        <button
          className="text-bb-red text-2xs hover:text-bb-white transition-colors px-1"
          onClick={() => onRemove(info.row.original.idx)}
          title="Remove position"
        >
          DEL
        </button>
      ),
      size: 40,
    }),
  ];
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function PRTU({ panelId }: FunctionScreenProps) {
  const [sorting, setSorting] = useState<SortingState>([]);
  const selectedPortfolioId = usePortfolioStore((s) => s.selectedPortfolioId);
  const setSelectedPortfolioId = usePortfolioStore((s) => s.setSelectedPortfolioId);
  const [form, setForm] = useState<PositionForm>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [showNewPortfolio, setShowNewPortfolio] = useState(false);
  const [newPortfolioName, setNewPortfolioName] = useState('');
  const [editingIdx, setEditingIdx] = useState<number | null>(null);

  // Fetch all portfolios via shared hook (SQLite-backed)
  const {
    data: portfolios,
    isLoading: portfoliosLoading,
    isError: portfoliosError,
    error: portfoliosErr,
  } = usePortfolios();

  // Auto-select first portfolio; use store's selection if valid
  const activePortfolio = useMemo(() => {
    if (!portfolios || portfolios.length === 0) return null;
    if (selectedPortfolioId) {
      const selected = portfolios.find((p) => p.id === selectedPortfolioId);
      if (selected) return selected;
    }
    return portfolios[0];
  }, [portfolios, selectedPortfolioId]);

  const positions = activePortfolio?.positions ?? [];
  const tickers = useMemo(() => positions.map((p) => p.ticker), [positions]);

  // Fetch quotes for all position tickers
  const quoteQueries = useQueries({
    queries: tickers.map((ticker) => ({
      queryKey: queryKeys.quote(ticker),
      queryFn: () => fetchApi<QuoteData>(`/api/market/quote/${ticker}`),
      staleTime: 15_000,
      refetchInterval: 15_000,
      enabled: true,
    })),
  });

  const quotesMap = useMemo(() => {
    const map: Record<string, QuoteData | undefined> = {};
    tickers.forEach((ticker, i) => {
      map[ticker] = quoteQueries[i]?.data;
    });
    return map;
  }, [tickers, quoteQueries]);

  // Build enriched rows
  const rows: PositionRow[] = useMemo(() => {
    return positions.map((pos, idx) => {
      const quote = quotesMap[pos.ticker];
      const currentPrice = quote?.price ?? null;
      const costBasis = pos.shares * pos.avgCost;
      const marketValue = currentPrice != null ? pos.shares * currentPrice : null;
      const pnl = marketValue != null
        ? (pos.side === 'short' ? costBasis - marketValue : marketValue - costBasis)
        : null;
      const pnlPercent = costBasis !== 0 && pnl != null ? (pnl / costBasis) * 100 : null;
      return {
        idx,
        ticker: pos.ticker,
        side: pos.side,
        shares: pos.shares,
        avgCost: pos.avgCost,
        costBasis,
        currentPrice,
        marketValue,
        pnl,
        pnlPercent,
        isLoading: !quote,
      };
    });
  }, [positions, quotesMap]);

  // Summary stats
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
    return { totalCost, totalMV, totalPnl, totalPnlPct, positionCount: positions.length };
  }, [rows, positions.length]);

  // ─── Mutations (shared hooks with cache invalidation) ───

  const createPortfolioMutation = useCreatePortfolio();
  const updatePortfolioMutation = useUpdatePortfolio();
  const deletePortfolioMutation = useDeletePortfolio();

  // ─── Position CRUD handlers ───

  const handleAddPosition = useCallback(() => {
    if (!activePortfolio) return;
    const err = validatePosition(form);
    if (err) {
      setFormError(err);
      return;
    }
    const newPos: Position = {
      ticker: form.ticker.trim().toUpperCase(),
      side: form.side,
      shares: parseFloat(form.shares),
      avgCost: parseFloat(form.avgCost),
    };

    let updatedPositions: Position[];
    if (editingIdx !== null) {
      updatedPositions = [...positions];
      updatedPositions[editingIdx] = newPos;
    } else {
      updatedPositions = [...positions, newPos];
    }

    updatePortfolioMutation.mutate(
      { id: activePortfolio.id, positions: updatedPositions },
    );
    setForm(EMPTY_FORM);
    setFormError(null);
    setEditingIdx(null);
  }, [activePortfolio, form, editingIdx, positions, updatePortfolioMutation]);

  const handleRemovePosition = useCallback(
    (idx: number) => {
      if (!activePortfolio) return;
      const updatedPositions = positions.filter((_, i) => i !== idx);
      updatePortfolioMutation.mutate({
        id: activePortfolio.id,
        positions: updatedPositions,
      });
    },
    [activePortfolio, positions, updatePortfolioMutation]
  );

  const handleEditPosition = useCallback(
    (idx: number) => {
      const pos = positions[idx];
      if (!pos) return;
      setForm({
        ticker: pos.ticker,
        side: pos.side,
        shares: String(pos.shares),
        avgCost: String(pos.avgCost),
      });
      setEditingIdx(idx);
      setFormError(null);
    },
    [positions]
  );

  const handleCancelEdit = useCallback(() => {
    setForm(EMPTY_FORM);
    setEditingIdx(null);
    setFormError(null);
  }, []);

  // ─── Table setup ───

  const columns = useMemo(() => buildColumns(handleRemovePosition), [handleRemovePosition]);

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
        <div className="text-bb-amber animate-pulse text-xs font-mono">Loading portfolios...</div>
      </div>
    );
  }

  // ─── Error state ───
  if (portfoliosError) {
    return (
      <div className="flex items-center justify-center h-full bg-bb-bg" data-panel={panelId}>
        <div className="text-bb-red text-xs font-mono">
          Error: {portfoliosErr instanceof Error ? portfoliosErr.message : 'Unknown error'}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-bb-bg overflow-hidden" data-panel={panelId}>
      {/* Header */}
      <div className="flex items-center gap-2 px-2 py-1 border-b border-bb-border shrink-0">
        <span className="text-bb-amber font-bold text-sm font-mono">PRTU</span>
        <span className="text-bb-muted text-xs font-mono">Portfolio Manager</span>

        {/* Portfolio selector */}
        {portfolios && portfolios.length > 0 && (
          <select
            className="ml-2 bg-bb-bg-alt border border-bb-border text-bb-white text-2xs font-mono px-1 py-0.5 outline-none"
            value={activePortfolio?.id ?? ''}
            onChange={(e) => setSelectedPortfolioId(e.target.value)}
          >
            {portfolios.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        )}

        <button
          className="text-bb-green text-2xs font-mono hover:text-bb-white transition-colors ml-1"
          onClick={() => setShowNewPortfolio(!showNewPortfolio)}
          title="Create new portfolio"
        >
          [+NEW]
        </button>

        {activePortfolio && portfolios && portfolios.length > 1 && (
          <button
            className="text-bb-red text-2xs font-mono hover:text-bb-white transition-colors"
            onClick={() => {
              if (activePortfolio) {
                deletePortfolioMutation.mutate(activePortfolio.id, {
                  onSuccess: () => setSelectedPortfolioId(null),
                });
              }
            }}
            title="Delete selected portfolio"
          >
            [DEL]
          </button>
        )}
      </div>

      {/* New portfolio form */}
      {showNewPortfolio && (
        <div className="flex items-center gap-2 px-2 py-1 border-b border-bb-border bg-bb-bg-row shrink-0">
          <span className="text-bb-muted text-2xs font-mono">New Portfolio:</span>
          <input
            className="bg-bb-bg border border-bb-border text-bb-white text-2xs font-mono px-1 py-0.5 outline-none w-40"
            placeholder="Portfolio name"
            value={newPortfolioName}
            onChange={(e) => setNewPortfolioName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && newPortfolioName.trim()) {
                createPortfolioMutation.mutate(
                  { name: newPortfolioName.trim() },
                  {
                    onSuccess: (data) => {
                      setSelectedPortfolioId(data.id);
                      setShowNewPortfolio(false);
                      setNewPortfolioName('');
                    },
                  },
                );
              } else if (e.key === 'Escape') {
                setShowNewPortfolio(false);
                setNewPortfolioName('');
              }
            }}
          />
          <button
            className="text-bb-green text-2xs font-mono hover:text-bb-white transition-colors"
            onClick={() => {
              if (newPortfolioName.trim()) {
                createPortfolioMutation.mutate(
                  { name: newPortfolioName.trim() },
                  {
                    onSuccess: (data) => {
                      setSelectedPortfolioId(data.id);
                      setShowNewPortfolio(false);
                      setNewPortfolioName('');
                    },
                  },
                );
              }
            }}
            disabled={createPortfolioMutation.isPending}
          >
            {createPortfolioMutation.isPending ? 'Creating...' : 'CREATE'}
          </button>
          <button
            className="text-bb-muted text-2xs font-mono hover:text-bb-white transition-colors"
            onClick={() => {
              setShowNewPortfolio(false);
              setNewPortfolioName('');
            }}
          >
            CANCEL
          </button>
        </div>
      )}

      {/* Summary bar */}
      {activePortfolio && (
        <div className="flex items-center gap-4 px-2 py-1 border-b border-bb-border bg-bb-bg-alt text-2xs font-mono shrink-0">
          <div>
            <span className="text-bb-muted">Positions: </span>
            <span className="text-bb-white">{summary.positionCount}</span>
          </div>
          <div>
            <span className="text-bb-muted">Cost Basis: </span>
            <span className="text-bb-white">{formatCurrency(summary.totalCost)}</span>
          </div>
          <div>
            <span className="text-bb-muted">Mkt Value: </span>
            <span className="text-bb-white">{formatCurrency(summary.totalMV)}</span>
          </div>
          <div>
            <span className="text-bb-muted">P&L: </span>
            {summary.totalPnl != null ? (
              <span className={summary.totalPnl > 0 ? 'text-bb-green' : summary.totalPnl < 0 ? 'text-bb-red' : 'text-bb-white'}>
                {summary.totalPnl > 0 ? '+' : ''}{formatCurrency(summary.totalPnl)}
              </span>
            ) : (
              <span className="text-bb-muted">{'\u2014'}</span>
            )}
          </div>
          <div>
            <span className="text-bb-muted">P&L%: </span>
            {summary.totalPnlPct != null ? (
              <span className={summary.totalPnlPct > 0 ? 'text-bb-green' : summary.totalPnlPct < 0 ? 'text-bb-red' : 'text-bb-white'}>
                {summary.totalPnlPct > 0 ? '+' : ''}{summary.totalPnlPct.toFixed(2)}%
              </span>
            ) : (
              <span className="text-bb-muted">{'\u2014'}</span>
            )}
          </div>
        </div>
      )}

      {/* Add/Edit position form */}
      {activePortfolio && (
        <div className="flex items-center gap-2 px-2 py-1 border-b border-bb-border bg-bb-bg-row shrink-0 flex-wrap">
          <span className="text-bb-amber text-2xs font-mono font-semibold">
            {editingIdx !== null ? 'EDIT' : 'ADD'}:
          </span>
          <input
            className="bg-bb-bg border border-bb-border text-bb-white text-2xs font-mono px-1 py-0.5 outline-none w-16 uppercase"
            placeholder="Ticker"
            value={form.ticker}
            onChange={(e) => {
              setForm({ ...form, ticker: e.target.value.toUpperCase() });
              if (formError) setFormError(null);
            }}
          />
          <select
            className="bg-bb-bg border border-bb-border text-bb-white text-2xs font-mono px-1 py-0.5 outline-none"
            value={form.side}
            onChange={(e) => setForm({ ...form, side: e.target.value as 'long' | 'short' })}
          >
            <option value="long">LONG</option>
            <option value="short">SHORT</option>
          </select>
          <input
            className="bg-bb-bg border border-bb-border text-bb-white text-2xs font-mono px-1 py-0.5 outline-none w-16"
            placeholder="Shares"
            type="number"
            min="0"
            step="1"
            value={form.shares}
            onChange={(e) => {
              setForm({ ...form, shares: e.target.value });
              if (formError) setFormError(null);
            }}
          />
          <input
            className="bg-bb-bg border border-bb-border text-bb-white text-2xs font-mono px-1 py-0.5 outline-none w-20"
            placeholder="Avg Cost"
            type="number"
            min="0"
            step="0.01"
            value={form.avgCost}
            onChange={(e) => {
              setForm({ ...form, avgCost: e.target.value });
              if (formError) setFormError(null);
            }}
          />
          <button
            className="text-bb-green text-2xs font-mono font-semibold hover:text-bb-white transition-colors"
            onClick={handleAddPosition}
            disabled={updatePortfolioMutation.isPending}
          >
            {updatePortfolioMutation.isPending
              ? 'Saving...'
              : editingIdx !== null
                ? 'UPDATE'
                : 'ADD'}
          </button>
          {editingIdx !== null && (
            <button
              className="text-bb-muted text-2xs font-mono hover:text-bb-white transition-colors"
              onClick={handleCancelEdit}
            >
              CANCEL
            </button>
          )}
          {formError && (
            <span className="text-bb-red text-2xs font-mono">{formError}</span>
          )}
        </div>
      )}

      {/* No portfolio state */}
      {!activePortfolio && (
        <div className="flex-1 flex items-center justify-center">
          <div className="text-bb-muted text-xs font-mono">
            No portfolios found. Click [+NEW] to create one.
          </div>
        </div>
      )}

      {/* Positions table */}
      {activePortfolio && positions.length === 0 && (
        <div className="flex-1 flex items-center justify-center">
          <div className="text-bb-muted text-xs font-mono">
            No positions. Use the form above to add positions.
          </div>
        </div>
      )}

      {activePortfolio && positions.length > 0 && (
        <div className="flex-1 overflow-auto min-h-0">
          <table className="w-full border-collapse text-xs">
            <thead className="sticky top-0 z-10">
              {table.getHeaderGroups().map((headerGroup) => (
                <tr key={headerGroup.id} className="bg-bb-bg-alt border-b border-bb-border">
                  {headerGroup.headers.map((header) => (
                    <th
                      key={header.id}
                      className="px-cell-px py-cell-py text-right text-bb-amber text-2xs font-semibold uppercase cursor-pointer select-none hover:bg-bb-bg-hover font-mono"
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
                  className={`border-b border-bb-border/30 hover:bg-bb-bg-hover transition-colors cursor-pointer ${
                    editingIdx === row.original.idx ? 'bg-bb-bg-hover' : ''
                  }`}
                  onDoubleClick={() => handleEditPosition(row.original.idx)}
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
        </div>
      )}

      {/* Footer */}
      <div className="flex items-center gap-2 px-2 py-0.5 border-t border-bb-border text-2xs text-bb-muted-2 font-mono shrink-0">
        <span>Double-click row to edit</span>
        <span className="ml-auto">
          {activePortfolio ? `ID: ${activePortfolio.id.slice(0, 8)}` : ''}
        </span>
      </div>
    </div>
  );
}
