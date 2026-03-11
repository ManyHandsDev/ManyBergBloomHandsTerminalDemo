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
} from '@tanstack/react-table';
import type { FunctionScreenProps } from '@/core/types';
import { createSeededRng } from '@/shared/seededRng';
import { formatCompact, formatDate } from '@/shared/format';

// ============================================================
// MA — M&A Activity
// DataGrid table of recent/pending M&A deals
// ============================================================

type DealStatus = 'Pending' | 'Completed' | 'Withdrawn';

interface MADeal {
  id: number;
  acquirer: string;
  acquirerTicker: string;
  target: string;
  targetTicker: string;
  dealValue: number;
  premiumPct: number;
  status: DealStatus;
  announceDate: string;
  expectedClose: string;
  sector: string;
  dealType: string;
}

// ---------------------------------------------------------------------------
// Mock data definitions
// ---------------------------------------------------------------------------

const DEAL_TEMPLATES: Omit<MADeal, 'id' | 'dealValue' | 'premiumPct' | 'announceDate' | 'expectedClose'>[] = [
  { acquirer: 'Microsoft Corp', acquirerTicker: 'MSFT', target: 'Nuance Comms', targetTicker: 'NUAN', status: 'Completed', sector: 'Technology', dealType: 'Cash' },
  { acquirer: 'Broadcom Inc', acquirerTicker: 'AVGO', target: 'VMware Inc', targetTicker: 'VMW', status: 'Completed', sector: 'Technology', dealType: 'Cash & Stock' },
  { acquirer: 'Exxon Mobil', acquirerTicker: 'XOM', target: 'Pioneer Natural', targetTicker: 'PXD', status: 'Completed', sector: 'Energy', dealType: 'All-Stock' },
  { acquirer: 'Pfizer Inc', acquirerTicker: 'PFE', target: 'Seagen Inc', targetTicker: 'SGEN', status: 'Completed', sector: 'Healthcare', dealType: 'Cash' },
  { acquirer: 'Cisco Systems', acquirerTicker: 'CSCO', target: 'Splunk Inc', targetTicker: 'SPLK', status: 'Completed', sector: 'Technology', dealType: 'Cash' },
  { acquirer: 'Capital One', acquirerTicker: 'COF', target: 'Discover Financial', targetTicker: 'DFS', status: 'Pending', sector: 'Financials', dealType: 'All-Stock' },
  { acquirer: 'Synopsys Inc', acquirerTicker: 'SNPS', target: 'Ansys Inc', targetTicker: 'ANSS', status: 'Pending', sector: 'Technology', dealType: 'Cash & Stock' },
  { acquirer: 'Chevron Corp', acquirerTicker: 'CVX', target: 'Hess Corp', targetTicker: 'HES', status: 'Pending', sector: 'Energy', dealType: 'All-Stock' },
  { acquirer: 'Johnson & Johnson', acquirerTicker: 'JNJ', target: 'Shockwave Medical', targetTicker: 'SWAV', status: 'Completed', sector: 'Healthcare', dealType: 'Cash' },
  { acquirer: 'Hewlett Packard', acquirerTicker: 'HPE', target: 'Juniper Networks', targetTicker: 'JNPR', status: 'Pending', sector: 'Technology', dealType: 'Cash' },
  { acquirer: 'Diamondback Energy', acquirerTicker: 'FANG', target: 'Endeavor Energy', targetTicker: 'ENDV', status: 'Pending', sector: 'Energy', dealType: 'Cash & Stock' },
  { acquirer: 'ConocoPhillips', acquirerTicker: 'COP', target: 'Marathon Oil', targetTicker: 'MRO', status: 'Completed', sector: 'Energy', dealType: 'All-Stock' },
  { acquirer: 'AbbVie Inc', acquirerTicker: 'ABBV', target: 'ImmunoGen', targetTicker: 'IMGN', status: 'Completed', sector: 'Healthcare', dealType: 'Cash' },
  { acquirer: 'BlackRock Inc', acquirerTicker: 'BLK', target: 'GIP', targetTicker: 'GIP', status: 'Pending', sector: 'Financials', dealType: 'Cash & Stock' },
  { acquirer: 'Amazon.com', acquirerTicker: 'AMZN', target: 'iRobot Corp', targetTicker: 'IRBT', status: 'Withdrawn', sector: 'Consumer', dealType: 'Cash' },
  { acquirer: 'Adobe Inc', acquirerTicker: 'ADBE', target: 'Figma Inc', targetTicker: 'FIGM', status: 'Withdrawn', sector: 'Technology', dealType: 'Cash & Stock' },
  { acquirer: 'Nvidia Corp', acquirerTicker: 'NVDA', target: 'Run:ai', targetTicker: 'RNAI', status: 'Pending', sector: 'Technology', dealType: 'Cash' },
  { acquirer: 'Mars Inc', acquirerTicker: 'MARS', target: 'Kellanova', targetTicker: 'K', status: 'Pending', sector: 'Consumer', dealType: 'Cash' },
];

function generateDeals(rng: () => number): MADeal[] {
  return DEAL_TEMPLATES.map((tmpl, i) => {
    const dealValue = (rng() * 50 + 2) * 1e9; // $2B - $52B
    const premiumPct = rng() * 40 + 5; // 5% - 45%
    const monthsAgo = Math.floor(rng() * 18);
    const announceDate = new Date(2026, 2 - monthsAgo, Math.floor(rng() * 28) + 1).toISOString().slice(0, 10);
    const closeMonths = Math.floor(rng() * 12) + 3;
    const closeDate = new Date(2026, 2 - monthsAgo + closeMonths, Math.floor(rng() * 28) + 1);
    const expectedClose = closeDate.toISOString().slice(0, 10);

    return {
      ...tmpl,
      id: i + 1,
      dealValue,
      premiumPct,
      announceDate,
      expectedClose,
    };
  });
}

// ---------------------------------------------------------------------------
// Status badge
// ---------------------------------------------------------------------------

function StatusBadge({ status }: { status: DealStatus }) {
  const styles: Record<DealStatus, string> = {
    Pending: 'text-bb-amber border-bb-amber',
    Completed: 'text-bb-green border-bb-green',
    Withdrawn: 'text-bb-red border-bb-red',
  };
  return (
    <span className={`px-1 py-px border text-2xs font-mono ${styles[status]}`}>
      {status.toUpperCase()}
    </span>
  );
}

// ---------------------------------------------------------------------------
// Column definitions
// ---------------------------------------------------------------------------

const columnHelper = createColumnHelper<MADeal>();

const columns = [
  columnHelper.accessor('acquirer', {
    header: 'Acquirer',
    cell: (info) => (
      <div className="truncate">
        <span className="text-bb-white">{info.getValue()}</span>
        <span className="text-bb-muted-2 ml-1">{info.row.original.acquirerTicker}</span>
      </div>
    ),
    size: 180,
  }),
  columnHelper.accessor('target', {
    header: 'Target',
    cell: (info) => (
      <div className="truncate">
        <span className="text-bb-white">{info.getValue()}</span>
        <span className="text-bb-muted-2 ml-1">{info.row.original.targetTicker}</span>
      </div>
    ),
    size: 160,
  }),
  columnHelper.accessor('dealValue', {
    header: 'Deal Value',
    cell: (info) => <span className="text-bb-white">{formatCompact(info.getValue())}</span>,
    size: 90,
    meta: { align: 'right' as const },
  }),
  columnHelper.accessor('premiumPct', {
    header: 'Premium',
    cell: (info) => {
      const v = info.getValue();
      return <span className="text-bb-green">{v.toFixed(1)}%</span>;
    },
    size: 75,
    meta: { align: 'right' as const },
  }),
  columnHelper.accessor('status', {
    header: 'Status',
    cell: (info) => <StatusBadge status={info.getValue()} />,
    size: 90,
  }),
  columnHelper.accessor('dealType', {
    header: 'Type',
    cell: (info) => <span className="text-bb-muted">{info.getValue()}</span>,
    size: 100,
  }),
  columnHelper.accessor('sector', {
    header: 'Sector',
    cell: (info) => <span className="text-bb-muted">{info.getValue()}</span>,
    size: 90,
  }),
  columnHelper.accessor('announceDate', {
    header: 'Announced',
    cell: (info) => <span className="text-bb-muted">{formatDate(info.getValue())}</span>,
    size: 80,
    meta: { align: 'right' as const },
  }),
  columnHelper.accessor('expectedClose', {
    header: 'Exp. Close',
    cell: (info) => <span className="text-bb-muted">{formatDate(info.getValue())}</span>,
    size: 80,
    meta: { align: 'right' as const },
  }),
];

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

export default function MA({ panelId }: FunctionScreenProps) {
  const [sorting, setSorting] = useState<SortingState>([{ id: 'announceDate', desc: true }]);
  const [statusFilter, setStatusFilter] = useState<DealStatus | 'All'>('All');

  const allDeals = useMemo(() => {
    const rng = createSeededRng('ma-deals');
    return generateDeals(rng);
  }, []);

  const filteredDeals = useMemo(
    () => statusFilter === 'All' ? allDeals : allDeals.filter((d) => d.status === statusFilter),
    [allDeals, statusFilter],
  );

  const table = useReactTable({
    data: filteredDeals,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
  });

  // Summary stats
  const stats = useMemo(() => {
    const pending = allDeals.filter((d) => d.status === 'Pending');
    const completed = allDeals.filter((d) => d.status === 'Completed');
    const withdrawn = allDeals.filter((d) => d.status === 'Withdrawn');
    const totalValue = allDeals.reduce((sum, d) => sum + d.dealValue, 0);
    const avgPremium = allDeals.reduce((sum, d) => sum + d.premiumPct, 0) / allDeals.length;
    return { pending: pending.length, completed: completed.length, withdrawn: withdrawn.length, totalValue, avgPremium };
  }, [allDeals]);

  return (
    <div className="flex flex-col h-full bg-bb-bg" data-panel={panelId}>
      {/* Header */}
      <div className="flex items-center justify-between px-2 py-1 border-b border-bb-border shrink-0">
        <div className="flex items-center gap-2">
          <span className="text-bb-amber text-sm font-mono font-bold">MA</span>
          <span className="text-bb-muted text-xs font-mono">Mergers & Acquisitions</span>
        </div>
        <div className="flex items-center gap-3 text-2xs font-mono">
          <span className="text-bb-muted">Total: <span className="text-bb-white">{formatCompact(stats.totalValue)}</span></span>
          <span className="text-bb-muted">Avg Premium: <span className="text-bb-green">{stats.avgPremium.toFixed(1)}%</span></span>
        </div>
      </div>

      {/* Filter bar */}
      <div className="flex items-center gap-2 px-2 py-1 border-b border-bb-border bg-bb-bg-alt shrink-0">
        <span className="text-bb-muted text-2xs font-mono">Status:</span>
        {(['All', 'Pending', 'Completed', 'Withdrawn'] as const).map((s) => (
          <button
            key={s}
            onClick={() => setStatusFilter(s)}
            className={`px-1.5 py-0.5 text-2xs font-mono border ${
              statusFilter === s
                ? 'border-bb-amber text-bb-amber bg-bb-bg-hover'
                : 'border-bb-border text-bb-muted-2'
            }`}
          >
            {s} {s !== 'All' && `(${s === 'Pending' ? stats.pending : s === 'Completed' ? stats.completed : stats.withdrawn})`}
          </button>
        ))}
      </div>

      {/* Table */}
      <div className="flex-1 overflow-auto min-h-0">
        <table className="w-full border-collapse text-xs font-mono">
          <thead className="sticky top-0 z-10">
            {table.getHeaderGroups().map((headerGroup) => (
              <tr key={headerGroup.id}>
                {headerGroup.headers.map((header) => {
                  const align = (header.column.columnDef.meta as { align?: string } | undefined)?.align ?? 'left';
                  return (
                    <th
                      key={header.id}
                      onClick={header.column.getToggleSortingHandler()}
                      className={`px-cell-px py-1 bg-bb-bg-alt border-b border-bb-border text-bb-muted text-2xs cursor-pointer select-none hover:text-bb-amber whitespace-nowrap text-${align}`}
                      style={{ width: header.getSize() }}
                    >
                      {flexRender(header.column.columnDef.header, header.getContext())}
                      {header.column.getIsSorted() === 'asc' ? ' ▲' : header.column.getIsSorted() === 'desc' ? ' ▼' : ''}
                    </th>
                  );
                })}
              </tr>
            ))}
          </thead>
          <tbody>
            {table.getRowModel().rows.map((row) => (
              <tr key={row.id} className="border-b border-bb-border hover:bg-bb-bg-hover">
                {row.getVisibleCells().map((cell) => {
                  const align = (cell.column.columnDef.meta as { align?: string } | undefined)?.align ?? 'left';
                  return (
                    <td
                      key={cell.id}
                      className={`px-cell-px py-cell-py text-${align}`}
                      style={{ width: cell.column.getSize() }}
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
    </div>
  );
}
