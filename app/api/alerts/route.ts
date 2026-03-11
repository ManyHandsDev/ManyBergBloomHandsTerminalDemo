import { NextRequest, NextResponse } from 'next/server';
import type { AlertRule } from '@/shared/types';

// In-memory store
const alertRules = new Map<string, AlertRule>();

// Seed with example alerts
alertRules.set('alert-1', {
  id: 'alert-1',
  ticker: 'AAPL',
  condition: 'above',
  threshold: 200,
  enabled: true,
  createdAt: '2026-02-01T10:00:00Z',
});
alertRules.set('alert-2', {
  id: 'alert-2',
  ticker: 'TSLA',
  condition: 'below',
  threshold: 200,
  enabled: true,
  createdAt: '2026-02-15T14:00:00Z',
});

export async function GET() {
  const data = Array.from(alertRules.values());
  return NextResponse.json({ data });
}

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  if (!body?.ticker || !body?.condition || body?.threshold == null) {
    return NextResponse.json(
      { error: 'Missing required fields: ticker, condition, threshold', code: 'MISSING_FIELDS' },
      { status: 400 }
    );
  }
  const id = crypto.randomUUID();
  const rule: AlertRule = {
    id,
    ticker: body.ticker.toUpperCase(),
    condition: body.condition,
    threshold: body.threshold,
    enabled: body.enabled ?? true,
    createdAt: new Date().toISOString(),
  };
  alertRules.set(id, rule);
  return NextResponse.json({ data: rule }, { status: 201 });
}

export async function DELETE(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get('id');
  if (!id || !alertRules.has(id)) {
    return NextResponse.json(
      { error: 'Alert rule not found', code: 'NOT_FOUND' },
      { status: 404 }
    );
  }
  alertRules.delete(id);
  return NextResponse.json({ success: true });
}
