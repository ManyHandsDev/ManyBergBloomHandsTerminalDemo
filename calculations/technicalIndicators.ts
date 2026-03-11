// ============================================================
// Technical Indicators Module
// Wrapper around trading-signals library (v7.4.3)
// All functions accept HistoricalBar[] and return annotated data.
// ============================================================

import { SMA, EMA, RSI, MACD, BollingerBands, ATR, StochasticOscillator } from 'trading-signals';
import type { HistoricalBar } from '@/shared/types';
import type { IndicatorResult, MACDResult, BollingerBandsResult, StochasticResult } from './types';

/**
 * Compute Simple Moving Average over closing prices.
 * Returns null values for bars before the indicator becomes stable.
 */
export function computeSMA(bars: HistoricalBar[], period: number): IndicatorResult {
  const indicator = new SMA(period);
  const values: IndicatorResult['values'] = [];

  for (const bar of bars) {
    const result = indicator.update(bar.close, false);
    values.push({
      timestamp: bar.time,
      value: result != null ? Number(result) : null,
    });
  }

  return { name: `SMA(${period})`, values, params: { period } };
}

/**
 * Compute Exponential Moving Average over closing prices.
 * Returns null values for bars before the indicator becomes stable.
 */
export function computeEMA(bars: HistoricalBar[], period: number): IndicatorResult {
  const indicator = new EMA(period);
  const values: IndicatorResult['values'] = [];

  for (const bar of bars) {
    const result = indicator.update(bar.close, false);
    values.push({
      timestamp: bar.time,
      value: result != null ? Number(result) : null,
    });
  }

  return { name: `EMA(${period})`, values, params: { period } };
}

/**
 * Compute Relative Strength Index over closing prices.
 * Returns null values for bars before the indicator becomes stable.
 */
export function computeRSI(bars: HistoricalBar[], period: number = 14): IndicatorResult {
  const indicator = new RSI(period);
  const values: IndicatorResult['values'] = [];

  for (const bar of bars) {
    const result = indicator.update(bar.close, false);
    values.push({
      timestamp: bar.time,
      value: result != null ? Number(result) : null,
    });
  }

  return { name: `RSI(${period})`, values, params: { period } };
}

/**
 * Compute MACD (Moving Average Convergence Divergence).
 * Uses EMA for short, long, and signal lines.
 * Returns null values for bars before the indicator becomes stable.
 */
export function computeMACD(
  bars: HistoricalBar[],
  fast: number = 12,
  slow: number = 26,
  signal: number = 9
): MACDResult {
  const indicator = new MACD(new EMA(fast), new EMA(slow), new EMA(signal));
  const values: MACDResult['values'] = [];

  for (const bar of bars) {
    const result = indicator.update(bar.close, false);
    if (result) {
      values.push({
        timestamp: bar.time,
        macd: Number(result.macd),
        signal: Number(result.signal),
        histogram: Number(result.histogram),
      });
    } else {
      values.push({
        timestamp: bar.time,
        macd: null,
        signal: null,
        histogram: null,
      });
    }
  }

  return { name: 'MACD', values, params: { fast, slow, signal } };
}

/**
 * Compute Bollinger Bands over closing prices.
 * Returns null values for bands before the indicator becomes stable.
 */
export function computeBollingerBands(
  bars: HistoricalBar[],
  period: number = 20,
  multiplier: number = 2
): BollingerBandsResult {
  const indicator = new BollingerBands(period, multiplier);
  const values: BollingerBandsResult['values'] = [];

  for (const bar of bars) {
    const result = indicator.update(bar.close, false);
    if (result) {
      values.push({
        timestamp: bar.time,
        upper: Number(result.upper),
        middle: Number(result.middle),
        lower: Number(result.lower),
      });
    } else {
      values.push({
        timestamp: bar.time,
        upper: null,
        middle: null,
        lower: null,
      });
    }
  }

  return { name: 'BBands', values, params: { period, multiplier } };
}

/**
 * Compute Average True Range.
 * Requires OHLC data (high, low, close). Returns null before stable.
 */
export function computeATR(bars: HistoricalBar[], period: number = 14): IndicatorResult {
  const indicator = new ATR(period);
  const values: IndicatorResult['values'] = [];

  for (const bar of bars) {
    const result = indicator.update({ close: bar.close, high: bar.high, low: bar.low }, false);
    values.push({
      timestamp: bar.time,
      value: result != null ? Number(result) : null,
    });
  }

  return { name: `ATR(${period})`, values, params: { period } };
}

/**
 * Compute Stochastic Oscillator (%K and %D lines).
 * Requires OHLC data. Returns null before stable.
 *
 * @param period - %K lookback period (default 14)
 * @param smoothK - %K smoothing period (default 3)
 * @param smoothD - %D smoothing period (default 3)
 */
export function computeStochastic(
  bars: HistoricalBar[],
  period: number = 14,
  smoothK: number = 3,
  smoothD: number = 3
): StochasticResult {
  const indicator = new StochasticOscillator(period, smoothK, smoothD);
  const kValues: IndicatorResult['values'] = [];
  const dValues: IndicatorResult['values'] = [];

  for (const bar of bars) {
    const result = indicator.update({ close: bar.close, high: bar.high, low: bar.low }, false);
    if (result) {
      kValues.push({ timestamp: bar.time, value: Number(result.stochK) });
      dValues.push({ timestamp: bar.time, value: Number(result.stochD) });
    } else {
      kValues.push({ timestamp: bar.time, value: null });
      dValues.push({ timestamp: bar.time, value: null });
    }
  }

  return {
    k: { name: `%K(${period},${smoothK})`, values: kValues, params: { period, smoothK } },
    d: { name: `%D(${period},${smoothD})`, values: dValues, params: { period, smoothD } },
  };
}
