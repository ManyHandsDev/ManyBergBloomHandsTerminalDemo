# DataGrid Library Research: Bloomberg-Style Tables

**Date**: March 2026
**Scope**: Select library for reusable DataGrid widget across multiple screens (ERN, DVD, HDS, MOST, WEI, GLCO, ALRT)
**Evaluation Criteria**: Sortable columns, sticky headers, custom cell renderers, virtual scrolling, bundle size, dark-theme styling

---

## RECOMMENDATION

**Use TanStack Table v8 with TanStack Virtual for virtual scrolling** and custom Tailwind CSS styling for Bloomberg dark theme.

**Rationale**: TanStack Table offers the optimal balance for this project:
- **Smallest footprint** (15.2 kB core, ~30 kB total with Virtual)
- **Headless architecture** provides complete UI control for Bloomberg brand consistency
- **Framework agnostic** (works with React, Vue, Svelte - future-proof)
- **Excellent community** (27.2k+ GitHub stars, active development)
- **Perfect for custom theming** (Tailwind dark mode + bb-* color palette)
- **Proven at scale** (handles millions of rows with virtual scrolling)
- **Type-safe** (full TypeScript support)

---

## INSTALLATION

### Base Installation

```bash
npm install @tanstack/react-table@latest
npm install @tanstack/react-virtual@latest  # For large datasets only (>1000 rows)
npm install @tanstack/match-sorter-utils@latest  # Optional, for fuzzy filtering
```

### Verify Installation

```bash
npm ls @tanstack/react-table @tanstack/react-virtual
# Expected output:
# @tanstack/react-table@9.0.0+
# @tanstack/react-virtual@3.0.0+
```

### TypeScript Types

All types are included in the npm packages. No additional `@types/*` packages needed.

```bash
# Verify tsconfig.json has moduleResolution set correctly
# "moduleResolution": "node" or "bundler"
```

---

## USAGE EXAMPLE

### Basic DataGrid Component

```tsx
'use client';

import React, { useMemo, useState } from 'react';
import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  getFilteredRowModel,
  SortingState,
  useReactTable,
  ColumnDef,
  Row,
} from '@tanstack/react-table';
import { ArrowUpDown, ArrowUp, ArrowDown } from 'lucide-react';

// Data type for your rows
interface FinancialData {
  date: string;
  revenue: number;
  expenses: number;
  netIncome: number;
  margin: number;
}

// Column Helper for type-safe column definitions
const columnHelper = createColumnHelper<FinancialData>();

// Define columns
const columns: ColumnDef<FinancialData, any>[] = [
  columnHelper.accessor('date', {
    header: 'Date',
    cell: (info) => info.getValue(),
    size: 120,
  }),
  columnHelper.accessor('revenue', {
    header: 'Revenue',
    cell: (info) => `$${(info.getValue() / 1e6).toFixed(1)}M`,
    size: 130,
  }),
  columnHelper.accessor('expenses', {
    header: 'Expenses',
    cell: (info) => `$${(info.getValue() / 1e6).toFixed(1)}M`,
    size: 130,
  }),
  columnHelper.accessor('netIncome', {
    header: 'Net Income',
    cell: (info) => {
      const value = info.getValue();
      const color = value >= 0 ? 'text-bb-green' : 'text-bb-red';
      return <span className={color}>${(value / 1e6).toFixed(1)}M</span>;
    },
    size: 130,
  }),
  columnHelper.accessor('margin', {
    header: 'Margin %',
    cell: (info) => {
      const margin = info.getValue();
      const color = margin >= 20 ? 'text-bb-green' : margin >= 10 ? 'text-bb-yellow' : 'text-bb-red';
      return <span className={color}>{margin.toFixed(1)}%</span>;
    },
    size: 110,
  }),
];

// DataGrid Component
export function DataGrid({ data }: { data: FinancialData[] }) {
  const [sorting, setSorting] = useState<SortingState>([]);
  const [globalFilter, setGlobalFilter] = useState('');

  const table = useReactTable({
    data,
    columns,
    state: {
      sorting,
      globalFilter,
    },
    onSortingChange: setSorting,
    onGlobalFilterChange: setGlobalFilter,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    globalFilterFn: 'auto',
  });

  return (
    <div className="overflow-x-auto bg-bb-bg border border-bb-border rounded">
      <table className="w-full text-sm font-mono text-bb-text">
        <thead>
          {table.getHeaderGroups().map((headerGroup) => (
            <tr key={headerGroup.id} className="border-b border-bb-border bg-bb-bg-alt">
              {headerGroup.headers.map((header) => (
                <th
                  key={header.id}
                  className="px-4 py-2 text-left font-semibold text-bb-text cursor-pointer select-none hover:bg-bb-border/20"
                  onClick={header.column.getToggleSortingHandler()}
                  style={{ width: header.getSize() }}
                >
                  <div className="flex items-center gap-2">
                    {flexRender(header.column.columnDef.header, header.getContext())}
                    <span className="text-bb-amber">
                      {header.column.getIsSorted() === 'desc' ? (
                        <ArrowDown size={14} />
                      ) : header.column.getIsSorted() === 'asc' ? (
                        <ArrowUp size={14} />
                      ) : (
                        <ArrowUpDown size={14} className="opacity-40" />
                      )}
                    </span>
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
              className="border-b border-bb-border hover:bg-bb-bg-alt/50 transition-colors"
            >
              {row.getVisibleCells().map((cell) => (
                <td key={cell.id} className="px-4 py-2" style={{ width: cell.column.getSize() }}>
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
```

### Virtual Scrolling for Large Datasets (>1000 rows)

```tsx
'use client';

import React, { useMemo, useState } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
  ColumnDef,
} from '@tanstack/react-table';

interface HistoricalBar {
  timestamp: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

const columnHelper = createColumnHelper<HistoricalBar>();

const columns: ColumnDef<HistoricalBar, any>[] = [
  columnHelper.accessor('timestamp', {
    header: 'Time',
    size: 140,
  }),
  columnHelper.accessor('open', {
    header: 'Open',
    cell: (info) => `$${info.getValue().toFixed(2)}`,
    size: 100,
  }),
  columnHelper.accessor('high', {
    header: 'High',
    cell: (info) => `$${info.getValue().toFixed(2)}`,
    size: 100,
  }),
  columnHelper.accessor('low', {
    header: 'Low',
    cell: (info) => `$${info.getValue().toFixed(2)}`,
    size: 100,
  }),
  columnHelper.accessor('close', {
    header: 'Close',
    cell: (info) => `$${info.getValue().toFixed(2)}`,
    size: 100,
  }),
  columnHelper.accessor('volume', {
    header: 'Volume',
    cell: (info) => (info.getValue() / 1e6).toFixed(1) + 'M',
    size: 110,
  }),
];

export function VirtualizedDataGrid({ data }: { data: HistoricalBar[] }) {
  const [sorting, setSorting] = useState([]);
  const table = useReactTable({
    data,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  const { rows } = table.getRowModel();

  // Virtualizer configuration: 35px row height, 10-row buffer
  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => null, // Parent container handles scrolling
    estimateSize: () => 35,
    overscan: 10,
  });

  const virtualRows = virtualizer.getVirtualItems();
  const totalSize = virtualizer.getTotalSize();

  const paddingTop = virtualRows.length > 0 ? virtualRows?.[0]?.start || 0 : 0;
  const paddingBottom = virtualRows.length > 0 ? totalSize - (virtualRows?.[virtualRows.length - 1]?.end || 0) : 0;

  return (
    <div className="overflow-y-auto bg-bb-bg border border-bb-border rounded" style={{ height: '600px' }}>
      <table className="w-full text-sm font-mono text-bb-text">
        <thead className="sticky top-0 z-10 bg-bb-bg-alt border-b border-bb-border">
          {table.getHeaderGroups().map((headerGroup) => (
            <tr key={headerGroup.id}>
              {headerGroup.headers.map((header) => (
                <th
                  key={header.id}
                  className="px-4 py-2 text-left font-semibold text-bb-text"
                  style={{ width: header.getSize() }}
                >
                  {flexRender(header.column.columnDef.header, header.getContext())}
                </th>
              ))}
            </tr>
          ))}
        </thead>
        <tbody>
          {paddingTop > 0 && (
            <tr>
              <td colSpan={columns.length} style={{ height: `${paddingTop}px` }} />
            </tr>
          )}
          {virtualRows.map((virtualRow) => {
            const row = rows[virtualRow.index];
            return (
              <tr
                key={row.id}
                className="border-b border-bb-border hover:bg-bb-bg-alt/50"
                style={{ height: `${virtualRow.size}px` }}
              >
                {row.getVisibleCells().map((cell) => (
                  <td key={cell.id} className="px-4 py-2" style={{ width: cell.column.getSize() }}>
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </td>
                ))}
              </tr>
            );
          })}
          {paddingBottom > 0 && (
            <tr>
              <td colSpan={columns.length} style={{ height: `${paddingBottom}px` }} />
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
```

### Column Pinning (Sticky Headers & Frozen Columns)

```tsx
const columns: ColumnDef<FinancialData, any>[] = [
  columnHelper.accessor('date', {
    header: 'Date',
    cell: (info) => info.getValue(),
    size: 120,
    // Pin the date column to the left
    enablePinning: true,
  }),
  // ... other columns
];

export function PinnedDataGrid({ data }: { data: FinancialData[] }) {
  const table = useReactTable({
    data,
    columns,
    state: {
      columnPinning: { left: ['date'] }, // Pin 'date' column to left
    },
    getCoreRowModel: getCoreRowModel(),
  });

  const { leftHeaders, centerHeaders, rightHeaders } = useMemo(() => {
    return {
      leftHeaders: table.getLeftVisibleCells ? table.getLeftVisibleCells?.() : [],
      centerHeaders: table.getCenterVisibleCells ? table.getCenterVisibleCells?.() : [],
      rightHeaders: table.getRightVisibleCells ? table.getRightVisibleCells?.() : [],
    };
  }, [table.getState().columnPinningPosition]);

  // Render left (pinned) columns with position: sticky; left: 0;
  // Render center columns normally
  // Render right (pinned) columns with position: sticky; right: 0;
}
```

---

## INTEGRATION NOTES

### Project Integration Points

1. **Shared Types** (`shared/types.ts`)
   - DataGrid accepts generic `T` for row data type
   - Works with FinancialStatement, HistoricalBar, EarningsData, DividendData, etc.

2. **Tailwind Configuration** (already in place: `tailwind.config.ts`)
   - Use `bb-*` custom colors: `bg-bb-bg`, `text-bb-text`, `text-bb-amber`, `text-bb-green`, `text-bb-red`
   - Dark theme automatically applied via `dark:` prefix
   - No additional theme setup needed

3. **Screen Integration Pattern**
   ```tsx
   // In functions/equity/ERN.tsx, DVD.tsx, etc.
   import { DataGrid } from '@/widgets/DataGrid'; // New reusable component
   import { useFinancials } from '@/core/hooks/useFinancials';

   export function ERN({ ticker }: FunctionScreenProps) {
     const { earnings } = useFinancials(ticker);
     return <DataGrid data={earnings} />;
   }
   ```

4. **Hooks Integration**
   - DataGrid works with TanStack Query hooks (`useFinancials`, `useHistorical`, etc.)
   - Handles loading/error states via parent component
   - Optimistic updates via React state

5. **Performance Baseline**
   - **Without Virtual Scrolling**: Smooth for <1,000 rows (financial statements)
   - **With Virtual Scrolling**: Handles 10,000+ rows at 60fps (historical prices, earnings history)
   - Recommended buffer: 10 rows above/below viewport

6. **Configuration Constants**
   ```tsx
   // Suggested: create /core/constants/datagrid.ts
   export const DATAGRID_CONFIG = {
     ROW_HEIGHT: 35,      // pixels
     VIRTUAL_BUFFER: 10,  // rows
     PAGE_SIZE: 50,       // default pagination
     SORT_DIRECTION: 'asc' as const,
   };
   ```

### Dark Theme Implementation

```tsx
// Already configured in tailwind.config.ts with 'bb-*' colors
// Use these classes for consistency:
const tableStyles = {
  table: 'w-full text-sm font-mono text-bb-text',
  header: 'px-4 py-2 text-left font-semibold text-bb-text bg-bb-bg-alt border-b border-bb-border',
  cell: 'px-4 py-2 text-bb-text border-b border-bb-border',
  row: 'hover:bg-bb-bg-alt/50 transition-colors',
  sortIcon: 'text-bb-amber', // Highlight sort direction
  positive: 'text-bb-green',
  negative: 'text-bb-red',
  warning: 'text-bb-yellow',
};
```

### Error Handling

```tsx
// DataGrid handles missing/invalid data gracefully
export function DataGrid({ data }: { data: FinancialData[] }) {
  if (!data || data.length === 0) {
    return (
      <div className="p-8 text-center text-bb-text-muted">
        No data available
      </div>
    );
  }

  // Render table...
}
```

---

## ALTERNATIVES CONSIDERED

### 1. AG Grid Community Edition

**Bundle Size**: 298.2 kB (gzipped)
**GitHub Stars**: ~27k
**License**: AG Grid Community (free for production)

**Pros**:
- ✅ Batteries-included solution (complete UI out-of-the-box)
- ✅ Native support for column grouping, aggregation, advanced filtering
- ✅ Built-in theming system with dark mode
- ✅ Excellent keyboard navigation and accessibility
- ✅ Server-side row model for infinite scrolling
- ✅ Enterprise features available (licensing required)

**Cons**:
- ❌ **Very large bundle** (10x TanStack Table) - significant performance impact
- ❌ Limited customization for Bloomberg brand (opinionated styling)
- ❌ Steep learning curve for advanced features
- ❌ Less flexibility for future UI changes
- ❌ Requires license upgrade for features (XLSX export, charting, etc.)

**Verdict**: Too heavyweight for this project. Bundle size alone (298 kB vs 15 kB) makes this prohibitive on a web terminal where every kilobyte matters for performance.

---

### 2. react-data-grid (Comcast)

**Bundle Size**: ~80-90 kB (gzipped, estimated)
**GitHub Stars**: ~7,500
**License**: MIT (open source)

**Pros**:
- ✅ Good middle ground between TanStack Table and AG Grid
- ✅ Excel-like interface familiar to financial users
- ✅ Frozen/pinned columns support out-of-the-box
- ✅ Cell editing and custom renderers supported
- ✅ Dark/light theme support (light-dark() CSS function)
- ✅ Better performance than AG Grid

**Cons**:
- ❌ Larger bundle than TanStack Table (5-6x)
- ❌ Less mature API for custom styling
- ❌ Fewer hooks into column rendering pipeline
- ❌ Virtual scrolling less optimized
- ❌ Smaller community (7.5k vs 27k stars)
- ⚠️ v7.0 still in beta (release not finalized)

**Verdict**: Good alternative if batteries-included UI needed, but TanStack Table is superior for custom Bloomberg styling + bundle size. Recommend only if immediate feature deadline overrides bundle concerns.

---

### 3. Custom HTML Table

**Bundle Size**: 0 kB
**Complexity**: High
**Maintenance**: Difficult at scale

**Pros**:
- ✅ Zero external dependencies
- ✅ Smallest possible bundle size
- ✅ Complete control over markup and styling
- ✅ Simple for basic use cases

**Cons**:
- ❌ Implementing sorting/filtering/pagination yourself is error-prone
- ❌ Virtual scrolling requires react-window (adds 20+ kB anyway)
- ❌ Sticky headers/frozen columns require complex CSS
- ❌ No reusability across screens (duplication)
- ❌ Very difficult to maintain consistency
- ❌ Won't scale to ERN, DVD, HDS screens with thousands of rows
- ❌ Accessibility concerns (keyboard navigation, ARIA)

**Verdict**: Not viable. The development cost outweighs benefits. Immediately becomes technical debt when adding features to 6+ screens.

---

### 4. MUI DataGrid

**Bundle Size**: 145 kB (community), 200+ kB (pro)
**GitHub Stars**: ~13k
**License**: MIT (community), Commercial (pro)

**Pros**:
- ✅ Built on Material-UI design system
- ✅ Strong TypeScript support
- ✅ Column management UI (hide/reorder columns)
- ✅ Good documentation

**Cons**:
- ❌ Still 10x larger than TanStack Table (145 kB)
- ❌ Material-UI styling conflicts with Bloomberg dark theme
- ❌ Heavy Material-UI dependency (240+ kB)
- ❌ Requires custom CSS to override MUI styling
- ❌ Not ideal for financial data (designed for CRUD, not analytics)

**Verdict**: Bundle size and design philosophy misalignment (Material vs Bloomberg) make this a poor fit.

---

## DECISION MATRIX

| Criteria | TanStack Table | AG Grid | react-data-grid | Custom HTML |
|----------|---|---|---|---|
| **Bundle Size** | 15.2 kB ⭐ | 298 kB | 80-90 kB | 0 kB (but +100+ kB for features) |
| **Custom Styling** | Excellent ⭐ | Good | Fair | Maximum |
| **Development Speed** | Fast ⭐ | Very Fast | Fast | Slow |
| **Virtual Scrolling** | Excellent ⭐ | Excellent | Good | Manual |
| **Type Safety** | Excellent ⭐ | Good | Good | Good |
| **Community** | Very Large (27k) ⭐ | Large (27k) | Medium (7.5k) | N/A |
| **Maintenance Burden** | Low ⭐ | Medium | Low | High |
| **Bloomberg Theme Fit** | Perfect ⭐ | Fair | Fair | Perfect (but costly) |
| **Feature Completeness** | Core ⭐ | Full | Core+ | Manual |
| **Learning Curve** | Moderate ⭐ | Moderate | Easy | Moderate |

---

## FINAL RECOMMENDATION

**Implement DataGrid widget using TanStack Table v8 + TanStack Virtual.**

### Implementation Roadmap

1. **Phase 1**: Create reusable `<DataGrid>` and `<VirtualizedDataGrid>` components in `/widgets/`
2. **Phase 2**: Deploy to ERN (Earnings), DVD (Dividends), HDS (Holdings) - high-impact screens
3. **Phase 3**: Extend to MOST, WEI, GLCO, ALRT with specialized column configurations
4. **Phase 4**: Add advanced features as needed (column grouping, aggregations) via TanStack plugins

### Success Metrics

- ✅ Bundle size increase < 50 kB total (15 kB table + 20 kB virtual + 10 kB utilities)
- ✅ All 6 target screens ship with reusable DataGrid by Q2 2026
- ✅ Virtual scrolling handles 10,000+ historical rows at 60fps
- ✅ Bloomberg dark theme styling applies consistently via Tailwind
- ✅ Keyboard navigation (Tab, Shift+Tab, Enter) works across all screens

---

## SOURCES

- [TanStack Table Official Docs](https://tanstack.com/table/latest)
- [TanStack Table GitHub Repository](https://github.com/TanStack/table)
- [TanStack Table v8 Complete Demo (DEV Community)](https://dev.to/abhirup99/tanstack-table-v8-complete-interactive-data-grid-demo-1eo0)
- [Building Virtualized Tables with TanStack Virtual](https://dev.to/ainayeem/building-an-efficient-virtualized-table-with-tanstack-virtual-and-react-query-with-shadcn-2hhl)
- [TanStack Table vs AG Grid Comparison (Simple Table Blog, 2025)](https://www.simple-table.com/blog/tanstack-table-vs-ag-grid-comparison)
- [React Data Grid Bundle Size Comparison 2025](https://www.simple-table.com/blog/react-data-grid-bundle-size-comparison)
- [AG Grid Community vs Enterprise](https://www.ag-grid.com/react-data-grid/community-vs-enterprise/)
- [Best Free React DataGrids 2025 (DEV Community)](https://dev.to/olga_tash/best-free-datagrids-to-use-in-2025-2ml)
- [Comcast react-data-grid GitHub](https://github.com/Comcast/react-data-grid)
- [TanStack Table Column Pinning Guide](https://tanstack.com/table/v8/docs/guide/column-pinning)
- [Dark Mode in React with Tailwind CSS](https://tailwindcss.com/docs/dark-mode)
- [AG Grid Theming and Dark Mode](https://www.ag-grid.com/react-data-grid/themes/)
