'use client';

import { useState, useMemo } from 'react';
import type { FunctionScreenProps } from '@/core/types';
import { createSeededRng } from '@/shared/seededRng';

// ============================================================
// ECOD — Economic Data by Country
// Country selector with key indicators and sparklines
// ============================================================

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface IndicatorDef {
  key: string;
  name: string;
  unit: string;
  format: (v: number) => string;
}

interface CountryData {
  code: string;
  name: string;
  flag: string;
  indicators: Record<string, { current: number; history: number[] }>;
}

// ---------------------------------------------------------------------------
// Indicator definitions
// ---------------------------------------------------------------------------

const INDICATORS: IndicatorDef[] = [
  {
    key: 'gdp_growth',
    name: 'GDP Growth',
    unit: '% YoY',
    format: (v) => `${v >= 0 ? '+' : ''}${v.toFixed(1)}%`,
  },
  {
    key: 'inflation',
    name: 'Inflation (CPI)',
    unit: '% YoY',
    format: (v) => `${v.toFixed(1)}%`,
  },
  {
    key: 'unemployment',
    name: 'Unemployment',
    unit: '%',
    format: (v) => `${v.toFixed(1)}%`,
  },
  {
    key: 'trade_balance',
    name: 'Trade Balance',
    unit: 'B USD',
    format: (v) => `${v >= 0 ? '+' : ''}${v.toFixed(1)}B`,
  },
  {
    key: 'pmi',
    name: 'Mfg PMI',
    unit: 'Index',
    format: (v) => v.toFixed(1),
  },
  {
    key: 'interest_rate',
    name: 'Policy Rate',
    unit: '%',
    format: (v) => `${v.toFixed(2)}%`,
  },
  {
    key: 'debt_gdp',
    name: 'Debt/GDP',
    unit: '%',
    format: (v) => `${v.toFixed(0)}%`,
  },
];

// ---------------------------------------------------------------------------
// Country base data with realistic values
// ---------------------------------------------------------------------------

interface CountrySeed {
  code: string;
  name: string;
  flag: string;
  gdp_growth: number;
  inflation: number;
  unemployment: number;
  trade_balance: number;
  pmi: number;
  interest_rate: number;
  debt_gdp: number;
}

const COUNTRY_SEEDS: CountrySeed[] = [
  { code: 'US', name: 'United States', flag: '\u{1F1FA}\u{1F1F8}', gdp_growth: 2.5, inflation: 3.1, unemployment: 3.7, trade_balance: -68.5, pmi: 51.2, interest_rate: 4.50, debt_gdp: 123 },
  { code: 'EU', name: 'Eurozone', flag: '\u{1F1EA}\u{1F1FA}', gdp_growth: 0.8, inflation: 2.8, unemployment: 6.4, trade_balance: 12.3, pmi: 48.5, interest_rate: 3.75, debt_gdp: 88 },
  { code: 'GB', name: 'United Kingdom', flag: '\u{1F1EC}\u{1F1E7}', gdp_growth: 0.3, inflation: 3.4, unemployment: 4.2, trade_balance: -15.8, pmi: 49.2, interest_rate: 4.75, debt_gdp: 97 },
  { code: 'JP', name: 'Japan', flag: '\u{1F1EF}\u{1F1F5}', gdp_growth: 1.2, inflation: 2.6, unemployment: 2.5, trade_balance: -5.2, pmi: 50.8, interest_rate: 0.25, debt_gdp: 255 },
  { code: 'CN', name: 'China', flag: '\u{1F1E8}\u{1F1F3}', gdp_growth: 5.2, inflation: 0.3, unemployment: 5.1, trade_balance: 72.4, pmi: 50.1, interest_rate: 3.45, debt_gdp: 77 },
  { code: 'CA', name: 'Canada', flag: '\u{1F1E8}\u{1F1E6}', gdp_growth: 1.1, inflation: 2.9, unemployment: 5.8, trade_balance: -3.2, pmi: 49.8, interest_rate: 4.25, debt_gdp: 107 },
  { code: 'AU', name: 'Australia', flag: '\u{1F1E6}\u{1F1FA}', gdp_growth: 1.5, inflation: 3.6, unemployment: 3.9, trade_balance: 8.7, pmi: 50.5, interest_rate: 4.10, debt_gdp: 52 },
  { code: 'DE', name: 'Germany', flag: '\u{1F1E9}\u{1F1EA}', gdp_growth: -0.2, inflation: 2.5, unemployment: 5.7, trade_balance: 18.2, pmi: 47.1, interest_rate: 3.75, debt_gdp: 64 },
  { code: 'IN', name: 'India', flag: '\u{1F1EE}\u{1F1F3}', gdp_growth: 7.6, inflation: 5.1, unemployment: 7.8, trade_balance: -20.5, pmi: 56.5, interest_rate: 6.50, debt_gdp: 82 },
  { code: 'BR', name: 'Brazil', flag: '\u{1F1E7}\u{1F1F7}', gdp_growth: 2.9, inflation: 4.5, unemployment: 7.6, trade_balance: 8.1, pmi: 52.1, interest_rate: 11.25, debt_gdp: 74 },
  { code: 'KR', name: 'South Korea', flag: '\u{1F1F0}\u{1F1F7}', gdp_growth: 2.2, inflation: 3.2, unemployment: 2.7, trade_balance: 6.5, pmi: 51.3, interest_rate: 3.50, debt_gdp: 54 },
  { code: 'MX', name: 'Mexico', flag: '\u{1F1F2}\u{1F1FD}', gdp_growth: 3.3, inflation: 4.7, unemployment: 2.8, trade_balance: -4.3, pmi: 52.5, interest_rate: 11.00, debt_gdp: 46 },
  { code: 'CH', name: 'Switzerland', flag: '\u{1F1E8}\u{1F1ED}', gdp_growth: 0.7, inflation: 1.4, unemployment: 2.0, trade_balance: 5.6, pmi: 48.9, interest_rate: 1.50, debt_gdp: 38 },
];

// ---------------------------------------------------------------------------
// Generate 12 quarters of history for each indicator
// ---------------------------------------------------------------------------

function generateHistory(
  baseValue: number,
  key: string,
  countryCode: string
): number[] {
  const rng = createSeededRng(`ecod-${countryCode}-${key}`);
  const history: number[] = [];
  let val = baseValue;

  // Generate 12 historical points backwards (oldest first)
  for (let i = 11; i >= 0; i--) {
    const drift = (rng() - 0.48) * getVolatility(key, baseValue);
    val = clampValue(key, val - drift);
    history.push(val);
  }
  // Current value is the last element
  history.push(baseValue);
  return history;
}

function getVolatility(key: string, base: number): number {
  switch (key) {
    case 'gdp_growth': return 0.6;
    case 'inflation': return 0.4;
    case 'unemployment': return 0.3;
    case 'trade_balance': return Math.abs(base) * 0.08 + 2;
    case 'pmi': return 1.5;
    case 'interest_rate': return 0.25;
    case 'debt_gdp': return 2;
    default: return 0.5;
  }
}

function clampValue(key: string, val: number): number {
  switch (key) {
    case 'unemployment': return Math.max(0.5, val);
    case 'pmi': return Math.max(35, Math.min(65, val));
    case 'interest_rate': return Math.max(-0.5, val);
    case 'debt_gdp': return Math.max(5, val);
    case 'inflation': return Math.max(-2, val);
    default: return val;
  }
}

function buildCountryData(): CountryData[] {
  return COUNTRY_SEEDS.map((seed) => {
    const indicators: Record<string, { current: number; history: number[] }> = {};
    for (const ind of INDICATORS) {
      const base = seed[ind.key as keyof CountrySeed] as number;
      indicators[ind.key] = {
        current: base,
        history: generateHistory(base, ind.key, seed.code),
      };
    }
    return {
      code: seed.code,
      name: seed.name,
      flag: seed.flag,
      indicators,
    };
  });
}

// ---------------------------------------------------------------------------
// Sparkline component (pure SVG)
// ---------------------------------------------------------------------------

function Sparkline({
  data,
  width = 80,
  height = 24,
  color,
}: {
  data: number[];
  width?: number;
  height?: number;
  color: string;
}) {
  if (data.length < 2) return null;

  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;

  const points = data
    .map((v, i) => {
      const x = (i / (data.length - 1)) * width;
      const y = height - ((v - min) / range) * (height - 4) - 2;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className="inline-block"
    >
      <polyline
        points={points}
        fill="none"
        stroke={color}
        strokeWidth="1.5"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      {/* End dot */}
      <circle
        cx={(width).toFixed(1)}
        cy={(height - ((data[data.length - 1] - min) / range) * (height - 4) - 2).toFixed(1)}
        r="2"
        fill={color}
      />
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Value color based on indicator context
// ---------------------------------------------------------------------------

function getValueColor(key: string, value: number): string {
  switch (key) {
    case 'gdp_growth':
      return value > 0 ? 'text-bb-green' : value < 0 ? 'text-bb-red' : 'text-bb-white';
    case 'inflation':
      return value > 4 ? 'text-bb-red' : value > 3 ? 'text-bb-amber' : 'text-bb-green';
    case 'unemployment':
      return value > 8 ? 'text-bb-red' : value > 5 ? 'text-bb-amber' : 'text-bb-green';
    case 'trade_balance':
      return value >= 0 ? 'text-bb-green' : 'text-bb-red';
    case 'pmi':
      return value >= 50 ? 'text-bb-green' : 'text-bb-red';
    case 'interest_rate':
      return 'text-bb-white';
    case 'debt_gdp':
      return value > 100 ? 'text-bb-red' : value > 60 ? 'text-bb-amber' : 'text-bb-green';
    default:
      return 'text-bb-white';
  }
}

function getSparklineColor(key: string): string {
  switch (key) {
    case 'gdp_growth': return '#00FF00';
    case 'inflation': return '#FF8C00';
    case 'unemployment': return '#FF0000';
    case 'trade_balance': return '#4488FF';
    case 'pmi': return '#00DDDD';
    case 'interest_rate': return '#FFDD00';
    case 'debt_gdp': return '#888888';
    default: return '#FFFFFF';
  }
}

// ---------------------------------------------------------------------------
// Main Component
// ---------------------------------------------------------------------------

export default function ECODScreen({ panelId }: FunctionScreenProps) {
  const [selectedCountry, setSelectedCountry] = useState('US');

  const countries = useMemo(() => buildCountryData(), []);

  const country = countries.find((c) => c.code === selectedCountry) ?? countries[0];

  return (
    <div
      className="flex flex-col h-full overflow-hidden bg-bb-bg"
      data-panel={panelId}
    >
      {/* Header */}
      <div className="flex items-center justify-between px-2 py-1 border-b border-bb-border shrink-0">
        <div className="flex items-center gap-2">
          <span className="text-bb-amber text-sm font-mono font-bold">ECOD</span>
          <span className="text-bb-muted text-xs font-mono">
            Economic Data by Country
          </span>
        </div>
        <span className="text-2xs text-bb-muted font-mono">
          {countries.length} countries
        </span>
      </div>

      {/* Country selector tabs */}
      <div className="flex gap-0 overflow-x-auto border-b border-bb-border bg-bb-bg-alt shrink-0">
        {countries.map((c) => {
          const isActive = c.code === selectedCountry;
          return (
            <button
              key={c.code}
              onClick={() => setSelectedCountry(c.code)}
              className={`px-2 py-1.5 text-2xs font-mono whitespace-nowrap border-b-2 transition-colors shrink-0 ${
                isActive
                  ? 'text-bb-amber border-bb-amber bg-bb-bg-row'
                  : 'text-bb-muted border-transparent hover:text-bb-white hover:bg-bb-bg-hover'
              }`}
            >
              {c.flag} {c.code}
            </button>
          );
        })}
      </div>

      {/* Country header */}
      <div className="flex items-center gap-2 px-2 py-1.5 border-b border-bb-border shrink-0">
        <span className="text-lg">{country.flag}</span>
        <span className="text-sm font-mono text-bb-white font-bold">
          {country.name}
        </span>
        <span className="text-2xs font-mono text-bb-muted ml-auto">
          Quarterly data, 13 periods
        </span>
      </div>

      {/* Indicators table */}
      <div className="flex-1 overflow-y-auto min-h-0">
        <table className="w-full border-collapse">
          <thead className="sticky top-0 z-10">
            <tr className="bg-bb-bg-alt border-b border-bb-border">
              <th className="px-2 py-cell-py text-left text-2xs font-mono text-bb-muted w-28">
                Indicator
              </th>
              <th className="px-2 py-cell-py text-right text-2xs font-mono text-bb-muted w-20">
                Value
              </th>
              <th className="px-2 py-cell-py text-right text-2xs font-mono text-bb-muted w-12">
                Unit
              </th>
              <th className="px-2 py-cell-py text-center text-2xs font-mono text-bb-muted">
                Trend (3Y)
              </th>
              <th className="px-2 py-cell-py text-right text-2xs font-mono text-bb-muted w-16">
                Prev
              </th>
              <th className="px-2 py-cell-py text-right text-2xs font-mono text-bb-muted w-16">
                Chg
              </th>
            </tr>
          </thead>
          <tbody>
            {INDICATORS.map((ind) => {
              const data = country.indicators[ind.key];
              if (!data) return null;

              const prev = data.history[data.history.length - 2] ?? data.current;
              const change = data.current - prev;
              const changeStr =
                ind.key === 'trade_balance'
                  ? `${change >= 0 ? '+' : ''}${change.toFixed(1)}`
                  : `${change >= 0 ? '+' : ''}${change.toFixed(2)}`;

              return (
                <tr
                  key={ind.key}
                  className="border-b border-bb-border/30 hover:bg-bb-bg-hover"
                >
                  <td className="px-2 py-1.5 text-xs font-mono text-bb-white">
                    {ind.name}
                  </td>
                  <td
                    className={`px-2 py-1.5 text-xs font-mono text-right font-bold ${getValueColor(ind.key, data.current)}`}
                  >
                    {ind.format(data.current)}
                  </td>
                  <td className="px-2 py-1.5 text-2xs font-mono text-right text-bb-muted-2">
                    {ind.unit}
                  </td>
                  <td className="px-2 py-1.5 text-center">
                    <Sparkline
                      data={data.history}
                      color={getSparklineColor(ind.key)}
                      width={90}
                      height={22}
                    />
                  </td>
                  <td className="px-2 py-1.5 text-2xs font-mono text-right text-bb-muted">
                    {ind.format(prev)}
                  </td>
                  <td
                    className={`px-2 py-1.5 text-2xs font-mono text-right ${
                      change > 0
                        ? 'text-bb-green'
                        : change < 0
                          ? 'text-bb-red'
                          : 'text-bb-white'
                    }`}
                  >
                    {changeStr}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        {/* Country comparison mini-table */}
        <div className="mt-2 px-2 pb-2">
          <h3 className="text-xs font-bold text-bb-muted font-mono mb-1.5 uppercase tracking-wider">
            Cross-Country Comparison
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-2xs font-mono">
              <thead>
                <tr className="border-b border-bb-border bg-bb-bg-alt">
                  <th className="px-cell-px py-cell-py text-left text-bb-muted">
                    Country
                  </th>
                  <th className="px-cell-px py-cell-py text-right text-bb-muted">
                    GDP
                  </th>
                  <th className="px-cell-px py-cell-py text-right text-bb-muted">
                    CPI
                  </th>
                  <th className="px-cell-px py-cell-py text-right text-bb-muted">
                    Unemp
                  </th>
                  <th className="px-cell-px py-cell-py text-right text-bb-muted">
                    PMI
                  </th>
                  <th className="px-cell-px py-cell-py text-right text-bb-muted">
                    Rate
                  </th>
                </tr>
              </thead>
              <tbody>
                {countries.map((c) => {
                  const isSelected = c.code === selectedCountry;
                  const gdp = c.indicators.gdp_growth.current;
                  const cpi = c.indicators.inflation.current;
                  const unemp = c.indicators.unemployment.current;
                  const pmi = c.indicators.pmi.current;
                  const rate = c.indicators.interest_rate.current;

                  return (
                    <tr
                      key={c.code}
                      onClick={() => setSelectedCountry(c.code)}
                      className={`border-b border-bb-border/30 cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-bb-bg-row'
                          : 'hover:bg-bb-bg-hover'
                      }`}
                    >
                      <td className="px-cell-px py-cell-py text-bb-white">
                        {c.flag} {c.code}
                      </td>
                      <td
                        className={`px-cell-px py-cell-py text-right ${getValueColor('gdp_growth', gdp)}`}
                      >
                        {gdp >= 0 ? '+' : ''}{gdp.toFixed(1)}%
                      </td>
                      <td
                        className={`px-cell-px py-cell-py text-right ${getValueColor('inflation', cpi)}`}
                      >
                        {cpi.toFixed(1)}%
                      </td>
                      <td
                        className={`px-cell-px py-cell-py text-right ${getValueColor('unemployment', unemp)}`}
                      >
                        {unemp.toFixed(1)}%
                      </td>
                      <td
                        className={`px-cell-px py-cell-py text-right ${getValueColor('pmi', pmi)}`}
                      >
                        {pmi.toFixed(1)}
                      </td>
                      <td className="px-cell-px py-cell-py text-right text-bb-white">
                        {rate.toFixed(2)}%
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
