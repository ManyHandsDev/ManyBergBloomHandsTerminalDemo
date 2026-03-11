'use client';

import { useMemo } from 'react';
import type { FunctionScreenProps } from '@/core/types';
import { useQuote } from '@/market-data/hooks';
import { formatNumber, formatChangePercent, formatCompact } from '@/shared/format';
import type { QuoteData } from '@/shared/types';

// ============================================================
// MMON — Market Monitor / Watchlist
// Major indices and sector ETF overview dashboard
// ============================================================

interface TickerDef {
  ticker: string;
  name: string;
}

const MAJOR_INDICES: TickerDef[] = [
  { ticker: 'SPY', name: 'S&P 500' },
  { ticker: 'QQQ', name: 'NASDAQ 100' },
  { ticker: 'DIA', name: 'Dow Jones' },
  { ticker: 'IWM', name: 'Russell 2000' },
  { ticker: 'VTI', name: 'Total Market' },
];

const SECTOR_ETFS: TickerDef[] = [
  { ticker: 'XLK', name: 'Technology' },
  { ticker: 'XLF', name: 'Financials' },
  { ticker: 'XLE', name: 'Energy' },
  { ticker: 'XLV', name: 'Healthcare' },
  { ticker: 'XLC', name: 'Communication' },
  { ticker: 'XLI', name: 'Industrials' },
  { ticker: 'XLP', name: 'Cons. Staples' },
  { ticker: 'XLU', name: 'Utilities' },
  { ticker: 'XLRE', name: 'Real Estate' },
  { ticker: 'XLB', name: 'Materials' },
  { ticker: 'XLY', name: 'Cons. Discret.' },
];

/**
 * Custom hook to fetch quotes for a list of tickers.
 * Returns array of { def, quote, isLoading, error } tuples.
 */
function useMultiQuote(defs: TickerDef[]) {
  const q0 = useQuote(defs[0]?.ticker ?? null);
  const q1 = useQuote(defs[1]?.ticker ?? null);
  const q2 = useQuote(defs[2]?.ticker ?? null);
  const q3 = useQuote(defs[3]?.ticker ?? null);
  const q4 = useQuote(defs[4]?.ticker ?? null);
  const q5 = useQuote(defs[5]?.ticker ?? null);
  const q6 = useQuote(defs[6]?.ticker ?? null);
  const q7 = useQuote(defs[7]?.ticker ?? null);
  const q8 = useQuote(defs[8]?.ticker ?? null);
  const q9 = useQuote(defs[9]?.ticker ?? null);
  const q10 = useQuote(defs[10]?.ticker ?? null);

  const queries = [q0, q1, q2, q3, q4, q5, q6, q7, q8, q9, q10];

  return useMemo(
    () =>
      defs.map((def, i) => ({
        def,
        quote: queries[i]?.data as QuoteData | undefined,
        isLoading: queries[i]?.isLoading ?? false,
        error: queries[i]?.error as Error | null,
      })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      defs,
      q0.data, q0.isLoading,
      q1.data, q1.isLoading,
      q2.data, q2.isLoading,
      q3.data, q3.isLoading,
      q4.data, q4.isLoading,
      q5.data, q5.isLoading,
      q6.data, q6.isLoading,
      q7.data, q7.isLoading,
      q8.data, q8.isLoading,
      q9.data, q9.isLoading,
      q10.data, q10.isLoading,
    ]
  );
}

/** Single price box for a market ticker */
function PriceBox({
  def,
  quote,
  isLoading,
}: {
  def: TickerDef;
  quote: QuoteData | undefined;
  isLoading: boolean;
}) {
  if (isLoading) {
    return (
      <div className="border border-bb-border bg-bb-bg-alt p-2 animate-pulse">
        <div className="text-xs font-bold text-bb-amber">{def.ticker}</div>
        <div className="text-2xs text-bb-muted">{def.name}</div>
        <div className="mt-1 h-4 bg-bb-bg-row" />
      </div>
    );
  }

  if (!quote) {
    return (
      <div className="border border-bb-border bg-bb-bg-alt p-2">
        <div className="text-xs font-bold text-bb-amber">{def.ticker}</div>
        <div className="text-2xs text-bb-muted">{def.name}</div>
        <div className="mt-1 text-xs text-bb-muted-2">No data</div>
      </div>
    );
  }

  const chg = formatChangePercent(quote.changePercent);
  const priceColor =
    quote.change > 0
      ? 'text-bb-green'
      : quote.change < 0
        ? 'text-bb-red'
        : 'text-bb-white';

  return (
    <div className="border border-bb-border bg-bb-bg-alt p-2 hover:bg-bb-bg-hover transition-colors">
      <div className="flex items-baseline justify-between">
        <span className="text-xs font-bold text-bb-amber">{def.ticker}</span>
        <span className="text-2xs text-bb-muted">{def.name}</span>
      </div>
      <div className="mt-1 flex items-baseline justify-between">
        <span className={`text-sm font-bold ${priceColor}`}>
          {formatNumber(quote.price)}
        </span>
        <div className="text-right">
          <span className={`text-xs ${chg.className}`}>{chg.text}</span>
        </div>
      </div>
      <div className="mt-0.5 flex items-baseline justify-between text-2xs text-bb-muted">
        <span>
          {quote.change > 0 ? '+' : ''}
          {formatNumber(quote.change)}
        </span>
        <span>Vol: {formatCompact(quote.volume)}</span>
      </div>
    </div>
  );
}

export default function MarketMonitorScreen({
  panelId: _panelId,
  ticker: _ticker,
  yellowKey: _yellowKey,
}: FunctionScreenProps) {
  const indexQuotes = useMultiQuote(MAJOR_INDICES);
  const sectorQuotes = useMultiQuote(SECTOR_ETFS);

  const anyLoading =
    indexQuotes.some((q) => q.isLoading) ||
    sectorQuotes.some((q) => q.isLoading);

  const allErrors =
    indexQuotes.every((q) => q.error && !q.isLoading) &&
    sectorQuotes.every((q) => q.error && !q.isLoading);

  if (allErrors) {
    return (
      <div className="flex h-full items-center justify-center bg-bb-bg-alt">
        <div className="text-bb-red text-sm">
          Failed to load market data. Check your connection and API configuration.
        </div>
      </div>
    );
  }

  // Compute market summary from loaded quotes
  const loadedSectors = sectorQuotes
    .filter((q) => q.quote)
    .map((q) => q.quote!);
  const advancers = loadedSectors.filter((q) => q.changePercent > 0).length;
  const decliners = loadedSectors.filter((q) => q.changePercent < 0).length;
  const unchanged = loadedSectors.length - advancers - decliners;

  return (
    <div className="flex h-full flex-col overflow-auto bg-bb-bg p-3">
      {/* Header */}
      <div className="mb-3 flex items-center justify-between border-b border-bb-border pb-2">
        <h2 className="text-sm font-bold text-bb-amber">MMON — Market Monitor</h2>
        <div className="flex gap-3 text-2xs">
          {anyLoading && <span className="text-bb-muted animate-pulse">Updating...</span>}
          {loadedSectors.length > 0 && (
            <>
              <span className="text-bb-green">{advancers} Adv</span>
              <span className="text-bb-red">{decliners} Dec</span>
              <span className="text-bb-muted">{unchanged} Unch</span>
            </>
          )}
        </div>
      </div>

      {/* Major Indices */}
      <div className="mb-3">
        <h3 className="mb-1.5 text-xs font-bold text-bb-amber uppercase tracking-wider">
          Major Indices
        </h3>
        <div className="grid grid-cols-5 gap-1">
          {indexQuotes.map(({ def, quote, isLoading }) => (
            <PriceBox
              key={def.ticker}
              def={def}
              quote={quote}
              isLoading={isLoading}
            />
          ))}
        </div>
      </div>

      {/* Sectors */}
      <div>
        <h3 className="mb-1.5 text-xs font-bold text-bb-amber uppercase tracking-wider">
          Sectors
        </h3>
        <div className="grid grid-cols-4 gap-1">
          {sectorQuotes.map(({ def, quote, isLoading }) => (
            <PriceBox
              key={def.ticker}
              def={def}
              quote={quote}
              isLoading={isLoading}
            />
          ))}
        </div>
      </div>

      {/* Sector Performance Bar */}
      {loadedSectors.length > 0 && (
        <div className="mt-3 border-t border-bb-border pt-2">
          <h3 className="mb-1.5 text-xs font-bold text-bb-amber uppercase tracking-wider">
            Sector Performance
          </h3>
          <div className="space-y-0.5">
            {sectorQuotes
              .filter((q) => q.quote)
              .sort((a, b) => (b.quote!.changePercent) - (a.quote!.changePercent))
              .map(({ def, quote }) => {
                const pct = quote!.changePercent;
                const maxPct = 5; // 5% is full bar width
                const barWidth = Math.min(Math.abs(pct) / maxPct * 100, 100);
                const isPositive = pct >= 0;
                const chg = formatChangePercent(pct);

                return (
                  <div key={def.ticker} className="flex items-center gap-2 text-2xs">
                    <span className="w-10 text-bb-amber font-bold">{def.ticker}</span>
                    <div className="flex-1 h-3 bg-bb-bg-row relative overflow-hidden">
                      {isPositive ? (
                        <div
                          className="absolute left-1/2 h-full bg-bb-green/30"
                          style={{ width: `${barWidth / 2}%` }}
                        />
                      ) : (
                        <div
                          className="absolute right-1/2 h-full bg-bb-red/30"
                          style={{ width: `${barWidth / 2}%` }}
                        />
                      )}
                      <div className="absolute inset-0 border-l border-bb-border left-1/2" />
                    </div>
                    <span className={`w-14 text-right font-bold ${chg.className}`}>
                      {chg.text}
                    </span>
                  </div>
                );
              })}
          </div>
        </div>
      )}
    </div>
  );
}
