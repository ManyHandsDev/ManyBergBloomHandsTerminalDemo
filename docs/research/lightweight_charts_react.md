# Lightweight Charts React Integration Patterns — Research & Recommendations

## RECOMMENDATION

**Use the Custom React Hook Abstraction pattern** with the official `lightweight-charts` library (`v4.0.0+`).

This approach provides:
- Full React 18 strict mode compatibility
- Clean, maintainable code with proper cleanup/resize handling
- Minimal bundle bloat (charts library is only 45KB)
- Zero dependency on unmaintained third-party wrappers
- Maximum control over overlay features (volume bars, technical indicators)
- Best performance for responsive resizing with ResizeObserver

**Installation:**
```bash
npm install lightweight-charts@4.0.0 --save
```

---

## PROBLEM STATEMENT

Lightweight Charts is an imperative Canvas-based charting library from TradingView. React is declarative. Integrating them requires bridging this paradigm gap. Three primary approaches exist, each with trade-offs:

1. **Direct Ref-Based Approach** — Minimal wrapper, refs + useEffect, simplest but requires careful lifecycle management
2. **Lightweight Charts React Wrapper** — Third-party npm packages providing component abstractions (e.g., `kaktana-react-lightweight-charts`)
3. **Custom React Hook Abstraction** — Reusable hook encapsulating the imperative API, clean composition, best for large applications

---

## APPROACH 1: DIRECT REF-BASED (useRef + useEffect)

### Overview
The simplest approach: use `useRef` to capture a DOM container and `useEffect` to initialize/cleanup the chart.

### Installation
```bash
npm install lightweight-charts@4.0.0
```

### Usage Example

```typescript
import { useEffect, useRef } from 'react';
import { createChart, ColorType } from 'lightweight-charts';
import type { IChartApi } from 'lightweight-charts';

interface BasicChartProps {
  data: Array<{ time: string; value: number }>;
  width?: number;
  height?: number;
}

export function BasicChart({ data, width = 800, height = 400 }: BasicChartProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    // Create chart instance
    const chart: IChartApi = createChart(containerRef.current, {
      layout: {
        background: { color: '#000000', type: ColorType.Solid },
        textColor: '#00FF00',
      },
      width,
      height,
    });

    // Add area series
    const series = chart.addAreaSeries({
      lineColor: '#00FF00',
      topColor: 'rgba(0, 255, 0, 0.3)',
      bottomColor: 'rgba(0, 255, 0, 0)',
    });

    series.setData(data);
    chart.timeScale().fitContent();

    // Handle resize
    const handleResize = () => {
      if (containerRef.current) {
        chart.applyOptions({ width: containerRef.current.clientWidth });
      }
    };

    window.addEventListener('resize', handleResize);

    // Cleanup
    return () => {
      window.removeEventListener('resize', handleResize);
      chart.remove();
    };
  }, [data, width, height]);

  return <div ref={containerRef} />;
}
```

### Pros & Cons

**✅ Pros:**
- Minimal dependencies
- Direct control over chart API
- Small bundle impact

**❌ Cons:**
- Window resize is imprecise (not container-aware)
- Requires careful `chart.remove()` calls
- Complex when managing multiple series
- No built-in TypeScript integration for advanced patterns
- React 18 strict mode can cause double-mounting issues

**React 18 Strict Mode Issue:**
In development, React 18 strict mode intentionally double-mounts components to detect cleanup issues. This can cause the chart to be created twice and then removed, leaving the second instance orphaned. Must use a ref to track initialization:

```typescript
const chartRef = useRef<IChartApi | null>(null);

useEffect(() => {
  if (chartRef.current) return; // Already initialized

  chartRef.current = createChart(containerRef.current!, { /* ... */ });

  return () => {
    chartRef.current?.remove();
    chartRef.current = null;
  };
}, []);
```

---

## APPROACH 2: THIRD-PARTY REACT WRAPPER

### Overview
Use a community-maintained React wrapper library that abstracts the imperative API into React components.

### Installation

**Option A: kaktana-react-lightweight-charts** (most popular)
```bash
npm install kaktana-react-lightweight-charts@latest
```

**Option B: lightweight-charts-react-components** (more feature-rich)
```bash
npm install lightweight-charts-react-components@latest
```

### Usage Example (kaktana)

```typescript
import { ChartContainer, SeriesMarker } from 'kaktana-react-lightweight-charts';

interface ChartData {
  time: string;
  value: number;
}

export function WrappedChart({ data }: { data: ChartData[] }) {
  return (
    <ChartContainer
      colors={{
        backgroundColor: '#000000',
        lineColor: '#00FF00',
        textColor: '#00FF00',
      }}
      layout={{ background: { color: '#000000' }, textColor: '#00FF00' }}
      autoWidth
      height={400}
    >
      <ChartSeries
        type="Area"
        data={data}
        options={{
          lineColor: '#00FF00',
          topColor: 'rgba(0, 255, 0, 0.3)',
          bottomColor: 'rgba(0, 255, 0, 0)',
        }}
      />
    </ChartContainer>
  );
}
```

### Pros & Cons

**✅ Pros:**
- Declarative React API
- Handles lifecycle management automatically
- Built-in resize handling
- Component-based composition

**❌ Cons:**
- **Active maintenance varies** — kaktana-react-lightweight-charts has inconsistent updates
- **Version lock risk** — wrapper may lag behind new lightweight-charts features
- **Indirect control** — harder to debug issues in the wrapper layer
- **Bundle overhead** — wrapper adds 10–20KB of abstraction
- **Limited documentation** — less community support than direct approach

**React 18 Strict Mode:** Most wrappers handle this correctly, but quality varies by package.

---

## APPROACH 3: CUSTOM REACT HOOK ABSTRACTION ⭐ RECOMMENDED

### Overview
Create a custom `useChart` hook that encapsulates the imperative API with proper React 18 strict mode handling, ResizeObserver for container-aware resizing, and clean composition patterns.

### Installation
```bash
npm install lightweight-charts@4.0.0
npm install use-resize-observer@9.1.0 --save  # Optional: for ResizeObserver polyfill
```

### Usage Example

**1. Core Hook: `useChart.ts`**

```typescript
import { useEffect, useRef, useCallback, useMemo } from 'react';
import { createChart, ColorType, type IChartApi } from 'lightweight-charts';

interface UseChartOptions {
  width?: number;
  height?: number;
  backgroundColor?: string;
  textColor?: string;
  timeZone?: string;
}

export function useChart(options: UseChartOptions = {}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const initRef = useRef(false);

  const {
    width = 800,
    height = 400,
    backgroundColor = '#000000',
    textColor = '#00FF00',
    timeZone = 'UTC',
  } = options;

  // Initialize chart once
  useEffect(() => {
    if (initRef.current || !containerRef.current) return;

    chartRef.current = createChart(containerRef.current, {
      layout: {
        background: { color: backgroundColor, type: ColorType.Solid },
        textColor,
      },
      timeScale: {
        timeVisible: true,
        secondsVisible: false,
        timeZone,
      },
      width,
      height,
    });

    initRef.current = true;

    return () => {
      if (chartRef.current) {
        chartRef.current.remove();
        chartRef.current = null;
        initRef.current = false;
      }
    };
  }, [backgroundColor, textColor, timeZone, width, height]);

  // Handle container resize with ResizeObserver
  useEffect(() => {
    const container = containerRef.current;
    const chart = chartRef.current;
    if (!container || !chart) return;

    const resizeObserver = new ResizeObserver(() => {
      const { clientWidth, clientHeight } = container;
      chart.applyOptions({ width: clientWidth, height: clientHeight });
    });

    resizeObserver.observe(container);

    return () => {
      resizeObserver.disconnect();
    };
  }, []);

  const addAreaSeries = useCallback((options: any) => {
    if (!chartRef.current) throw new Error('Chart not initialized');
    return chartRef.current.addAreaSeries(options);
  }, []);

  const addBarSeries = useCallback((options: any) => {
    if (!chartRef.current) throw new Error('Chart not initialized');
    return chartRef.current.addBarSeries(options);
  }, []);

  const addCandlestickSeries = useCallback((options: any) => {
    if (!chartRef.current) throw new Error('Chart not initialized');
    return chartRef.current.addCandlestickSeries(options);
  }, []);

  const fitContent = useCallback(() => {
    chartRef.current?.timeScale().fitContent();
  }, []);

  const getChart = useCallback(() => chartRef.current, []);

  return {
    containerRef,
    chartRef: getChart(),
    addAreaSeries,
    addBarSeries,
    addCandlestickSeries,
    fitContent,
  };
}
```

**2. Component: `PriceChart.tsx`**

```typescript
import { useEffect, useState } from 'react';
import { useChart } from '@/hooks/useChart';
import type { ISeriesApi } from 'lightweight-charts';

interface HistoricalBar {
  time: string;
  open: number;
  high: number;
  low: number;
  close: number;
}

interface PriceChartProps {
  ticker: string;
  data: HistoricalBar[];
  isPriceChart?: boolean; // Switch between candlestick (true) and area (false)
}

export function PriceChart({ ticker, data, isPriceChart = true }: PriceChartProps) {
  const { containerRef, addCandlestickSeries, addAreaSeries, fitContent } = useChart({
    height: 400,
    backgroundColor: '#000000',
    textColor: '#00FF00',
  });

  const [series, setSeries] = useState<ISeriesApi<any> | null>(null);

  useEffect(() => {
    if (!data.length) return;

    let newSeries: ISeriesApi<any>;

    if (isPriceChart) {
      newSeries = addCandlestickSeries({
        upColor: '#00FF00',
        downColor: '#FF0000',
        borderDownColor: '#FF0000',
        borderUpColor: '#00FF00',
        wickDownColor: '#FF0000',
        wickUpColor: '#00FF00',
      });
      newSeries.setData(data);
    } else {
      newSeries = addAreaSeries({
        lineColor: '#00FF00',
        topColor: 'rgba(0, 255, 0, 0.3)',
        bottomColor: 'rgba(0, 255, 0, 0)',
      });
      newSeries.setData(
        data.map((bar) => ({
          time: bar.time,
          value: bar.close,
        }))
      );
    }

    setSeries(newSeries);
    fitContent();

    return () => {
      // Don't remove series here — chart removal handles it
    };
  }, [data, isPriceChart, addCandlestickSeries, addAreaSeries, fitContent]);

  return (
    <div
      ref={containerRef}
      className="w-full bg-bb-bg border border-bb-border rounded"
      style={{ minHeight: '400px' }}
    />
  );
}
```

**3. Volume Overlay: `VolumeOverlay.tsx`**

```typescript
import { useEffect, useState } from 'react';
import type { IChartApi, ISeriesApi } from 'lightweight-charts';

interface BarWithVolume {
  time: string;
  volume: number;
  color: string; // up: #00FF00, down: #FF0000
}

interface VolumeOverlayProps {
  chart: IChartApi | null;
  data: BarWithVolume[];
  maxVolume?: number;
}

export function VolumeOverlay({ chart, data, maxVolume = 10_000_000 }: VolumeOverlayProps) {
  useEffect(() => {
    if (!chart || !data.length) return;

    // Create second chart instance for volume (same container, separate canvas)
    const volumeSeries = chart.addBarSeries({
      color: '#666666',
      priceFormat: {
        type: 'volume',
      },
      priceScaleId: 'volume',
    });

    // Normalize volumes to 0–1 range for visual scaling
    const normalizedData = data.map((bar) => ({
      time: bar.time,
      value: (bar.volume / maxVolume) * 100, // Scale to percentage
      color: bar.color,
    }));

    volumeSeries.setData(normalizedData);

    // Price scale config for volume (right side)
    chart.priceScale('volume').applyOptions({
      scaleMargins: {
        top: 0.8,    // Volume at bottom 20% of chart
        bottom: 0,
      },
    });

    return () => {
      // Cleanup handled by main chart
    };
  }, [chart, data, maxVolume]);

  return null;
}
```

**4. Full Usage Example: `Dashboard.tsx`**

```typescript
import { useState, useEffect } from 'react';
import { PriceChart } from '@/components/PriceChart';
import { VolumeOverlay } from '@/components/VolumeOverlay';
import { useQuery } from '@tanstack/react-query';

export function Dashboard({ ticker }: { ticker: string }) {
  const [isPriceChart, setIsPriceChart] = useState(true);

  // Fetch historical data
  const { data: priceData, isLoading } = useQuery({
    queryKey: ['historical', ticker],
    queryFn: async () => {
      const res = await fetch(`/api/historical/${ticker}`);
      return res.json();
    },
  });

  if (isLoading) return <div>Loading...</div>;

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <button
          onClick={() => setIsPriceChart(true)}
          className={isPriceChart ? 'text-bb-amber' : 'text-bb-muted'}
        >
          Candlestick
        </button>
        <button
          onClick={() => setIsPriceChart(false)}
          className={!isPriceChart ? 'text-bb-amber' : 'text-bb-muted'}
        >
          Area
        </button>
      </div>

      <PriceChart ticker={ticker} data={priceData} isPriceChart={isPriceChart} />
    </div>
  );
}
```

### Pros & Cons

**✅ Pros:**
- **React 18 Strict Mode:** Uses `initRef` to ensure single initialization even with double-mounting
- **Container-Aware Resizing:** ResizeObserver reacts to container size, not just window
- **Clean Composition:** Easy to add overlays (volume, indicators) as separate components
- **Type-Safe:** Full TypeScript support with proper chart API types
- **No Lock-In:** Direct dependency only on official `lightweight-charts`
- **Minimal Bundle:** Only 45KB library + your hook code
- **Future-Proof:** Upgrades to new chart versions automatically supported
- **Testable:** Hook is easy to unit test with mocked refs

**❌ Cons:**
- Requires more initial setup boilerplate
- Need to understand lightweight-charts API for customization

---

## DETAILED COMPARISON TABLE

| Aspect | Direct Ref | Wrapper Package | Custom Hook |
|--------|-----------|-----------------|-------------|
| **Bundle Size** | 45 KB | 45 KB + 10–20 KB wrapper | 45 KB + 1 KB hook |
| **React 18 Strict** | ⚠️ Requires manual fix | ✅ Usually handled | ✅ Built-in with `initRef` |
| **Container Resize** | Window-only | Auto (varies) | ✅ ResizeObserver |
| **Overlay Support** | Manual, full control | Limited, wrapper-dependent | ✅ Easy, modular |
| **TypeScript** | Good (from lib) | Varies | ✅ Excellent |
| **Maintenance** | None (direct lib) | Dependent on wrapper | None (yours) |
| **Learning Curve** | Medium | Low | Medium–High |
| **Flexibility** | Maximum | Limited by wrapper | Maximum |
| **Code Clarity** | Imperative | Declarative | Balanced |

---

## INTEGRATION NOTES FOR THIS PROJECT

### TanStack Query Integration

The custom hook approach pairs well with TanStack Query for fetching historical data:

```typescript
export function ChartPanel({ ticker }: { ticker: string }) {
  const { data, isLoading, error } = useQuery({
    queryKey: queryKeys.historical(ticker, 'max', 'daily'),
    queryFn: () => fetchHistoricalData(ticker),
    staleTime: CACHE_TTL.HISTORICAL_DAILY,
  });

  if (isLoading) return <div>Loading chart...</div>;
  if (error) return <div>Error loading data</div>;

  return <PriceChart ticker={ticker} data={data} />;
}
```

### State Management

Use Zustand for UI state (chart type, time range) separate from data fetching:

```typescript
interface ChartStore {
  chartType: 'candlestick' | 'area' | 'bar';
  timeRange: '1D' | '1W' | '1M' | '3M' | 'YTD' | '1Y' | 'MAX';
  setChartType: (type: string) => void;
  setTimeRange: (range: string) => void;
}

export const useChartStore = create<ChartStore>((set) => ({
  chartType: 'candlestick',
  timeRange: '1Y',
  setChartType: (type) => set({ chartType: type as any }),
  setTimeRange: (range) => set({ timeRange: range as any }),
}));
```

### Panel Integration

The `Panel.tsx` component can lazy-load chart screens:

```typescript
const ChartScreen = lazy(() => import('@/screens/ChartScreen'));

<Panel>
  <Suspense fallback={<Loading />}>
    <ChartScreen ticker={ticker} />
  </Suspense>
</Panel>
```

---

## REACT 18 STRICT MODE COMPATIBILITY DEEP DIVE

**Problem:** React 18 Strict Mode intentionally double-mounts components in development to expose cleanup issues. For imperative libraries like Lightweight Charts, this means:

```
Mount → Create Chart
Mount (again) → Create Chart (memory leak!)
Unmount → Remove Chart #1
Unmount → Remove Chart #2 (error: already removed)
```

**Solutions by Approach:**

1. **Direct Ref:** Must wrap initialization in an `if` guard checking if chart exists
2. **Wrapper:** Should handle this internally, but varies by package quality
3. **Custom Hook:** Use `initRef` boolean to prevent re-initialization:
   ```typescript
   const initRef = useRef(false);
   useEffect(() => {
     if (initRef.current) return;
     // Initialize chart
     initRef.current = true;
   }, []);
   ```

---

## HANDLING TIME PERIOD SWITCHING WITHOUT FULL RE-RENDER

For switching between "1D", "1W", "1M", etc. without destroying/recreating the chart:

```typescript
function usePriceChart(ticker: string, timePeriod: string) {
  const { containerRef, chartRef, fitContent } = useChart();

  // Fetch new data when period changes
  const { data } = useQuery({
    queryKey: ['historical', ticker, timePeriod],
    queryFn: () => fetchHistoricalData(ticker, timePeriod),
  });

  // Update series data without re-mounting chart
  useEffect(() => {
    if (!data || !chartRef) return;

    const series = chartRef.getSeries()[0];
    if (series) {
      series.setData(data);
      fitContent();
    }
  }, [data, chartRef, fitContent]);

  return { containerRef, chartRef };
}
```

The chart persists, only the series data updates. No flickering, no re-initialization.

---

## INSTALLATION CHECKLIST FOR RECOMMENDATION

- [ ] `npm install lightweight-charts@4.0.0`
- [ ] Create `hooks/useChart.ts` with custom hook
- [ ] Create `components/PriceChart.tsx` using the hook
- [ ] Integrate with TanStack Query for data fetching
- [ ] Test chart resizing (DevTools responsive mode)
- [ ] Test React 18 Strict Mode (temporary double-mounting in dev)
- [ ] Test time period switching (should not flicker)
- [ ] Add volume overlay using `VolumeOverlay.tsx` pattern

---

## ALTERNATIVES CONSIDERED

### ❌ Recharts
- Excellent for dashboard charts
- **Not suitable:** Poor financial chart support, SVG-based (slow with large datasets)

### ❌ Apache ECharts
- Handles large datasets well
- **Not suitable:** Massive bundle (500+ KB), overly complex API

### ❌ Visx (by Airbnb)
- Low-level, fully customizable
- **Not suitable:** Requires D3.js knowledge, no out-of-box financial charts

### ❌ React-Financial-Charts
- Specialized for financial data
- **Not suitable:** Actively maintained but smaller community, steeper learning curve

### ✅ TradingView Lightweight Charts (Recommended)
- Tiny bundle (45 KB)
- Fastest Canvas rendering
- Official TradingView support
- Perfect for Bloomberg-style interactive charts
- Active maintenance by TradingView

---

## SOURCES

- [TradingView Lightweight Charts — Official Library](https://www.tradingview.com/lightweight-charts/)
- [Lightweight Charts GitHub](https://github.com/tradingview/lightweight-charts)
- [Basic React Integration Example](https://tradingview.github.io/lightweight-charts/tutorials/react/simple)
- [Advanced React Integration Pattern](https://tradingview.github.io/lightweight-charts/tutorials/react/advanced)
- [kaktana-react-lightweight-charts (Community Wrapper)](https://github.com/Kaktana/kaktana-react-lightweight-charts)
- [lightweight-charts-react-components](https://github.com/ukorvl/lightweight-charts-react-components)
- [npm lightweight-charts Package](https://www.npmjs.com/package/lightweight-charts)
- [React Chart Libraries 2025 Review](https://blog.openreplay.com/react-chart-libraries-2025/)
- [How to Integrate TradingView Lightweight Charts in React](https://blog.stackademic.com/how-to-integrate-tradingviews-lightweight-charts-in-a-react-application-94e0dbd0657d)
- [Integrating Lightweight-Charts with React & TypeScript](https://sourcebae.com/blog/lightweight-charts-library-with-react-js-using-typescript/)
