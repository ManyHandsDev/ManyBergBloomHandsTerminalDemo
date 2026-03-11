// ============================================================
// Market Data Layer Types
// Raw API response types and internal data layer types
// ============================================================

// ---------- Cache ----------

export interface CacheEntry {
  key: string;
  data: string; // JSON string
  createdAt: number; // Unix ms
  expiresAt: number; // Unix ms
}

// ---------- WebSocket ----------

export interface MarketStoreState {
  prices: Record<string, { price: number; change: number; changePercent: number; volume: number; timestamp: number }>;
  subscriptions: Set<string>;
  connected: boolean;

  subscribe: (tickers: string[]) => void;
  unsubscribe: (tickers: string[]) => void;
  updatePrice: (ticker: string, data: MarketStoreState['prices'][string]) => void;
  setConnected: (connected: boolean) => void;
}

// ---------- Raw API Response Types ----------
// These represent the actual shape of data returned by external APIs.
// Only market-data/adapters.ts should import these types.

export interface FinnhubQuoteRaw {
  c: number; // current price
  d: number; // change
  dp: number; // change percent
  h: number; // high
  l: number; // low
  o: number; // open
  pc: number; // previous close
  t: number; // timestamp (Unix seconds)
}

export interface FinnhubProfileRaw {
  country: string;
  currency: string;
  exchange: string;
  finnhubIndustry: string;
  ipo: string;
  logo: string;
  marketCapitalization: number;
  name: string;
  phone: string;
  shareOutstanding: number;
  ticker: string;
  weburl: string;
}

export interface FinnhubNewsRaw {
  category: string;
  datetime: number; // Unix seconds
  headline: string;
  id: number;
  image: string;
  related: string; // Comma-separated tickers
  source: string;
  summary: string;
  url: string;
}

export interface FinnhubSearchRaw {
  count: number;
  result: {
    description: string;
    displaySymbol: string;
    symbol: string;
    type: string;
  }[];
}

export interface AlphaVantageDailyRaw {
  'Meta Data'?: {
    '1. Information': string;
    '2. Symbol': string;
    '3. Last Refreshed': string;
    '4. Output Size': string;
    '5. Time Zone': string;
  };
  'Time Series (Daily)'?: Record<string, {
    '1. open': string;
    '2. high': string;
    '3. low': string;
    '4. close': string;
    '5. volume': string;
  }>;
  'Error Message'?: string;
  Note?: string; // Rate limit message
}

export interface AlphaVantageIntradayRaw {
  'Meta Data'?: Record<string, string>;
  [key: string]: unknown; // "Time Series (5min)" etc.
}

export interface PolygonSnapshotRaw {
  ticker: {
    ticker: string;
    todaysChange: number;
    todaysChangePerc: number;
    day: { o: number; h: number; l: number; c: number; v: number };
    prevDay: { c: number; v: number };
    lastTrade: { p: number; t: number };
    min: { o: number; h: number; l: number; c: number; v: number };
  };
}

export interface PolygonAggregateRaw {
  results: {
    t: number; // Unix ms
    o: number;
    h: number;
    l: number;
    c: number;
    v: number;
  }[];
  resultsCount: number;
}

export interface PolygonOptionsRaw {
  results: {
    break_even_price: number;
    day: { change: number; change_percent: number; close: number; high: number; low: number; open: number; volume: number };
    details: { contract_type: string; exercise_style: string; expiration_date: string; shares_per_contract: number; strike_price: number; ticker: string };
    greeks?: { delta: number; gamma: number; theta: number; vega: number };
    implied_volatility: number;
    open_interest: number;
    underlying_asset: { change_to_break_even: number; last_updated: number; price: number; ticker: string };
  }[];
}

export interface FmpProfileRaw {
  symbol: string;
  companyName: string;
  description: string;
  sector: string;
  industry: string;
  exchange: string;
  ceo: string;
  fullTimeEmployees: string;
  website: string;
  country: string;
  ipoDate: string;
  mktCap: number;
  beta: number;
  lastDiv: number;
  price: number;
  [key: string]: unknown;
}

export interface FmpFinancialRaw {
  date: string;
  symbol: string;
  reportedCurrency: string;
  fillingDate: string; // Note: FMP typo
  revenue: number | null;
  costOfRevenue: number | null;
  grossProfit: number | null;
  operatingIncome: number | null;
  netIncome: number | null;
  eps: number | null;
  epsdiluted: number | null; // legacy lowercase 'd'
  epsDiluted: number | null; // new stable API camelCase
  ebitda: number | null;
  totalAssets: number | null;
  totalLiabilities: number | null;
  totalEquity: number | null;
  totalDebt: number | null;
  cashAndCashEquivalents: number | null;
  operatingCashFlow: number | null;
  capitalExpenditure: number | null;
  freeCashFlow: number | null;
  dividendsPaid: number | null;
  [key: string]: unknown;
}

export interface FmpAnalystRaw {
  symbol: string;
  date: string;
  analystName: string;
  analystCompany: string;
  rating: string;
  priceTarget: number;
}

export interface FmpEconEventRaw {
  date: string;
  country: string;
  event: string;
  actual: number | null;
  previous: number | null;
  change: number | null;
  estimate: number | null;
  impact: string;
}

export interface FredSeriesRaw {
  observations: {
    date: string;
    value: string; // String number, or "." for missing
  }[];
}

export interface FredSeriesInfoRaw {
  seriess: {
    id: string;
    title: string;
    units: string;
    frequency: string;
  }[];
}

export interface CoinGeckoQuoteRaw {
  id: string;
  symbol: string;
  name: string;
  current_price: number;
  market_cap: number;
  total_volume: number;
  price_change_24h: number;
  price_change_percentage_24h: number;
  market_cap_rank: number;
}

export interface CoinGeckoHistoryRaw {
  prices: [number, number][]; // [timestamp_ms, price]
  total_volumes: [number, number][];
}

export interface TreasuryYieldRaw {
  data: {
    record_date: string;
    '1_month': string | null;
    '2_month': string | null;
    '3_month': string | null;
    '6_month': string | null;
    '1_year': string | null;
    '2_year': string | null;
    '3_year': string | null;
    '5_year': string | null;
    '7_year': string | null;
    '10_year': string | null;
    '20_year': string | null;
    '30_year': string | null;
  }[];
}
