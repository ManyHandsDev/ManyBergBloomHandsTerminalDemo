# Chart Implementation Quick Reference

Use this guide for copy-paste patterns when implementing OSA, SKEW, IYC, BTST, FEDS screens.

---

## D3 Multi-Series Line Chart (IYC.tsx, SKEW.tsx)

**Copy from:** `functions/fixed-income/GC.tsx`

```tsx
'use client';
import { useRef, useEffect, useState } from 'react';
import * as d3 from 'd3';
import type { FunctionScreenProps } from '@/core/types';

interface SeriesData {
  name: string;
  color: string;
  data: Array<{ x: string; y: number }>;
}

function renderMultiSeriesChart(
  container: HTMLDivElement,
  series: SeriesData[],
  width: number
): void {
  d3.select(container).selectAll('*').remove();

  const height = Math.min(400, Math.max(280, width * 0.5));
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

  // Flatten all data points
  const allData = series.flatMap(s => s.data);

  // X-scale (categorical)
  const xScale = d3
    .scalePoint<string>()
    .domain(allData.map(d => d.x))
    .range([0, innerWidth])
    .padding(0.3);

  // Y-scale (numeric)
  const yMin = d3.min(allData, d => d.y) ?? 0;
  const yMax = d3.max(allData, d => d.y) ?? 5;
  const yPad = (yMax - yMin) * 0.15 || 0.5;

  const yScale = d3
    .scaleLinear()
    .domain([Math.max(0, yMin - yPad), yMax + yPad])
    .range([innerHeight, 0])
    .nice();

  // Grid lines
  g.append('g')
    .attr('class', 'grid')
    .call(
      d3
        .axisLeft(yScale)
        .tickSize(-innerWidth)
        .tickFormat(() => '')
    )
    .style('stroke', '#333333')
    .style('opacity', 0.3);

  // Line generator
  const line = d3
    .line<{ x: string; y: number }>()
    .x(d => xScale(d.x)!)
    .y(d => yScale(d.y));

  // Draw each series
  for (const s of series) {
    g.append('path')
      .datum(s.data)
      .attr('fill', 'none')
      .attr('stroke', s.color)
      .attr('stroke-width', 2)
      .attr('d', line);

    // Data points
    g.selectAll(`.series-${s.name}`)
      .data(s.data)
      .enter()
      .append('circle')
      .attr('class', `series-${s.name}`)
      .attr('cx', d => xScale(d.x)!)
      .attr('cy', d => yScale(d.y))
      .attr('r', 3)
      .attr('fill', s.color)
      .style('opacity', 0.8);
  }

  // X-axis
  g.append('g')
    .attr('transform', `translate(0,${innerHeight})`)
    .call(d3.axisBottom(xScale).tickSize(0).tickPadding(10))
    .style('color', '#888888');

  // Y-axis
  g.append('g')
    .call(
      d3
        .axisLeft(yScale)
        .tickSize(-innerWidth)
        .tickPadding(10)
        .tickFormat(d => `${d3.format('.2f')(d as number)}%`)
    )
    .style('color', '#888888');
}

export default function CHART({ panelId }: FunctionScreenProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(800);

  useEffect(() => {
    const handleResize = () => {
      if (containerRef.current) {
        setWidth(containerRef.current.clientWidth);
      }
    };

    window.addEventListener('resize', handleResize);
    handleResize();
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    if (!containerRef.current || width === 0) return;

    const mockSeries: SeriesData[] = [
      {
        name: 'Series A',
        color: '#00CC00',
        data: [
          { x: '3M', y: 5.5 },
          { x: '6M', y: 5.3 },
          { x: '1Y', y: 5.1 },
          { x: '2Y', y: 4.9 },
          { x: '5Y', y: 4.5 },
          { x: '10Y', y: 4.2 },
          { x: '30Y', y: 4.0 },
        ],
      },
      {
        name: 'Series B',
        color: '#FF6600',
        data: [
          { x: '3M', y: 5.2 },
          { x: '6M', y: 5.0 },
          { x: '1Y', y: 4.8 },
          { x: '2Y', y: 4.6 },
          { x: '5Y', y: 4.2 },
          { x: '10Y', y: 3.9 },
          { x: '30Y', y: 3.7 },
        ],
      },
    ];

    renderMultiSeriesChart(containerRef.current, mockSeries, width);
  }, [width]);

  return (
    <div className="flex flex-col h-full bg-bb-bg" data-panel={panelId}>
      <div className="px-2 py-1 border-b border-bb-border shrink-0">
        <span className="text-bb-amber text-sm font-mono font-bold">SCREEN</span>
        <span className="text-bb-muted text-xs ml-2">Description</span>
      </div>
      <div ref={containerRef} className="flex-1" />
    </div>
  );
}
```

---

## D3 Area Chart with P&L Shading (OSA.tsx)

**Based on:** D3 area patterns from GC.tsx

```tsx
// Add this to your renderChart function:

// Profit area (above zero)
const profitArea = d3
  .area<DataPoint>()
  .x(d => xScale(d.x))
  .y0(yScale(0))
  .y1(d => yScale(Math.max(0, d.y)));

// Loss area (below zero)
const lossArea = d3
  .area<DataPoint>()
  .x(d => xScale(d.x))
  .y0(yScale(0))
  .y1(d => yScale(Math.min(0, d.y)));

// Draw loss region (red, semi-transparent)
g.append('path')
  .datum(data)
  .attr('fill', '#FF000040') // bb-red 25% opacity
  .attr('d', lossArea);

// Draw profit region (green, semi-transparent)
g.append('path')
  .datum(data)
  .attr('fill', '#00CC0040') // bb-green 25% opacity
  .attr('d', profitArea);

// Draw payoff line on top
g.append('path')
  .datum(data)
  .attr('fill', 'none')
  .attr('stroke', '#CCCCCC')
  .attr('stroke-width', 2)
  .attr('d', line);

// Zero-line for reference
g.append('line')
  .attr('x1', 0)
  .attr('x2', innerWidth)
  .attr('y1', yScale(0))
  .attr('y2', yScale(0))
  .attr('stroke', '#555555')
  .attr('stroke-dasharray', '4,4')
  .attr('stroke-width', 1);
```

---

## D3 Scatter Plot with Jitter (FEDS.tsx)

```tsx
// For FOMC dot plot positioning
interface DotPlotPoint {
  year: string;
  rate: number;
  participant: string;
  group: 'hawk' | 'dove' | 'neutral';
}

function renderDotPlot(
  container: HTMLDivElement,
  data: DotPlotPoint[]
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
    .attr('height', height);

  const g = svg
    .append('g')
    .attr('transform', `translate(${margin.left},${margin.top})`);

  // X-scale: ordinal for years
  const years = Array.from(new Set(data.map(d => d.year)));
  const xScale = d3
    .scaleBand()
    .domain(years)
    .range([0, innerWidth])
    .padding(0.3);

  // Y-scale: numeric for fed rate
  const yScale = d3
    .scaleLinear()
    .domain([0, 6])
    .range([innerHeight, 0])
    .nice();

  // Color scale
  const colorScale = d3
    .scaleOrdinal<string, string>()
    .domain(['hawk', 'dove', 'neutral'])
    .range(['#FF4444', '#4444FF', '#CCCC44']);

  // For each year, create a point scale to position dots
  const pointScales = new Map<string, any>();
  for (const year of years) {
    const yearData = data.filter(d => d.year === year);
    const pointScale = d3
      .scalePoint<string>()
      .domain(yearData.map(d => d.participant))
      .range([
        (xScale(year)!),
        (xScale(year)! + xScale.bandwidth()),
      ])
      .padding(0.5);

    pointScales.set(year, pointScale);
  }

  // Draw dots
  g.selectAll('.dot')
    .data(data)
    .enter()
    .append('circle')
    .attr('class', 'dot')
    .attr('cx', d => {
      const pScale = pointScales.get(d.year);
      return pScale(d.participant);
    })
    .attr('cy', d => yScale(d.rate))
    .attr('r', 4)
    .attr('fill', d => colorScale(d.group))
    .style('opacity', 0.8)
    .on('mouseover', function() {
      d3.select(this).style('opacity', 1).attr('r', 5);
    })
    .on('mouseout', function() {
      d3.select(this).style('opacity', 0.8).attr('r', 4);
    });

  // Median line (if needed)
  const medians = years.map(year => {
    const yearData = data.filter(d => d.year === year);
    const rates = yearData.map(d => d.rate).sort((a, b) => a - b);
    const med = rates[Math.floor(rates.length / 2)];
    return { year, medianRate: med };
  });

  const medianLine = d3
    .line<{ year: string; medianRate: number }>()
    .x(d => xScale(d.year)! + xScale.bandwidth() / 2)
    .y(d => yScale(d.medianRate));

  g.append('path')
    .datum(medians)
    .attr('fill', 'none')
    .attr('stroke', '#999999')
    .attr('stroke-width', 2)
    .attr('stroke-dasharray', '4,4')
    .attr('d', medianLine);

  // Axes
  g.append('g')
    .attr('transform', `translate(0,${innerHeight})`)
    .call(d3.axisBottom(xScale).tickSize(0).tickPadding(10))
    .style('color', '#888888');

  g.append('g')
    .call(
      d3
        .axisLeft(yScale)
        .tickSize(-innerWidth)
        .tickPadding(10)
        .tickFormat(d => `${d}%`)
    )
    .style('color', '#888888');
}
```

---

## lightweight-charts Line Chart (BTST.tsx)

**Copy from:** `functions/equity/GP.tsx`

```tsx
'use client';
import { useEffect, useRef } from 'react';
import {
  createChart,
  LineData,
  IChartApi,
  ISeriesApi,
  ColorType,
  CrosshairMode,
} from 'lightweight-charts';
import type { FunctionScreenProps } from '@/core/types';

export default function BTST({ panelId }: FunctionScreenProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const seriesRef = useRef<ISeriesApi<'Line'> | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const chart = createChart(container, {
      layout: {
        background: { type: ColorType.Solid, color: '#000000' },
        textColor: '#888888',
        fontFamily: '"SF Mono", "Cascadia Code", "Fira Code", Consolas, monospace',
        fontSize: 11,
      },
      grid: {
        vertLines: { color: '#333333' },
        horzLines: { color: '#333333' },
      },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: { color: '#555555', labelBackgroundColor: '#333333' },
        horzLine: { color: '#555555', labelBackgroundColor: '#333333' },
      },
      rightPriceScale: {
        borderColor: '#333333',
        scaleMargins: { top: 0.1, bottom: 0.1 },
      },
      timeScale: {
        borderColor: '#333333',
        timeVisible: true,
        secondsVisible: false,
      },
      width: container.clientWidth,
      height: container.clientHeight,
    });

    const lineSeries = chart.addLineSeries({
      color: '#00CC00',
      lineWidth: 2,
    });

    // Mock equity curve (252 trading days = 1 year)
    const data: LineData[] = [];
    const startTime = Math.floor(Date.now() / 1000) - 252 * 86400;
    let equityCurve = 100000; // Start with $100k

    for (let i = 0; i < 252; i++) {
      const time = (startTime + i * 86400) as any;
      const dailyReturn = (Math.random() - 0.48) * 0.02; // Slight upward bias
      equityCurve *= 1 + dailyReturn;

      data.push({
        time,
        value: Math.max(90000, equityCurve), // Floor at 90k
      });
    }

    lineSeries.setData(data);
    chart.timeScale().fitContent();

    chartRef.current = chart;
    seriesRef.current = lineSeries;

    // Handle resize
    const handleResize = () => {
      if (container && chart) {
        chart.applyOptions({
          width: container.clientWidth,
          height: container.clientHeight,
        });
      }
    };

    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      chart.remove();
    };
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

## Color Reference

### Bloomberg Theme Colors (from `shared/constants.ts`)

```tsx
// Use in D3 attributes
const colors = {
  bbGreen: '#00CC00',      // Gains
  bbRed: '#FF0000',        // Losses
  bbAmber: '#FFAA00',      // Headers/labels
  bbCyan: '#00CCCC',       // Accents
  bbWhite: '#CCCCCC',      // Text
  bbMuted: '#888888',      // Dimmed text
  bbMuted2: '#555555',     // Very dimmed
  bbBg: '#000000',         // Background
  bbBgAlt: '#111111',      // Alt background
  bbBorder: '#333333',     // Borders
};

// With opacity for areas
const translucentGreen = '#00CC0040';  // 25% opacity
const translucentRed = '#FF000040';    // 25% opacity
```

---

## Common D3 Patterns Used in Your Project

All from existing implementations:

### GC.tsx patterns (yield curve)
- `d3.scalePoint()` for categorical X-axis
- `d3.scaleLinear()` for numeric Y-axis
- Grid lines via `axisLeft(scale).tickSize(-width)`
- `d3.format()` for tick formatting
- `d3.min()` / `d3.max()` for scale domains
- Horizontal grid lines with dashes

### GP.tsx patterns (candlestick)
- `createChart()` with ColorType settings
- Multiple series (candlestick + histogram)
- `CrosshairMode.Normal` for interactivity
- Resize handling with event listeners
- Chart cleanup in return of useEffect

---

## Testing Mock Data

When implementing, use these mock data patterns:

### Yield Curve
```tsx
const data = [
  { maturity: '3M', yield: 5.45 },
  { maturity: '6M', yield: 5.35 },
  { maturity: '1Y', yield: 5.15 },
  { maturity: '2Y', yield: 4.95 },
  { maturity: '5Y', yield: 4.55 },
  { maturity: '10Y', yield: 4.25 },
  { maturity: '30Y', yield: 4.05 },
];
```

### Option Payoff
```tsx
const data = [];
for (let stock = 80; stock <= 120; stock += 0.5) {
  data.push({
    stock,
    payoff: Math.max(0, stock - 100), // Call option
  });
}
```

### Equity Curve
```tsx
const data = [];
for (let i = 0; i < 252; i++) {
  data.push({
    time: startTime + i * 86400,
    value: 100000 * Math.exp(0.0005 * i + Math.random() * 0.01),
  });
}
```

### FOMC Dot Plot
```tsx
const data = [
  { year: '2025', rate: 4.5, participant: 'P1', group: 'hawk' },
  { year: '2025', rate: 4.3, participant: 'P2', group: 'neutral' },
  { year: '2025', rate: 4.2, participant: 'P3', group: 'dove' },
  // ... repeat for multiple years
];
```

---

## Debug Tips

1. **Chart not rendering?** Check container width/height:
   ```tsx
   useEffect(() => {
     console.log('Container:', containerRef.current?.clientWidth, containerRef.current?.clientHeight);
   }, []);
   ```

2. **Axes overlapping?** Increase margin:
   ```tsx
   const margin = { top: 30, right: 50, bottom: 60, left: 70 };
   ```

3. **Lines missing?** Ensure data has x and y fields:
   ```tsx
   console.log('Data sample:', data[0]);
   ```

4. **D3 errors?** Always clear previous renders:
   ```tsx
   d3.select(container).selectAll('*').remove();
   ```

5. **lightweight-charts not responsive?** Add resize listener:
   ```tsx
   window.addEventListener('resize', () => {
     chart.applyOptions({
       width: container.clientWidth,
       height: container.clientHeight,
     });
   });
   ```
