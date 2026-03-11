// ============================================================
// Portfolio Math — Financial calculations for risk analytics
// Used by PORT.tsx, MARS.tsx, BTST.tsx
// ============================================================

import type { Position, QuoteData, CompanyProfile } from '@/shared/types';

/**
 * Calculate portfolio return given positions and current quotes.
 * Returns decimal return: 0.05 = 5%
 */
export function portfolioReturn(
  positions: Position[],
  quotes: Record<string, QuoteData>
): number {
  let totalCost = 0;
  let totalValue = 0;

  for (const pos of positions) {
    const quote = quotes[pos.ticker];
    if (!quote) continue;
    const cost = pos.shares * pos.avgCost;
    const value = pos.shares * quote.price;
    totalCost += cost;
    totalValue += value;
  }

  if (totalCost === 0) return 0;
  return (totalValue - totalCost) / totalCost;
}

/**
 * Annualized Sharpe Ratio.
 * @param returns - array of periodic returns (e.g., daily returns as decimals)
 * @param riskFreeRate - annualized risk-free rate (e.g., 0.05 for 5%)
 * @param periodsPerYear - trading days per year (default 252)
 */
export function sharpeRatio(
  returns: number[],
  riskFreeRate: number,
  periodsPerYear = 252
): number {
  if (returns.length < 2) return 0;

  const mean = returns.reduce((s, r) => s + r, 0) / returns.length;
  const variance =
    returns.reduce((s, r) => s + (r - mean) ** 2, 0) / (returns.length - 1);
  const stdDev = Math.sqrt(variance);

  if (stdDev === 0) return 0;

  const periodicRf = riskFreeRate / periodsPerYear;
  const excessReturn = mean - periodicRf;

  return (excessReturn / stdDev) * Math.sqrt(periodsPerYear);
}

/**
 * Parametric Value at Risk.
 * Assumes normally distributed returns.
 * Returns a positive number representing maximum expected loss.
 * @param returns - array of periodic returns (decimals)
 * @param confidence - confidence level (0.95 or 0.99)
 * @param portfolioValue - current portfolio value in dollars
 */
export function valueAtRisk(
  returns: number[],
  confidence: 0.95 | 0.99,
  portfolioValue = 1
): number {
  if (returns.length < 2) return 0;

  const mean = returns.reduce((s, r) => s + r, 0) / returns.length;
  const variance =
    returns.reduce((s, r) => s + (r - mean) ** 2, 0) / (returns.length - 1);
  const stdDev = Math.sqrt(variance);

  // Z-scores for common confidence levels
  const zScore = confidence === 0.99 ? 2.326 : 1.645;

  return (mean - zScore * stdDev) * -1 * portfolioValue;
}

/**
 * Historical simulation VaR.
 * Sorts actual returns and picks the percentile loss.
 * @param returns - array of periodic returns (decimals)
 * @param confidence - confidence level (0.95 or 0.99)
 * @param portfolioValue - current portfolio value in dollars
 */
export function historicalVaR(
  returns: number[],
  confidence: 0.95 | 0.99,
  portfolioValue = 1
): number {
  if (returns.length < 2) return 0;

  const sorted = [...returns].sort((a, b) => a - b);
  const idx = Math.floor(sorted.length * (1 - confidence));
  const percentileReturn = sorted[Math.max(idx, 0)];

  return Math.max(-percentileReturn * portfolioValue, 0);
}

/**
 * Expected Shortfall (CVaR) — average loss beyond VaR.
 * @param returns - array of periodic returns (decimals)
 * @param confidence - confidence level (0.95 or 0.99)
 * @param portfolioValue - current portfolio value in dollars
 */
export function expectedShortfall(
  returns: number[],
  confidence: 0.95 | 0.99,
  portfolioValue = 1
): number {
  if (returns.length < 2) return 0;

  const sorted = [...returns].sort((a, b) => a - b);
  const cutoffIdx = Math.floor(sorted.length * (1 - confidence));
  const tailReturns = sorted.slice(0, Math.max(cutoffIdx, 1));

  const avgTailReturn =
    tailReturns.reduce((s, r) => s + r, 0) / tailReturns.length;

  return Math.max(-avgTailReturn * portfolioValue, 0);
}

/**
 * Beta of an asset vs. a benchmark (e.g., S&P 500).
 * beta = Cov(asset, market) / Var(market)
 */
export function beta(
  assetReturns: number[],
  marketReturns: number[]
): number {
  const n = Math.min(assetReturns.length, marketReturns.length);
  if (n < 2) return 1;

  const meanA = assetReturns.slice(0, n).reduce((s, r) => s + r, 0) / n;
  const meanM = marketReturns.slice(0, n).reduce((s, r) => s + r, 0) / n;

  let cov = 0;
  let varM = 0;

  for (let i = 0; i < n; i++) {
    const dA = assetReturns[i] - meanA;
    const dM = marketReturns[i] - meanM;
    cov += dA * dM;
    varM += dM * dM;
  }

  if (varM === 0) return 1;
  return cov / varM;
}

/**
 * Pearson correlation between two return series.
 */
function correlation(a: number[], b: number[]): number {
  const n = Math.min(a.length, b.length);
  if (n < 2) return 0;

  const meanA = a.slice(0, n).reduce((s, r) => s + r, 0) / n;
  const meanB = b.slice(0, n).reduce((s, r) => s + r, 0) / n;

  let cov = 0;
  let varA = 0;
  let varB = 0;

  for (let i = 0; i < n; i++) {
    const dA = a[i] - meanA;
    const dB = b[i] - meanB;
    cov += dA * dB;
    varA += dA * dA;
    varB += dB * dB;
  }

  const denom = Math.sqrt(varA * varB);
  if (denom === 0) return 0;
  return cov / denom;
}

/**
 * NxN correlation matrix for multiple return series.
 * @param returnSeries - array of arrays: returnSeries[i] is the returns for asset i
 * @returns number[][] - symmetric correlation matrix
 */
export function correlationMatrix(returnSeries: number[][]): number[][] {
  const n = returnSeries.length;
  const matrix: number[][] = Array.from({ length: n }, () =>
    new Array(n).fill(0)
  );

  for (let i = 0; i < n; i++) {
    for (let j = i; j < n; j++) {
      if (i === j) {
        matrix[i][j] = 1;
      } else {
        const corr = correlation(returnSeries[i], returnSeries[j]);
        matrix[i][j] = corr;
        matrix[j][i] = corr;
      }
    }
  }

  return matrix;
}

/**
 * Sector allocation breakdown.
 * Returns map of sector name → percentage weight (0-100).
 */
export function sectorAllocation(
  positions: Position[],
  profiles: Record<string, CompanyProfile>
): Record<string, number> {
  const sectorValues: Record<string, number> = {};
  let totalValue = 0;

  for (const pos of positions) {
    const profile = profiles[pos.ticker];
    const sector = profile?.sector ?? 'Unknown';
    const value = Math.abs(pos.shares * pos.avgCost);
    sectorValues[sector] = (sectorValues[sector] ?? 0) + value;
    totalValue += value;
  }

  const result: Record<string, number> = {};
  if (totalValue > 0) {
    for (const [sector, value] of Object.entries(sectorValues)) {
      result[sector] = (value / totalValue) * 100;
    }
  }

  return result;
}

/**
 * Brinson-Fachler performance attribution decomposition.
 * Decomposes portfolio excess return into allocation, selection, and interaction effects.
 * @param positions - portfolio positions
 * @param benchmarkReturns - benchmark returns per period
 * @param assetReturns - asset returns per position (same order as positions)
 */
export function performanceAttribution(
  positions: Position[],
  benchmarkReturns: number[],
  assetReturns: number[][]
): { allocation: number; selection: number; interaction: number } {
  if (positions.length === 0 || benchmarkReturns.length === 0) {
    return { allocation: 0, selection: 0, interaction: 0 };
  }

  // Calculate portfolio and benchmark average returns
  const n = benchmarkReturns.length;
  const benchmarkMean =
    benchmarkReturns.reduce((s, r) => s + r, 0) / n;

  // Calculate weights and average returns per asset
  const totalCost = positions.reduce(
    (s, p) => s + Math.abs(p.shares * p.avgCost),
    0
  );

  let allocation = 0;
  let selection = 0;
  let interaction = 0;

  // Equal benchmark weight assumption
  const benchmarkWeight = 1 / positions.length;

  for (let i = 0; i < positions.length; i++) {
    const pos = positions[i];
    const weight = totalCost > 0 ? Math.abs(pos.shares * pos.avgCost) / totalCost : 0;
    const assetMean =
      (assetReturns[i]?.reduce((s, r) => s + r, 0) ?? 0) /
      Math.max(assetReturns[i]?.length ?? 1, 1);

    const weightDiff = weight - benchmarkWeight;
    const returnDiff = assetMean - benchmarkMean;

    allocation += weightDiff * benchmarkMean;
    selection += benchmarkWeight * returnDiff;
    interaction += weightDiff * returnDiff;
  }

  return { allocation, selection, interaction };
}

/**
 * Calculate portfolio-level weighted returns from individual asset returns and weights.
 * @param assetReturns - returnSeries[i] for each asset
 * @param weights - portfolio weight for each asset (should sum to ~1)
 * @returns array of portfolio-level returns per period
 */
export function weightedPortfolioReturns(
  assetReturns: number[][],
  weights: number[]
): number[] {
  if (assetReturns.length === 0) return [];

  const numPeriods = Math.min(...assetReturns.map((r) => r.length));
  const result: number[] = [];

  for (let t = 0; t < numPeriods; t++) {
    let portfolioReturn = 0;
    for (let i = 0; i < assetReturns.length; i++) {
      portfolioReturn += (weights[i] ?? 0) * (assetReturns[i][t] ?? 0);
    }
    result.push(portfolioReturn);
  }

  return result;
}

/**
 * Standard deviation of a return series.
 */
export function stdDev(returns: number[]): number {
  if (returns.length < 2) return 0;
  const mean = returns.reduce((s, r) => s + r, 0) / returns.length;
  const variance =
    returns.reduce((s, r) => s + (r - mean) ** 2, 0) / (returns.length - 1);
  return Math.sqrt(variance);
}

/**
 * Maximum drawdown from peak-to-trough in a return series.
 * @param returns - array of periodic returns
 * @returns decimal drawdown (positive number, e.g., 0.15 = 15% drawdown)
 */
export function maxDrawdown(returns: number[]): number {
  if (returns.length === 0) return 0;

  let peak = 1;
  let cumulative = 1;
  let maxDd = 0;

  for (const r of returns) {
    cumulative *= 1 + r;
    if (cumulative > peak) peak = cumulative;
    const dd = (peak - cumulative) / peak;
    if (dd > maxDd) maxDd = dd;
  }

  return maxDd;
}
