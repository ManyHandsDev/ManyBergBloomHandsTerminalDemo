import { NextRequest, NextResponse } from 'next/server';
import type { BondData } from '@/shared/types';

const MOCK_BONDS: BondData[] = [
  { cusip: '912810TM1', issuer: 'US Treasury', coupon: 4.25, maturityDate: '2028-11-15', yieldToMaturity: 4.15, price: 100.45, rating: 'AAA', duration: 3.8, convexity: 0.18, spread: null, type: 'treasury' },
  { cusip: '912810TP4', issuer: 'US Treasury', coupon: 4.5, maturityDate: '2033-11-15', yieldToMaturity: 4.35, price: 101.2, rating: 'AAA', duration: 8.1, convexity: 0.82, spread: null, type: 'treasury' },
  { cusip: '037833AK6', issuer: 'Apple Inc', coupon: 3.85, maturityDate: '2030-08-01', yieldToMaturity: 4.45, price: 96.8, rating: 'AA+', duration: 5.4, convexity: 0.38, spread: 55, type: 'corporate' },
  { cusip: '594918BP8', issuer: 'Microsoft Corp', coupon: 3.5, maturityDate: '2032-06-15', yieldToMaturity: 4.25, price: 95.1, rating: 'AAA', duration: 6.8, convexity: 0.55, spread: 40, type: 'corporate' },
  { cusip: '13063DPZ3', issuer: 'State of California', coupon: 3.0, maturityDate: '2035-04-01', yieldToMaturity: 3.45, price: 97.2, rating: 'AA-', duration: 7.5, convexity: 0.72, spread: 65, type: 'municipal' },
];

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => ({}));
  let results = [...MOCK_BONDS];

  if (body.type) {
    results = results.filter((b) => b.type === body.type);
  }
  if (body.ratingMin) {
    results = results.filter((b) => b.rating !== null);
  }

  return NextResponse.json({ data: results });
}
