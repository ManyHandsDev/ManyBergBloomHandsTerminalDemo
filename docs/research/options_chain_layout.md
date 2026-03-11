# Options Chain Layout Architecture for OMON (Options Monitor)

## RECOMMENDATION

**Use a hybrid approach: single TanStack Table with column groups (calls left, strikes center, puts right) + @tanstack/react-virtual for row virtualization + CSS sticky column pinning for the strike center column.**

**Why:** This balances simplicity, scroll synchronization (no custom logic needed), and performance. Column grouping keeps data in one source-of-truth. Virtualization handles 500+ strike chains efficiently. Sticky strike prices aid visual scanning.

---

## Architecture Overview

### Layout Pattern: Single Unified Table with Column Groups

```
┌─────────────────────────────────────────────────────┐
│  CALLS (Left)  │  STRIKES (Center, Sticky)  │  PUTS (Right)  │
├─────────────────────────────────────────────────────┤
│ Bid | Ask | IV │ Strike | DTE | Time-to-Exp │ Bid | Ask | IV │
├─────────────────────────────────────────────────────┤
│ 1.25│ 1.35│ 45│  100   │ 10 days │ 16:30 UTC │ 0.15│ 0.20│ 48│
│ 1.05│ 1.15│ 44│  105   │ 10 days │ 16:30 UTC │ 0.35│ 0.40│ 46│
│ 0.85│ 0.95│ 42│  110   │ 10 days │ 16:30 UTC │ 0.65│ 0.70│ 44│
└─────────────────────────────────────────────────────┘
```

### Why This Works for Options Trading

1. **Visual Pattern Recognition:** Strike prices stay centered, calls and puts mirrored left/right. This matches Bloomberg Terminal and professional platforms.
2. **Single Scroll State:** One table → one scroll position. No synchronization bugs.
3. **Efficient Memory:** Virtualization renders only visible rows (~20-50 at a time) even with 500+ strikes.
4. **Expiration Tabs:** Swap table data without re-rendering layout (TanStack Table handles data updates efficiently).

---

## Implementation Guide

### 1. Data Structure

```typescript
// shared/types.ts - extend existing OptionChain type
interface OptionChainRow {
  strikePrice: number;
  expirationDate: string; // "2025-03-21"
  daysToExpiration: number;
  timeToExpiration: string; // "16:30 UTC"

  // Call leg
  callBid: number;
  callAsk: number;
  callVolume: number;
  callOpenInterest: number;
  callImpliedVol: number;
  callDelta: number;
  callTheta: number;
  callGamma: number;
  callVega: number;

  // Put leg
  putBid: number;
  putAsk: number;
  putVolume: number;
  putOpenInterest: number;
  putImpliedVol: number;
  putDelta: number;
  putTheta: number;
  putGamma: number;
  putVega: number;
}
```

### 2. Column Definitions with Groups

```typescript
// functions/omon/columns.ts
import { ColumnDef, ColumnGroupingState } from '@tanstack/react-table';
import type { OptionChainRow } from '@/shared/types';

export const OMON_COLUMNS: ColumnDef<OptionChainRow>[] = [
  // CALLS (Left Group)
  {
    id: 'calls',
    header: 'CALLS',
    columns: [
      {
        accessorKey: 'callBid',
        header: 'Bid',
        cell: (info) => info.getValue<number>().toFixed(2),
        size: 60,
      },
      {
        accessorKey: 'callAsk',
        header: 'Ask',
        cell: (info) => info.getValue<number>().toFixed(2),
        size: 60,
      },
      {
        accessorKey: 'callImpliedVol',
        header: 'IV',
        cell: (info) => (info.getValue<number>() * 100).toFixed(1) + '%',
        size: 55,
      },
      {
        accessorKey: 'callDelta',
        header: 'Δ',
        cell: (info) => info.getValue<number>().toFixed(2),
        size: 50,
      },
      {
        accessorKey: 'callTheta',
        header: 'Θ',
        cell: (info) => info.getValue<number>().toFixed(3),
        size: 50,
      },
    ],
  },

  // STRIKES (Center, Sticky)
  {
    id: 'strike',
    header: 'STRIKE',
    columns: [
      {
        accessorKey: 'strikePrice',
        header: 'Price',
        cell: (info) => '$' + info.getValue<number>().toFixed(2),
        size: 80,
        pinned: 'left', // Sticky center column
      },
      {
        accessorKey: 'daysToExpiration',
        header: 'DTE',
        cell: (info) => info.getValue<number>() + 'd',
        size: 50,
      },
      {
        accessorKey: 'timeToExpiration',
        header: 'Time',
        cell: (info) => info.getValue<string>(),
        size: 80,
      },
    ],
  },

  // PUTS (Right Group)
  {
    id: 'puts',
    header: 'PUTS',
    columns: [
      {
        accessorKey: 'putBid',
        header: 'Bid',
        cell: (info) => info.getValue<number>().toFixed(2),
        size: 60,
      },
      {
        accessorKey: 'putAsk',
        header: 'Ask',
        cell: (info) => info.getValue<number>().toFixed(2),
        size: 60,
      },
      {
        accessorKey: 'putImpliedVol',
        header: 'IV',
        cell: (info) => (info.getValue<number>() * 100).toFixed(1) + '%',
        size: 55,
      },
      {
        accessorKey: 'putDelta',
        header: 'Δ',
        cell: (info) => Math.abs(info.getValue<number>()).toFixed(2),
        size: 50,
      },
      {
        accessorKey: 'putTheta',
        header: 'Θ',
        cell: (info) => info.getValue<number>().toFixed(3),
        size: 50,
      },
    ],
  },
];

// Expiration tabs state
export type ExpirationTab = '10D' | '30D' | '60D' | '90D' | 'JAN' | 'FEB' | 'MAR';
```

### 3. Virtualized Table Component

```typescript
// functions/omon/OptionChainTable.tsx
'use client';

import { useMemo, useRef } from 'react';
import {
  useReactTable,
  getCoreRowModel,
  getPaginationRowModel,
  flexRender,
  ColumnDef,
  PaginationState,
} from '@tanstack/react-table';
import { useVirtualizer } from '@tanstack/react-virtual';
import type { OptionChainRow } from '@/shared/types';

interface OptionChainTableProps {
  data: OptionChainRow[];
  expiration: string;
  isLoading?: boolean;
}

export function OptionChainTable({ data, expiration, isLoading }: OptionChainTableProps) {
  const tableContainerRef = useRef<HTMLDivElement>(null);
  const OMON_COLUMNS = useMemo(() => getOMONColumns(), []); // Define columns

  const table = useReactTable({
    data,
    columns: OMON_COLUMNS,
    getCoreRowModel: getCoreRowModel(),
    columnResizeMode: 'onChange',
  });

  const rows = table.getRowModel().rows;

  // Virtualize rows
  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => tableContainerRef.current,
    estimateSize: () => 24, // row height in pixels
    overscan: 10, // buffer rows above/below visible area
  });

  const virtualRows = virtualizer.getVirtualItems();
  const totalSize = virtualizer.getTotalSize();
  const paddingTop = virtualRows.length > 0 ? virtualRows?.[0]?.start || 0 : 0;
  const paddingBottom =
    virtualRows.length > 0
      ? totalSize - (virtualRows?.[virtualRows.length - 1]?.end || 0)
      : 0;

  if (isLoading) {
    return <div className="p-4 text-bb-muted text-xs">Loading options chain...</div>;
  }

  if (rows.length === 0) {
    return <div className="p-4 text-bb-muted text-xs">No data for {expiration}</div>;
  }

  return (
    <div
      ref={tableContainerRef}
      className="h-full overflow-auto bg-bb-bg border border-bb-border"
      style={{ maxWidth: '100%' }}
    >
      <table className="border-collapse" style={{ width: table.getTotalSize() }}>
        {/* Headers */}
        <thead className="sticky top-0 z-10 bg-bb-bg-alt border-b border-bb-border">
          {table.getHeaderGroups().map((headerGroup) => (
            <tr key={headerGroup.id} className="h-6">
              {headerGroup.headers.map((header) => {
                const isPinned = header.column.columnDef.meta?.pinned;
                return (
                  <th
                    key={header.id}
                    colSpan={header.colSpan}
                    className={`
                      px-cell-px py-cell-py
                      text-bb-amber text-2xs font-mono
                      border-r border-bb-border
                      select-none
                      ${isPinned ? 'sticky left-0 bg-bb-bg-alt z-20' : ''}
                    `}
                    style={{
                      width: header.getSize(),
                    }}
                  >
                    {flexRender(header.column.columnDef.header, header.getContext())}
                  </th>
                );
              })}
            </tr>
          ))}
        </thead>

        {/* Body with virtual scrolling */}
        <tbody>
          {paddingTop > 0 && (
            <tr>
              <td colSpan={table.getAllColumns().length} style={{ height: `${paddingTop}px` }} />
            </tr>
          )}

          {virtualRows.map((virtualRow) => {
            const row = rows[virtualRow.index];
            return (
              <tr key={row.id} className="h-6 border-b border-bb-border hover:bg-bb-bg-hover">
                {row.getVisibleCells().map((cell) => {
                  const isPinned = cell.column.columnDef.meta?.pinned;
                  return (
                    <td
                      key={cell.id}
                      className={`
                        px-cell-px py-cell-py
                        text-bb-green text-2xs font-mono
                        border-r border-bb-muted-2
                        ${isPinned ? 'sticky left-0 bg-bb-bg-row z-20' : ''}
                      `}
                      style={{
                        width: cell.column.getSize(),
                      }}
                    >
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </td>
                  );
                })}
              </tr>
            );
          })}

          {paddingBottom > 0 && (
            <tr>
              <td colSpan={table.getAllColumns().length} style={{ height: `${paddingBottom}px` }} />
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
```

### 4. Expiration Tabs Container

```typescript
// functions/omon/OMONScreen.tsx
'use client';

import { useState, useCallback } from 'react';
import { useQuery } from '@tanstack/react-query';
import { OptionChainTable } from './OptionChainTable';
import type { OptionChainRow } from '@/shared/types';
import type { FunctionScreenProps } from '@/core/types';

type ExpirationTab = '10D' | '30D' | '60D' | '90D' | 'JAN' | 'FEB' | 'MAR';

const EXPIRATION_TABS: ExpirationTab[] = ['10D', '30D', '60D', '90D', 'JAN', 'FEB', 'MAR'];

export function OMONScreen({ ticker, yellowKey }: FunctionScreenProps) {
  const [activeTab, setActiveTab] = useState<ExpirationTab>('30D');

  // Fetch options chain for the active expiration
  const { data, isLoading, error } = useQuery({
    queryKey: ['options-chain', ticker, activeTab],
    queryFn: async () => {
      // Fetch from backend API
      const response = await fetch(
        `/api/options/chain?ticker=${ticker}&expiration=${activeTab}`
      );
      if (!response.ok) throw new Error('Failed to load options chain');
      return response.json() as Promise<OptionChainRow[]>;
    },
    staleTime: 10_000, // 10 seconds
    refetchInterval: 5_000, // Refetch every 5 seconds
    enabled: !!ticker,
  });

  return (
    <div className="flex flex-col h-full w-full overflow-hidden">
      {/* Header */}
      <div className="border-b border-bb-border px-2 py-1">
        <div className="text-bb-amber text-sm font-mono mb-2">
          {ticker} {yellowKey} • Options Monitor
        </div>

        {/* Expiration Tabs */}
        <div className="flex gap-1 overflow-x-auto">
          {EXPIRATION_TABS.map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`
                px-2 py-1 text-xs font-mono whitespace-nowrap
                border border-bb-border
                ${
                  activeTab === tab
                    ? 'bg-bb-amber text-bb-bg'
                    : 'bg-transparent text-bb-amber hover:bg-bb-bg-hover'
                }
              `}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {/* Table Container */}
      <div className="flex-1 overflow-hidden">
        {error ? (
          <div className="p-4 text-bb-red text-xs font-mono">{error.message}</div>
        ) : (
          <OptionChainTable
            data={data || []}
            expiration={activeTab}
            isLoading={isLoading}
          />
        )}
      </div>
    </div>
  );
}
```

---

## Performance Considerations

### Virtual Scrolling Threshold

- **< 100 rows:** No virtualization needed, use standard TanStack Table
- **100–500 rows:** Use virtualization with `estimateSize: 24` (1.5 character line height)
- **500+ rows:** Definitely use virtualization, may need lazy-loading per expiration

### Expiration Tab Switching

```typescript
// Optimized tab switching: Keep previous data cached
useQuery({
  queryKey: ['options-chain', ticker, activeTab],
  queryFn: fetchOptionsChain,
  staleTime: 60_000, // Keep fetched data fresh for 60 seconds
  gcTime: 5 * 60_000, // Keep in cache for 5 minutes (used to be cacheTime)
  refetchInterval: activeTab === activeTab ? 5_000 : false, // Only refetch active tab
});
```

This way:
1. Clicking "10D" → fetches if not cached, renders immediately
2. Clicking "30D" → fetches if not cached
3. Clicking back to "10D" → uses cached data (instant)
4. Only the active tab refetches every 5 seconds

### Horizontal Scroll Synchronization

Column pinning handles this automatically in TanStack Table v8. The strike column stays visible as you scroll left/right.

---

## Why NOT Other Approaches

### Approach 1: Three Separate Tables (Calls, Strikes, Puts)
**Issues:**
- ❌ Synchronized scroll state is error-prone (must sync on every scroll event)
- ❌ Duplicate data (same strikes in 3 places) = memory overhead
- ❌ Complex to implement (need custom scroll listener + ref forwarding)
- ✅ Advantage: Can render each table independently (rare use case)

**Verdict:** Overkill for this use case.

### Approach 2: CSS Grid (No TanStack)
**Issues:**
- ❌ No built-in row virtualization → 500 rows = 500 DOM nodes (bad performance)
- ❌ No sorting/filtering capabilities
- ❌ Manual data updates required
- ✅ Advantage: Maximum CSS control

**Verdict:** Fine for small chains (<50 strikes), not suitable for 500+.

### Approach 3: Virtualized Columns + Rows via @tanstack/react-virtual
**Issues:**
- ❌ Grid virtualization is more complex to implement correctly
- ❌ Requires careful sizing and layout calculations
- ❌ Harder to debug column alignment issues
- ✅ Advantage: Can handle millions of cells (Bloomberg-scale)

**Verdict:** Overkill unless you have 20+ columns. Our 15–17 columns fit on screen.

---

## Installation & Setup

### 1. Install Dependencies

```bash
npm install @tanstack/react-table@^8.19.0
npm install @tanstack/react-virtual@^3.5.0
npm install @tanstack/react-query@^5.45.0
```

### 2. Add to tailwind.config.ts

Already included in project config. No changes needed.

### 3. Create Options Chain API Endpoint

```typescript
// backend/routes/options.py (or equivalent in your backend)
@router.get('/options/chain')
async def get_options_chain(
  ticker: str,
  expiration: str,  # "10D", "30D", "60D", etc.
):
  """Fetch options chain for a ticker + expiration."""
  # 1. Normalize expiration to actual date
  # 2. Fetch from external API (Finnhub, Polygon, etc.)
  # 3. Transform to OptionChainRow format
  # 4. Return sorted by strike price ascending
```

---

## Testing Checklist

- [ ] Virtualization: Scroll through 500+ strike chain, verify only ~20 rows rendered
- [ ] Column Alignment: Verify strike price column stays centered and sticky
- [ ] Tab Switching: Click expiration tabs, verify data updates smoothly
- [ ] Scroll Performance: Monitor FPS while scrolling (target: 60 FPS)
- [ ] Responsive: Test on 1024px+ width (required for 4-panel OMON layout)

---

## Alternatives Considered

| Approach | Pros | Cons | Recommendation |
|----------|------|------|-----------------|
| **Single Table + Virtual Rows** (Recommended) | One scroll, simple sync, TanStack mature | Minor CSS complexity for sticky columns | ✅ Use this |
| Three Synchronized Tables | Flexible layout per leg | Complex scroll sync, memory overhead | ❌ Skip |
| CSS Grid (No TanStack) | Full CSS control | No virtualization, bad for 500+ rows | ⚠️ Use for <50 strikes only |
| Virtual Rows + Columns | Handles millions of cells | Complex to implement, overkill | ❌ Skip |
| AG Grid (Enterprise) | All features built-in | License cost, large bundle | ⚠️ Consider if budget allows |
| React Data Grid | Lightweight, feature-rich | Smaller community, less Bloomberg-focused | ⚠️ Consider as alternative |

---

## Sources

- [TanStack Table Column Grouping Guide](https://tanstack.com/table/v8/docs/guide/grouping)
- [TanStack Virtual Documentation](https://tanstack.com/virtual/latest)
- [TanStack Table Column Pinning](https://tanstack.com/table/v8/docs/guide/column-pinning)
- [React Virtualized Scrolling Examples](https://github.com/bvaughn/react-virtualized)
- [React Scroll Sync Library](https://github.com/okonet/react-scroll-sync)
- [Financial Dashboard with React](https://www.telerik.com/blogs/lets-build-a-financial-dashboard-with-react)
- [Options Trading UI Best Practices](https://library.tradingtechnologies.com/trade/otm-options-trade-monitor-display.html)
- [TanStack Table Sticky Column Implementation](https://github.com/TanStack/table/discussions/4471)
- [Building Virtualized Tables with TanStack](https://medium.com/@naveenudesh/options-trading-and-payoff-charts-a-beginners-guide-with-a-custom-ui-f1767295cf03)
- [React Grid Layout Patterns](https://www.sencha.com/blog/how-to-use-a-grid-layout-with-react/)
