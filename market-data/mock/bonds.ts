import type { BondData, YieldCurvePoint } from '@/shared/types';
import { TREASURY_MATURITIES } from '@/shared/constants';

function hash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (Math.imul(31, h) + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

const ISSUERS = ['US Treasury', 'Apple Inc.', 'Microsoft Corp.', 'Goldman Sachs', 'JP Morgan', 'Bank of America', 'AT&T Inc.', 'Verizon', 'Johnson & Johnson', 'Procter & Gamble'];
const RATINGS = ['AAA', 'AA+', 'AA', 'AA-', 'A+', 'A', 'A-', 'BBB+', 'BBB', 'BBB-'];
const BOND_TYPES: BondData['type'][] = ['treasury', 'corporate', 'municipal', 'agency'];

/**
 * Generate synthetic bond data.
 */
export function generateBonds(count: number = 20): BondData[] {
  return Array.from({ length: count }, (_, i) => {
    const h = hash(`bond${i}`);
    const isTreasury = i < 5;
    const coupon = isTreasury ? 2 + (h % 30) / 10 : 3 + (h % 50) / 10;
    const ytm = coupon + (h % 20 - 10) / 100;
    const yearsToMaturity = 1 + (h % 29);
    const matDate = new Date();
    matDate.setFullYear(matDate.getFullYear() + yearsToMaturity);

    return {
      cusip: `${String(h).padStart(9, '0').slice(0, 9)}`,
      issuer: isTreasury ? 'US Treasury' : ISSUERS[i % ISSUERS.length],
      coupon: Math.round(coupon * 1000) / 1000,
      maturityDate: matDate.toISOString().slice(0, 10),
      yieldToMaturity: Math.round(ytm * 1000) / 1000,
      price: Math.round((100 + (coupon - ytm) * yearsToMaturity * 0.8) * 100) / 100,
      rating: isTreasury ? 'AAA' : RATINGS[i % RATINGS.length],
      duration: Math.round(yearsToMaturity * 0.85 * 100) / 100,
      convexity: Math.round(yearsToMaturity * yearsToMaturity * 0.012 * 100) / 100,
      spread: isTreasury ? null : Math.round((30 + (h % 200)) * 100) / 100,
      type: isTreasury ? 'treasury' : BOND_TYPES[(i % 3) + 1],
    };
  });
}

/**
 * Generate a yield curve from Treasury maturities.
 * Returns points for the current date with realistic yield values.
 */
export function generateYieldCurve(date?: string): YieldCurvePoint[] {
  const curveDate = date ?? new Date().toISOString().slice(0, 10);
  const h = hash(curveDate);

  // Base yields: short-end ~4.5%, belly ~4.2%, long-end ~4.5% (slight inversion)
  const baseYields: Record<string, number> = {
    '1_month': 4.50,
    '3_month': 4.48,
    '6_month': 4.40,
    '1_year': 4.25,
    '2_year': 4.15,
    '5_year': 4.10,
    '10_year': 4.20,
    '30_year': 4.45,
  };

  return Object.entries(TREASURY_MATURITIES).map(([key, meta]) => {
    const base = baseYields[key] ?? 4.20;
    const noise = ((h % 20) - 10) / 100; // ±0.10% variation
    return {
      maturity: meta.label,
      maturityYears: meta.years,
      yield: Math.round((base + noise) * 1000) / 1000,
      date: curveDate,
    };
  });
}

/**
 * Generate historical yield curves for a date range.
 */
export function generateHistoricalYieldCurves(days: number = 30): YieldCurvePoint[][] {
  const curves: YieldCurvePoint[][] = [];
  const now = Date.now();

  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now - i * 86400000);
    curves.push(generateYieldCurve(d.toISOString().slice(0, 10)));
  }

  return curves;
}
