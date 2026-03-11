# D3.js + React Integration Strategy for Financial Charts

**Research Date**: March 2026
**Target Use Case**: Yield curve (YAS) chart, bond analytics, and financial time-series visualization

---

## RECOMMENDATION

**Use Approach #2 (React-Controlled SVG with D3 Scales/Math) with Visx for Grid/Axis Components**

- **Primary**: React renders all SVG elements from state; D3 used **only** for:
  - Scale calculations (`scaleLinear`, `scaleTime`, `scaleLog`)
  - Axis generators (`axisBottom`, `axisLeft`)
  - Path generators (`line`, `area`, `stack`)
  - Layout calculations (tree, pack, cluster)

- **Secondary**: Use Visx (`@visx/*`) components for reusable axis/grid/tooltip primitives that handle the D3 scaling math internally

- **Why This Approach**:
  1. ✅ Best re-render performance: React owns the DOM, no ref-based manipulation conflicts
  2. ✅ Full animation support: Use React Spring or CSS transitions on React-managed SVG attributes
  3. ✅ Tooltip interactivity: Simple event handlers on React elements
  4. ✅ Lowest code complexity: No useRef/useEffect DOM juggling
  5. ✅ Smooth React Suspense/concurrent features compatibility
  6. ✅ Already have D3 as dependency; Visx adds only ~15KB gzipped

---

## Comparison of All 4 Approaches

### **Approach 1: D3 Direct DOM Manipulation (useRef)**

```typescript
// D3 owns the SVG, React hands it off
useEffect(() => {
  const svg = d3.select(containerRef.current);
  svg.selectAll('*').remove();
  // D3 rebuilds entire DOM on every render
  const chart = svg.selectAll('rect').data(data);
  chart.enter().append('rect')...
}, [data]);

return <div ref={containerRef} />;
```

**Pros:**
- Leverages D3's built-in animations (d3.transition)
- Full D3 ecosystem available
- Works with complex D3 interactions

**Cons:**
- ❌ D3 controls DOM; React can't optimize updates (expensive re-renders)
- ❌ Animation interrupts cause flashing or invalid states
- ❌ Tooltips require manual event delegation
- ❌ Removes entire chart and rebuilds on data change (not performant)
- ❌ Conflicts with React Suspense/Concurrent Features
- ❌ Code is imperative and harder to reason about

**Performance Impact**: High cost per data update (full DOM rebuild)

---

### **Approach 2: React-Controlled SVG with D3 Scales/Math** ⭐ RECOMMENDED

```typescript
// React owns SVG; D3 provides scales + generators
import { scaleLinear, scaleTime, line } from 'd3';

function YieldCurve({ data, width, height }: Props) {
  // D3 scales
  const xScale = scaleLinear()
    .domain([0, Math.max(...data.map(d => d.maturity))])
    .range([margin.left, width - margin.right]);

  const yScale = scaleLinear()
    .domain([0, 5])
    .range([height - margin.bottom, margin.top]);

  // D3 line generator (returns SVG path string)
  const lineGenerator = line<DataPoint>()
    .x(d => xScale(d.maturity))
    .y(d => yScale(d.yield));

  const pathD = lineGenerator(data);

  return (
    <svg width={width} height={height}>
      <path d={pathD} stroke="green" fill="none" />
      {/* Axes rendered as React elements */}
      <Axis scale={xScale} type="bottom" />
      <Axis scale={yScale} type="left" />
    </svg>
  );
}
```

**Pros:**
- ✅ React controls all DOM updates (optimal performance)
- ✅ State-driven animations via React Spring or CSS Transitions
- ✅ Simple event listeners for tooltips/interactions
- ✅ No ref-juggling, straightforward component logic
- ✅ Zero animation interruption issues
- ✅ Supports React Suspense, Concurrent Features, Server Components
- ✅ Minimal bundle impact (just d3-scale, d3-shape modules ~30KB gzipped)

**Cons:**
- Manual axis rendering (but Visx solves this)
- D3 transitions not directly available (use React Spring instead)

**Performance Impact**: Optimal (only render affected elements)

**Bundle Size**: ~30KB (d3-scale, d3-shape, d3-time)

---

### **Approach 3: Hybrid (React renders outer structure, D3 binds data)**

```typescript
useEffect(() => {
  // React renders <g> structure, D3 appends child elements
  const svg = d3.select(svgRef.current);
  const chart = svg.select('.chart-area');

  const bars = chart.selectAll('rect').data(data);
  bars.enter().append('rect')
    .merge(bars)
    .attr('x', d => xScale(d.category))
    .attr('y', d => yScale(d.value))
    .transition().duration(500)
    .attr('height', d => yScale(d.value));

  bars.exit().remove();
}, [data]);

return (
  <svg ref={svgRef}>
    <g className="chart-area" />
  </svg>
);
```

**Pros:**
- Uses D3 transitions natively
- Better than full DOM takeover

**Cons:**
- ❌ Still causes React reconciliation issues
- ❌ Tooltip interactivity requires manual DOM event delegation
- ❌ D3 transition interruptions cause UI flashing on rapid updates
- ❌ Harder to debug (DOM managed by both React and D3)
- ❌ Less performant than Approach #2

**Performance Impact**: Moderate (DOM conflicts between React/D3)

---

### **Approach 4: Visx (D3 Primitives as React Components)**

```typescript
import { LineSeries, XYChart } from '@visx/xychart';
import { ScaleSVG } from '@visx/responsive';

function YieldCurve({ data }: Props) {
  return (
    <ScaleSVG width={800} height={400}>
      <XYChart
        xScale={{ type: 'linear', domain: [0, 30] }}
        yScale={{ type: 'linear', domain: [0, 5] }}
      >
        <LineSeries dataKey="yield" data={data} />
      </XYChart>
    </ScaleSVG>
  );
}
```

**Pros:**
- ✅ D3 scales wrapped in React components
- ✅ Good animation support via Visx transitions
- ✅ Pre-built axes, grids, tooltips
- ✅ Minimal bundle (~15KB gzipped, tree-shakable)
- ✅ Good for quick dashboards

**Cons:**
- Less customization than raw D3 (though still more than Recharts)
- Requires learning Visx API
- Still adds another library (but very small)

**Performance Impact**: Good (React-optimized, but wrapper overhead)

**Bundle Size**: ~15KB (visx is modular)

---

## Decision Matrix

| Factor | Approach 1 | Approach 2 ⭐ | Approach 3 | Approach 4 |
|--------|-----------|-----------|-----------|-----------|
| **Re-render Performance** | ❌ Poor | ✅ Excellent | ⚠️ Fair | ✅ Good |
| **Animation Support** | ✅ Native D3 | ✅ React Spring | ✅ D3 transitions | ✅ Visx built-in |
| **Tooltip Interactivity** | ⚠️ Manual | ✅ Simple | ⚠️ Manual | ✅ Built-in |
| **Code Complexity** | ❌ High | ✅ Low | ⚠️ Medium | ⚠️ Medium |
| **Conflicts/Race Conditions** | ❌ Many | ✅ None | ⚠️ Some | ✅ None |
| **Bundle Size** | ⚠️ ~50KB | ✅ ~30KB | ~50KB | ✅ ~15KB |
| **Learning Curve** | ❌ High | ✅ Low | ⚠️ Medium | ⚠️ Medium |
| **React Suspense Compatible** | ❌ No | ✅ Yes | ❌ No | ✅ Yes |

---

## Installation & Setup

### **Step 1: Core D3 Modules**

Already included in `package.json`:

```bash
npm list d3-scale d3-shape d3-time
# Should show: d3-scale@4.x, d3-shape@3.x, d3-time@3.x
```

If missing:
```bash
npm install d3-scale@4 d3-shape@3 d3-time@3 d3-array@3
```

### **Step 2: (Optional) Add Visx for Reusable Components**

For axis, grid, tooltip primitives:

```bash
npm install @visx/axis@0.19.0 @visx/grid@0.19.0 @visx/tooltip@0.19.0 @visx/scale@0.19.0
```

(Total size impact: ~15KB gzipped, all tree-shakable)

### **Step 3: (Recommended) Add React Spring for Animations**

For smooth value transitions:

```bash
npm install react-spring@9.7.3
```

---

## Usage Examples

### **Example 1: Simple Yield Curve (Approach #2)**

```typescript
// market-data/components/YieldCurve.tsx
'use client';

import { useMemo } from 'react';
import { scaleLinear, scaleTime, line } from 'd3';
import { AxisBottom, AxisLeft } from '@visx/axis';
import type { DataPoint } from '@/shared/types';

interface YieldCurveProps {
  data: DataPoint[];
  width: number;
  height: number;
}

export function YieldCurve({ data, width, height }: YieldCurveProps) {
  const margin = { top: 20, right: 20, bottom: 30, left: 60 };
  const innerWidth = width - margin.left - margin.right;
  const innerHeight = height - margin.top - margin.bottom;

  // D3 scales: map data domain to pixel range
  const xScale = useMemo(
    () =>
      scaleLinear<number>()
        .domain([0, 30]) // 30-year maturity max
        .range([0, innerWidth])
        .nice(),
    [innerWidth]
  );

  const yScale = useMemo(
    () =>
      scaleLinear<number>()
        .domain([0, 5]) // 0-5% yield range
        .range([innerHeight, 0])
        .nice(),
    [innerHeight]
  );

  // D3 line generator: returns SVG path string
  const pathGenerator = useMemo(
    () =>
      line<DataPoint>()
        .x((d) => xScale(d.maturity))
        .y((d) => yScale(d.yield)),
    [xScale, yScale]
  );

  const pathD = useMemo(() => pathGenerator(data) || '', [pathGenerator, data]);

  return (
    <svg width={width} height={height} className="border border-bb-border">
      <g transform={`translate(${margin.left},${margin.top})`}>
        {/* Axes using Visx (or render manually with React) */}
        <AxisBottom
          scale={xScale}
          top={innerHeight}
          label="Maturity (Years)"
          stroke="currentColor"
          tickLabelProps={() => ({ fontSize: 12, textAnchor: 'middle' })}
        />
        <AxisLeft
          scale={yScale}
          label="Yield (%)"
          stroke="currentColor"
          tickLabelProps={() => ({ fontSize: 12, textAnchor: 'end' })}
        />

        {/* Yield curve line */}
        <path
          d={pathD}
          stroke="currentColor"
          strokeWidth={2}
          fill="none"
          className="text-bb-green"
        />

        {/* Optional: data points */}
        {data.map((d, i) => (
          <circle
            key={i}
            cx={xScale(d.maturity)}
            cy={yScale(d.yield)}
            r={3}
            fill="currentColor"
            className="text-bb-amber"
          />
        ))}
      </g>
    </svg>
  );
}
```

### **Example 2: With React Spring Animation**

```typescript
// market-data/components/AnimatedYieldCurve.tsx
import { useSpring, animated } from 'react-spring';
import { scaleLinear, line } from 'd3';

export function AnimatedYieldCurve({ data, width, height }: YieldCurveProps) {
  const xScale = scaleLinear().domain([0, 30]).range([0, width - 80]);
  const yScale = scaleLinear().domain([0, 5]).range([height - 40, 0]);

  const pathGenerator = line<DataPoint>()
    .x((d) => xScale(d.maturity))
    .y((d) => yScale(d.yield));

  const pathD = pathGenerator(data) || '';

  // Animate stroke-dasharray for "drawing" effect
  const spring = useSpring({
    strokeDashoffset: 0,
    from: { strokeDashoffset: 1000 },
    config: { duration: 1500 },
  });

  return (
    <svg width={width} height={height}>
      <g transform="translate(40, 20)">
        <animated.path
          d={pathD}
          stroke="currentColor"
          strokeWidth={2}
          fill="none"
          strokeDasharray={1000}
          strokeDashoffset={spring.strokeDashoffset}
        />
      </g>
    </svg>
  );
}
```

### **Example 3: Interactive Chart with Tooltip (Approach #2)**

```typescript
// market-data/components/InteractiveYieldCurve.tsx
import { useState, useRef } from 'react';
import { scaleLinear, line, bisector } from 'd3';
import { useTooltip } from '@visx/tooltip';

export function InteractiveYieldCurve({ data, width, height }: YieldCurveProps) {
  const { tooltipData, tooltipLeft, tooltipTop, showTooltip, hideTooltip } =
    useTooltip<DataPoint>();

  const svgRef = useRef<SVGSVGElement>(null);
  const xScale = scaleLinear().domain([0, 30]).range([40, width - 20]);
  const yScale = scaleLinear().domain([0, 5]).range([height - 40, 20]);

  const pathGenerator = line<DataPoint>()
    .x((d) => xScale(d.maturity))
    .y((d) => yScale(d.yield));

  // Find nearest data point on mouse move
  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;

    const xValue = xScale.invert(x);
    const bisect = bisector((d: DataPoint) => d.maturity).left;
    const index = bisect(data, xValue);
    const d = data[index] || data[data.length - 1];

    showTooltip({
      tooltipData: d,
      tooltipLeft: xScale(d.maturity),
      tooltipTop: yScale(d.yield),
    });
  };

  return (
    <div>
      <svg
        ref={svgRef}
        width={width}
        height={height}
        onMouseMove={handleMouseMove}
        onMouseLeave={hideTooltip}
        style={{ border: '1px solid currentColor' }}
      >
        <path
          d={pathGenerator(data) || ''}
          stroke="currentColor"
          strokeWidth={2}
          fill="none"
        />
      </svg>

      {tooltipData && (
        <div
          style={{
            position: 'absolute',
            left: tooltipLeft,
            top: tooltipTop,
            background: '#000',
            color: '#0f0',
            padding: '8px',
            borderRadius: '4px',
            fontSize: '12px',
          }}
        >
          <div>{tooltipData.maturity}Y</div>
          <div>{tooltipData.yield.toFixed(2)}%</div>
        </div>
      )}
    </div>
  );
}
```

---

## Integration with This Project

### **Where to Place D3 Code**

```
market-data/
├── hooks/
│   ├── useYieldCurve.ts          # useQuery + D3 scale logic
│   └── useBondChart.ts           # Other D3-based queries
├── components/
│   ├── YieldCurve.tsx            # React SVG + D3 scales
│   ├── BondPricingChart.tsx
│   └── HistoricalSpread.tsx
└── utils/
    └── d3-scales.ts              # Reusable scale factories
```

### **Custom Hook Pattern**

```typescript
// market-data/hooks/useYieldCurve.ts
import { useMemo } from 'react';
import { scaleLinear, line } from 'd3';
import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '@/shared/queryKeys';
import { CACHE_TTL } from '@/shared/constants';
import type { YieldData } from '@/shared/types';

export function useYieldCurve() {
  const { data, isLoading, error } = useQuery({
    queryKey: queryKeys.yieldCurve(),
    queryFn: () => fetchYieldCurve(),
    staleTime: CACHE_TTL.BOND_DATA, // 15 minutes
  });

  const scales = useMemo(() => {
    if (!data) return null;

    return {
      xScale: scaleLinear<number>()
        .domain([0, 30])
        .range([0, 700]),
      yScale: scaleLinear<number>()
        .domain([0, 5])
        .range([400, 0]),
      lineGenerator: line<YieldData>()
        .x((d) => xScale(d.maturity))
        .y((d) => yScale(d.yield)),
    };
  }, [data]);

  return { data, scales, isLoading, error };
}
```

### **Configuration in `shared/constants.ts`**

Already defined:
```typescript
export const CACHE_TTL = {
  BOND_DATA: 900_000, // 15 minutes
  // ... other TTLs
};
```

---

## Animation Strategy

### **For Data Transitions: Use React Spring**

```typescript
import { useSpring, animated } from 'react-spring';

export function AnimatedValue({ value }: { value: number }) {
  const spring = useSpring({ value, config: { tension: 280, friction: 60 } });

  return (
    <animated.text>
      {spring.value.to((v) => v.toFixed(2))}%
    </animated.text>
  );
}
```

### **For Chart Redraws: Let React Handle It**

```typescript
// Data changes → React re-renders SVG with new pathD → no manual animation needed
// CSS Transitions for opacity/color changes
<path
  d={pathD}
  style={{ transition: 'stroke 300ms ease-in-out' }}
  stroke={isAlert ? '#FF0000' : '#00FF00'}
/>
```

### **For Hover Effects: Use Visx Tooltip**

```typescript
import { useTooltip } from '@visx/tooltip';
// See Example 3 above
```

---

## Performance Best Practices

### **1. Memoize D3 Scales**

```typescript
const xScale = useMemo(() => scaleLinear()..., [width, data]);
```

### **2. Memoize Path Generators**

```typescript
const lineGen = useMemo(
  () => line<DataPoint>().x(d => xScale(d.x)).y(d => yScale(d.y)),
  [xScale, yScale]
);
```

### **3. Virtualize Large Datasets**

For >5000 points, render only visible data:

```typescript
const visibleData = useMemo(
  () => data.filter(d => d.x >= xDomain[0] && d.x <= xDomain[1]),
  [data, xDomain]
);
```

### **4. Use `key` Props Correctly**

```typescript
{data.map((d, i) => (
  <circle key={d.id || i} cx={xScale(d.x)} cy={yScale(d.y)} />
))}
```

---

## Alternatives Considered

| Library | Pros | Cons | Why Not |
|---------|------|------|---------|
| **Recharts** | Drop-in components, animations | Less customization, heavier bundle | Need fine-grained control for yield curves |
| **Nivo** | Beautiful defaults, animations | Opinionated, large bundle (>150KB) | Overkill for financial charts |
| **Plotly.js** | WebGL support for large datasets | Heavy bundle, not React-optimized | Build size concerns |
| **Apache ECharts** | Excellent performance | DOM conflicts with React, steep API | D3 approach is lighter |
| **Three.js + react-three-fiber** | 3D surface meshes (GV chart) | Complex, wrong tool for 2D curves | Consider only for GV (volatility surface) |
| **Lightweight Charts (TradingView)** | Optimized for candlestick/trading | Not React-optimized, iframe isolation | Good for specific trading charts, not general dashboard |

---

## Migration Path from Existing Code

If you have existing Recharts or Chart.js code:

```typescript
// OLD: Recharts (drop-in component)
<LineChart data={data}>
  <CartesianGrid />
  <XAxis dataKey="maturity" />
  <YAxis />
  <Line type="monotone" dataKey="yield" stroke="#0f0" />
</LineChart>

// NEW: React + D3 (more control, same data)
<YieldCurve data={data} width={800} height={400} />
```

---

## Testing D3 Visualizations

```typescript
// __tests__/YieldCurve.test.tsx
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { YieldCurve } from '@/market-data/components/YieldCurve';

test('renders yield curve line', () => {
  const data = [
    { maturity: 2, yield: 4.5 },
    { maturity: 10, yield: 4.0 },
  ];

  const { container } = render(
    <YieldCurve data={data} width={800} height={400} />
  );

  const path = container.querySelector('path');
  expect(path).toBeInTheDocument();
  expect(path?.getAttribute('stroke')).toBe('currentColor');
});

test('updates on data change', () => {
  const { rerender, container } = render(
    <YieldCurve data={initialData} width={800} height={400} />
  );

  rerender(<YieldCurve data={updatedData} width={800} height={400} />);

  const path = container.querySelector('path');
  expect(path?.getAttribute('d')).not.toBe(oldPathD);
});
```

---

## Resources & Learning

- [D3 Scale Documentation](https://d3js.org/d3-scale)
- [D3 Shape (line, area, stack) Docs](https://d3js.org/d3-shape)
- [Visx Documentation](https://visx-demo.vercel.app/)
- [React for Data Visualization Workshop by Swizec](https://reactd3workshop.com/)
- [Building Animated Components with React and D3](https://www.sitepoint.com/how-react-makes-your-d3-better/)

---

## Summary

**Use Approach #2 (React-Controlled SVG + D3 for math/scales)**:
- Best performance ✅
- Simplest code ✅
- Full animation support ✅
- Already have dependencies ✅
- Add Visx only if you need pre-built axes/tooltips (~15KB)

This strategy avoids the performance pitfalls of D3 direct DOM manipulation while maintaining all the mathematical power and customization D3 offers for financial visualization.

