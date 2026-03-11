'use client';

import { useRef, useEffect, useState, useCallback } from 'react';
import * as d3 from 'd3';
import { COLORS } from '@/shared/constants';
import type { YieldCurvePoint } from '@/shared/types';

// ============================================================
// YieldCurveChart — Shared D3 yield curve visualization
// Supports multiple curve overlays with configurable colors.
// ============================================================

export interface CurveDataSet {
  label: string;
  data: YieldCurvePoint[];
  color: string;
  dashed?: boolean;
}

interface YieldCurveChartProps {
  curves: CurveDataSet[];
  height?: number;
  showLabels?: boolean;
  showTooltip?: boolean;
}

/**
 * Renders overlaid yield curves using D3.
 * Accepts multiple CurveDataSets for historical comparison.
 */
export default function YieldCurveChart({
  curves,
  height: fixedHeight,
  showLabels = true,
  showTooltip = true,
}: YieldCurveChartProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);
  const [containerWidth, setContainerWidth] = useState(0);

  const resizeCallback = useCallback((entries: ResizeObserverEntry[]) => {
    for (const entry of entries) {
      const w = entry.contentRect.width;
      if (w > 0) setContainerWidth(w);
    }
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const observer = new ResizeObserver(resizeCallback);
    observer.observe(el);
    return () => observer.disconnect();
  }, [resizeCallback]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || containerWidth <= 0 || curves.length === 0) return;

    // Clear previous
    d3.select(container).select('svg').remove();

    const allPoints = curves.flatMap((c) => c.data);
    if (allPoints.length === 0) return;

    const width = containerWidth;
    const height = fixedHeight ?? Math.min(400, Math.max(260, width * 0.45));
    const margin = { top: 24, right: 56, bottom: 42, left: 56 };
    const innerW = width - margin.left - margin.right;
    const innerH = height - margin.top - margin.bottom;

    if (innerW <= 0 || innerH <= 0) return;

    // Collect all unique maturities ordered by years
    const matMap = new Map<string, number>();
    for (const pt of allPoints) {
      matMap.set(pt.maturity, pt.maturityYears);
    }
    const maturities = [...matMap.entries()]
      .sort((a, b) => a[1] - b[1])
      .map((e) => e[0]);

    // Scales
    const xScale = d3
      .scalePoint<string>()
      .domain(maturities)
      .range([0, innerW])
      .padding(0.25);

    const yMin = d3.min(allPoints, (d) => d.yield) ?? 0;
    const yMax = d3.max(allPoints, (d) => d.yield) ?? 6;
    const yPad = (yMax - yMin) * 0.18 || 0.5;
    const yScale = d3
      .scaleLinear()
      .domain([Math.max(0, yMin - yPad), yMax + yPad])
      .range([innerH, 0])
      .nice();

    const svg = d3
      .select(container)
      .append('svg')
      .attr('width', width)
      .attr('height', height)
      .style('background', 'transparent');

    const g = svg
      .append('g')
      .attr('transform', `translate(${margin.left},${margin.top})`);

    // Grid lines
    const yTicks = yScale.ticks(6);
    g.selectAll('.grid')
      .data(yTicks)
      .join('line')
      .attr('x1', 0)
      .attr('x2', innerW)
      .attr('y1', (d) => yScale(d))
      .attr('y2', (d) => yScale(d))
      .attr('stroke', COLORS.BORDER)
      .attr('stroke-width', 0.5)
      .attr('stroke-dasharray', '3,3');

    // X axis
    g.append('g')
      .attr('transform', `translate(0,${innerH})`)
      .call(d3.axisBottom(xScale).tickSize(0).tickPadding(10))
      .call((sel) => sel.select('.domain').attr('stroke', COLORS.BORDER))
      .selectAll('text')
      .attr('fill', COLORS.MUTED)
      .attr('font-size', '10px')
      .attr('font-family', 'monospace');

    // Y axis
    g.append('g')
      .call(
        d3
          .axisLeft(yScale)
          .ticks(6)
          .tickFormat((d) => `${d3.format('.2f')(d as number)}%`)
          .tickSize(0)
          .tickPadding(8)
      )
      .call((sel) => sel.select('.domain').attr('stroke', COLORS.BORDER))
      .selectAll('text')
      .attr('fill', COLORS.MUTED)
      .attr('font-size', '10px')
      .attr('font-family', 'monospace');

    // Draw each curve
    const lineGen = (curveData: YieldCurvePoint[]) =>
      d3
        .line<YieldCurvePoint>()
        .x((d) => xScale(d.maturity) ?? 0)
        .y((d) => yScale(d.yield))
        .curve(d3.curveMonotoneX)(curveData);

    for (const curve of curves) {
      const sortedData = [...curve.data].sort(
        (a, b) => a.maturityYears - b.maturityYears
      );

      // Line
      g.append('path')
        .datum(sortedData)
        .attr('fill', 'none')
        .attr('stroke', curve.color)
        .attr('stroke-width', curve.dashed ? 1.5 : 2.5)
        .attr('stroke-dasharray', curve.dashed ? '6,4' : 'none')
        .attr('d', lineGen);

      // Data points
      g.selectAll(`.dot-${curve.label.replace(/\s/g, '')}`)
        .data(sortedData)
        .join('circle')
        .attr('cx', (d) => xScale(d.maturity) ?? 0)
        .attr('cy', (d) => yScale(d.yield))
        .attr('r', curve.dashed ? 3 : 4)
        .attr('fill', curve.color)
        .attr('stroke', COLORS.BG)
        .attr('stroke-width', 1);

      // Labels on the primary (non-dashed) curve
      if (showLabels && !curve.dashed) {
        g.selectAll(`.label-${curve.label.replace(/\s/g, '')}`)
          .data(sortedData)
          .join('text')
          .attr('x', (d) => xScale(d.maturity) ?? 0)
          .attr('y', (d) => yScale(d.yield) - 12)
          .attr('text-anchor', 'middle')
          .attr('fill', COLORS.WHITE)
          .attr('font-size', '9px')
          .attr('font-family', 'monospace')
          .text((d) => `${d.yield.toFixed(2)}%`);
      }
    }

    // Legend
    if (curves.length > 1) {
      const legend = svg
        .append('g')
        .attr('transform', `translate(${margin.left + 8}, 12)`);

      curves.forEach((curve, i) => {
        const lg = legend
          .append('g')
          .attr('transform', `translate(${i * 130}, 0)`);
        lg.append('line')
          .attr('x1', 0)
          .attr('x2', 18)
          .attr('y1', 0)
          .attr('y2', 0)
          .attr('stroke', curve.color)
          .attr('stroke-width', 2)
          .attr('stroke-dasharray', curve.dashed ? '4,3' : 'none');
        lg.append('text')
          .attr('x', 22)
          .attr('y', 4)
          .attr('fill', curve.color)
          .attr('font-size', '10px')
          .attr('font-family', 'monospace')
          .text(curve.label);
      });
    }

    // Tooltip crosshair
    if (showTooltip && tooltipRef.current) {
      const tooltip = d3.select(tooltipRef.current);
      const crosshairLine = g
        .append('line')
        .attr('y1', 0)
        .attr('y2', innerH)
        .attr('stroke', COLORS.MUTED_2)
        .attr('stroke-width', 1)
        .attr('stroke-dasharray', '3,3')
        .style('opacity', 0);

      const overlay = g
        .append('rect')
        .attr('width', innerW)
        .attr('height', innerH)
        .attr('fill', 'none')
        .attr('pointer-events', 'all');

      overlay
        .on('mousemove', (event: MouseEvent) => {
          const [mx] = d3.pointer(event);
          // Find closest maturity
          let closestMat = maturities[0];
          let closestDist = Infinity;
          for (const mat of maturities) {
            const dist = Math.abs((xScale(mat) ?? 0) - mx);
            if (dist < closestDist) {
              closestDist = dist;
              closestMat = mat;
            }
          }

          const xPos = xScale(closestMat) ?? 0;
          crosshairLine.attr('x1', xPos).attr('x2', xPos).style('opacity', 1);

          // Build tooltip HTML
          let html = `<div class="text-bb-amber text-2xs font-bold mb-0.5">${closestMat}</div>`;
          for (const curve of curves) {
            const pt = curve.data.find((d) => d.maturity === closestMat);
            if (pt) {
              html += `<div class="text-2xs" style="color:${curve.color}">${curve.label}: ${pt.yield.toFixed(2)}%</div>`;
            }
          }

          tooltip
            .html(html)
            .style('opacity', '1')
            .style('left', `${xPos + margin.left + 12}px`)
            .style('top', `${margin.top + 10}px`);
        })
        .on('mouseleave', () => {
          crosshairLine.style('opacity', 0);
          tooltip.style('opacity', '0');
        });
    }
  }, [curves, containerWidth, fixedHeight, showLabels, showTooltip]);

  return (
    <div ref={containerRef} className="relative w-full min-h-[260px]">
      <div
        ref={tooltipRef}
        className="absolute pointer-events-none bg-bb-bg-alt border border-bb-border px-2 py-1 z-10 transition-opacity"
        style={{ opacity: 0 }}
      />
    </div>
  );
}
