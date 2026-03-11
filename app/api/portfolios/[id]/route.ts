import { NextRequest, NextResponse } from 'next/server';
import { getPortfolio } from '@/market-data/db';

export async function GET(
  _request: NextRequest,
  { params }: { params: { id: string } }
) {
  const { id } = params;
  const portfolio = getPortfolio(id);

  if (!portfolio) {
    return NextResponse.json(
      { error: 'Portfolio not found', code: 'NOT_FOUND' },
      { status: 404 }
    );
  }

  return NextResponse.json({ data: portfolio });
}
