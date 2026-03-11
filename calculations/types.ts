// ============================================================
// Shared Calculation Types
// Used by technicalIndicators.ts and statistics.ts
// ============================================================

import type { HistoricalBar } from '@/shared/types';

export interface IndicatorResult {
  name: string;
  values: { timestamp: number; value: number | null }[];
  params: Record<string, number>;
}

export interface BollingerBandsResult {
  name: 'BBands';
  values: { timestamp: number; upper: number | null; middle: number | null; lower: number | null }[];
  params: { period: number; multiplier: number };
}

export interface MACDResult {
  name: 'MACD';
  values: { timestamp: number; macd: number | null; signal: number | null; histogram: number | null }[];
  params: { fast: number; slow: number; signal: number };
}

export interface StochasticResult {
  k: IndicatorResult;
  d: IndicatorResult;
}

/**
 * Configuration for a chart indicator overlay.
 * Used by BloombergChart to determine what to compute and display.
 */
export interface IndicatorConfig {
  type: 'SMA' | 'EMA' | 'RSI' | 'MACD' | 'BBands' | 'ATR' | 'Stochastic';
  params: Record<string, number>;
  color?: string;
  pane?: 'main' | 'separate'; // 'main' = overlay on price, 'separate' = new pane below
}

// ============================================================
// Financial Calculations Types
// Used by financial.ts (Black-Scholes, Greeks, Bond Math)
// ============================================================

export type OptionType = 'call' | 'put';

export interface BlackScholesInputs {
  spot: number;           // Current stock price
  strike: number;         // Option strike price
  timeToExpiry: number;   // Time to expiration in years
  riskFreeRate: number;   // Annual risk-free rate (decimal, e.g. 0.05)
  volatility: number;     // Annual volatility (decimal, e.g. 0.20)
  type: OptionType;
}

export interface Greeks {
  delta: number;    // dPrice/dSpot
  gamma: number;    // d²Price/dSpot²
  theta: number;    // dPrice/dTime (per day)
  vega: number;     // dPrice/dVol (per 1% vol change)
  rho: number;      // dPrice/dRate (per 1% rate change)
}

export type CouponFrequency = 1 | 2 | 4;  // annual | semi-annual | quarterly
