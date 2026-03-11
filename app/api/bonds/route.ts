import { NextRequest, NextResponse } from 'next/server';
import type { BondData } from '@/shared/types';
import { shouldUseMockData, generateBonds } from '@/market-data/mock';

// Note: Real bond data requires premium APIs (Bloomberg/Refinitiv).
// Treasury yield data comes from the free Treasury API via the yields endpoint.
// For individual bond pricing, we use the mock generator which provides
// realistic synthetic data. This can be swapped for a real provider later.

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const type = searchParams.get('type');

  // Bonds always use mock data since individual bond pricing
  // requires premium data feeds not available on free tiers
  let data: BondData[] = generateBonds();
  if (type) {
    data = data.filter((b) => b.type === type);
  }
  return NextResponse.json({ data });
}
