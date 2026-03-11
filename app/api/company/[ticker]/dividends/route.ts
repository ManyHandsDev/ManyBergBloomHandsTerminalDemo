import { NextRequest, NextResponse } from 'next/server';
import type { DividendRecord } from '@/shared/types';
import { createSeededRng } from '@/shared/seededRng';

function generateDividends(ticker: string): DividendRecord[] {
  const records: DividendRecord[] = [];
  const rng = createSeededRng(`${ticker}-dividends`);
  const baseAmount = 0.2 + (ticker.charCodeAt(0) % 26) * 0.05;
  const hasDividend = ticker.charCodeAt(0) % 3 !== 0; // ~2/3 of tickers pay dividends

  if (!hasDividend) return [];

  for (let i = 0; i < 12; i++) {
    const year = 2025 - Math.floor(i / 4);
    const q = 4 - (i % 4);
    const monthNum = q * 3;
    const exDate = `${year}-${String(monthNum).padStart(2, '0')}-15`;
    const payDate = `${year}-${String(monthNum).padStart(2, '0')}-28`;
    const amount = parseFloat((baseAmount * (1 + (12 - i) * 0.01)).toFixed(4));

    records.push({
      date: exDate,
      paymentDate: payDate,
      amount,
      frequency: 'quarterly',
      yield: parseFloat((amount * 4 / (100 + rng() * 200) * 100).toFixed(2)),
    });
  }
  return records;
}

export async function GET(
  _request: NextRequest,
  { params }: { params: { ticker: string } }
) {
  const { ticker } = params;
  if (!ticker || ticker.length > 10) {
    return NextResponse.json(
      { error: 'Invalid ticker', code: 'INVALID_TICKER' },
      { status: 400 }
    );
  }
  const data = generateDividends(ticker.toUpperCase());
  return NextResponse.json({ data });
}
