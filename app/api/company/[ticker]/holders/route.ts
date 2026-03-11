import { NextRequest, NextResponse } from 'next/server';
import type { HolderRecord } from '@/shared/types';
import { createSeededRng } from '@/shared/seededRng';

const INSTITUTIONS = [
  'Vanguard Group', 'BlackRock', 'State Street', 'Fidelity', 'Capital Research',
  'T. Rowe Price', 'Geode Capital', 'Northern Trust', 'JP Morgan', 'Bank of America',
];

const INSIDERS = [
  { name: 'John CEO', title: 'CEO' },
  { name: 'Jane CFO', title: 'CFO' },
  { name: 'Bob CTO', title: 'CTO' },
  { name: 'Alice COO', title: 'COO' },
  { name: 'Tom Director', title: 'Director' },
];

function generateHolders(ticker: string): HolderRecord[] {
  const records: HolderRecord[] = [];
  const rng = createSeededRng(`${ticker}-holders`);
  const totalShares = 1e9 + (ticker.charCodeAt(0) % 26) * 5e8;

  // Institutional holders
  let remainingPct = 65;
  for (let i = 0; i < INSTITUTIONS.length; i++) {
    const pct = i === 0 ? 8 + rng() * 4 : Math.max(0.5, remainingPct / (INSTITUTIONS.length - i) * (0.5 + rng()));
    remainingPct -= pct;
    const shares = Math.floor(totalShares * pct / 100);
    records.push({
      name: INSTITUTIONS[i],
      shares,
      percentOwnership: parseFloat(pct.toFixed(2)),
      changeShares: Math.floor((rng() - 0.3) * shares * 0.05),
      dateReported: new Date(Date.now() - i * 30 * 86400000).toISOString().slice(0, 10),
      type: 'institutional',
    });
  }

  // Insider holders
  for (let i = 0; i < INSIDERS.length; i++) {
    const pct = 0.1 + rng() * 2;
    const shares = Math.floor(totalShares * pct / 100);
    records.push({
      name: `${INSIDERS[i].name} (${INSIDERS[i].title})`,
      shares,
      percentOwnership: parseFloat(pct.toFixed(2)),
      changeShares: i < 2 ? Math.floor((rng() - 0.5) * 50000) : null,
      dateReported: new Date(Date.now() - i * 45 * 86400000).toISOString().slice(0, 10),
      type: 'insider',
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
  const data = generateHolders(ticker.toUpperCase());
  return NextResponse.json({ data });
}
