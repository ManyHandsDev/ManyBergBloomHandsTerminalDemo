'use client';

import { useState, useMemo } from 'react';
import type { FunctionScreenProps } from '@/core/types';
import { useFinancials, useCompanyProfile } from '@/market-data/hooks';
import { formatCompact, formatNumber, formatPercent } from '@/shared/format';
import type { FinancialStatement } from '@/shared/types';

// ---------------------------------------------------------------------------
// Metric box component
// ---------------------------------------------------------------------------

interface MetricBoxProps {
  label: string;
  value: string;
  sub?: string;
  negative?: boolean;
}

function MetricBox({ label, value, sub, negative }: MetricBoxProps) {
  return (
    <div className="border border-bb-border bg-bb-bg-alt px-3 py-2">
      <div className="text-bb-muted text-2xs uppercase tracking-wide">{label}</div>
      <div className={`text-sm font-medium mt-0.5 ${negative ? 'text-bb-red' : 'text-bb-white'}`}>
        {value}
      </div>
      {sub && <div className="text-bb-muted-2 text-2xs mt-0.5">{sub}</div>}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function margin(num: number | null | undefined, denom: number | null | undefined): number | null {
  if (num == null || denom == null || denom === 0) return null;
  return num / denom;
}

function fmtMargin(num: number | null | undefined, denom: number | null | undefined): string {
  const m = margin(num, denom);
  if (m == null) return '—';
  return (m * 100).toFixed(1) + '%';
}

function fmtRatio(num: number | null | undefined, denom: number | null | undefined, decimals = 2): string {
  if (num == null || denom == null || denom === 0) return '—';
  return (num / denom).toFixed(decimals) + 'x';
}

// ---------------------------------------------------------------------------
// FA screen
// ---------------------------------------------------------------------------

export default function FA({ ticker }: FunctionScreenProps) {
  const [activeTab, setActiveTab] = useState<'overview' | 'income' | 'balance' | 'cashflow'>('overview');
  const [period, setPeriod] = useState<'annual' | 'quarterly'>('annual');

  const profile = useCompanyProfile(ticker);
  const income = useFinancials(ticker, 'income', period);
  const balance = useFinancials(ticker, 'balance', period);
  const cashflow = useFinancials(ticker, 'cashflow', period);

  if (!ticker) {
    return (
      <div className="h-full flex items-center justify-center text-bb-muted-2 text-xs">
        No security loaded — type a ticker in the command bar
      </div>
    );
  }

  const isLoading = income.isLoading || balance.isLoading || cashflow.isLoading;
  const hasError = income.error || balance.error || cashflow.error;

  if (isLoading) {
    return (
      <div className="h-full flex items-center justify-center text-bb-muted text-xs">
        Loading financial data for {ticker}...
      </div>
    );
  }

  if (hasError) {
    return (
      <div className="h-full flex items-center justify-center text-bb-red text-xs">
        Error loading financials: {(income.error ?? balance.error ?? cashflow.error)?.message}
      </div>
    );
  }

  const latestIncome = income.data?.[0];
  const latestBalance = balance.data?.[0];
  const latestCashflow = cashflow.data?.[0];
  const prevIncome = income.data?.[1];
  const prof = profile.data;

  return (
    <div className="h-full flex flex-col overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-2 py-1 border-b border-bb-border shrink-0">
        <div className="flex items-center gap-3">
          <span className="text-bb-amber text-sm font-medium">FA</span>
          <span className="text-bb-white text-sm">{ticker}</span>
          {prof && <span className="text-bb-muted text-xs">{prof.name}</span>}
        </div>
        <div className="flex gap-1">
          {(['overview', 'income', 'balance', 'cashflow'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-2 py-0.5 text-2xs uppercase tracking-wide border ${
                activeTab === tab
                  ? 'text-bb-amber border-bb-amber'
                  : 'text-bb-muted border-bb-border hover:text-bb-white'
              }`}
            >
              {tab === 'overview' ? 'Key Metrics' : tab === 'income' ? 'Income' : tab === 'balance' ? 'Balance' : 'Cash Flow'}
            </button>
          ))}
        </div>
      </div>

      {/* Period toggle */}
      <div className="flex items-center gap-2 px-2 py-1 border-b border-bb-border shrink-0">
        <span className="text-bb-muted text-2xs">PERIOD:</span>
        {(['annual', 'quarterly'] as const).map((p) => (
          <button
            key={p}
            onClick={() => setPeriod(p)}
            className={`px-2 py-0.5 text-2xs uppercase ${
              period === p ? 'text-bb-amber' : 'text-bb-muted hover:text-bb-white'
            }`}
          >
            {p}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-auto p-2">
        {activeTab === 'overview' && (
          <OverviewTab
            ticker={ticker}
            latestIncome={latestIncome}
            prevIncome={prevIncome}
            latestBalance={latestBalance}
            latestCashflow={latestCashflow}
            profile={prof}
          />
        )}
        {activeTab === 'income' && <StatementTable data={income.data ?? []} type="income" />}
        {activeTab === 'balance' && <StatementTable data={balance.data ?? []} type="balance" />}
        {activeTab === 'cashflow' && <StatementTable data={cashflow.data ?? []} type="cashflow" />}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Overview key metrics grid
// ---------------------------------------------------------------------------

interface OverviewTabProps {
  ticker: string;
  latestIncome?: FinancialStatement;
  prevIncome?: FinancialStatement;
  latestBalance?: FinancialStatement;
  latestCashflow?: FinancialStatement;
  profile?: { peRatio: number | null; beta: number | null; dividendYield: number | null; marketCap: number; epsTrailing: number | null };
}

function OverviewTab({ latestIncome, prevIncome, latestBalance, latestCashflow, profile }: OverviewTabProps) {
  // Revenue growth
  const revGrowth = latestIncome?.revenue != null && prevIncome?.revenue != null && prevIncome.revenue !== 0
    ? (latestIncome.revenue - prevIncome.revenue) / Math.abs(prevIncome.revenue)
    : null;

  return (
    <div className="space-y-3">
      {/* Valuation */}
      <div>
        <div className="text-bb-amber text-2xs uppercase tracking-wide mb-1">Valuation</div>
        <div className="grid grid-cols-4 gap-1">
          <MetricBox label="P/E Ratio" value={profile?.peRatio != null ? formatNumber(profile.peRatio, 1) : '—'} />
          <MetricBox label="EPS (TTM)" value={profile?.epsTrailing != null ? formatNumber(profile.epsTrailing, 2) : (latestIncome?.eps != null ? formatNumber(latestIncome.eps, 2) : '—')} />
          <MetricBox label="Market Cap" value={profile?.marketCap != null ? formatCompact(profile.marketCap) : '—'} />
          <MetricBox label="Beta" value={profile?.beta != null ? formatNumber(profile.beta, 2) : '—'} />
        </div>
      </div>

      {/* Income Metrics */}
      <div>
        <div className="text-bb-amber text-2xs uppercase tracking-wide mb-1">Income Statement</div>
        <div className="grid grid-cols-4 gap-1">
          <MetricBox label="Revenue" value={formatCompact(latestIncome?.revenue)} sub={latestIncome?.date ? `FY ${latestIncome.date.slice(0, 4)}` : undefined} />
          <MetricBox
            label="Rev Growth"
            value={revGrowth != null ? formatPercent(revGrowth) : '—'}
            negative={revGrowth != null && revGrowth < 0}
          />
          <MetricBox label="EBITDA" value={formatCompact(latestIncome?.ebitda)} />
          <MetricBox label="Net Income" value={formatCompact(latestIncome?.netIncome)} negative={(latestIncome?.netIncome ?? 0) < 0} />
        </div>
      </div>

      {/* Margins */}
      <div>
        <div className="text-bb-amber text-2xs uppercase tracking-wide mb-1">Profitability Margins</div>
        <div className="grid grid-cols-4 gap-1">
          <MetricBox label="Gross Margin" value={fmtMargin(latestIncome?.grossProfit, latestIncome?.revenue)} />
          <MetricBox label="Operating Margin" value={fmtMargin(latestIncome?.operatingIncome, latestIncome?.revenue)} />
          <MetricBox label="Net Margin" value={fmtMargin(latestIncome?.netIncome, latestIncome?.revenue)} negative={margin(latestIncome?.netIncome, latestIncome?.revenue) != null && margin(latestIncome?.netIncome, latestIncome?.revenue)! < 0} />
          <MetricBox label="EBITDA Margin" value={fmtMargin(latestIncome?.ebitda, latestIncome?.revenue)} />
        </div>
      </div>

      {/* Balance Sheet / Returns */}
      <div>
        <div className="text-bb-amber text-2xs uppercase tracking-wide mb-1">Balance Sheet & Returns</div>
        <div className="grid grid-cols-4 gap-1">
          <MetricBox label="Total Assets" value={formatCompact(latestBalance?.totalAssets)} />
          <MetricBox label="Total Debt" value={formatCompact(latestBalance?.totalDebt)} />
          <MetricBox label="D/E Ratio" value={fmtRatio(latestBalance?.totalDebt, latestBalance?.totalEquity)} negative={(latestBalance?.totalDebt ?? 0) > (latestBalance?.totalEquity ?? 1) * 2} />
          <MetricBox label="ROE" value={fmtMargin(latestIncome?.netIncome, latestBalance?.totalEquity)} negative={margin(latestIncome?.netIncome, latestBalance?.totalEquity) != null && margin(latestIncome?.netIncome, latestBalance?.totalEquity)! < 0} />
        </div>
      </div>

      {/* Cash Flow */}
      <div>
        <div className="text-bb-amber text-2xs uppercase tracking-wide mb-1">Cash Flow</div>
        <div className="grid grid-cols-4 gap-1">
          <MetricBox label="Operating CF" value={formatCompact(latestCashflow?.operatingCashFlow)} negative={(latestCashflow?.operatingCashFlow ?? 0) < 0} />
          <MetricBox label="CapEx" value={formatCompact(latestCashflow?.capitalExpenditure)} />
          <MetricBox label="Free Cash Flow" value={formatCompact(latestCashflow?.freeCashFlow)} negative={(latestCashflow?.freeCashFlow ?? 0) < 0} />
          <MetricBox label="Div Yield" value={profile?.dividendYield != null ? profile.dividendYield.toFixed(2) + '%' : '—'} />
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Statement table (used for income/balance/cashflow tabs within FA)
// ---------------------------------------------------------------------------

function StatementTable({ data, type }: { data: FinancialStatement[]; type: 'income' | 'balance' | 'cashflow' }) {
  const rows = useMemo(() => {
    if (type === 'income') {
      return [
        { label: 'Revenue', key: 'revenue' as const },
        { label: 'Cost of Revenue', key: 'costOfRevenue' as const },
        { label: 'Gross Profit', key: 'grossProfit' as const },
        { label: 'Operating Income', key: 'operatingIncome' as const },
        { label: 'EBITDA', key: 'ebitda' as const },
        { label: 'Net Income', key: 'netIncome' as const },
        { label: 'EPS', key: 'eps' as const },
        { label: 'EPS Diluted', key: 'epsDiluted' as const },
      ];
    } else if (type === 'balance') {
      return [
        { label: 'Total Assets', key: 'totalAssets' as const },
        { label: 'Cash & Equivalents', key: 'cashAndEquivalents' as const },
        { label: 'Total Liabilities', key: 'totalLiabilities' as const },
        { label: 'Total Debt', key: 'totalDebt' as const },
        { label: 'Total Equity', key: 'totalEquity' as const },
      ];
    } else {
      return [
        { label: 'Operating Cash Flow', key: 'operatingCashFlow' as const },
        { label: 'Capital Expenditure', key: 'capitalExpenditure' as const },
        { label: 'Free Cash Flow', key: 'freeCashFlow' as const },
        { label: 'Dividends Paid', key: 'dividendsPaid' as const },
      ];
    }
  }, [type]);

  if (data.length === 0) {
    return <div className="text-bb-muted-2 text-xs py-4 text-center">No data available</div>;
  }

  return (
    <div className="overflow-auto">
      <table className="w-full text-xs">
        <thead>
          <tr className="border-b border-bb-border">
            <th className="text-left text-bb-amber py-1 px-2 sticky left-0 bg-bb-bg">Item</th>
            {data.map((d) => (
              <th key={d.date} className="text-right text-bb-amber py-1 px-2 whitespace-nowrap">
                {d.date.slice(0, 7)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(({ label, key }) => (
            <tr key={key} className="border-b border-bb-border/50 hover:bg-bb-bg-hover">
              <td className="text-bb-muted py-1 px-2 sticky left-0 bg-bb-bg whitespace-nowrap">{label}</td>
              {data.map((d) => {
                const val = d[key];
                const isEps = key === 'eps' || key === 'epsDiluted';
                const formatted = val == null ? '—' : isEps ? formatNumber(val, 2) : formatCompact(val);
                const isNeg = val != null && val < 0;
                return (
                  <td key={d.date} className={`text-right py-1 px-2 whitespace-nowrap ${isNeg ? 'text-bb-red' : 'text-bb-white'}`}>
                    {formatted}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
