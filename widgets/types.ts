// ============================================================
// Shared Widget Prop Types
// ============================================================

import type { ColumnDef } from '@tanstack/react-table';
import type { HistoricalBar, TreeMapNode } from '@/shared/types';
import type { IndicatorConfig } from '@/calculations/types';

// ---------- DataGrid ----------

export interface DataGridProps<T> {
  data: T[];
  columns: ColumnDef<T, unknown>[];
  onRowClick?: (row: T) => void;
  sortable?: boolean; // default: true
  filterable?: boolean; // default: false
  pageSize?: number; // default: 50
  stickyHeader?: boolean; // default: true
  rowClassName?: (row: T) => string;
  emptyMessage?: string;
}

// ---------- BloombergChart ----------

export interface BloombergChartProps {
  bars: HistoricalBar[];
  chartType?: 'candlestick' | 'line' | 'area' | 'bar'; // default: 'candlestick'
  indicators?: IndicatorConfig[];
  height?: number; // default: 400
  showVolume?: boolean; // default: true
  showDrawingTools?: boolean; // default: false
  overlayData?: { label: string; data: { time: number; value: number }[]; color: string }[];
  onCrosshairMove?: (point: { time: number; price: number } | null) => void;
}

// ---------- MiniChart ----------

export interface MiniChartProps {
  data: { time: number; value: number }[];
  width?: number; // default: 120
  height?: number; // default: 40
  color?: string;
  showLastPrice?: boolean; // default: false
}

// ---------- TreeMap ----------

export interface TreeMapProps {
  data: TreeMapNode[];
  width: number;
  height: number;
  colorScale?: (value: number) => string;
  onNodeClick?: (node: TreeMapNode) => void;
  labelField?: string; // default: 'name'
  valueField?: string; // default: 'value'
  colorField?: string; // default: 'changePercent'
}

// ---------- HeatMap ----------

export interface HeatMapProps {
  rows: string[];
  columns: string[];
  values: number[][]; // rows x columns matrix
  colorScale?: (value: number) => string;
  onCellClick?: (row: string, col: string, value: number) => void;
  showLabels?: boolean; // default: true
  cellSize?: number;
}

// ---------- PieChart ----------

export interface PieChartProps {
  data: { label: string; value: number; color?: string }[];
  width?: number;
  height?: number;
  innerRadius?: number; // 0 for pie, >0 for donut
  showLabels?: boolean;
  showLegend?: boolean;
}

// ---------- SentimentBadge ----------

export interface SentimentBadgeProps {
  sentiment: 'bullish' | 'bearish' | 'neutral' | null;
  score?: number | null; // -1 to 1
}

// ---------- PriceFlash ----------

export interface PriceFlashProps {
  price: number;
  previousPrice: number;
  children: React.ReactNode;
}
