import { NextRequest, NextResponse } from 'next/server';
import type { Watchlist } from '@/shared/types';

// In-memory store
const watchlists = new Map<string, Watchlist>();

// Seed with a default watchlist
watchlists.set('default', {
  id: 'default',
  name: 'Tech Watchlist',
  tickers: ['AAPL', 'MSFT', 'GOOGL', 'AMZN', 'NVDA', 'META', 'TSLA'],
  createdAt: '2025-01-15T10:00:00Z',
});

export async function GET() {
  const data = Array.from(watchlists.values());
  return NextResponse.json({ data });
}

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  if (!body?.name) {
    return NextResponse.json(
      { error: 'Watchlist name is required', code: 'MISSING_NAME' },
      { status: 400 }
    );
  }
  const id = crypto.randomUUID();
  const watchlist: Watchlist = {
    id,
    name: body.name,
    tickers: body.tickers ?? [],
    createdAt: new Date().toISOString(),
  };
  watchlists.set(id, watchlist);
  return NextResponse.json({ data: watchlist }, { status: 201 });
}

export async function DELETE(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get('id');
  if (!id || !watchlists.has(id)) {
    return NextResponse.json(
      { error: 'Watchlist not found', code: 'NOT_FOUND' },
      { status: 404 }
    );
  }
  watchlists.delete(id);
  return NextResponse.json({ success: true });
}
