import { NextRequest, NextResponse } from 'next/server';
import type { FinancialStatement } from '@/shared/types';
import type { FmpFinancialRaw } from '@/market-data/types';
import { fetchIncomeStatement, fetchBalanceSheet, fetchCashFlow } from '@/market-data/clients/fmp';
import { shouldUseMockData, generateFinancials } from '@/market-data/mock';

function mapFmpFinancial(raw: FmpFinancialRaw, period: string): FinancialStatement {
  return {
    date: raw.date,
    period: period as 'annual' | 'quarterly',
    reportedCurrency: raw.reportedCurrency ?? 'USD',
    revenue: raw.revenue,
    costOfRevenue: raw.costOfRevenue,
    grossProfit: raw.grossProfit,
    operatingIncome: raw.operatingIncome,
    netIncome: raw.netIncome,
    eps: raw.eps,
    epsDiluted: raw.epsDiluted ?? raw.epsdiluted,
    ebitda: raw.ebitda,
    totalAssets: raw.totalAssets,
    totalLiabilities: raw.totalLiabilities,
    totalEquity: raw.totalEquity,
    totalDebt: raw.totalDebt,
    cashAndEquivalents: raw.cashAndCashEquivalents,
    operatingCashFlow: raw.operatingCashFlow,
    capitalExpenditure: raw.capitalExpenditure,
    freeCashFlow: raw.freeCashFlow,
    dividendsPaid: raw.dividendsPaid,
  };
}

export async function GET(
  request: NextRequest,
  { params }: { params: { ticker: string } }
) {
  const { ticker } = params;
  const { searchParams } = new URL(request.url);
  const statement = searchParams.get('statement') ?? 'income';
  const period = searchParams.get('period') ?? 'annual';
  const limit = Math.min(parseInt(searchParams.get('limit') ?? '8', 10), 20);

  if (!ticker || ticker.length > 10) {
    return NextResponse.json(
      { error: 'Invalid ticker', code: 'INVALID_TICKER' },
      { status: 400 }
    );
  }

  const symbol = ticker.toUpperCase();

  if (shouldUseMockData()) {
    return NextResponse.json({ data: generateFinancials(symbol, statement, period, limit) });
  }

  try {
    const fetchFn = statement === 'balance' ? fetchBalanceSheet
      : statement === 'cashflow' ? fetchCashFlow
      : fetchIncomeStatement;

    const raw = await fetchFn(symbol, period as 'annual' | 'quarterly', limit);
    const data = raw.map((r) => mapFmpFinancial(r, period));
    return NextResponse.json({ data });
  } catch (error) {
    console.error(`FMP financials failed for ${symbol}, falling back to mock:`, error);
    return NextResponse.json({ data: generateFinancials(symbol, statement, period, limit) });
  }
}
