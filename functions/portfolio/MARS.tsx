'use client';

import { useMemo } from 'react';
import { useQuery, useQueries } from '@tanstack/react-query';
import { queryKeys } from '@/shared/queryKeys';
import { formatCurrency, formatNumber } from '@/shared/format';
import { createSeededRng } from '@/shared/seededRng';
import type { FunctionScreenProps } from '@/core/types';
import type { Portfolio, QuoteData } from '@/shared/types';
import {
  valueAtRisk,
  historicalVaR,
  expectedShortfall,
  beta,
  correlationMatrix,
  sharpeRatio,
  weightedPortfolioReturns,
  stdDev,
  maxDrawdown,
} from './portfolioMath';

// ---------------------------------------------------------------------------
// Fetch helper (matches PORT.tsx pattern)
// ---------------------------------------------------------------------------

async function fetchApi<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error ?? `API error ${res.status}: ${res.statusText}`);
  }
  const json = await res.json();
  return (json.data ?? json) as T;
}

// ---------------------------------------------------------------------------
// Mock return data generator
// Uses seeded RNG for deterministic results per ticker.
// ---------------------------------------------------------------------------

const NUM_DAYS = 252; // 1 year of trading days

function generateMockReturns(ticker: string): number[] {
  const rng = createSeededRng(`mars-returns-${ticker}`);
  const returns: number[] = [];
  // Realistic daily return distribution: mean ~0.04%, stddev ~1.5%
  for (let i = 0; i < NUM_DAYS; i++) {
    // Box-Muller transform for normal distribution
    const u1 = rng();
    const u2 = rng();
    const z = Math.sqrt(-2 * Math.log(Math.max(u1, 1e-10))) * Math.cos(2 * Math.PI * u2);
    const dailyReturn = 0.0004 + z * 0.015;
    returns.push(dailyReturn);
  }
  return returns;
}

function generateMarketReturns(): number[] {
  const rng = createSeededRng('mars-sp500-market');
  const returns: number[] = [];
  for (let i = 0; i < NUM_DAYS; i++) {
    const u1 = rng();
    const u2 = rng();
    const z = Math.sqrt(-2 * Math.log(Math.max(u1, 1e-10))) * Math.cos(2 * Math.PI * u2);
    returns.push(0.0003 + z * 0.012);
  }
  return returns;
}

// ---------------------------------------------------------------------------
// Stress test scenarios
// ---------------------------------------------------------------------------

interface StressScenario {
  name: string;
  description: string;
  shockPercent: number; // portfolio-level shock as decimal
}

const STRESS_SCENARIOS: StressScenario[] = [
  { name: 'Market Crash', description: 'Broad market decline -20%', shockPercent: -0.20 },
  { name: 'Flash Crash', description: 'Sudden -10% intraday drop', shockPercent: -0.10 },
  { name: 'Rates +200bps', description: 'Interest rate shock, equities -8%', shockPercent: -0.08 },
  { name: 'Sector Rotation', description: 'Growth→Value shift, -12% growth', shockPercent: -0.12 },
  { name: 'Black Swan', description: 'Extreme tail event -35%', shockPercent: -0.35 },
  { name: 'Mild Correction', description: 'Standard -5% pullback', shockPercent: -0.05 },
];

// ---------------------------------------------------------------------------
// Correlation matrix heatmap (inline — no external HeatMap widget needed)
// ---------------------------------------------------------------------------

function CorrelationHeatmap({
  tickers,
  matrix,
}: {
  tickers: string[];
  matrix: number[][];
}) {
  if (tickers.length === 0) return null;

  const getColor = (val: number): string => {
    // Diverging color scale: red (neg) → black (0) → green (pos)
    if (val >= 0.8) return 'bg-green-700/80';
    if (val >= 0.5) return 'bg-green-900/60';
    if (val >= 0.2) return 'bg-green-950/40';
    if (val > -0.2) return 'bg-bb-bg-row';
    if (val > -0.5) return 'bg-red-950/40';
    if (val > -0.8) return 'bg-red-900/60';
    return 'bg-red-700/80';
  };

  return (
    <div className="overflow-auto">
      <table className="border-collapse">
        <thead>
          <tr>
            <th className="px-1 py-0.5 text-2xs text-bb-muted" />
            {tickers.map((t) => (
              <th
                key={t}
                className="px-1 py-0.5 text-2xs text-bb-amber font-mono text-center"
                style={{ minWidth: 44 }}
              >
                {t}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {tickers.map((rowTicker, i) => (
            <tr key={rowTicker}>
              <td className="px-1 py-0.5 text-2xs text-bb-amber font-mono text-right">
                {rowTicker}
              </td>
              {tickers.map((_, j) => {
                const val = matrix[i]?.[j] ?? 0;
                return (
                  <td
                    key={j}
                    className={`px-1 py-0.5 text-center text-2xs font-mono border border-bb-border/20 ${getColor(val)}`}
                    style={{ minWidth: 44 }}
                    title={`${rowTicker} / ${tickers[j]}: ${val.toFixed(3)}`}
                  >
                    <span className={val === 1 ? 'text-bb-muted' : 'text-bb-white'}>
                      {val.toFixed(2)}
                    </span>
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

// ---------------------------------------------------------------------------
// Stat box component
// ---------------------------------------------------------------------------

function StatBox({
  label,
  value,
  subValue,
  color = 'text-bb-white',
}: {
  label: string;
  value: string;
  subValue?: string;
  color?: string;
}) {
  return (
    <div className="border border-bb-border bg-bb-bg-alt p-2">
      <div className="text-2xs text-bb-muted uppercase tracking-wider mb-0.5">{label}</div>
      <div className={`text-sm font-mono font-bold ${color}`}>{value}</div>
      {subValue && <div className="text-2xs text-bb-muted-2 font-mono mt-0.5">{subValue}</div>}
    </div>
  );
}

// ---------------------------------------------------------------------------
// MARS — Risk Analytics Screen
// ---------------------------------------------------------------------------

export default function MARSScreen({ panelId }: FunctionScreenProps) {
  // Fetch all portfolios
  const {
    data: portfolios,
    isLoading: portfoliosLoading,
    isError: portfoliosError,
    error: portfoliosErr,
  } = useQuery<Portfolio[]>({
    queryKey: queryKeys.portfolios(),
    queryFn: () => fetchApi<Portfolio[]>('/api/portfolios'),
    staleTime: Infinity,
  });

  const portfolio = portfolios?.[0] ?? null;
  const positions = portfolio?.positions ?? [];
  const tickers = useMemo(() => positions.map((p) => p.ticker), [positions]);

  // Fetch live quotes for portfolio value calculation
  const quoteQueries = useQueries({
    queries: tickers.map((ticker) => ({
      queryKey: queryKeys.quote(ticker),
      queryFn: () => fetchApi<QuoteData>(`/api/market/quote/${ticker}`),
      staleTime: 15_000,
      enabled: true,
    })),
  });

  const quotesMap = useMemo(() => {
    const map: Record<string, QuoteData | undefined> = {};
    tickers.forEach((ticker, i) => {
      map[ticker] = quoteQueries[i]?.data;
    });
    return map;
  }, [tickers, quoteQueries]);

  // Calculate total portfolio value
  const totalPortfolioValue = useMemo(() => {
    let total = 0;
    for (const pos of positions) {
      const quote = quotesMap[pos.ticker];
      if (quote) total += pos.shares * quote.price;
    }
    return total;
  }, [positions, quotesMap]);

  // Generate mock return data for each position and the market
  const { assetReturns, marketReturns, weights } = useMemo(() => {
    const assetRets = tickers.map((t) => generateMockReturns(t));
    const marketRets = generateMarketReturns();

    // Calculate weights based on cost basis
    const totalCost = positions.reduce((s, p) => s + Math.abs(p.shares * p.avgCost), 0);
    const w = positions.map((p) =>
      totalCost > 0 ? Math.abs(p.shares * p.avgCost) / totalCost : 0
    );

    return { assetReturns: assetRets, marketReturns: marketRets, weights: w };
  }, [tickers, positions]);

  // Portfolio-level returns
  const portfolioReturns = useMemo(
    () => weightedPortfolioReturns(assetReturns, weights),
    [assetReturns, weights]
  );

  // Risk metrics
  const riskMetrics = useMemo(() => {
    if (portfolioReturns.length < 2) {
      return {
        var95Param: 0, var99Param: 0,
        var95Hist: 0, var99Hist: 0,
        cvar95: 0, cvar99: 0,
        portfolioBeta: 1, sharpe: 0,
        annualizedVol: 0, maxDd: 0,
      };
    }

    const pv = totalPortfolioValue || 1;

    return {
      var95Param: valueAtRisk(portfolioReturns, 0.95, pv),
      var99Param: valueAtRisk(portfolioReturns, 0.99, pv),
      var95Hist: historicalVaR(portfolioReturns, 0.95, pv),
      var99Hist: historicalVaR(portfolioReturns, 0.99, pv),
      cvar95: expectedShortfall(portfolioReturns, 0.95, pv),
      cvar99: expectedShortfall(portfolioReturns, 0.99, pv),
      portfolioBeta: beta(portfolioReturns, marketReturns),
      sharpe: sharpeRatio(portfolioReturns, 0.05),
      annualizedVol: stdDev(portfolioReturns) * Math.sqrt(252),
      maxDd: maxDrawdown(portfolioReturns),
    };
  }, [portfolioReturns, marketReturns, totalPortfolioValue]);

  // Per-asset betas
  const assetBetas = useMemo(
    () => assetReturns.map((r) => beta(r, marketReturns)),
    [assetReturns, marketReturns]
  );

  // Correlation matrix
  const corrMatrix = useMemo(
    () => correlationMatrix(assetReturns),
    [assetReturns]
  );

  // Stress test results
  const stressResults = useMemo(() => {
    const pv = totalPortfolioValue || 0;
    return STRESS_SCENARIOS.map((scenario) => ({
      ...scenario,
      dollarLoss: pv * scenario.shockPercent,
      postStressValue: pv * (1 + scenario.shockPercent),
    }));
  }, [totalPortfolioValue]);

  // ─── Loading state ───
  if (portfoliosLoading) {
    return (
      <div className="flex items-center justify-center h-full bg-bb-bg" data-panel={panelId}>
        <div className="text-bb-amber animate-pulse text-xs">Loading portfolio data...</div>
      </div>
    );
  }

  // ─── Error state ───
  if (portfoliosError) {
    return (
      <div className="flex items-center justify-center h-full bg-bb-bg" data-panel={panelId}>
        <div className="text-bb-red text-xs">
          Error: {portfoliosErr instanceof Error ? portfoliosErr.message : 'Unknown error'}
        </div>
      </div>
    );
  }

  // ─── No portfolio ───
  if (!portfolio) {
    return (
      <div className="flex flex-col h-full bg-bb-bg" data-panel={panelId}>
        <div className="flex items-center gap-2 px-2 py-1 border-b border-bb-border bg-bb-bg-alt shrink-0">
          <span className="text-bb-amber font-bold text-sm font-mono">MARS</span>
          <span className="text-bb-muted text-xs font-mono">Risk Analytics</span>
        </div>
        <div className="flex items-center justify-center flex-1">
          <div className="text-bb-muted text-xs">No portfolio found. Create one in PRTU.</div>
        </div>
      </div>
    );
  }

  // ─── No positions ───
  if (positions.length === 0) {
    return (
      <div className="flex flex-col h-full bg-bb-bg" data-panel={panelId}>
        <div className="flex items-center gap-2 px-2 py-1 border-b border-bb-border bg-bb-bg-alt shrink-0">
          <span className="text-bb-amber font-bold text-sm font-mono">MARS</span>
          <span className="text-bb-white text-xs font-mono">{portfolio.name}</span>
        </div>
        <div className="flex items-center justify-center flex-1">
          <div className="text-bb-muted text-xs">Portfolio has no positions. Add positions in PRTU.</div>
        </div>
      </div>
    );
  }

  const anyQuotesLoading = quoteQueries.some((q) => q.isLoading);

  return (
    <div className="flex flex-col h-full bg-bb-bg overflow-hidden" data-panel={panelId}>
      {/* Header */}
      <div className="flex items-center gap-2 px-2 py-1 border-b border-bb-border bg-bb-bg-alt shrink-0">
        <span className="text-bb-amber font-bold text-sm font-mono">MARS</span>
        <span className="text-bb-white text-xs font-mono">{portfolio.name}</span>
        <span className="text-bb-muted text-2xs font-mono">{positions.length} positions</span>
        <span className="text-bb-muted text-2xs font-mono ml-auto">
          Portfolio Value: {totalPortfolioValue > 0 ? formatCurrency(totalPortfolioValue) : '—'}
          {anyQuotesLoading && <span className="ml-1 animate-pulse">...</span>}
        </span>
      </div>

      {/* Scrollable content */}
      <div className="flex-1 overflow-y-auto min-h-0 p-2 space-y-3">

        {/* ─── Section 1: Value at Risk ─── */}
        <div>
          <h3 className="text-xs font-bold text-bb-amber uppercase tracking-wider mb-1.5 font-mono">
            Value at Risk (1-Day)
          </h3>
          <div className="grid grid-cols-3 gap-1.5">
            <StatBox
              label="Parametric VaR 95%"
              value={formatCurrency(riskMetrics.var95Param)}
              subValue="Normal distribution"
              color="text-bb-red"
            />
            <StatBox
              label="Parametric VaR 99%"
              value={formatCurrency(riskMetrics.var99Param)}
              subValue="Normal distribution"
              color="text-bb-red"
            />
            <StatBox
              label="Historical VaR 95%"
              value={formatCurrency(riskMetrics.var95Hist)}
              subValue="Historical simulation"
              color="text-bb-red"
            />
            <StatBox
              label="Historical VaR 99%"
              value={formatCurrency(riskMetrics.var99Hist)}
              subValue="Historical simulation"
              color="text-bb-red"
            />
            <StatBox
              label="CVaR (ES) 95%"
              value={formatCurrency(riskMetrics.cvar95)}
              subValue="Expected Shortfall"
              color="text-bb-red"
            />
            <StatBox
              label="CVaR (ES) 99%"
              value={formatCurrency(riskMetrics.cvar99)}
              subValue="Expected Shortfall"
              color="text-bb-red"
            />
          </div>
        </div>

        {/* ─── Section 2: Risk Summary ─── */}
        <div>
          <h3 className="text-xs font-bold text-bb-amber uppercase tracking-wider mb-1.5 font-mono">
            Risk Summary
          </h3>
          <div className="grid grid-cols-4 gap-1.5">
            <StatBox
              label="Portfolio Beta"
              value={formatNumber(riskMetrics.portfolioBeta, 3)}
              subValue="vs S&P 500"
              color={riskMetrics.portfolioBeta > 1 ? 'text-bb-red' : 'text-bb-green'}
            />
            <StatBox
              label="Sharpe Ratio"
              value={formatNumber(riskMetrics.sharpe, 3)}
              subValue="Annualized (Rf=5%)"
              color={riskMetrics.sharpe > 0 ? 'text-bb-green' : 'text-bb-red'}
            />
            <StatBox
              label="Ann. Volatility"
              value={`${(riskMetrics.annualizedVol * 100).toFixed(2)}%`}
              subValue="Daily returns × √252"
              color="text-bb-cyan"
            />
            <StatBox
              label="Max Drawdown"
              value={`${(riskMetrics.maxDd * 100).toFixed(2)}%`}
              subValue="Peak-to-trough"
              color="text-bb-red"
            />
          </div>
        </div>

        {/* ─── Section 3: Beta by Position ─── */}
        <div>
          <h3 className="text-xs font-bold text-bb-amber uppercase tracking-wider mb-1.5 font-mono">
            Beta by Position (vs S&P 500)
          </h3>
          <div className="border border-bb-border">
            <div className="flex items-center px-2 py-1 bg-bb-bg-alt border-b border-bb-border text-2xs text-bb-muted font-mono">
              <span className="w-16">Ticker</span>
              <span className="w-16 text-right">Weight</span>
              <span className="w-16 text-right">Beta</span>
              <span className="flex-1 ml-2">Beta Bar</span>
            </div>
            {tickers.map((ticker, i) => {
              const b = assetBetas[i];
              const w = weights[i] * 100;
              const barWidth = Math.min(Math.abs(b) / 2 * 100, 100);
              return (
                <div
                  key={ticker}
                  className="flex items-center px-2 py-0.5 border-b border-bb-border/30 hover:bg-bb-bg-hover text-xs font-mono"
                >
                  <span className="w-16 text-bb-white font-semibold">{ticker}</span>
                  <span className="w-16 text-right text-bb-cyan">{w.toFixed(1)}%</span>
                  <span
                    className={`w-16 text-right ${b > 1 ? 'text-bb-red' : b < 0.8 ? 'text-bb-green' : 'text-bb-white'}`}
                  >
                    {b.toFixed(3)}
                  </span>
                  <div className="flex-1 ml-2 h-3 bg-bb-bg-row relative overflow-hidden">
                    <div
                      className={`absolute left-0 h-full ${b > 1 ? 'bg-bb-red/40' : 'bg-bb-green/40'}`}
                      style={{ width: `${barWidth}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* ─── Section 4: Correlation Matrix ─── */}
        <div>
          <h3 className="text-xs font-bold text-bb-amber uppercase tracking-wider mb-1.5 font-mono">
            Correlation Matrix
          </h3>
          <div className="border border-bb-border p-1 bg-bb-bg-alt">
            <CorrelationHeatmap tickers={tickers} matrix={corrMatrix} />
          </div>
        </div>

        {/* ─── Section 5: Stress Test Scenarios ─── */}
        <div>
          <h3 className="text-xs font-bold text-bb-amber uppercase tracking-wider mb-1.5 font-mono">
            Stress Test Scenarios
          </h3>
          <div className="border border-bb-border">
            <div className="flex items-center px-2 py-1 bg-bb-bg-alt border-b border-bb-border text-2xs text-bb-muted font-mono">
              <span className="w-32">Scenario</span>
              <span className="flex-1">Description</span>
              <span className="w-16 text-right">Shock</span>
              <span className="w-24 text-right">P&L Impact</span>
              <span className="w-28 text-right">Post-Stress Value</span>
            </div>
            {stressResults.map((s) => (
              <div
                key={s.name}
                className="flex items-center px-2 py-1 border-b border-bb-border/30 hover:bg-bb-bg-hover text-xs font-mono"
              >
                <span className="w-32 text-bb-white font-semibold">{s.name}</span>
                <span className="flex-1 text-bb-muted-2 text-2xs">{s.description}</span>
                <span className="w-16 text-right text-bb-red">
                  {(s.shockPercent * 100).toFixed(0)}%
                </span>
                <span className="w-24 text-right text-bb-red">
                  {formatCurrency(s.dollarLoss)}
                </span>
                <span className="w-28 text-right text-bb-white">
                  {s.postStressValue > 0 ? formatCurrency(s.postStressValue) : '—'}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Bottom padding */}
        <div className="h-2" />
      </div>
    </div>
  );
}
