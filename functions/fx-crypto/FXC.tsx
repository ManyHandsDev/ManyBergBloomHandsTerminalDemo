'use client';

import { useMemo } from 'react';
import type { FunctionScreenProps } from '@/core/types';
import { useFxRates } from '@/market-data/hooks';
import type { FxRate } from '@/shared/types';

const CURRENCIES = ['USD', 'EUR', 'GBP', 'JPY', 'CHF', 'CAD', 'AUD'] as const;

const PAIRS = ['EUR/USD', 'GBP/USD', 'USD/JPY', 'USD/CHF', 'AUD/USD', 'USD/CAD'];

// ---------------------------------------------------------------------------
// Convert raw FX pairs into "value in USD" for each currency
// ---------------------------------------------------------------------------

function buildUsdValues(rates: FxRate[]): {
  current: Record<string, number>;
  previous: Record<string, number>;
} {
  const current: Record<string, number> = { USD: 1 };
  const previous: Record<string, number> = { USD: 1 };

  for (const r of rates) {
    const [base, quote] = r.pair.split('/');
    if (quote === 'USD') {
      // XXX/USD → 1 XXX = mid USD
      current[base] = r.mid;
      previous[base] = r.mid - r.change;
    } else if (base === 'USD') {
      // USD/XXX → 1 XXX = 1/mid USD
      current[quote] = 1 / r.mid;
      previous[quote] = 1 / (r.mid - r.change);
    }
  }

  return { current, previous };
}

// ---------------------------------------------------------------------------
// Format helpers
// ---------------------------------------------------------------------------

function formatRate(rate: number, rowCcy: string, colCcy: string): string {
  // JPY crosses are large numbers — use 2 decimals
  if (rowCcy === 'JPY' || colCcy === 'JPY') return rate.toFixed(2);
  return rate.toFixed(4);
}

// ---------------------------------------------------------------------------
// FXC — FX Cross Rates Matrix
// ---------------------------------------------------------------------------

export default function FXC({ panelId }: FunctionScreenProps) {
  const { data: rates, isLoading, error } = useFxRates(PAIRS);

  const matrix = useMemo(() => {
    if (!rates) return null;

    const { current, previous } = buildUsdValues(rates);

    return CURRENCIES.map((rowCcy) =>
      CURRENCIES.map((colCcy) => {
        if (rowCcy === colCcy) return { rate: null, change: null };

        const rowCur = current[rowCcy];
        const colCur = current[colCcy];
        const rowPrev = previous[rowCcy];
        const colPrev = previous[colCcy];

        if (rowCur == null || colCur == null || colCur === 0) {
          return { rate: null, change: null };
        }

        const currentRate = rowCur / colCur;
        const prevRate =
          rowPrev != null && colPrev != null && colPrev !== 0
            ? rowPrev / colPrev
            : null;

        return {
          rate: currentRate,
          change: prevRate != null ? currentRate - prevRate : null,
        };
      }),
    );
  }, [rates]);

  return (
    <div className="flex flex-col h-full bg-bb-bg" data-panel={panelId}>
      {/* Header */}
      <div className="flex items-center px-2 py-1 border-b border-bb-border shrink-0">
        <span className="text-bb-amber text-sm font-mono font-bold">FXC</span>
        <span className="text-bb-muted text-xs font-mono ml-2">
          FX Cross Rates
        </span>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-auto min-h-0">
        {isLoading && (
          <div className="flex items-center justify-center h-32">
            <span className="text-bb-amber text-xs font-mono animate-pulse">
              Loading FX rates...
            </span>
          </div>
        )}

        {error && (
          <div className="flex items-center justify-center h-32">
            <span className="text-bb-red text-xs font-mono">
              Error loading FX data
            </span>
          </div>
        )}

        {matrix && (
          <table className="w-full border-collapse font-mono text-2xs">
            <thead>
              <tr>
                <th className="sticky top-0 bg-bb-bg-alt px-cell-px py-cell-py text-left text-bb-muted border-b border-bb-border" />
                {CURRENCIES.map((ccy) => (
                  <th
                    key={ccy}
                    className="sticky top-0 bg-bb-bg-alt px-cell-px py-cell-py text-right text-bb-amber border-b border-bb-border"
                  >
                    {ccy}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {CURRENCIES.map((rowCcy, ri) => (
                <tr key={rowCcy} className="hover:bg-bb-bg-hover">
                  <td className="px-cell-px py-cell-py text-bb-amber border-b border-bb-border font-bold">
                    {rowCcy}
                  </td>
                  {CURRENCIES.map((colCcy, ci) => {
                    const cell = matrix[ri][ci];
                    const isDiag = rowCcy === colCcy;

                    if (isDiag) {
                      return (
                        <td
                          key={colCcy}
                          className="px-cell-px py-cell-py text-right border-b border-bb-border bg-bb-bg-row text-bb-muted"
                        >
                          &mdash;
                        </td>
                      );
                    }

                    const changeColor =
                      cell.change != null && cell.change > 0
                        ? 'text-bb-green'
                        : cell.change != null && cell.change < 0
                          ? 'text-bb-red'
                          : 'text-bb-white';

                    return (
                      <td
                        key={colCcy}
                        className="px-cell-px py-cell-py text-right border-b border-bb-border"
                      >
                        {cell.rate != null ? (
                          <span className={changeColor}>
                            {formatRate(cell.rate, rowCcy, colCcy)}
                          </span>
                        ) : (
                          <span className="text-bb-muted">&mdash;</span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
