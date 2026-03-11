# Chart Library Selection for Bloomberg Terminal Web Clone

**Last Updated:** March 2026

---

## RECOMMENDATION

Use a **hybrid approach**:
- **Primary: D3.js** for custom payoff diagrams (OSA.tsx), yield curves (IYC.tsx), and dot plots (FEDS.tsx)
- **Secondary: lightweight-charts** for real-time equity curves (BTST.tsx) and technical analysis
- **Tertiary: Custom SVG** for volatility skew overlays (SKEW.tsx)

**Rationale:**
- D3 is already in your project (`d3@7.9.0`) and provides unmatched control for bespoke financial visualizations
- lightweight-charts (already added: `4.1.0`) excels at performance for candlestick/OHLC data and is used in GP.tsx
- GC.tsx proves D3 works well in your project architecture for complex financials
- Recharts, Visx, and Nivo are overkill for terminal-style charts and add unnecessary dependencies

---

## Existing Project State

Your `package.json` already includes:
```json
"d3": "^7.9.0",
"lightweight-charts": "^4.1.0",
"@visx/heatmap": "^3.5.0",
"@visx/responsive": "^3.10.0",
"@visx/scale": "^3.5.0",
"@visx/tooltip": "^3.3.0"
```

**Current implementations:**
- `functions/equity/GP.tsx` — Uses **lightweight-charts** for candlestick + volume histograms (GOLD STANDARD for price charts)
- `functions/fixed-income/GC.tsx` — Uses **D3.js** for yield curve line chart with gridlines and axis labels (GOLD STANDARD for custom financial charts)

These two implementations form your template patterns.

---

## Feature Requirement Matrix

| Feature | D3 | lightweight-charts | Visx | Recharts | Nivo |
|---------|----|--------------------|------|----------|------|
| Multi-series line overlay | ✅ | ✅ | ✅ | ✅ | ✅ |
| Interactive crosshair/tooltips | ✅ | ✅ | ✅ | ✅ | ✅ |
| Custom axis formatting | ✅ Expert | ✅ Limited | ✅ Good | ✅ Good | ✅ Good |
| Area fills (P&L regions) | ✅ Expert | ✅ Limited | ✅ Good | ✅ Good | ✅ Good |
| Scatter plots (dot plots) | ✅ | ❌ | ✅ | ✅ | ✅ |
| Dark theme styling | ✅ Manual | ✅ Native | ✅ Manual | ✅ CSS | ✅ Native |
| Consistency w/ project | ✅ Already used | ✅ Already used | ⚠️ Partial | ❌ New dep | ❌ New dep |
| Learning curve | 🔴 Steep | 🟢 Easy | 🟡 Medium | 🟢 Easy | 🟡 Medium |
| Performance (10k+ points) | 🟡 SVG limits | 🟢 WebGL | 🟡 SVG | 🟡 SVG | 🟠 Canvas/SVG |
| Bundle size | ~315KB | ~45KB | ~150KB | ~70KB | ~200KB |

---

## Screen-Specific Recommendations

### OSA.tsx (Option Payoff Diagrams)

**Use: D3.js custom SVG**

Option payoff diagrams require:
- Custom curves (call payoff, put payoff, strategy payoff)
- Area fills for profit/loss regions (green for profit, red for loss)
- Breakeven point annotations
- Multi-series overlays (multiple strikes/strategies)

**Implementation Pattern (follows GC.tsx):**

```tsx
'use client';
import { useRef, useEffect, useState } from 'react';
import * as d3 from 'd3';
import type { FunctionScreenProps } from '@/core/types';

interface PayoffPoint {
  stock: number;
  payoff: number;
}

function renderPayoffChart(
  container: HTMLDivElement,
  data: PayoffPoint[],
  profitColor: string = '#00CC00',
  lossColor: string = '#FF0000'
): void {
  d3.select(container).selectAll('*').remove();

  const width = container.clientWidth;
  const height = container.clientHeight;
  const margin = { top: 30, right: 50, bottom: 45, left: 55 };
  const innerWidth = width - margin.left - margin.right;
  const innerHeight = height - margin.top - margin.bottom;

  const svg = d3
    .select(container)
    .append('svg')
    .attr('width', width)
    .attr('height', height)
    .style('background', 'transparent');

  const g = svg
    .append('g')
    .attr('transform', `translate(${margin.left},${margin.top})`);

  // Scales
  const xMin = d3.min(data, d => d.stock) ?? 0;
  const xMax = d3.max(data, d => d.stock) ?? 100;
  const yMin = d3.min(data, d => d.payoff) ?? -10;
  const yMax = d3.max(data, d => d.payoff) ?? 10;

  const xScale = d3
    .scaleLinear()
    .domain([xMin - 5, xMax + 5])
    .range([0, innerWidth]);

  const yScale = d3
    .scaleLinear()
    .domain([yMin - 5, yMax + 5])
    .range([innerHeight, 0]);

  // Line generator
  const line = d3
    .line<PayoffPoint>()
    .x(d => xScale(d.stock))
    .y(d => yScale(d.payoff));

  // Area for profit (above zero)
  const profitArea = d3
    .area<PayoffPoint>()
    .x(d => xScale(d.stock))
    .y0(yScale(0))
    .y1(d => yScale(Math.max(0, d.payoff)));

  // Area for loss (below zero)
  const lossArea = d3
    .area<PayoffPoint>()
    .x(d => xScale(d.stock))
    .y0(yScale(0))
    .y1(d => yScale(Math.min(0, d.payoff)));

  // Render loss area (red)
  g.append('path')
    .datum(data)
    .attr('fill', `${lossColor}40`) // 40% opacity
    .attr('d', lossArea);

  // Render profit area (green)
  g.append('path')
    .datum(data)
    .attr('fill', `${profitColor}40`) // 40% opacity
    .attr('d', profitArea);

  // Render line
  g.append('path')
    .datum(data)
    .attr('fill', 'none')
    .attr('stroke', '#CCCCCC')
    .attr('stroke-width', 2)
    .attr('d', line);

  // Zero-line
  g.append('line')
    .attr('x1', 0)
    .attr('x2', innerWidth)
    .attr('y1', yScale(0))
    .attr('y2', yScale(0))
    .attr('stroke', '#555555')
    .attr('stroke-dasharray', '4,4')
    .attr('stroke-width', 1);

  // Axes (following GC.tsx pattern)
  const xAxis = d3.axisBottom(xScale).tickSize(0).tickPadding(10);
  const yAxis = d3
    .axisLeft(yScale)
    .tickSize(-innerWidth)
    .tickPadding(10)
    .tickFormat((d) => `${d3.format('.0f')(d as number)}`);

  g.append('g').attr('transform', `translate(0,${innerHeight})`).call(xAxis);
  g.append('g').call(yAxis);
}

export default function OSA({ panelId, ticker }: FunctionScreenProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [strikePrice, setStrikePrice] = useState(100);

  useEffect(() => {
    if (!containerRef.current) return;

    // Generate mock payoff data
    const data: PayoffPoint[] = [];
    for (let stock = strikePrice - 50; stock <= strikePrice + 50; stock += 0.5) {
      data.push({
        stock,
        payoff: Math.max(0, stock - strikePrice), // Call option payoff
      });
    }

    renderPayoffChart(containerRef.current, data);
  }, [strikePrice]);

  return (
    <div className="flex flex-col h-full bg-bb-bg" data-panel={panelId}>
      <div className="px-2 py-1 border-b border-bb-border shrink-0">
        <span className="text-bb-amber text-sm font-mono font-bold">OSA</span>
        <span className="text-bb-muted text-xs ml-2">Scenario Analysis</span>
      </div>
      <div className="px-2 py-2 border-b border-bb-border bg-bb-bg-alt shrink-0">
        <label className="text-bb-amber text-2xs uppercase">Strike</label>
        <input
          type="number"
          value={strikePrice}
          onChange={(e) => setStrikePrice(Number(e.target.value))}
          className="bg-bb-bg border border-bb-border text-bb-white text-2xs px-2 py-1 w-24 focus:outline-none focus:border-bb-amber"
        />
      </div>
      <div ref={containerRef} className="flex-1" />
    </div>
  );
}
```

---

### SKEW.tsx (Volatility Skew)

**Use: D3.js custom SVG with multi-line overlay**

Volatility skew shows IV across different strike prices. Pattern: multi-series line chart showing 25-delta call, ATM, 25-delta put.

```tsx
// Similar to GC.tsx but with 3 data series
// Each line represents volatility at different strikes
// X-axis: strike price (moneyness)
// Y-axis: implied volatility
// Use d3.line() for each series, stack them on same scales
```

---

### IYC.tsx (Interactive Yield Curve)

**Use: D3.js (Pattern: follow GC.tsx exactly)**

GC.tsx is your **gold standard reference**. It already implements:
- Multi-point yield curve (3M, 6M, 1Y, 2Y, 5Y, 10Y, 30Y)
- Interactive tooltips on hover
- Grid lines and proper axis formatting
- Dark theme support

IYC.tsx should add:
- Multiple curves overlay (e.g., today vs. 1M ago)
- Click to compare button
- Curve shape classification (normal/inverted/flat) like GC.tsx already does

**No code changes needed** — just add the overlay series and comparison logic to the existing GC.tsx pattern.

---

### BTST.tsx (Backtester Equity Curve)

**Use: lightweight-charts Line Series**

Backtester equity curves are time-series of cumulative returns. This is what lightweight-charts excels at:
- Simple line chart with time on X-axis
- Drawdown shading (use area fills)
- Performance metrics overlay
- Real-time update capability

**Implementation (follows GP.tsx pattern):**

```tsx
'use client';
import { useEffect, useRef } from 'react';
import {
  createChart,
  LineData,
  IChartApi,
  ColorType,
  CrosshairMode,
} from 'lightweight-charts';
import type { FunctionScreenProps } from '@/core/types';

export default function BTST({ panelId }: FunctionScreenProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const chart = createChart(container, {
      layout: {
        background: { type: ColorType.Solid, color: '#000000' },
        textColor: '#888888',
      },
      crosshair: { mode: CrosshairMode.Normal },
      width: container.clientWidth,
      height: container.clientHeight,
    });

    const lineSeries = chart.addLineSeries({
      color: '#00CC00',
      lineWidth: 2,
    });

    // Mock equity curve data
    const data: LineData[] = [];
    for (let i = 0; i < 252; i++) { // 1 year of trading days
      data.push({
        time: (1700000000 + i * 86400) as any,
        value: 100 * Math.exp(0.0005 * i + Math.random() * 0.01),
      });
    }

    lineSeries.setData(data);
    chart.timeScale().fitContent();
    chartRef.current = chart;

    return () => chart.remove();
  }, []);

  return (
    <div className="flex flex-col h-full bg-bb-bg" data-panel={panelId}>
      <div className="px-2 py-1 border-b border-bb-border shrink-0">
        <span className="text-bb-amber text-sm font-mono font-bold">BTST</span>
        <span className="text-bb-muted text-xs ml-2">Backtester</span>
      </div>
      <div ref={containerRef} className="flex-1" />
    </div>
  );
}
```

---

### FEDS.tsx (Fed Monitor Dot Plot)

**Use: D3.js custom SVG scatter plot**

FOMC dot plots show individual FOMC participant projections. Requirements:
- Scatter plot with jitter (avoid overlapping dots)
- X-axis: year (2025, 2026, 2027, long-run)
- Y-axis: fed funds rate (0-6%)
- Color coding: different colors for different participant groups
- Median/SEP line overlay

**Implementation (extends GC.tsx pattern):**

```tsx
// X-axis: ordinal scale for years, with point scale inside each year for jitter
// Y-axis: linear scale for rates
// Use d3.scalePoint() inside each x-band for dot positioning
// Reference: https://rubenhm.org/blog/2017/01/03/fomc-dotplot-with-d3-and-python/
```

---

## Installation Commands

### Already in Your Project ✅
```bash
npm list | grep -E "d3|lightweight-charts"
# d3@7.9.0
# lightweight-charts@4.1.0
```

### Already Installed (Partial visx) ✅
```bash
npm list | grep -E "@visx"
# @visx/heatmap@3.5.0
# @visx/responsive@3.10.0
# @visx/scale@3.5.0
# @visx/tooltip@3.3.0
```

### Do NOT Add (Not Needed)
- ❌ recharts — adds 70KB, lower control
- ❌ nivo — adds 200KB, overkill for terminal style
- ❌ Full visx suite — project already imports selectively

---

## Pattern Summary: How to Implement Each Screen

### Template 1: D3 Custom SVG (OSA, SKEW, IYC, FEDS)

```tsx
'use client';
import { useRef, useEffect } from 'react';
import * as d3 from 'd3';
import type { FunctionScreenProps } from '@/core/types';

// Step 1: Define data types
interface DataPoint {
  x: number;
  y: number;
}

// Step 2: Rendering function (pure function, reusable)
function renderChart(container: HTMLDivElement, data: DataPoint[]): void {
  d3.select(container).selectAll('*').remove();

  const width = container.clientWidth;
  const height = container.clientHeight;
  const margin = { top: 30, right: 50, bottom: 45, left: 55 };

  const svg = d3.select(container).append('svg')
    .attr('width', width)
    .attr('height', height);

  const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

  // scales, axes, lines...
}

// Step 3: Component with useRef + useEffect (matches GC.tsx)
export default function SCREEN({ panelId }: FunctionScreenProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current) return;
    renderChart(containerRef.current, mockData);
  }, []);

  return (
    <div className="flex flex-col h-full bg-bb-bg" data-panel={panelId}>
      <div className="px-2 py-1 border-b border-bb-border">
        <span className="text-bb-amber text-sm font-mono font-bold">CODE</span>
      </div>
      <div ref={containerRef} className="flex-1" />
    </div>
  );
}
```

### Template 2: lightweight-charts (BTST)

```tsx
'use client';
import { useEffect, useRef } from 'react';
import { createChart, ColorType, LineData } from 'lightweight-charts';
import type { FunctionScreenProps } from '@/core/types';

export default function BTST({ panelId }: FunctionScreenProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<any>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const chart = createChart(container, {
      layout: {
        background: { type: ColorType.Solid, color: '#000000' },
        textColor: '#888888',
      },
      width: container.clientWidth,
      height: container.clientHeight,
    });

    const series = chart.addLineSeries({ color: '#00CC00' });
    series.setData(mockData);
    chartRef.current = chart;

    return () => chart.remove();
  }, []);

  return (
    <div className="flex flex-col h-full bg-bb-bg" data-panel={panelId}>
      <div className="px-2 py-1 border-b border-bb-border">
        <span className="text-bb-amber text-sm font-mono font-bold">BTST</span>
      </div>
      <div ref={containerRef} className="flex-1" />
    </div>
  );
}
```

---

## Dark Theme Implementation

### D3 Charts (OSA, SKEW, IYC, FEDS)
Set colors manually in SVG attributes:
```tsx
// Backgrounds
svg.style('background', 'transparent'); // Inherit from div

// Text
.attr('fill', '#888888'); // bb-muted

// Lines
.attr('stroke', '#CCCCCC'); // bb-white
.attr('stroke', '#555555'); // bb-muted-2

// Areas
.attr('fill', '#00CC0040'); // bb-green with opacity
```

Reference: GC.tsx uses `#333333`, `#555555`, `#888888` — follow this palette.

### lightweight-charts (BTST)
Built-in dark theme support:
```tsx
const chart = createChart(container, {
  layout: {
    background: { type: ColorType.Solid, color: '#000000' },
    textColor: '#888888',
  },
});

// Series colors
series.applyOptions({
  color: '#00CC00',   // bb-green
  lineColor: '#FF0000', // bb-red
});
```

---

## Alternatives Considered

### Why NOT Recharts?
- ❌ Adds 70KB dependency (D3 better control)
- ❌ Poor support for scatter plots with jitter (FEDS.tsx needs this)
- ❌ Area fills less customizable than D3
- ❌ No advantage over existing D3 + lightweight-charts

### Why NOT Nivo?
- ❌ Adds 200KB+ (3x heavier than lightweight-charts)
- ❌ Pre-styled charts don't match Bloomberg terminal aesthetic
- ❌ Overkill for terminal-style displays
- ❌ Already have GC.tsx (D3) and GP.tsx (lightweight-charts) that work

### Why NOT Full Visx Suite?
- ❌ You already imported 4 visx packages; full suite adds complexity
- ❌ Visx is "low-level D3 primitives in React" — just use D3 directly for simplicity
- ❌ Learning curve steeper than D3 for your team
- ✅ Current selective visx use (scale, tooltip, heatmap) is appropriate

---

## Implementation Priority

1. **OSA.tsx** — Start here, copy GC.tsx pattern, add area fills
2. **BTST.tsx** — Copy GP.tsx pattern, simplify to line-only
3. **IYC.tsx** — Add multi-curve overlay to GC.tsx logic
4. **FEDS.tsx** — Research FOMC dot plot positioning (most complex D3 work)
5. **SKEW.tsx** — Copy IYC.tsx pattern, adjust axis ranges

---

## References

- [D3.js Official](https://d3js.org/)
- [lightweight-charts Documentation](https://www.tradingview.com/lightweight-charts/)
- [D3 Graph Gallery](https://d3-graph-gallery.com/)
- [FOMC Dot Plot with D3](https://rubenhm.org/blog/2017/01/03/fomc-dotplot-with-d3-and-python/)
- [React Chart Libraries Comparison (2025)](https://blog.logrocket.com/best-react-chart-libraries-2025/)
- [D3 Financial Analytics](https://moldstud.com/articles/p-d3js-in-financial-analytics-real-world-examples-and-best-practices-for-data-visualization)
- [Lightweight Charts vs D3 Comparison](https://stackshare.io/stackups/d3-vs-lightweight-charts)
- [Visx Documentation](https://airbnb.io/visx/docs)
- [Nivo Official](https://nivo.rocks/)
