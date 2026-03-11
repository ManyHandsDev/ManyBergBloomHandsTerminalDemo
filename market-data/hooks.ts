'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/shared/queryKeys';
import { CACHE_TTL } from '@/shared/constants';
import type {
  QuoteData,
  HistoricalBar,
  CompanyProfile,
  FinancialStatement,
  AnalystRating,
  EarningsRecord,
  DividendRecord,
  HolderRecord,
  OptionsChain,
  YieldCurvePoint,
  EconomicSeries,
  EconomicEvent,
  NewsArticle,
  SearchResult,
  CryptoQuote,
  FxRate,
  ScreenerResult,
  ScreenerCriteria,
  Watchlist,
  Portfolio,
  Position,
} from '@/shared/types';

async function fetchApi<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error ?? `API error ${res.status}: ${res.statusText}`);
  }
  const json = await res.json();
  // API routes wrap responses in { data: T } — unwrap if present
  return (json.data ?? json) as T;
}

async function mutateApi<T>(url: string, method: string, body?: unknown): Promise<T> {
  const res = await fetch(url, {
    method,
    headers: body != null ? { 'Content-Type': 'application/json' } : undefined,
    body: body != null ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error ?? `API error ${res.status}`);
  }
  const json = await res.json();
  return (json.data ?? json) as T;
}

// ============================================================
// Market Data Hooks
// ============================================================

export function useQuote(ticker: string | null) {
  return useQuery<QuoteData>({
    queryKey: queryKeys.quote(ticker ?? ''),
    queryFn: () => fetchApi<QuoteData>(`/api/market/quote/${ticker}`),
    enabled: !!ticker,
    staleTime: CACHE_TTL.QUOTE,
    refetchInterval: CACHE_TTL.QUOTE,
  });
}

export function useHistorical(
  ticker: string | null,
  period: string = '1Y',
  interval: string = 'daily'
) {
  return useQuery<HistoricalBar[]>({
    queryKey: queryKeys.historical(ticker ?? '', period, interval),
    queryFn: () =>
      fetchApi<HistoricalBar[]>(
        `/api/market/historical/${ticker}?period=${period}&interval=${interval}`
      ),
    enabled: !!ticker,
    staleTime:
      interval === 'daily' ? CACHE_TTL.HISTORICAL_DAILY : CACHE_TTL.HISTORICAL_INTRADAY,
  });
}

export function useSearch(query: string) {
  return useQuery<SearchResult[]>({
    queryKey: queryKeys.search(query),
    queryFn: () => fetchApi<SearchResult[]>(`/api/market/search?q=${encodeURIComponent(query)}`),
    enabled: query.length >= 1,
    staleTime: CACHE_TTL.SEARCH,
  });
}

// ============================================================
// Company Data Hooks
// ============================================================

export function useCompanyProfile(ticker: string | null) {
  return useQuery<CompanyProfile>({
    queryKey: queryKeys.companyProfile(ticker ?? ''),
    queryFn: () => fetchApi<CompanyProfile>(`/api/company/${ticker}/info`),
    enabled: !!ticker,
    staleTime: CACHE_TTL.COMPANY_PROFILE,
  });
}

export function useFinancials(
  ticker: string | null,
  statement: string = 'income',
  period: string = 'annual'
) {
  return useQuery<FinancialStatement[]>({
    queryKey: queryKeys.companyFinancials(ticker ?? '', statement, period),
    queryFn: () =>
      fetchApi<FinancialStatement[]>(
        `/api/company/${ticker}/financials?statement=${statement}&period=${period}`
      ),
    enabled: !!ticker,
    staleTime: CACHE_TTL.FINANCIALS,
  });
}

export function useCompanyNews(ticker: string | null) {
  return useQuery<NewsArticle[]>({
    queryKey: queryKeys.companyNews(ticker ?? ''),
    queryFn: () => fetchApi<NewsArticle[]>(`/api/company/${ticker}/news`),
    enabled: !!ticker,
    staleTime: CACHE_TTL.NEWS,
  });
}

export function useAnalystRatings(ticker: string | null) {
  return useQuery<AnalystRating[]>({
    queryKey: queryKeys.analystRatings(ticker ?? ''),
    queryFn: () => fetchApi<AnalystRating[]>(`/api/company/${ticker}/analysts`),
    enabled: !!ticker,
    staleTime: CACHE_TTL.FINANCIALS,
  });
}

export function useEarnings(ticker: string | null) {
  return useQuery<EarningsRecord[]>({
    queryKey: queryKeys.earnings(ticker ?? ''),
    queryFn: () => fetchApi<EarningsRecord[]>(`/api/company/${ticker}/earnings`),
    enabled: !!ticker,
    staleTime: CACHE_TTL.FINANCIALS,
  });
}

export function useDividends(ticker: string | null) {
  return useQuery<DividendRecord[]>({
    queryKey: queryKeys.dividends(ticker ?? ''),
    queryFn: () => fetchApi<DividendRecord[]>(`/api/company/${ticker}/dividends`),
    enabled: !!ticker,
    staleTime: CACHE_TTL.FINANCIALS,
  });
}

export function useHolders(ticker: string | null) {
  return useQuery<HolderRecord[]>({
    queryKey: queryKeys.holders(ticker ?? ''),
    queryFn: () => fetchApi<HolderRecord[]>(`/api/company/${ticker}/holders`),
    enabled: !!ticker,
    staleTime: CACHE_TTL.FINANCIALS,
  });
}

// ============================================================
// Options Hooks
// ============================================================

export function useOptionsChain(ticker: string | null, expiration?: string) {
  return useQuery<OptionsChain>({
    queryKey: queryKeys.optionsChain(ticker ?? '', expiration),
    queryFn: () => {
      const params = expiration ? `?expiration=${expiration}` : '';
      return fetchApi<OptionsChain>(`/api/options/${ticker}${params}`);
    },
    enabled: !!ticker,
    staleTime: CACHE_TTL.OPTIONS_CHAIN,
  });
}

// ============================================================
// Fixed Income Hooks
// ============================================================

export function useYieldCurve(date?: string) {
  return useQuery<YieldCurvePoint[]>({
    queryKey: queryKeys.yieldCurve(date),
    queryFn: async () => {
      const params = date ? `?date=${date}` : '';
      const resp = await fetchApi<{ yieldCurve: YieldCurvePoint[] }>(`/api/economics/rates${params}`);
      return resp.yieldCurve;
    },
    staleTime: CACHE_TTL.BOND_DATA,
  });
}

// ============================================================
// Economics Hooks
// ============================================================

export function useEconomicSeries(seriesId: string) {
  return useQuery<EconomicSeries>({
    queryKey: queryKeys.economicSeries(seriesId),
    queryFn: () => fetchApi<EconomicSeries>(`/api/economics/series?id=${encodeURIComponent(seriesId)}`),
    enabled: !!seriesId,
    staleTime: CACHE_TTL.ECONOMIC_SERIES,
  });
}

export function useEconomicCalendar(from: string, to: string) {
  return useQuery<EconomicEvent[]>({
    queryKey: queryKeys.economicCalendar(from, to),
    queryFn: () =>
      fetchApi<EconomicEvent[]>(`/api/economics/calendar?from=${from}&to=${to}`),
    enabled: !!from && !!to,
    staleTime: CACHE_TTL.ECONOMIC_CALENDAR,
  });
}

// ============================================================
// FX & Crypto Hooks
// ============================================================

export function useFxRates(pairs: string[]) {
  return useQuery<FxRate[]>({
    queryKey: queryKeys.fxRates(pairs),
    queryFn: () =>
      fetchApi<FxRate[]>(`/api/fx?pairs=${pairs.join(',')}`),
    enabled: pairs.length > 0,
    staleTime: CACHE_TTL.FX_RATES,
    refetchInterval: CACHE_TTL.FX_RATES,
  });
}

export function useCrypto(ids: string[]) {
  return useQuery<CryptoQuote[]>({
    queryKey: queryKeys.crypto(ids),
    queryFn: () =>
      fetchApi<CryptoQuote[]>(`/api/crypto?ids=${ids.join(',')}`),
    enabled: ids.length > 0,
    staleTime: CACHE_TTL.CRYPTO,
    refetchInterval: CACHE_TTL.CRYPTO,
  });
}

// ============================================================
// News Hooks
// ============================================================

export function useNews(params: { ticker?: string; category?: string } = {}) {
  const queryParams: Record<string, string | undefined> = {
    ticker: params.ticker,
    category: params.category,
  };
  return useQuery<NewsArticle[]>({
    queryKey: queryKeys.news(queryParams),
    queryFn: () => {
      const searchParams = new URLSearchParams();
      if (params.ticker) searchParams.set('ticker', params.ticker);
      if (params.category) searchParams.set('category', params.category);
      const qs = searchParams.toString();
      return fetchApi<NewsArticle[]>(`/api/news${qs ? `?${qs}` : ''}`);
    },
    staleTime: CACHE_TTL.NEWS,
  });
}

// ============================================================
// Screening Hooks
// ============================================================

export function useEquityScreener(criteria: ScreenerCriteria) {
  return useQuery<ScreenerResult[]>({
    queryKey: queryKeys.equityScreener(criteria as Record<string, unknown>),
    queryFn: () => {
      const searchParams = new URLSearchParams();
      for (const [key, val] of Object.entries(criteria)) {
        if (val !== undefined) searchParams.set(key, String(val));
      }
      return fetchApi<ScreenerResult[]>(`/api/screener/equity?${searchParams.toString()}`);
    },
    staleTime: CACHE_TTL.SCREENER,
  });
}

// ============================================================
// User Data Hooks (Watchlists, Portfolios)
// ============================================================

export function useWatchlists() {
  return useQuery<Watchlist[]>({
    queryKey: queryKeys.watchlists(),
    queryFn: () => fetchApi<Watchlist[]>('/api/watchlists'),
    staleTime: Infinity,
  });
}

export function usePortfolios() {
  return useQuery<Portfolio[]>({
    queryKey: queryKeys.portfolios(),
    queryFn: () => fetchApi<Portfolio[]>('/api/portfolios'),
    staleTime: Infinity,
  });
}

export function usePortfolio(id: string) {
  return useQuery<Portfolio>({
    queryKey: queryKeys.portfolio(id),
    queryFn: () => fetchApi<Portfolio>(`/api/portfolios/${id}`),
    enabled: !!id,
    staleTime: Infinity,
  });
}

// ============================================================
// Portfolio Mutation Hooks
// ============================================================

export function useCreatePortfolio() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (params: { name: string; positions?: Position[] }) =>
      mutateApi<Portfolio>('/api/portfolios', 'POST', params),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.portfolios() });
    },
  });
}

export function useUpdatePortfolio() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (params: { id: string; name?: string; positions?: Position[] }) =>
      mutateApi<Portfolio>('/api/portfolios', 'PUT', params),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.portfolios() });
    },
  });
}

export function useDeletePortfolio() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      mutateApi<{ success: boolean }>(`/api/portfolios?id=${id}`, 'DELETE'),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.portfolios() });
    },
  });
}
