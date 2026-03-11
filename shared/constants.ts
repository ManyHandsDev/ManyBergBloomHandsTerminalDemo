// ============================================================
// Bloomberg Terminal Clone — Constants
// ============================================================

/**
 * Bloomberg color palette semantic tokens.
 * Use Tailwind classes (bg-bb-*, text-bb-*) in components, not these values directly.
 * These are provided for non-Tailwind contexts (Canvas, Three.js, D3).
 */
export const COLORS = {
  BG: '#000000',
  BG_ALT: '#0a0a0a',
  BG_ROW: '#111111',
  BG_HOVER: '#1a1a1a',
  BORDER: '#333333',
  GREEN: '#00FF00',
  AMBER: '#FF8C00',
  RED: '#FF0000',
  BLUE: '#4488FF',
  WHITE: '#FFFFFF',
  MUTED: '#888888',
  MUTED_2: '#555555',
  CYAN: '#00DDDD',
  YELLOW: '#FFDD00',
} as const;

/**
 * Bloomberg Yellow Key categories.
 * Used to classify securities in the command bar.
 */
export const YELLOW_KEYS = [
  'Equity',
  'Corp',
  'Govt',
  'Mtge',
  'Muni',
  'Pfd',
  'Cmdty',
  'Index',
  'Crncy',
  'Comdty',
] as const;

/**
 * Common default tickers for demo/mock data.
 */
export const DEFAULT_TICKERS = [
  'AAPL', 'MSFT', 'GOOGL', 'AMZN', 'NVDA', 'META', 'TSLA', 'BRK.B',
  'JPM', 'V', 'JNJ', 'WMT', 'PG', 'MA', 'UNH', 'HD',
  'DIS', 'NFLX', 'PYPL', 'ADBE', 'CRM', 'INTC', 'AMD', 'QCOM',
] as const;

/**
 * Major market indices.
 */
export const INDICES = [
  { ticker: 'SPY', name: 'S&P 500' },
  { ticker: 'QQQ', name: 'NASDAQ 100' },
  { ticker: 'DIA', name: 'Dow Jones' },
  { ticker: 'IWM', name: 'Russell 2000' },
  { ticker: 'VIX', name: 'CBOE Volatility' },
] as const;

/**
 * FRED economic series commonly displayed.
 */
export const FRED_SERIES = {
  GDP: { id: 'GDP', name: 'Gross Domestic Product' },
  UNRATE: { id: 'UNRATE', name: 'Unemployment Rate' },
  CPIAUCSL: { id: 'CPIAUCSL', name: 'Consumer Price Index' },
  FEDFUNDS: { id: 'FEDFUNDS', name: 'Federal Funds Rate' },
  DGS10: { id: 'DGS10', name: '10-Year Treasury Rate' },
  DGS2: { id: 'DGS2', name: '2-Year Treasury Rate' },
  T10Y2Y: { id: 'T10Y2Y', name: '10Y-2Y Treasury Spread' },
  VIXCLS: { id: 'VIXCLS', name: 'VIX Close' },
} as const;

/**
 * Treasury yield curve maturity mapping.
 */
export const TREASURY_MATURITIES: Record<string, { label: string; years: number }> = {
  '1_month':  { label: '1M',  years: 1 / 12 },
  '3_month':  { label: '3M',  years: 0.25 },
  '6_month':  { label: '6M',  years: 0.5 },
  '1_year':   { label: '1Y',  years: 1 },
  '2_year':   { label: '2Y',  years: 2 },
  '5_year':   { label: '5Y',  years: 5 },
  '10_year':  { label: '10Y', years: 10 },
  '30_year':  { label: '30Y', years: 30 },
};

/**
 * API response cache TTLs in milliseconds.
 */
export const CACHE_TTL = {
  QUOTE: 15_000,              // 15 seconds
  HISTORICAL_INTRADAY: 300_000, // 5 minutes
  HISTORICAL_DAILY: 3_600_000, // 1 hour
  COMPANY_PROFILE: 86_400_000, // 24 hours
  FINANCIALS: 21_600_000,     // 6 hours
  OPTIONS_CHAIN: 60_000,      // 1 minute
  BOND_DATA: 900_000,         // 15 minutes
  ECONOMIC_SERIES: 3_600_000, // 1 hour
  ECONOMIC_CALENDAR: 1_800_000, // 30 minutes
  FX_RATES: 30_000,           // 30 seconds
  CRYPTO: 60_000,             // 1 minute
  NEWS: 300_000,              // 5 minutes
  SEARCH: 3_600_000,          // 1 hour
  SCREENER: 300_000,          // 5 minutes
} as const;

/**
 * WebSocket event names.
 */
export const WS_EVENTS = {
  QUOTE_UPDATE: 'quote:update',
  TRADE_NEW: 'trade:new',
  ALERT_TRIGGERED: 'alert:triggered',
  NEWS_BREAKING: 'news:breaking',
  SUBSCRIBE: 'subscribe',
  UNSUBSCRIBE: 'unsubscribe',
  PING: 'ping',
  PONG: 'pong',
} as const;
