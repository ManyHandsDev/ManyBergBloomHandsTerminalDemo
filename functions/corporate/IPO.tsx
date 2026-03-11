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
import { createSeededRng } from '@/shared/seededRng';
import { formatCompact, formatDate, formatNumber } from '@/shared/format';

// ============================================================
// IPO — IPO Calendar
// Upcoming and recent IPOs with details
// ============================================================

type IPOStatus = 'Upcoming' | 'Priced' | 'Postponed' | 'Withdrawn';

interface IPOEntry {
  id: number;
  company: string;
  ticker: string;
  exchange: string;
  expectedDate: string;
  priceLow: number;
  priceHigh: number;
  priceFinal: number | null;
  sharesOffered: number;
  dealSize: number;
  underwriter: string;
  sector: string;
  status: IPOStatus;
  firstDayReturn: number | null;
}

// ---------------------------------------------------------------------------
// Mock data
// ---------------------------------------------------------------------------

const IPO_TEMPLATES: Omit<IPOEntry, 'id' | 'expectedDate' | 'priceLow' | 'priceHigh' | 'priceFinal' | 'sharesOffered' | 'dealSize' | 'firstDayReturn'>[] = [
  { company: 'Stripe Inc', ticker: 'STRP', exchange: 'NYSE', underwriter: 'Goldman Sachs', sector: 'Fintech', status: 'Upcoming' },
  { company: 'Databricks Inc', ticker: 'DBKS', exchange: 'NASDAQ', underwriter: 'Morgan Stanley', sector: 'Technology', status: 'Upcoming' },
  { company: 'Shein Group', ticker: 'SHEI', exchange: 'NYSE', underwriter: 'JP Morgan', sector: 'Consumer', status: 'Upcoming' },
  { company: 'Klarna Bank', ticker: 'KLNA', exchange: 'NYSE', underwriter: 'Goldman Sachs', sector: 'Fintech', status: 'Upcoming' },
  { company: 'Cerebras Systems', ticker: 'CBRS', exchange: 'NASDAQ', underwriter: 'Citigroup', sector: 'Semiconductors', status: 'Upcoming' },
  { company: 'Fanatics Inc', ticker: 'FNTC', exchange: 'NYSE', underwriter: 'JP Morgan', sector: 'E-Commerce', status: 'Upcoming' },
  { company: 'Reddit Inc', ticker: 'RDDT', exchange: 'NYSE', underwriter: 'Morgan Stanley', sector: 'Technology', status: 'Priced' },
  { company: 'Astera Labs', ticker: 'ALAB', exchange: 'NASDAQ', underwriter: 'Morgan Stanley', sector: 'Semiconductors', status: 'Priced' },
  { company: 'Viking Holdings', ticker: 'VIK', exchange: 'NYSE', underwriter: 'BofA Securities', sector: 'Travel', status: 'Priced' },
  { company: 'Rubrik Inc', ticker: 'RBRK', exchange: 'NYSE', underwriter: 'Goldman Sachs', sector: 'Cybersecurity', status: 'Priced' },
  { company: 'Ibotta Inc', ticker: 'IBTA', exchange: 'NYSE', underwriter: 'Goldman Sachs', sector: 'Fintech', status: 'Priced' },
  { company: 'Loar Holdings', ticker: 'LOAR', exchange: 'NYSE', underwriter: 'JP Morgan', sector: 'Aerospace', status: 'Priced' },
  { company: 'Amer Sports', ticker: 'AS', exchange: 'NYSE', underwriter: 'Goldman Sachs', sector: 'Consumer', status: 'Priced' },
  { company: 'BrightSpring Health', ticker: 'BTSG', exchange: 'NASDAQ', underwriter: 'JP Morgan', sector: 'Healthcare', status: 'Priced' },
  { company: 'TikTok Global', ticker: 'TKTK', exchange: 'NYSE', underwriter: 'Goldman Sachs', sector: 'Technology', status: 'Postponed' },
  { company: 'Waymo LLC', ticker: 'WYMO', exchange: 'NASDAQ', underwriter: 'Morgan Stanley', sector: 'Autonomous', status: 'Postponed' },
  { company: 'SkyBridge Capital', ticker: 'SKYB', exchange: 'NYSE', underwriter: 'Citigroup', sector: 'Financials', status: 'Withdrawn' },
];

function generateIPOs(rng: () => number): IPOEntry[] {
  return IPO_TEMPLATES.map((tmpl, i) => {
    const priceLow = Math.floor(rng() * 40 + 15);
    const priceHigh = priceLow + Math.floor(rng() * 15 + 5);
    const sharesOffered = Math.floor((rng() * 80 + 10) * 1e6);
    const midPrice = (priceLow + priceHigh) / 2;
    const dealSize = sharesOffered * midPrice;

    const isPriced = tmpl.status === 'Priced';
    const priceFinal = isPriced ? Math.floor(rng() * (priceHigh - priceLow + 4) + priceLow - 2) : null;
    const firstDayReturn = isPriced ? (rng() - 0.3) * 80 : null;

    const monthOffset = tmpl.status === 'Upcoming' ? Math.floor(rng() * 6) : -Math.floor(rng() * 12);
    const expectedDate = new Date(2026, 2 + monthOffset, Math.floor(rng() * 28) + 1).toISOString().slice(0, 10);

    return {
      ...tmpl,
      id: i + 1,
      priceLow,
      priceHigh,
      priceFinal,
      sharesOffered,
      dealSize,
      expectedDate,
      firstDayReturn,
    };
  });
}

// ---------------------------------------------------------------------------
// Status badge
// ---------------------------------------------------------------------------

function IPOStatusBadge({ status }: { status: IPOStatus }) {
  const styles: Record<IPOStatus, string> = {
    Upcoming: 'text-bb-cyan border-bb-cyan',
    Priced: 'text-bb-green border-bb-green',
    Postponed: 'text-bb-amber border-bb-amber',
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

const columnHelper = createColumnHelper<IPOEntry>();

const columns = [
  columnHelper.accessor('company', {
    header: 'Company',
    cell: (info) => (
      <div className="truncate">
        <span className="text-bb-white">{info.getValue()}</span>
      </div>
    ),
    size: 160,
  }),
  columnHelper.accessor('ticker', {
    header: 'Ticker',
    cell: (info) => <span className="text-bb-amber">{info.getValue()}</span>,
    size: 65,
  }),
  columnHelper.accessor('exchange', {
    header: 'Exch',
    cell: (info) => <span className="text-bb-muted">{info.getValue()}</span>,
    size: 65,
  }),
  columnHelper.accessor('expectedDate', {
    header: 'Date',
    cell: (info) => <span className="text-bb-muted">{formatDate(info.getValue())}</span>,
    size: 75,
    meta: { align: 'right' as const },
  }),
  columnHelper.display({
    id: 'priceRange',
    header: 'Price Range',
    cell: ({ row }) => {
      const d = row.original;
      return (
        <span className="text-bb-muted">
          ${d.priceLow}-${d.priceHigh}
        </span>
      );
    },
    size: 90,
    meta: { align: 'right' as const },
  }),
  columnHelper.accessor('priceFinal', {
    header: 'IPO Price',
    cell: (info) => {
      const v = info.getValue();
      return v != null ? <span className="text-bb-white">${formatNumber(v, 2)}</span> : <span className="text-bb-muted-2">—</span>;
    },
    size: 80,
    meta: { align: 'right' as const },
  }),
  columnHelper.accessor('dealSize', {
    header: 'Deal Size',
    cell: (info) => <span className="text-bb-white">{formatCompact(info.getValue())}</span>,
    size: 80,
    meta: { align: 'right' as const },
  }),
  columnHelper.accessor('underwriter', {
    header: 'Lead Underwriter',
    cell: (info) => <span className="text-bb-muted truncate">{info.getValue()}</span>,
    size: 120,
  }),
  columnHelper.accessor('sector', {
    header: 'Sector',
    cell: (info) => <span className="text-bb-muted">{info.getValue()}</span>,
    size: 100,
  }),
  columnHelper.accessor('status', {
    header: 'Status',
    cell: (info) => <IPOStatusBadge status={info.getValue()} />,
    size: 85,
  }),
  columnHelper.accessor('firstDayReturn', {
    header: '1st Day',
    cell: (info) => {
      const v = info.getValue();
      if (v == null) return <span className="text-bb-muted-2">—</span>;
      const color = v > 0 ? 'text-bb-green' : v < 0 ? 'text-bb-red' : 'text-bb-white';
      return <span className={color}>{v > 0 ? '+' : ''}{v.toFixed(1)}%</span>;
    },
    size: 70,
    meta: { align: 'right' as const },
  }),
];

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

export default function IPO({ panelId }: FunctionScreenProps) {
  const [sorting, setSorting] = useState<SortingState>([{ id: 'expectedDate', desc: false }]);
  const [tab, setTab] = useState<IPOStatus | 'All'>('All');

  const allIPOs = useMemo(() => {
    const rng = createSeededRng('ipo-calendar');
    return generateIPOs(rng);
  }, []);

  const filteredIPOs = useMemo(
    () => tab === 'All' ? allIPOs : allIPOs.filter((d) => d.status === tab),
    [allIPOs, tab],
  );

  const table = useReactTable({
    data: filteredIPOs,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  const counts = useMemo(() => ({
    all: allIPOs.length,
    upcoming: allIPOs.filter((d) => d.status === 'Upcoming').length,
    priced: allIPOs.filter((d) => d.status === 'Priced').length,
    postponed: allIPOs.filter((d) => d.status === 'Postponed').length,
    withdrawn: allIPOs.filter((d) => d.status === 'Withdrawn').length,
    totalRaised: allIPOs.filter((d) => d.status === 'Priced').reduce((s, d) => s + d.dealSize, 0),
  }), [allIPOs]);

  return (
    <div className="flex flex-col h-full bg-bb-bg" data-panel={panelId}>
      {/* Header */}
      <div className="flex items-center justify-between px-2 py-1 border-b border-bb-border shrink-0">
        <div className="flex items-center gap-2">
          <span className="text-bb-amber text-sm font-mono font-bold">IPO</span>
          <span className="text-bb-muted text-xs font-mono">IPO Calendar</span>
        </div>
        <div className="flex items-center gap-3 text-2xs font-mono">
          <span className="text-bb-muted">Pipeline: <span className="text-bb-cyan">{counts.upcoming}</span></span>
          <span className="text-bb-muted">Priced: <span className="text-bb-green">{counts.priced}</span></span>
          <span className="text-bb-muted">Total Raised: <span className="text-bb-white">{formatCompact(counts.totalRaised)}</span></span>
        </div>
      </div>

      {/* Tab bar */}
      <div className="flex items-center gap-2 px-2 py-1 border-b border-bb-border bg-bb-bg-alt shrink-0">
        {([
          { key: 'All' as const, label: 'All', count: counts.all },
          { key: 'Upcoming' as const, label: 'Upcoming', count: counts.upcoming },
          { key: 'Priced' as const, label: 'Priced', count: counts.priced },
          { key: 'Postponed' as const, label: 'Postponed', count: counts.postponed },
          { key: 'Withdrawn' as const, label: 'Withdrawn', count: counts.withdrawn },
        ]).map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`px-1.5 py-0.5 text-2xs font-mono border ${
              tab === t.key
                ? 'border-bb-amber text-bb-amber bg-bb-bg-hover'
                : 'border-bb-border text-bb-muted-2'
            }`}
          >
            {t.label} ({t.count})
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
