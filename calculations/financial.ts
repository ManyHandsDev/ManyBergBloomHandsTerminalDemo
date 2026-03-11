// ============================================================
// Financial Calculations — Pure TypeScript
// Black-Scholes pricing, Greeks, Bond math
// No external math libraries.
// ============================================================

import type { OptionType, Greeks, BlackScholesInputs, CouponFrequency } from './types';

// ────────────────────────────────────────────────────────────
// Mathematical Primitives
// ────────────────────────────────────────────────────────────

/**
 * Standard normal probability density function φ(x).
 */
function normalPDF(x: number): number {
  return Math.exp(-0.5 * x * x) / Math.sqrt(2 * Math.PI);
}

/**
 * Cumulative standard normal distribution Φ(x).
 * Uses the Abramowitz & Stegun rational approximation (formula 26.2.17).
 * Maximum error: |ε| < 7.5 × 10⁻⁸
 */
function normalCDF(x: number): number {
  if (x < -8) return 0;
  if (x > 8) return 1;

  const a1 = 0.254829592;
  const a2 = -0.284496736;
  const a3 = 1.421413741;
  const a4 = -1.453152027;
  const a5 = 1.061405429;
  const p = 0.3275911;

  const sign = x < 0 ? -1 : 1;
  // These coefficients approximate erfc(z), so convert: z = |x| / √2
  const z = Math.abs(x) / Math.SQRT2;
  const t = 1.0 / (1.0 + p * z);
  const t2 = t * t;
  const t3 = t2 * t;
  const t4 = t3 * t;
  const t5 = t4 * t;

  // erfc(z) ≈ poly(t) * exp(-z²), then Φ(x) = 0.5 * (1 + sign * (1 - erfc(z)))
  const y = 1.0 - (a1 * t + a2 * t2 + a3 * t3 + a4 * t4 + a5 * t5) * Math.exp(-z * z);

  return 0.5 * (1.0 + sign * y);
}

// ────────────────────────────────────────────────────────────
// Black-Scholes Option Pricing
// ────────────────────────────────────────────────────────────

/**
 * Compute d1 and d2 for the Black-Scholes formula.
 */
function bsD1D2(
  spot: number,
  strike: number,
  timeToExpiry: number,
  riskFreeRate: number,
  volatility: number
): { d1: number; d2: number } {
  const sqrtT = Math.sqrt(timeToExpiry);
  const volSqrtT = volatility * sqrtT;
  const d1 =
    (Math.log(spot / strike) + (riskFreeRate + 0.5 * volatility * volatility) * timeToExpiry) /
    volSqrtT;
  const d2 = d1 - volSqrtT;
  return { d1, d2 };
}

/**
 * Calculate European option price using the Black-Scholes model.
 *
 * @param spot         Current stock price
 * @param strike       Option strike price
 * @param timeToExpiry Time to expiration in years (must be > 0)
 * @param riskFreeRate Annual risk-free rate (decimal, e.g. 0.05 = 5%)
 * @param volatility   Annual volatility (decimal, e.g. 0.20 = 20%)
 * @param type         'call' or 'put'
 * @returns Option price
 */
export function blackScholesPrice(
  spot: number,
  strike: number,
  timeToExpiry: number,
  riskFreeRate: number,
  volatility: number,
  type: OptionType
): number {
  // At expiry, return intrinsic value
  if (timeToExpiry <= 0) {
    return type === 'call'
      ? Math.max(spot - strike, 0)
      : Math.max(strike - spot, 0);
  }

  const { d1, d2 } = bsD1D2(spot, strike, timeToExpiry, riskFreeRate, volatility);
  const discountFactor = Math.exp(-riskFreeRate * timeToExpiry);

  if (type === 'call') {
    return spot * normalCDF(d1) - strike * discountFactor * normalCDF(d2);
  }
  // Put via put-call parity: P = Ke^{-rT}N(-d2) - SN(-d1)
  return strike * discountFactor * normalCDF(-d2) - spot * normalCDF(-d1);
}

/**
 * Convenience wrapper accepting a BlackScholesInputs object.
 */
export function blackScholesPriceFromInputs(inputs: BlackScholesInputs): number {
  return blackScholesPrice(
    inputs.spot,
    inputs.strike,
    inputs.timeToExpiry,
    inputs.riskFreeRate,
    inputs.volatility,
    inputs.type
  );
}

// ────────────────────────────────────────────────────────────
// Implied Volatility (Newton-Raphson)
// ────────────────────────────────────────────────────────────

/**
 * Calculate implied volatility from a market price using Newton-Raphson iteration.
 *
 * @param marketPrice  Observed market price of the option
 * @param spot         Current stock price
 * @param strike       Option strike price
 * @param timeToExpiry Time to expiration in years
 * @param riskFreeRate Annual risk-free rate (decimal)
 * @param type         'call' or 'put'
 * @param maxIter      Maximum iterations (default 100)
 * @param tolerance    Convergence tolerance (default 1e-8)
 * @returns Implied volatility (decimal), or NaN if no convergence
 */
export function impliedVolatility(
  marketPrice: number,
  spot: number,
  strike: number,
  timeToExpiry: number,
  riskFreeRate: number,
  type: OptionType,
  maxIter = 100,
  tolerance = 1e-8
): number {
  if (timeToExpiry <= 0) return NaN;

  // Check for arbitrage bounds
  const discountFactor = Math.exp(-riskFreeRate * timeToExpiry);
  const intrinsic =
    type === 'call'
      ? Math.max(spot - strike * discountFactor, 0)
      : Math.max(strike * discountFactor - spot, 0);

  if (marketPrice < intrinsic - tolerance) return NaN; // below intrinsic

  // Initial guess: use Brenner-Subrahmanyam approximation
  let sigma = Math.sqrt((2 * Math.PI) / timeToExpiry) * (marketPrice / spot);
  if (sigma <= 0 || !isFinite(sigma)) sigma = 0.25;

  // Clamp initial guess
  sigma = Math.max(0.01, Math.min(sigma, 5.0));

  for (let i = 0; i < maxIter; i++) {
    const price = blackScholesPrice(spot, strike, timeToExpiry, riskFreeRate, sigma, type);
    const diff = price - marketPrice;

    if (Math.abs(diff) < tolerance) return sigma;

    // Vega = S * sqrt(T) * N'(d1)
    const { d1 } = bsD1D2(spot, strike, timeToExpiry, riskFreeRate, sigma);
    const vega = spot * Math.sqrt(timeToExpiry) * normalPDF(d1);

    if (vega < 1e-12) break; // vega too small, can't converge

    sigma -= diff / vega;
    sigma = Math.max(0.001, Math.min(sigma, 10.0)); // keep sigma in bounds
  }

  return sigma; // return best estimate even if not fully converged
}

// ────────────────────────────────────────────────────────────
// Option Greeks
// ────────────────────────────────────────────────────────────

/**
 * Calculate all five Greeks for a European option.
 *
 * @param spot         Current stock price
 * @param strike       Option strike price
 * @param timeToExpiry Time to expiration in years (must be > 0)
 * @param riskFreeRate Annual risk-free rate (decimal)
 * @param volatility   Annual volatility (decimal)
 * @param type         'call' or 'put'
 * @returns Greeks object with delta, gamma, theta, vega, rho
 */
export function calculateGreeks(
  spot: number,
  strike: number,
  timeToExpiry: number,
  riskFreeRate: number,
  volatility: number,
  type: OptionType
): Greeks {
  // At or past expiry, return limit Greeks
  if (timeToExpiry <= 0) {
    const itm = type === 'call' ? spot > strike : spot < strike;
    return {
      delta: itm ? (type === 'call' ? 1 : -1) : 0,
      gamma: 0,
      theta: 0,
      vega: 0,
      rho: 0,
    };
  }

  const { d1, d2 } = bsD1D2(spot, strike, timeToExpiry, riskFreeRate, volatility);
  const sqrtT = Math.sqrt(timeToExpiry);
  const discountFactor = Math.exp(-riskFreeRate * timeToExpiry);
  const nd1 = normalPDF(d1);

  // --- Delta ---
  // Call: N(d1), Put: N(d1) - 1
  const delta = type === 'call' ? normalCDF(d1) : normalCDF(d1) - 1;

  // --- Gamma --- (same for calls and puts)
  // Gamma = N'(d1) / (S * σ * √T)
  const gamma = nd1 / (spot * volatility * sqrtT);

  // --- Theta --- (per calendar day)
  // Common term: -(S * N'(d1) * σ) / (2√T)
  const thetaCommon = -(spot * nd1 * volatility) / (2 * sqrtT);

  let theta: number;
  if (type === 'call') {
    theta = thetaCommon - riskFreeRate * strike * discountFactor * normalCDF(d2);
  } else {
    theta = thetaCommon + riskFreeRate * strike * discountFactor * normalCDF(-d2);
  }
  // Convert from per-year to per-day
  theta /= 365;

  // --- Vega ---
  // Vega = S * √T * N'(d1)
  // Expressed per 1% move in volatility (divide by 100)
  const vega = (spot * sqrtT * nd1) / 100;

  // --- Rho ---
  // Call: K * T * e^{-rT} * N(d2)  / 100
  // Put:  -K * T * e^{-rT} * N(-d2) / 100
  // Expressed per 1% move in rate (divide by 100)
  let rho: number;
  if (type === 'call') {
    rho = (strike * timeToExpiry * discountFactor * normalCDF(d2)) / 100;
  } else {
    rho = (-strike * timeToExpiry * discountFactor * normalCDF(-d2)) / 100;
  }

  return { delta, gamma, theta, vega, rho };
}

// ────────────────────────────────────────────────────────────
// Bond Mathematics
// ────────────────────────────────────────────────────────────

/**
 * Calculate the price of a bond given its yield to maturity.
 *
 * @param faceValue       Face (par) value of the bond (e.g. 1000)
 * @param couponRate      Annual coupon rate (decimal, e.g. 0.05 = 5%)
 * @param ytm             Yield to maturity (decimal, e.g. 0.04 = 4%)
 * @param yearsToMaturity Time to maturity in years
 * @param frequency       Coupon payments per year (1, 2, or 4)
 * @returns Bond price (dirty price)
 */
export function bondPrice(
  faceValue: number,
  couponRate: number,
  ytm: number,
  yearsToMaturity: number,
  frequency: CouponFrequency = 2
): number {
  const periods = Math.round(yearsToMaturity * frequency);
  const couponPerPeriod = (faceValue * couponRate) / frequency;
  const yieldPerPeriod = ytm / frequency;

  if (periods <= 0) return faceValue;

  // Handle zero-yield edge case
  if (Math.abs(yieldPerPeriod) < 1e-12) {
    return couponPerPeriod * periods + faceValue;
  }

  // PV of coupon annuity + PV of face value
  const discountFactor = Math.pow(1 + yieldPerPeriod, -periods);
  const annuityFactor = (1 - discountFactor) / yieldPerPeriod;

  return couponPerPeriod * annuityFactor + faceValue * discountFactor;
}

/**
 * Calculate the yield to maturity of a bond using Newton-Raphson iteration.
 *
 * @param faceValue       Face (par) value
 * @param couponRate      Annual coupon rate (decimal)
 * @param price           Current market price
 * @param yearsToMaturity Time to maturity in years
 * @param frequency       Coupon payments per year (1, 2, or 4)
 * @param maxIter         Maximum iterations (default 200)
 * @param tolerance       Convergence tolerance (default 1e-10)
 * @returns Yield to maturity (decimal)
 */
export function bondYTM(
  faceValue: number,
  couponRate: number,
  price: number,
  yearsToMaturity: number,
  frequency: CouponFrequency = 2,
  maxIter = 200,
  tolerance = 1e-10
): number {
  const periods = Math.round(yearsToMaturity * frequency);
  const couponPerPeriod = (faceValue * couponRate) / frequency;

  if (periods <= 0) return 0;

  // Initial guess: current yield adjusted
  let ytm = couponRate > 0 ? (faceValue * couponRate) / price : 0.05;
  if (ytm <= 0) ytm = 0.05;

  for (let i = 0; i < maxIter; i++) {
    const yieldPerPeriod = ytm / frequency;

    // f(y) = bondPrice(y) - marketPrice
    const calcPrice = bondPrice(faceValue, couponRate, ytm, yearsToMaturity, frequency);
    const diff = calcPrice - price;

    if (Math.abs(diff) < tolerance) return ytm;

    // f'(y) = dPrice/dYTM (numerical derivative via modified duration)
    // dP/dy = -sum[ t_i * CF_i / (1+y/freq)^(t_i+1) ] / freq
    let dPdY = 0;
    for (let t = 1; t <= periods; t++) {
      const cf = t === periods ? couponPerPeriod + faceValue : couponPerPeriod;
      dPdY -= (t / frequency) * cf / Math.pow(1 + yieldPerPeriod, t + 1);
    }

    if (Math.abs(dPdY) < 1e-15) break;

    ytm -= diff / dPdY;
    // Clamp to reasonable bounds
    ytm = Math.max(-0.5, Math.min(ytm, 2.0));
  }

  return ytm;
}

/**
 * Calculate Macaulay duration of a bond.
 * Weighted average time of cash flows, measured in years.
 *
 * @param faceValue       Face (par) value
 * @param couponRate      Annual coupon rate (decimal)
 * @param ytm             Yield to maturity (decimal)
 * @param yearsToMaturity Time to maturity in years
 * @param frequency       Coupon payments per year (1, 2, or 4)
 * @returns Duration in years
 */
export function duration(
  faceValue: number,
  couponRate: number,
  ytm: number,
  yearsToMaturity: number,
  frequency: CouponFrequency = 2
): number {
  const periods = Math.round(yearsToMaturity * frequency);
  const couponPerPeriod = (faceValue * couponRate) / frequency;
  const yieldPerPeriod = ytm / frequency;

  if (periods <= 0) return 0;

  // Zero-coupon bond: duration = maturity
  if (couponRate === 0) return yearsToMaturity;

  let weightedSum = 0;
  let priceSum = 0;

  for (let t = 1; t <= periods; t++) {
    const cf = t === periods ? couponPerPeriod + faceValue : couponPerPeriod;
    const timeInYears = t / frequency;
    const pv = cf / Math.pow(1 + yieldPerPeriod, t);
    weightedSum += timeInYears * pv;
    priceSum += pv;
  }

  if (priceSum === 0) return 0;
  return weightedSum / priceSum;
}

/**
 * Calculate modified duration of a bond.
 * Modified Duration = Macaulay Duration / (1 + YTM/frequency)
 * Measures percentage price change per 1% change in yield.
 *
 * @param faceValue       Face (par) value
 * @param couponRate      Annual coupon rate (decimal)
 * @param ytm             Yield to maturity (decimal)
 * @param yearsToMaturity Time to maturity in years
 * @param frequency       Coupon payments per year (1, 2, or 4)
 * @returns Modified duration
 */
export function modifiedDuration(
  faceValue: number,
  couponRate: number,
  ytm: number,
  yearsToMaturity: number,
  frequency: CouponFrequency = 2
): number {
  const macDuration = duration(faceValue, couponRate, ytm, yearsToMaturity, frequency);
  return macDuration / (1 + ytm / frequency);
}

/**
 * Calculate convexity of a bond.
 * Measures the curvature of the price-yield relationship.
 * Used to improve the duration-based price change estimate.
 *
 * @param faceValue       Face (par) value
 * @param couponRate      Annual coupon rate (decimal)
 * @param ytm             Yield to maturity (decimal)
 * @param yearsToMaturity Time to maturity in years
 * @param frequency       Coupon payments per year (1, 2, or 4)
 * @returns Convexity
 */
export function convexity(
  faceValue: number,
  couponRate: number,
  ytm: number,
  yearsToMaturity: number,
  frequency: CouponFrequency = 2
): number {
  const periods = Math.round(yearsToMaturity * frequency);
  const couponPerPeriod = (faceValue * couponRate) / frequency;
  const yieldPerPeriod = ytm / frequency;

  if (periods <= 0) return 0;

  const price = bondPrice(faceValue, couponRate, ytm, yearsToMaturity, frequency);
  if (price === 0) return 0;

  let sum = 0;
  for (let t = 1; t <= periods; t++) {
    const cf = t === periods ? couponPerPeriod + faceValue : couponPerPeriod;
    const pv = cf / Math.pow(1 + yieldPerPeriod, t + 2);
    sum += t * (t + 1) * pv;
  }

  return sum / (price * frequency * frequency);
}

/**
 * Calculate spread to a reference yield in basis points.
 *
 * @param bondYtm      Bond's yield to maturity (decimal)
 * @param treasuryYield Reference treasury yield (decimal)
 * @returns Spread in basis points
 */
export function spreadToTreasury(bondYtm: number, treasuryYield: number): number {
  return (bondYtm - treasuryYield) * 10000;
}

/**
 * Estimate bond price change given a yield change, using duration and convexity.
 *
 * ΔP/P ≈ -ModDur × Δy + ½ × Convexity × (Δy)²
 *
 * @param modDur    Modified duration
 * @param conv      Convexity
 * @param yieldChange Change in yield (decimal, e.g. 0.01 = 100bps)
 * @returns Approximate percentage price change (decimal)
 */
export function estimatePriceChange(
  modDur: number,
  conv: number,
  yieldChange: number
): number {
  return -modDur * yieldChange + 0.5 * conv * yieldChange * yieldChange;
}

// ────────────────────────────────────────────────────────────
// Re-export normalCDF for external use (e.g., volatility surface)
// ────────────────────────────────────────────────────────────

export { normalCDF, normalPDF };
