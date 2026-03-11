/**
 * Mock data registry and toggle.
 * When USE_MOCK_DATA=true or no API keys are available, these generators
 * provide realistic synthetic data in the same format as normalized output
 * (shared types), bypassing the adapter layer entirely.
 */

export { generateQuote } from './quotes';
export { generateHistorical } from './historical';
export {
  generateCompanyProfile,
  generateFinancials,
  generateAnalystRatings,
  generateEarnings,
  generateDividends,
  generateHolders,
  generateManagement,
  generateScreenerResults,
} from './fundamentals';
export { generateOptionsChain } from './options';
export { generateBonds, generateYieldCurve, generateHistoricalYieldCurves } from './bonds';
export { generateEconomicSeries, generateEconomicCalendar } from './economics';
export { generateTickerNews, generateMarketNews } from './news';
export { generateFxRates, generateFxRatesForPairs } from './fx';
export { generateCryptoQuotes } from './crypto';

/**
 * Check if mock data should be used.
 * Returns true when USE_MOCK_DATA=true or when no API keys are configured.
 */
export function shouldUseMockData(): boolean {
  if (process.env.USE_MOCK_DATA === 'true') return true;

  // If no API keys are configured at all, fall back to mocks
  const hasAnyKey = !!(
    process.env.FINNHUB_API_KEY ||
    process.env.ALPHA_VANTAGE_API_KEY ||
    process.env.POLYGON_API_KEY ||
    process.env.FMP_API_KEY ||
    process.env.FRED_API_KEY
  );

  return !hasAnyKey;
}
