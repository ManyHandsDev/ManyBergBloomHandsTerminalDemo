// ============================================================
// Bloomberg Terminal Clone — Shared Type Definitions
// ALL shared types used across multiple domains live here.
// Domain-specific types live in their domain's types.ts.
// ============================================================

// ============================================================
// MARKET DATA
// ============================================================

export interface QuoteData {
  ticker: string;
  name: string;
  price: number;
  open: number;
  high: number;
  low: number;
  previousClose: number;
  change: number;
  changePercent: number;
  volume: number;
  avgVolume: number;
  marketCap: number | null;
  peRatio: number | null;
  week52High: number;
  week52Low: number;
  timestamp: number; // Unix ms
}

export interface HistoricalBar {
  time: number; // Unix seconds (Lightweight Charts format)
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface SearchResult {
  ticker: string;
  name: string;
  type: 'Common Stock' | 'ETF' | 'ADR' | 'Index' | 'Crypto' | 'Forex' | 'Bond';
  exchange: string;
  currency: string;
}

// ============================================================
// COMPANY DATA
// ============================================================

export interface CompanyProfile {
  ticker: string;
  name: string;
  description: string;
  sector: string;
  industry: string;
  exchange: string;
  ceo: string;
  employees: number | null;
  website: string;
  country: string;
  ipoDate: string | null;
  marketCap: number;
  beta: number | null;
  dividendYield: number | null;
  peRatio: number | null;
  epsTrailing: number | null;
}

export interface FinancialStatement {
  date: string; // ISO date "2024-12-31"
  period: 'annual' | 'quarterly';
  reportedCurrency: string;
  // Income Statement fields (null when statement is balance/cashflow)
  revenue: number | null;
  costOfRevenue: number | null;
  grossProfit: number | null;
  operatingIncome: number | null;
  netIncome: number | null;
  eps: number | null;
  epsDiluted: number | null;
  ebitda: number | null;
  // Balance Sheet fields
  totalAssets: number | null;
  totalLiabilities: number | null;
  totalEquity: number | null;
  totalDebt: number | null;
  cashAndEquivalents: number | null;
  // Cash Flow fields
  operatingCashFlow: number | null;
  capitalExpenditure: number | null;
  freeCashFlow: number | null;
  dividendsPaid: number | null;
}

export interface AnalystRating {
  date: string;
  firm: string;
  analyst: string;
  rating: 'Strong Buy' | 'Buy' | 'Hold' | 'Sell' | 'Strong Sell';
  priceTarget: number | null;
}

export interface EarningsRecord {
  date: string;
  quarter: string; // "Q1 2024"
  epsEstimate: number | null;
  epsActual: number | null;
  revenueEstimate: number | null;
  revenueActual: number | null;
  surprise: number | null; // percentage
}

export interface DividendRecord {
  date: string; // ex-dividend date
  paymentDate: string;
  amount: number;
  frequency: 'annual' | 'semi-annual' | 'quarterly' | 'monthly';
  yield: number | null;
}

export interface HolderRecord {
  name: string;
  shares: number;
  percentOwnership: number;
  changeShares: number | null;
  dateReported: string;
  type: 'institutional' | 'insider';
}

export interface ManagementPerson {
  name: string;
  title: string;
  age: number | null;
  since: string | null;
  compensation: number | null;
}

// ============================================================
// OPTIONS
// ============================================================

export interface OptionsChain {
  ticker: string;
  expirations: string[];
  calls: OptionContract[];
  puts: OptionContract[];
}

export interface OptionContract {
  contractSymbol: string;
  strike: number;
  expiration: string;
  type: 'call' | 'put';
  lastPrice: number;
  bid: number;
  ask: number;
  volume: number;
  openInterest: number;
  impliedVolatility: number;
  delta: number | null;
  gamma: number | null;
  theta: number | null;
  vega: number | null;
  rho: number | null;
  inTheMoney: boolean;
}

export interface VolatilitySurfacePoint {
  strike: number;
  tenor: number; // days to expiration
  impliedVol: number;
}

// ============================================================
// FIXED INCOME
// ============================================================

export interface BondData {
  cusip: string;
  issuer: string;
  coupon: number;
  maturityDate: string;
  yieldToMaturity: number;
  price: number;
  rating: string | null;
  duration: number;
  convexity: number;
  spread: number | null; // OAS in basis points
  type: 'treasury' | 'corporate' | 'municipal' | 'agency';
}

export interface YieldCurvePoint {
  maturity: string; // "1M", "3M", "1Y", "2Y", "5Y", "10Y", "30Y"
  maturityYears: number;
  yield: number;
  date: string;
}

// ============================================================
// ECONOMICS
// ============================================================

export interface EconomicSeries {
  id: string; // FRED series ID
  title: string;
  units: string;
  frequency: string;
  observations: { date: string; value: number | null }[];
}

export interface EconomicEvent {
  date: string;
  time: string | null; // "08:30" ET
  country: string;
  event: string;
  actual: number | null;
  forecast: number | null;
  previous: number | null;
  impact: 'low' | 'medium' | 'high';
}

// ============================================================
// FX & CRYPTO
// ============================================================

export interface FxRate {
  pair: string; // "EUR/USD"
  bid: number;
  ask: number;
  mid: number;
  change: number;
  changePercent: number;
  timestamp: number;
}

export interface CryptoQuote {
  id: string; // "bitcoin"
  symbol: string; // "BTC"
  name: string;
  price: number;
  marketCap: number;
  volume24h: number;
  change24h: number;
  changePercent24h: number;
  rank: number;
}

// ============================================================
// NEWS
// ============================================================

export interface NewsArticle {
  id: string;
  headline: string;
  summary: string;
  source: string;
  url: string;
  publishedAt: string;
  tickers: string[];
  sentiment: 'bullish' | 'bearish' | 'neutral' | null;
  sentimentScore: number | null; // -1 to 1
  category: string | null;
}

// ============================================================
// SCREENING
// ============================================================

export interface ScreenerCriteria {
  marketCapMin?: number;
  marketCapMax?: number;
  peMin?: number;
  peMax?: number;
  dividendYieldMin?: number;
  sector?: string;
  industry?: string;
  exchange?: string;
  country?: string;
  priceMin?: number;
  priceMax?: number;
  volumeMin?: number;
  betaMin?: number;
  betaMax?: number;
}

export interface ScreenerResult {
  ticker: string;
  name: string;
  price: number;
  change: number;
  changePercent: number;
  marketCap: number;
  peRatio: number | null;
  dividendYield: number | null;
  sector: string;
  volume: number;
}

// ============================================================
// PORTFOLIO
// ============================================================

export interface Portfolio {
  id: string;
  name: string;
  positions: Position[];
  createdAt: string;
  updatedAt: string;
}

export interface Position {
  ticker: string;
  shares: number;
  avgCost: number;
  side: 'long' | 'short';
}

export interface Order {
  id: string;
  ticker: string;
  side: 'buy' | 'sell';
  type: 'market' | 'limit' | 'stop';
  quantity: number;
  limitPrice: number | null;
  stopPrice: number | null;
  status: 'pending' | 'filled' | 'cancelled';
  filledPrice: number | null;
  filledAt: string | null;
  createdAt: string;
}

// ============================================================
// WATCHLIST & ALERTS
// ============================================================

export interface Watchlist {
  id: string;
  name: string;
  tickers: string[];
  createdAt: string;
}

export interface AlertRule {
  id: string;
  ticker: string;
  condition: 'above' | 'below' | 'pctChangeAbove' | 'pctChangeBelow' | 'volumeAbove';
  threshold: number;
  enabled: boolean;
  createdAt: string;
}

export interface TriggeredAlert {
  id: string;
  ruleId: string;
  ticker: string;
  message: string;
  price: number;
  triggeredAt: string;
  acknowledged: boolean;
}

// ============================================================
// MESSAGING
// ============================================================

export interface Conversation {
  id: string;
  name: string;
  lastMessage: string | null;
  lastMessageAt: string | null;
  unreadCount: number;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  content: string;
  sender: string;
  createdAt: string;
}

// ============================================================
// LAUNCHPAD
// ============================================================

export interface WidgetLayoutItem {
  i: string; // unique widget id
  x: number;
  y: number;
  w: number;
  h: number;
  widgetType: string; // 'quote' | 'chart' | 'news' | 'watchlist' | 'alert' | 'custom'
  config: Record<string, unknown>;
}

export interface LaunchpadLayout {
  widgets: WidgetLayoutItem[];
  updatedAt: string;
}

// ============================================================
// TREE MAP
// ============================================================

export interface TreeMapNode {
  name: string;
  ticker?: string;
  value: number; // size dimension (e.g. market cap)
  changePercent: number; // color dimension
  children?: TreeMapNode[];
}
