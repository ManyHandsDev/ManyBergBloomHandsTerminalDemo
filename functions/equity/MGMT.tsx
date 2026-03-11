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
import type { FunctionScreenProps } from '@/core/types';
import { useCompanyProfile } from '@/market-data/hooks';
import { formatCompact, formatCurrency } from '@/shared/format';
import { createSeededRng } from '@/shared/seededRng';

// ============================================================
// MGMT — Management & Board of Directors
// DataGrid of executives and board members with mock data
// ============================================================

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface Executive {
  name: string;
  title: string;
  age: number;
  compensation: number; // annual total compensation
  tenure: number; // years at company
  type: 'executive' | 'board';
}

// ---------------------------------------------------------------------------
// Mock data generators
// ---------------------------------------------------------------------------

const EXEC_TITLES = [
  'Chief Executive Officer',
  'Chief Financial Officer',
  'Chief Operating Officer',
  'Chief Technology Officer',
  'Chief Marketing Officer',
  'Chief Legal Officer',
  'Chief People Officer',
  'EVP, Engineering',
  'SVP, Product',
  'SVP, Sales',
  'VP, Investor Relations',
  'VP, Strategy',
];

const BOARD_TITLES = [
  'Chairman of the Board',
  'Lead Independent Director',
  'Independent Director',
  'Independent Director',
  'Independent Director',
  'Independent Director',
  'Independent Director',
  'Independent Director',
];

const FIRST_NAMES = [
  'James', 'Patricia', 'Robert', 'Jennifer', 'Michael', 'Linda', 'David', 'Elizabeth',
  'William', 'Susan', 'Richard', 'Karen', 'Thomas', 'Nancy', 'Charles', 'Margaret',
  'Sarah', 'Daniel', 'Lisa', 'Christopher', 'Maria', 'Andrew', 'Helen', 'Kevin',
];

const LAST_NAMES = [
  'Smith', 'Johnson', 'Williams', 'Brown', 'Jones', 'Garcia', 'Miller', 'Davis',
  'Rodriguez', 'Martinez', 'Hernandez', 'Lopez', 'Wilson', 'Anderson', 'Thomas',
  'Taylor', 'Moore', 'Jackson', 'Martin', 'Lee', 'Thompson', 'White', 'Clark', 'Chen',
];

function generateManagement(ticker: string, ceo: string | undefined): Executive[] {
  const rng = createSeededRng(`mgmt-${ticker}`);
  const pick = <T,>(arr: T[]): T => arr[Math.floor(rng() * arr.length)];
  const randInt = (min: number, max: number) => Math.floor(rng() * (max - min + 1)) + min;

  const executives: Executive[] = [];

  // CEO — use real name from company profile if available
  const ceoName = ceo || `${pick(FIRST_NAMES)} ${pick(LAST_NAMES)}`;
  executives.push({
    name: ceoName,
    title: 'Chief Executive Officer',
    age: randInt(45, 65),
    compensation: randInt(15, 35) * 1_000_000,
    tenure: randInt(3, 20),
    type: 'executive',
  });

  // Other executives
  for (let i = 1; i < EXEC_TITLES.length; i++) {
    executives.push({
      name: `${pick(FIRST_NAMES)} ${pick(LAST_NAMES)}`,
      title: EXEC_TITLES[i],
      age: randInt(38, 62),
      compensation: randInt(2, 15) * 1_000_000,
      tenure: randInt(1, 15),
      type: 'executive',
    });
  }

  // Board members
  for (let i = 0; i < BOARD_TITLES.length; i++) {
    executives.push({
      name: `${pick(FIRST_NAMES)} ${pick(LAST_NAMES)}`,
      title: BOARD_TITLES[i],
      age: randInt(48, 72),
      compensation: randInt(200, 600) * 1_000,
      tenure: randInt(1, 20),
      type: 'board',
    });
  }

  return executives;
}

// ---------------------------------------------------------------------------
// Column definitions
// ---------------------------------------------------------------------------

const columnHelper = createColumnHelper<Executive>();

function buildColumns() {
  return [
    columnHelper.accessor('name', {
      header: 'Name',
      cell: (info) => (
        <span className="text-bb-white font-bold truncate block max-w-[200px]" title={info.getValue()}>
          {info.getValue()}
        </span>
      ),
      size: 180,
    }),
    columnHelper.accessor('title', {
      header: 'Title',
      cell: (info) => (
        <span className="text-bb-muted truncate block max-w-[240px]" title={info.getValue()}>
          {info.getValue()}
        </span>
      ),
      size: 220,
    }),
    columnHelper.accessor('age', {
      header: 'Age',
      cell: (info) => <span className="text-bb-white">{info.getValue()}</span>,
      size: 50,
    }),
    columnHelper.accessor('compensation', {
      header: 'Total Comp.',
      cell: (info) => (
        <span className="text-bb-cyan">{formatCompact(info.getValue())}</span>
      ),
      size: 100,
    }),
    columnHelper.accessor('tenure', {
      header: 'Tenure',
      cell: (info) => {
        const years = info.getValue();
        return <span className="text-bb-muted">{years} yr{years !== 1 ? 's' : ''}</span>;
      },
      size: 80,
    }),
  ];
}

// ---------------------------------------------------------------------------
// Section table component
// ---------------------------------------------------------------------------

function ManagementSection({
  title,
  members,
}: {
  title: string;
  members: Executive[];
}) {
  const [sorting, setSorting] = useState<SortingState>([]);
  const columns = useMemo(() => buildColumns(), []);

  const table = useReactTable({
    data: members,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  const totalComp = members.reduce((sum, m) => sum + m.compensation, 0);
  const avgAge = members.length > 0
    ? Math.round(members.reduce((sum, m) => sum + m.age, 0) / members.length)
    : 0;

  return (
    <div className="mb-3">
      {/* Section header */}
      <div className="flex items-center justify-between px-2 py-1 bg-bb-bg-row border-b border-bb-border">
        <span className="text-xs font-bold text-bb-amber uppercase tracking-wider">
          {title} ({members.length})
        </span>
        <div className="flex gap-3 text-2xs text-bb-muted font-mono">
          <span>Avg Age: {avgAge}</span>
          <span>Total Comp: {formatCompact(totalComp)}</span>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-xs font-mono border-collapse">
          <thead>
            {table.getHeaderGroups().map((headerGroup) => (
              <tr key={headerGroup.id}>
                {headerGroup.headers.map((header) => (
                  <th
                    key={header.id}
                    className="px-cell-px py-cell-py text-left text-bb-muted bg-bb-bg-alt border-b border-bb-border cursor-pointer select-none hover:text-bb-amber"
                    style={{ width: header.getSize() }}
                    onClick={header.column.getToggleSortingHandler()}
                  >
                    <div className="flex items-center gap-1">
                      {flexRender(header.column.columnDef.header, header.getContext())}
                      {header.column.getIsSorted() === 'asc' && <span className="text-bb-amber">▲</span>}
                      {header.column.getIsSorted() === 'desc' && <span className="text-bb-amber">▼</span>}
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
                className="border-b border-bb-border hover:bg-bb-bg-hover transition-colors"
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
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Compensation bar chart
// ---------------------------------------------------------------------------

function CompensationChart({ executives }: { executives: Executive[] }) {
  // Top 8 by compensation
  const top = [...executives]
    .sort((a, b) => b.compensation - a.compensation)
    .slice(0, 8);
  const maxComp = top[0]?.compensation ?? 1;

  return (
    <div className="mb-3">
      <div className="px-2 py-1 bg-bb-bg-row border-b border-bb-border">
        <span className="text-xs font-bold text-bb-amber uppercase tracking-wider">
          Top Compensation
        </span>
      </div>
      <div className="p-2 space-y-1">
        {top.map((exec) => {
          const pct = (exec.compensation / maxComp) * 100;
          return (
            <div key={`${exec.name}-${exec.title}`} className="flex items-center gap-2 text-2xs font-mono">
              <span className="w-28 text-bb-white truncate shrink-0" title={exec.name}>
                {exec.name}
              </span>
              <div className="flex-1 h-3 bg-bb-bg-row relative overflow-hidden">
                <div
                  className="absolute inset-y-0 left-0 bg-bb-cyan/40"
                  style={{ width: `${pct}%` }}
                />
              </div>
              <span className="w-14 text-right text-bb-cyan shrink-0">
                {formatCompact(exec.compensation)}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main screen
// ---------------------------------------------------------------------------

export default function MGMT({ panelId, ticker }: FunctionScreenProps) {
  const { data: profile, isLoading } = useCompanyProfile(ticker);

  const allMembers = useMemo(
    () => generateManagement(ticker ?? 'AAPL', profile?.ceo),
    [ticker, profile?.ceo],
  );

  const executives = useMemo(
    () => allMembers.filter((m) => m.type === 'executive'),
    [allMembers],
  );
  const boardMembers = useMemo(
    () => allMembers.filter((m) => m.type === 'board'),
    [allMembers],
  );

  if (!ticker) {
    return (
      <div className="flex h-full items-center justify-center bg-bb-bg">
        <span className="text-bb-muted text-xs font-mono">No security loaded. Enter a ticker in the command bar.</span>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-bb-bg" data-panel={panelId}>
      {/* Header */}
      <div className="flex items-center justify-between px-2 py-1 border-b border-bb-border shrink-0">
        <div className="flex items-center gap-2">
          <span className="text-bb-amber text-sm font-mono font-bold">MGMT</span>
          <span className="text-bb-muted text-xs font-mono">Management & Board</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-bb-white text-xs font-mono font-bold">{ticker}</span>
          {profile && <span className="text-bb-muted text-2xs font-mono">{profile.name}</span>}
        </div>
      </div>

      {isLoading && (
        <div className="flex items-center justify-center py-4">
          <span className="text-bb-muted text-xs font-mono animate-pulse">Loading management data...</span>
        </div>
      )}

      <div className="flex-1 overflow-y-auto min-h-0 p-2">
        {/* Company summary */}
        {profile && (
          <div className="flex gap-4 text-2xs font-mono text-bb-muted border-b border-bb-border pb-2 mb-2">
            <span>CEO: <span className="text-bb-white">{profile.ceo}</span></span>
            {profile.employees && <span>Employees: <span className="text-bb-white">{formatCompact(profile.employees)}</span></span>}
            <span>Sector: <span className="text-bb-white">{profile.sector}</span></span>
          </div>
        )}

        {/* Compensation chart */}
        <CompensationChart executives={allMembers} />

        {/* Executive officers */}
        <ManagementSection title="Executive Officers" members={executives} />

        {/* Board of directors */}
        <ManagementSection title="Board of Directors" members={boardMembers} />
      </div>
    </div>
  );
}
