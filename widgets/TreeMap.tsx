'use client';

import { useMemo, useRef, useCallback, useState } from 'react';
import * as d3 from 'd3';
import type { TreeMapNode } from '@/shared/types';
import type { TreeMapProps } from './types';

// ---------------------------------------------------------------------------
// Default color scale: red (negative) → dark (zero) → green (positive)
// ---------------------------------------------------------------------------

function defaultColorScale(value: number): string {
  // Clamp to ±5% for color mapping
  const clamped = Math.max(-5, Math.min(5, value));
  if (clamped >= 0) {
    // 0 → #1a1a1a, +5 → #00AA00
    const t = clamped / 5;
    return d3.interpolateRgb('#1a1a1a', '#00AA00')(t);
  }
  // -5 → #AA0000, 0 → #1a1a1a
  const t = Math.abs(clamped) / 5;
  return d3.interpolateRgb('#1a1a1a', '#AA0000')(t);
}

// ---------------------------------------------------------------------------
// Resolve a nested field on TreeMapNode (supports top-level string keys)
// ---------------------------------------------------------------------------

function getField(node: TreeMapNode, field: string): unknown {
  return (node as unknown as Record<string, unknown>)[field];
}

// ---------------------------------------------------------------------------
// Compute relative luminance to pick label color
// ---------------------------------------------------------------------------

function textColorForBg(hex: string): string {
  const r = parseInt(hex.slice(1, 3), 16) / 255;
  const g = parseInt(hex.slice(3, 5), 16) / 255;
  const b = parseInt(hex.slice(5, 7), 16) / 255;
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return lum > 0.3 ? '#000000' : '#FFFFFF';
}

// ---------------------------------------------------------------------------
// TreeMap Widget
// ---------------------------------------------------------------------------

export function TreeMap({
  data,
  width,
  height,
  colorScale = defaultColorScale,
  onNodeClick,
  labelField = 'name',
  valueField = 'value',
  colorField = 'changePercent',
}: TreeMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [tooltip, setTooltip] = useState<{
    x: number;
    y: number;
    node: TreeMapNode;
  } | null>(null);

  // Build D3 hierarchy and compute treemap layout
  const leaves = useMemo(() => {
    if (!data.length || width <= 0 || height <= 0) return [];

    // Wrap data in a root node
    const root: TreeMapNode = {
      name: 'root',
      value: 0,
      changePercent: 0,
      children: data,
    };

    const hierarchy = d3
      .hierarchy<TreeMapNode>(root)
      .sum((d) => {
        const v = getField(d, valueField);
        return typeof v === 'number' && v > 0 ? v : 0;
      })
      .sort((a, b) => (b.value ?? 0) - (a.value ?? 0));

    const treemapLayout = d3
      .treemap<TreeMapNode>()
      .size([width, height])
      .paddingOuter(2)
      .paddingInner(1)
      .paddingTop(0)
      .round(true);

    const layoutRoot = treemapLayout(hierarchy);

    return layoutRoot.leaves() as d3.HierarchyRectangularNode<TreeMapNode>[];
  }, [data, width, height, valueField]);

  const handleMouseMove = useCallback(
    (e: React.MouseEvent, node: TreeMapNode) => {
      if (!containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      setTooltip({
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
        node,
      });
    },
    [],
  );

  const handleMouseLeave = useCallback(() => {
    setHoveredId(null);
    setTooltip(null);
  }, []);

  if (width <= 0 || height <= 0) return null;

  return (
    <div
      ref={containerRef}
      className="relative overflow-hidden"
      style={{ width, height }}
      onMouseLeave={handleMouseLeave}
    >
      {leaves.map((leaf) => {
        const d = leaf.data;
        const x0 = leaf.x0 ?? 0;
        const y0 = leaf.y0 ?? 0;
        const x1 = leaf.x1 ?? 0;
        const y1 = leaf.y1 ?? 0;
        const w = x1 - x0;
        const h = y1 - y0;

        if (w < 1 || h < 1) return null;

        const colorValue = getField(d, colorField);
        const bgColor = colorScale(typeof colorValue === 'number' ? colorValue : 0);
        const labelText = String(getField(d, labelField) ?? d.name);
        const nodeId = `${d.ticker ?? d.name}-${x0}-${y0}`;
        const isHovered = hoveredId === nodeId;

        const showTicker = w > 28 && h > 14;
        const showValue = w > 50 && h > 28;

        return (
          <div
            key={nodeId}
            className="absolute font-mono cursor-pointer transition-opacity duration-100"
            style={{
              left: x0,
              top: y0,
              width: w,
              height: h,
              backgroundColor: bgColor,
              color: textColorForBg(bgColor),
              opacity: isHovered ? 1 : 0.9,
              border: isHovered ? '1px solid #FFFFFF' : '1px solid rgba(0,0,0,0.3)',
              zIndex: isHovered ? 10 : 1,
            }}
            onClick={() => onNodeClick?.(d)}
            onMouseEnter={() => setHoveredId(nodeId)}
            onMouseMove={(e) => handleMouseMove(e, d)}
            onMouseLeave={handleMouseLeave}
          >
            {showTicker && (
              <div
                className="truncate font-bold px-0.5"
                style={{
                  fontSize: Math.min(11, Math.max(7, w / 6)),
                  lineHeight: '1.2',
                  paddingTop: 1,
                }}
              >
                {d.ticker ?? labelText}
              </div>
            )}
            {showValue && (
              <div
                className="truncate px-0.5"
                style={{
                  fontSize: Math.min(9, Math.max(6, w / 8)),
                  lineHeight: '1.1',
                }}
              >
                {typeof colorValue === 'number'
                  ? `${colorValue >= 0 ? '+' : ''}${colorValue.toFixed(1)}%`
                  : ''}
              </div>
            )}
          </div>
        );
      })}

      {/* Tooltip */}
      {tooltip && (
        <div
          className="absolute pointer-events-none z-50 bg-bb-bg border border-bb-border px-2 py-1 text-2xs font-mono shadow-lg"
          style={{
            left: Math.min(tooltip.x + 12, width - 160),
            top: Math.min(tooltip.y + 12, height - 60),
            maxWidth: 200,
          }}
        >
          <div className="text-bb-amber font-bold">
            {tooltip.node.ticker ?? tooltip.node.name}
          </div>
          <div className="text-bb-white">{tooltip.node.name}</div>
          <div className="flex justify-between gap-3">
            <span className="text-bb-muted">Mkt Cap:</span>
            <span className="text-bb-white">
              {formatCompactValue(tooltip.node.value)}
            </span>
          </div>
          <div className="flex justify-between gap-3">
            <span className="text-bb-muted">Change:</span>
            <span
              className={
                tooltip.node.changePercent >= 0
                  ? 'text-bb-green'
                  : 'text-bb-red'
              }
            >
              {tooltip.node.changePercent >= 0 ? '+' : ''}
              {tooltip.node.changePercent.toFixed(2)}%
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

function formatCompactValue(value: number): string {
  if (value >= 1e12) return `$${(value / 1e12).toFixed(1)}T`;
  if (value >= 1e9) return `$${(value / 1e9).toFixed(1)}B`;
  if (value >= 1e6) return `$${(value / 1e6).toFixed(1)}M`;
  return `$${value.toLocaleString()}`;
}

export default TreeMap;
