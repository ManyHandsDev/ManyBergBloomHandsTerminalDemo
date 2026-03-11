import { NextRequest, NextResponse } from 'next/server';
import { getPortfolios, createPortfolio, updatePortfolio, deletePortfolio, getPortfolio, initDatabase } from '@/market-data/db';

// Ensure database is initialized
initDatabase();

// Seed default portfolio if none exist
const existing = getPortfolios();
if (existing.length === 0) {
  const p = createPortfolio('My Portfolio');
  updatePortfolio(p.id, {
    positions: [
      { ticker: 'AAPL', shares: 100, avgCost: 175.5, side: 'long' },
      { ticker: 'MSFT', shares: 50, avgCost: 380.25, side: 'long' },
      { ticker: 'GOOGL', shares: 75, avgCost: 155.0, side: 'long' },
      { ticker: 'NVDA', shares: 25, avgCost: 750.0, side: 'long' },
    ],
  });
}

export async function GET() {
  const data = getPortfolios();
  return NextResponse.json({ data });
}

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  if (!body?.name) {
    return NextResponse.json(
      { error: 'Portfolio name is required', code: 'MISSING_NAME' },
      { status: 400 }
    );
  }
  const portfolio = createPortfolio(body.name);
  if (body.positions) {
    updatePortfolio(portfolio.id, { positions: body.positions });
  }
  const result = getPortfolio(portfolio.id)!;
  return NextResponse.json({ data: result }, { status: 201 });
}

export async function PUT(request: NextRequest) {
  const body = await request.json().catch(() => null);
  if (!body?.id) {
    return NextResponse.json(
      { error: 'Portfolio not found', code: 'NOT_FOUND' },
      { status: 404 }
    );
  }
  const updated = updatePortfolio(body.id, {
    name: body.name,
    positions: body.positions,
  });
  if (!updated) {
    return NextResponse.json(
      { error: 'Portfolio not found', code: 'NOT_FOUND' },
      { status: 404 }
    );
  }
  return NextResponse.json({ data: updated });
}

export async function DELETE(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get('id');
  if (!id || !deletePortfolio(id)) {
    return NextResponse.json(
      { error: 'Portfolio not found', code: 'NOT_FOUND' },
      { status: 404 }
    );
  }
  return NextResponse.json({ success: true });
}
