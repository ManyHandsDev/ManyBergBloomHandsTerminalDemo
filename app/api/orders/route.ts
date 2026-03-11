import { NextRequest, NextResponse } from 'next/server';
import type { Order } from '@/shared/types';
import { createSeededRng } from '@/shared/seededRng';

// In-memory store
const orders = new Map<string, Order>();

export async function GET() {
  const data = Array.from(orders.values()).sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
  return NextResponse.json({ data });
}

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  if (!body?.ticker || !body?.side || !body?.quantity) {
    return NextResponse.json(
      { error: 'Missing required fields: ticker, side, quantity', code: 'MISSING_FIELDS' },
      { status: 400 }
    );
  }

  const SEED_PRICES: Record<string, number> = {
    AAPL: 185, MSFT: 420, GOOGL: 175, AMZN: 190, NVDA: 880,
    META: 500, TSLA: 250, JPM: 195, V: 280, SPY: 510,
  };
  const fillPrice = SEED_PRICES[body.ticker.toUpperCase()] ?? (100 + createSeededRng(body.ticker.toUpperCase())() * 200);

  const order: Order = {
    id: crypto.randomUUID(),
    ticker: body.ticker.toUpperCase(),
    side: body.side,
    type: body.type ?? 'market',
    quantity: body.quantity,
    limitPrice: body.limitPrice ?? null,
    stopPrice: body.stopPrice ?? null,
    status: body.type === 'market' ? 'filled' : 'pending',
    filledPrice: body.type === 'market' ? parseFloat(fillPrice.toFixed(2)) : null,
    filledAt: body.type === 'market' ? new Date().toISOString() : null,
    createdAt: new Date().toISOString(),
  };
  orders.set(order.id, order);
  return NextResponse.json({ data: order }, { status: 201 });
}
