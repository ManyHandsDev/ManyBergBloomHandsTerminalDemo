import type { CompanyProfile, FinancialStatement, AnalystRating, EarningsRecord, DividendRecord, HolderRecord, ManagementPerson, ScreenerResult } from '@/shared/types';

const SECTORS = ['Technology', 'Healthcare', 'Financial Services', 'Consumer Cyclical', 'Industrials', 'Communication Services', 'Consumer Defensive', 'Energy', 'Real Estate', 'Utilities'];
const INDUSTRIES = ['Software', 'Semiconductors', 'Internet Content', 'Banks', 'Biotechnology', 'Aerospace & Defense', 'Insurance', 'Oil & Gas', 'Electric Utilities', 'Retail'];
const FIRMS = ['Goldman Sachs', 'Morgan Stanley', 'JP Morgan', 'Bank of America', 'Citigroup', 'Barclays', 'Deutsche Bank', 'UBS', 'Wells Fargo', 'RBC Capital'];
const ANALYSTS = ['John Smith', 'Sarah Chen', 'Michael Brown', 'Emily Davis', 'Robert Wilson', 'Lisa Anderson', 'David Lee', 'Jennifer Taylor', 'James Martin', 'Karen White'];
const NAMES = ['Robert Johnson', 'Patricia Williams', 'Michael Brown', 'Linda Davis', 'William Jones'];

function hash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (Math.imul(31, h) + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

function pick<T>(arr: readonly T[], seed: number): T {
  return arr[seed % arr.length];
}

export function generateCompanyProfile(ticker: string): CompanyProfile {
  const h = hash(ticker);
  const basePrice = 50 + (h % 500);
  return {
    ticker: ticker.toUpperCase(),
    name: `${ticker.toUpperCase()} Corporation`,
    description: `${ticker.toUpperCase()} Corporation is a leading company in the ${pick(INDUSTRIES, h)} industry within the ${pick(SECTORS, h)} sector. The company provides innovative products and services to customers worldwide.`,
    sector: pick(SECTORS, h),
    industry: pick(INDUSTRIES, h + 1),
    exchange: h % 2 === 0 ? 'NYSE' : 'NASDAQ',
    ceo: pick(NAMES, h + 2),
    employees: 1000 + (h % 200) * 1000,
    website: `https://www.${ticker.toLowerCase()}.com`,
    country: 'US',
    ipoDate: `${2000 + (h % 20)}-${String((h % 12) + 1).padStart(2, '0')}-15`,
    marketCap: basePrice * (1e7 + (h % 100) * 1e9),
    beta: Math.round((0.5 + (h % 200) / 100) * 100) / 100,
    dividendYield: h % 3 === 0 ? Math.round((0.5 + (h % 40) / 10) * 100) / 100 : null,
    peRatio: Math.round((10 + (h % 50)) * 10) / 10,
    epsTrailing: Math.round((1 + (h % 20)) * 100) / 100,
  };
}

export function generateFinancials(ticker: string, statementType: 'income' | 'balance' | 'cashflow', period: 'annual' | 'quarterly' = 'annual', count: number = 5): FinancialStatement[] {
  const h = hash(ticker);
  const baseRevenue = 1e9 + (h % 100) * 1e9;
  const results: FinancialStatement[] = [];

  for (let i = 0; i < count; i++) {
    const year = new Date().getFullYear() - (period === 'annual' ? i : Math.floor(i / 4));
    const q = period === 'quarterly' ? (4 - (i % 4)) : 0;
    const date = period === 'annual'
      ? `${year}-12-31`
      : `${year}-${String(q * 3).padStart(2, '0')}-${q === 1 || q === 4 ? '31' : '30'}`;

    const rev = baseRevenue * (1 - i * 0.05) * (period === 'quarterly' ? 0.25 : 1);
    const gp = rev * (0.35 + (h % 30) / 100);
    const oi = gp * 0.4;
    const ni = oi * 0.75;

    results.push({
      date,
      period,
      reportedCurrency: 'USD',
      revenue: statementType === 'income' ? Math.round(rev) : null,
      costOfRevenue: statementType === 'income' ? Math.round(rev - gp) : null,
      grossProfit: statementType === 'income' ? Math.round(gp) : null,
      operatingIncome: statementType === 'income' ? Math.round(oi) : null,
      netIncome: statementType === 'income' ? Math.round(ni) : null,
      eps: statementType === 'income' ? Math.round(ni / 1e9 * 100) / 100 : null,
      epsDiluted: statementType === 'income' ? Math.round(ni / 1.05e9 * 100) / 100 : null,
      ebitda: statementType === 'income' ? Math.round(oi * 1.3) : null,
      totalAssets: statementType === 'balance' ? Math.round(rev * 2.5) : null,
      totalLiabilities: statementType === 'balance' ? Math.round(rev * 1.2) : null,
      totalEquity: statementType === 'balance' ? Math.round(rev * 1.3) : null,
      totalDebt: statementType === 'balance' ? Math.round(rev * 0.6) : null,
      cashAndEquivalents: statementType === 'balance' ? Math.round(rev * 0.3) : null,
      operatingCashFlow: statementType === 'cashflow' ? Math.round(ni * 1.2) : null,
      capitalExpenditure: statementType === 'cashflow' ? Math.round(-rev * 0.08) : null,
      freeCashFlow: statementType === 'cashflow' ? Math.round(ni * 1.2 - rev * 0.08) : null,
      dividendsPaid: statementType === 'cashflow' ? (h % 3 === 0 ? Math.round(-ni * 0.3) : null) : null,
    });
  }

  return results;
}

export function generateAnalystRatings(ticker: string, count: number = 10): AnalystRating[] {
  const h = hash(ticker);
  const ratings: Array<'Strong Buy' | 'Buy' | 'Hold' | 'Sell' | 'Strong Sell'> = ['Strong Buy', 'Buy', 'Hold', 'Sell', 'Strong Sell'];
  const basePrice = 50 + (h % 500);

  return Array.from({ length: count }, (_, i) => ({
    date: new Date(Date.now() - i * 7 * 86400000).toISOString().slice(0, 10),
    firm: pick(FIRMS, h + i),
    analyst: pick(ANALYSTS, h + i + 5),
    rating: pick(ratings, h + i * 3),
    priceTarget: Math.round(basePrice * (0.8 + (h + i) % 60 / 100) * 100) / 100,
  }));
}

export function generateEarnings(ticker: string, count: number = 8): EarningsRecord[] {
  const h = hash(ticker);
  const baseEps = 1 + (h % 10);

  return Array.from({ length: count }, (_, i) => {
    const year = 2024 - Math.floor(i / 4);
    const q = 4 - (i % 4);
    const est = baseEps * (0.9 + (h + i) % 30 / 100) * 0.25;
    const surprise = ((h + i) % 20 - 10) / 100;
    return {
      date: `${year}-${String(q * 3).padStart(2, '0')}-15`,
      quarter: `Q${q} ${year}`,
      epsEstimate: Math.round(est * 100) / 100,
      epsActual: Math.round(est * (1 + surprise) * 100) / 100,
      revenueEstimate: Math.round(est * 1e9),
      revenueActual: Math.round(est * (1 + surprise * 0.5) * 1e9),
      surprise: Math.round(surprise * 10000) / 100,
    };
  });
}

export function generateDividends(ticker: string, count: number = 8): DividendRecord[] {
  const h = hash(ticker);
  if (h % 3 === 0) return []; // Some stocks don't pay dividends

  const baseAmount = 0.2 + (h % 30) / 10;
  return Array.from({ length: count }, (_, i) => ({
    date: new Date(Date.now() - i * 90 * 86400000).toISOString().slice(0, 10),
    paymentDate: new Date(Date.now() - i * 90 * 86400000 + 14 * 86400000).toISOString().slice(0, 10),
    amount: Math.round(baseAmount * (1 + i * 0.01) * 100) / 100,
    frequency: 'quarterly' as const,
    yield: Math.round(baseAmount * 4 / (50 + h % 500) * 10000) / 100,
  }));
}

export function generateHolders(ticker: string): HolderRecord[] {
  const institutions = ['Vanguard Group', 'BlackRock Inc.', 'State Street Corp.', 'Fidelity', 'Capital Research', 'T. Rowe Price', 'Berkshire Hathaway'];
  const insiders = ['CEO', 'CFO', 'CTO', 'Board Chair', 'VP Engineering'];
  const h = hash(ticker);

  const holders: HolderRecord[] = [];
  for (let i = 0; i < 7; i++) {
    holders.push({
      name: institutions[i],
      shares: Math.round(1e6 * (10 - i) * (1 + (h % 10) / 10)),
      percentOwnership: Math.round((8 - i * 0.8) * 100) / 100,
      changeShares: Math.round((h + i) % 2 === 0 ? 1e5 * (h % 5) : -1e5 * (h % 3)),
      dateReported: new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10),
      type: 'institutional',
    });
  }
  for (let i = 0; i < 5; i++) {
    holders.push({
      name: `${pick(NAMES, h + i)} (${insiders[i]})`,
      shares: Math.round(1e4 * (5 - i) * (1 + (h % 5) / 5)),
      percentOwnership: Math.round((0.5 - i * 0.08) * 100) / 100,
      changeShares: i % 2 === 0 ? Math.round(1e3 * (h % 10)) : null,
      dateReported: new Date(Date.now() - 60 * 86400000).toISOString().slice(0, 10),
      type: 'insider',
    });
  }

  return holders;
}

export function generateManagement(ticker: string): ManagementPerson[] {
  const h = hash(ticker);
  const titles = ['Chief Executive Officer', 'Chief Financial Officer', 'Chief Technology Officer', 'Chief Operating Officer', 'General Counsel', 'VP of Engineering', 'VP of Sales'];

  return titles.map((title, i) => ({
    name: `${pick(NAMES, h + i * 7)} ${String.fromCharCode(65 + (h + i) % 26)}.`,
    title,
    age: 45 + (h + i) % 25,
    since: `${2010 + (h + i) % 14}`,
    compensation: Math.round((5e5 + (h + i) % 50 * 1e5) * 100) / 100,
  }));
}

export function generateScreenerResults(count: number = 20): ScreenerResult[] {
  const tickers = ['AAPL', 'MSFT', 'GOOGL', 'AMZN', 'NVDA', 'META', 'TSLA', 'JPM', 'V', 'JNJ',
    'WMT', 'HD', 'NFLX', 'AMD', 'INTC', 'CRM', 'PYPL', 'ADBE', 'DIS', 'PG',
    'UNH', 'MA', 'BAC', 'XOM', 'CVX', 'PFE', 'COST', 'ABT', 'TMO', 'LLY'];

  return tickers.slice(0, count).map((ticker) => {
    const h = hash(ticker);
    const basePrice = 50 + (h % 500);
    return {
      ticker,
      name: `${ticker} Corporation`,
      price: Math.round(basePrice * 100) / 100,
      change: Math.round((basePrice * (0.01 - (h % 30) / 1000)) * 100) / 100,
      changePercent: Math.round((1 - (h % 30) / 10) * 100) / 100,
      marketCap: basePrice * (1e7 + (h % 100) * 1e9),
      peRatio: h % 5 === 0 ? null : Math.round((10 + (h % 50)) * 10) / 10,
      dividendYield: h % 3 === 0 ? Math.round((0.5 + (h % 40) / 10) * 100) / 100 : null,
      sector: pick(SECTORS, h),
      volume: Math.round(1e6 + (h % 50) * 1e6),
    };
  });
}
