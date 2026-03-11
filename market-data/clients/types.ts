// Re-export raw API response types for client modules
export type {
  FinnhubQuoteRaw,
  FinnhubProfileRaw,
  FinnhubNewsRaw,
  FinnhubSearchRaw,
  AlphaVantageDailyRaw,
  AlphaVantageIntradayRaw,
  PolygonSnapshotRaw,
  PolygonAggregateRaw,
  PolygonOptionsRaw,
  FmpProfileRaw,
  FmpFinancialRaw,
  FmpAnalystRaw,
  FmpEconEventRaw,
  FredSeriesRaw,
  FredSeriesInfoRaw,
  CoinGeckoQuoteRaw,
  CoinGeckoHistoryRaw,
  TreasuryYieldRaw,
} from '@/market-data/types';

// Screener result raw type (FMP specific)
export interface FmpScreenerRaw {
  symbol: string;
  companyName: string;
  marketCap: number;
  sector: string;
  industry: string;
  beta: number;
  price: number;
  lastAnnualDividend: number;
  volume: number;
  exchange: string;
  exchangeShortName: string;
  country: string;
  isEtf: boolean;
  isActivelyTrading: boolean;
}
