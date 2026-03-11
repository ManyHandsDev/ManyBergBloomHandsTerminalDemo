// ============================================================
// Bloomberg Terminal Clone — Formatting Utilities
// Pure functions for formatting numbers, dates, currencies.
// ============================================================

/**
 * Format a number as currency (USD by default).
 * formatCurrency(1234.5) → "$1,234.50"
 * formatCurrency(1234.5, 'EUR') → "€1,234.50"
 */
export function formatCurrency(value: number | null | undefined, currency = 'USD', decimals = 2): string {
  if (value == null || isNaN(value)) return '—';
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

/**
 * Format a number with commas and fixed decimals.
 * formatNumber(1234567.89, 2) → "1,234,567.89"
 */
export function formatNumber(value: number | null | undefined, decimals = 2): string {
  if (value == null || isNaN(value)) return '—';
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

/**
 * Format a large number in abbreviated form.
 * formatCompact(1_500_000_000) → "1.50B"
 * formatCompact(2_300_000) → "2.30M"
 * formatCompact(45_000) → "45.00K"
 */
export function formatCompact(value: number | null | undefined): string {
  if (value == null || isNaN(value)) return '—';
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  if (abs >= 1e12) return `${sign}${(abs / 1e12).toFixed(2)}T`;
  if (abs >= 1e9) return `${sign}${(abs / 1e9).toFixed(2)}B`;
  if (abs >= 1e6) return `${sign}${(abs / 1e6).toFixed(2)}M`;
  if (abs >= 1e3) return `${sign}${(abs / 1e3).toFixed(2)}K`;
  return `${sign}${abs.toFixed(2)}`;
}

/**
 * Format a percentage value.
 * formatPercent(0.0534) → "+5.34%"
 * formatPercent(-0.02) → "-2.00%"
 */
export function formatPercent(value: number | null | undefined, decimals = 2): string {
  if (value == null || isNaN(value)) return '—';
  const sign = value > 0 ? '+' : '';
  return `${sign}${(value * 100).toFixed(decimals)}%`;
}

/**
 * Format a change value with sign and color class.
 * formatChange(1.5) → { text: "+1.50", className: "text-bb-green" }
 * formatChange(-0.5) → { text: "-0.50", className: "text-bb-red" }
 */
export function formatChange(value: number | null | undefined, decimals = 2): { text: string; className: string } {
  if (value == null || isNaN(value)) return { text: '—', className: 'text-bb-muted' };
  const sign = value > 0 ? '+' : '';
  return {
    text: `${sign}${value.toFixed(decimals)}`,
    className: value > 0 ? 'text-bb-green' : value < 0 ? 'text-bb-red' : 'text-bb-white',
  };
}

/**
 * Format a change percent with sign and color class.
 * formatChangePercent(2.5) → { text: "+2.50%", className: "text-bb-green" }
 */
export function formatChangePercent(value: number | null | undefined, decimals = 2): { text: string; className: string } {
  if (value == null || isNaN(value)) return { text: '—', className: 'text-bb-muted' };
  const sign = value > 0 ? '+' : '';
  return {
    text: `${sign}${value.toFixed(decimals)}%`,
    className: value > 0 ? 'text-bb-green' : value < 0 ? 'text-bb-red' : 'text-bb-white',
  };
}

/**
 * Format a volume number.
 * formatVolume(1_500_000) → "1.50M"
 */
export function formatVolume(value: number | null | undefined): string {
  return formatCompact(value);
}

/**
 * Format a date string to Bloomberg-style display.
 * formatDate("2024-03-15") → "03/15/24"
 * formatDate("2024-03-15", "full") → "Mar 15, 2024"
 */
export function formatDate(dateStr: string | null | undefined, style: 'short' | 'full' | 'iso' = 'short'): string {
  if (!dateStr) return '—';
  const date = new Date(dateStr);
  if (isNaN(date.getTime())) return '—';

  switch (style) {
    case 'short': {
      const mm = String(date.getUTCMonth() + 1).padStart(2, '0');
      const dd = String(date.getUTCDate()).padStart(2, '0');
      const yy = String(date.getUTCFullYear()).slice(-2);
      return `${mm}/${dd}/${yy}`;
    }
    case 'full':
      return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
    case 'iso':
      return dateStr.slice(0, 10);
  }
}

/**
 * Format a timestamp to time string.
 * formatTime(1710500000000) → "14:33:20"
 */
export function formatTime(timestamp: number | null | undefined): string {
  if (timestamp == null) return '—';
  const date = new Date(timestamp);
  return date.toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

/**
 * Format basis points.
 * formatBps(125) → "125 bps"
 * formatBps(0.0125, true) → "125 bps" (converts from decimal)
 */
export function formatBps(value: number | null | undefined, fromDecimal = false): string {
  if (value == null || isNaN(value)) return '—';
  const bps = fromDecimal ? value * 10_000 : value;
  return `${bps.toFixed(0)} bps`;
}
