import { NextRequest, NextResponse } from 'next/server';
import type { LaunchpadLayout } from '@/shared/types';

// In-memory store for the single launchpad layout
let layout: LaunchpadLayout = {
  widgets: [
    { i: 'w1', x: 0, y: 0, w: 4, h: 3, widgetType: 'quote', config: { ticker: 'AAPL' } },
    { i: 'w2', x: 4, y: 0, w: 4, h: 3, widgetType: 'chart', config: { ticker: 'MSFT', period: '1M' } },
    { i: 'w3', x: 8, y: 0, w: 4, h: 3, widgetType: 'news', config: { topic: 'markets' } },
    { i: 'w4', x: 0, y: 3, w: 6, h: 3, widgetType: 'watchlist', config: { id: 'default' } },
    { i: 'w5', x: 6, y: 3, w: 6, h: 3, widgetType: 'alert', config: {} },
  ],
  updatedAt: new Date().toISOString(),
};

export async function GET() {
  return NextResponse.json({ data: layout });
}

export async function PUT(request: NextRequest) {
  const body = await request.json().catch(() => null);
  if (!body?.widgets || !Array.isArray(body.widgets)) {
    return NextResponse.json(
      { error: 'widgets array is required', code: 'MISSING_WIDGETS' },
      { status: 400 }
    );
  }
  layout = {
    widgets: body.widgets,
    updatedAt: new Date().toISOString(),
  };
  return NextResponse.json({ data: layout });
}
