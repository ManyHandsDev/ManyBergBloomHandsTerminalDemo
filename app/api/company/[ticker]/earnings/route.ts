import { NextRequest, NextResponse } from 'next/server';
import type { EarningsRecord } from '@/shared/types';
import { createSeededRng } from '@/shared/seededRng';

function generateEarnings(ticker: string): EarningsRecord[] {
  const records: EarningsRecord[] = [];
  const rng = createSeededRng(`${ticker}-earnings`);
  const baseEps = 1.5 + (ticker.charCodeAt(0) % 26) * 0.2;
  const baseRevenue = 10e9 + (ticker.charCodeAt(0) % 26) * 5e9;

  for (let i = 0; i < 8; i++) {
    const year = 2025 - Math.floor(i / 4);
    const q = 4 - (i % 4);
    const growth = 1 + (8 - i) * 0.03;
    const epsEst = parseFloat((baseEps * growth).toFixed(2));
    const surprise = (rng() - 0.3) * 10; // slight positive bias
    const epsActual = parseFloat((epsEst * (1 + surprise / 100)).toFixed(2));
    const revEst = parseFloat((baseRevenue * growth).toFixed(0));
    const revActual = parseFloat((revEst * (1 + (rng() - 0.4) * 0.06)).toFixed(0));

    records.push({
      date: `${year}-${String(q * 3).padStart(2, '0')}-15`,
      quarter: `Q${q} ${year}`,
      epsEstimate: epsEst,
      epsActual: i < 6 ? epsActual : null, // future quarters have no actual
      revenueEstimate: revEst,
      revenueActual: i < 6 ? revActual : null,
      surprise: i < 6 ? parseFloat(surprise.toFixed(2)) : null,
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
  const data = generateEarnings(ticker.toUpperCase());
  return NextResponse.json({ data });
}
