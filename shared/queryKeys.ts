// ============================================================
// TanStack Query Key Factory
// Centralized query key definitions to prevent collisions.
// All hooks in market-data/hooks.ts MUST use these factories.
// ============================================================

export const queryKeys = {
  // Market data
  quote: (ticker: string) => ['quote', ticker] as const,
  historical: (ticker: string, period: string, interval: string) => ['historical', ticker, period, interval] as const,
  search: (query: string) => ['search', query] as const,

  // Company
  companyProfile: (ticker: string) => ['company', 'profile', ticker] as const,
  companyFinancials: (ticker: string, statement: string, period: string) => ['company', 'financials', ticker, statement, period] as const,
  companyNews: (ticker: string) => ['company', 'news', ticker] as const,
  analystRatings: (ticker: string) => ['company', 'analysts', ticker] as const,
  earnings: (ticker: string) => ['company', 'earnings', ticker] as const,
  dividends: (ticker: string) => ['company', 'dividends', ticker] as const,
  holders: (ticker: string) => ['company', 'holders', ticker] as const,

  // Options
  optionsChain: (ticker: string, expiration?: string) => ['options', ticker, expiration] as const,

  // Fixed Income
  yieldCurve: (date?: string) => ['bonds', 'yieldcurve', date] as const,
  bondData: (params: Record<string, string>) => ['bonds', 'data', params] as const,

  // Economics
  economicSeries: (seriesId: string) => ['economics', 'series', seriesId] as const,
  economicCalendar: (from: string, to: string) => ['economics', 'calendar', from, to] as const,
  rates: () => ['economics', 'rates'] as const,

  // FX & Crypto
  fxRates: (pairs: string[]) => ['fx', ...pairs] as const,
  crypto: (ids: string[]) => ['crypto', ...ids] as const,

  // News
  news: (params: Record<string, string | undefined>) => ['news', params] as const,

  // Screening
  equityScreener: (criteria: Record<string, unknown>) => ['screener', 'equity', criteria] as const,
  bondScreener: (criteria: Record<string, unknown>) => ['screener', 'bonds', criteria] as const,

  // User data (stored in SQLite — staleTime: Infinity, invalidated on mutation)
  watchlists: () => ['watchlists'] as const,
  portfolios: () => ['portfolios'] as const,
  portfolio: (id: string) => ['portfolios', id] as const,
  alertRules: () => ['alerts'] as const,
  conversations: () => ['chat', 'conversations'] as const,
  messages: (conversationId: string) => ['chat', 'messages', conversationId] as const,
  launchpadLayout: () => ['launchpad'] as const,
} as const;
