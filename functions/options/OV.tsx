'use client';

import { useState, useMemo, useCallback, type ChangeEvent } from 'react';
import type { FunctionScreenProps } from '@/core/types';
import { useQuote } from '@/market-data/hooks';
import { formatNumber } from '@/shared/format';

// ============================================================
// OV — Options Valuation (Black-Scholes Pricer)
// Single-option pricing calculator with Greeks + sensitivity table
// ============================================================

// ---------------------------------------------------------------------------
// Black-Scholes Math
// ---------------------------------------------------------------------------

/** Cumulative standard normal distribution (Abramowitz & Stegun approx.) */
function cdf(x: number): number {
  const a1 = 0.254829592;
  const a2 = -0.284496736;
  const a3 = 1.421413741;
  const a4 = -1.453152027;
  const a5 = 1.061405429;
  const p = 0.3275911;

  const sign = x < 0 ? -1 : 1;
  const absX = Math.abs(x);
  const t = 1.0 / (1.0 + p * absX);
  const y = 1.0 - ((((a5 * t + a4) * t + a3) * t + a2) * t + a1) * t * Math.exp(-absX * absX / 2);
  return 0.5 * (1.0 + sign * y);
}

/** Standard normal PDF */
function pdf(x: number): number {
  return Math.exp(-0.5 * x * x) / Math.sqrt(2 * Math.PI);
}

interface BSInputs {
  spot: number;
  strike: number;
  vol: number;       // annualized, e.g. 0.30 = 30%
  rate: number;      // annualized, e.g. 0.05 = 5%
  time: number;      // years to expiry
  isCall: boolean;
}

interface BSResult {
  price: number;
  delta: number;
  gamma: number;
  theta: number;     // per day
  vega: number;      // per 1% vol move
  rho: number;       // per 1% rate move
  d1: number;
  d2: number;
}

function blackScholes(inputs: BSInputs): BSResult {
  const { spot, strike, vol, rate, time, isCall } = inputs;

  // Edge cases
  if (time <= 0 || vol <= 0 || spot <= 0 || strike <= 0) {
    const intrinsic = isCall
      ? Math.max(spot - strike, 0)
      : Math.max(strike - spot, 0);
    return {
      price: intrinsic,
      delta: isCall ? (spot > strike ? 1 : 0) : (spot < strike ? -1 : 0),
      gamma: 0, theta: 0, vega: 0, rho: 0, d1: 0, d2: 0,
    };
  }

  const sqrtT = Math.sqrt(time);
  const d1 = (Math.log(spot / strike) + (rate + 0.5 * vol * vol) * time) / (vol * sqrtT);
  const d2 = d1 - vol * sqrtT;
  const discount = Math.exp(-rate * time);

  let price: number;
  let delta: number;
  let rho: number;

  if (isCall) {
    price = spot * cdf(d1) - strike * discount * cdf(d2);
    delta = cdf(d1);
    rho = strike * time * discount * cdf(d2) / 100;
  } else {
    price = strike * discount * cdf(-d2) - spot * cdf(-d1);
    delta = cdf(d1) - 1;
    rho = -strike * time * discount * cdf(-d2) / 100;
  }

  const gamma = pdf(d1) / (spot * vol * sqrtT);
  const theta = (-(spot * pdf(d1) * vol) / (2 * sqrtT) - rate * strike * discount * (isCall ? cdf(d2) : cdf(-d2)) * (isCall ? 1 : -1)) / 365;
  const vega = spot * pdf(d1) * sqrtT / 100;

  return { price, delta, gamma, theta, vega, rho, d1, d2 };
}

// ---------------------------------------------------------------------------
// Input field component
// ---------------------------------------------------------------------------

interface NumberInputProps {
  label: string;
  value: number;
  onChange: (v: number) => void;
  step?: number;
  min?: number;
  max?: number;
  suffix?: string;
}

function NumberInput({ label, value, onChange, step = 0.01, min, max, suffix }: NumberInputProps) {
  const handleChange = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => {
      const v = parseFloat(e.target.value);
      if (!isNaN(v)) onChange(v);
    },
    [onChange],
  );

  return (
    <div className="flex items-center gap-2">
      <label className="text-bb-muted text-xs font-mono w-16 shrink-0 text-right">{label}</label>
      <input
        type="number"
        value={value}
        onChange={handleChange}
        step={step}
        min={min}
        max={max}
        className="w-24 bg-bb-bg-row border border-bb-border text-bb-white text-xs font-mono px-1.5 py-0.5 outline-none focus:border-bb-amber"
      />
      {suffix && <span className="text-bb-muted-2 text-2xs font-mono">{suffix}</span>}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Greeks display
// ---------------------------------------------------------------------------

function GreekRow({ label, value, decimals = 4 }: { label: string; value: number; decimals?: number }) {
  const color = value > 0 ? 'text-bb-green' : value < 0 ? 'text-bb-red' : 'text-bb-white';
  return (
    <div className="flex items-center justify-between px-2 py-0.5 border-b border-bb-border">
      <span className="text-bb-muted text-xs font-mono">{label}</span>
      <span className={`text-xs font-mono font-bold ${color}`}>{value.toFixed(decimals)}</span>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Sensitivity table
// ---------------------------------------------------------------------------

const SPOT_OFFSETS = [-10, -5, -2, -1, 0, 1, 2, 5, 10]; // percentage changes in spot
const VOL_OFFSETS = [-10, -5, -2, -1, 0, 1, 2, 5, 10];   // absolute pp changes in vol

function SensitivityTable({ inputs }: { inputs: BSInputs }) {
  const grid = useMemo(() => {
    return VOL_OFFSETS.map((volOff) => {
      const newVol = Math.max(0.01, inputs.vol + volOff / 100);
      return SPOT_OFFSETS.map((spotOff) => {
        const newSpot = inputs.spot * (1 + spotOff / 100);
        const result = blackScholes({ ...inputs, spot: newSpot, vol: newVol });
        return result.price;
      });
    });
  }, [inputs]);

  const centerPrice = blackScholes(inputs).price;

  return (
    <div className="overflow-auto">
      <table className="w-full text-2xs font-mono border-collapse">
        <thead>
          <tr>
            <th className="px-1 py-0.5 text-bb-amber border border-bb-border bg-bb-bg-alt text-right">
              Vol \ Spot
            </th>
            {SPOT_OFFSETS.map((s) => (
              <th
                key={s}
                className={`px-1 py-0.5 border border-bb-border text-right ${
                  s === 0 ? 'bg-bb-bg-hover text-bb-amber' : 'bg-bb-bg-alt text-bb-muted'
                }`}
              >
                {s > 0 ? `+${s}%` : s === 0 ? 'Base' : `${s}%`}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {grid.map((row, ri) => {
            const volOff = VOL_OFFSETS[ri];
            const volLabel = volOff > 0 ? `+${volOff}pp` : volOff === 0 ? 'Base' : `${volOff}pp`;
            return (
              <tr key={ri}>
                <td
                  className={`px-1 py-0.5 border border-bb-border text-right ${
                    volOff === 0 ? 'bg-bb-bg-hover text-bb-amber' : 'bg-bb-bg-alt text-bb-muted'
                  }`}
                >
                  {volLabel}
                </td>
                {row.map((price, ci) => {
                  const diff = price - centerPrice;
                  const color = diff > 0.005 ? 'text-bb-green' : diff < -0.005 ? 'text-bb-red' : 'text-bb-white';
                  const isCenter = SPOT_OFFSETS[ci] === 0 && volOff === 0;
                  return (
                    <td
                      key={ci}
                      className={`px-1 py-0.5 border border-bb-border text-right ${color} ${
                        isCenter ? 'bg-bb-bg-hover font-bold' : ''
                      }`}
                    >
                      {price.toFixed(2)}
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main OV Screen
// ---------------------------------------------------------------------------

export default function OV({ panelId, ticker }: FunctionScreenProps) {
  const { data: quote } = useQuote(ticker);

  // Input state — initialize from quote when available
  const [spot, setSpot] = useState(0);
  const [strike, setStrike] = useState(0);
  const [vol, setVol] = useState(30);       // displayed as %, stored as %
  const [rate, setRate] = useState(5.25);    // displayed as %, stored as %
  const [time, setTime] = useState(30);      // days
  const [isCall, setIsCall] = useState(true);
  const [initialized, setInitialized] = useState(false);

  // Auto-populate from quote once
  if (quote && !initialized) {
    const spotPrice = quote.price;
    setSpot(spotPrice);
    setStrike(Math.round(spotPrice));
    setInitialized(true);
  }

  const inputs: BSInputs = useMemo(
    () => ({
      spot,
      strike,
      vol: vol / 100,
      rate: rate / 100,
      time: time / 365,
      isCall,
    }),
    [spot, strike, vol, rate, time, isCall],
  );

  const result = useMemo(() => blackScholes(inputs), [inputs]);

  return (
    <div className="flex flex-col h-full bg-bb-bg" data-panel={panelId}>
      {/* Header */}
      <div className="flex items-center justify-between px-2 py-1 border-b border-bb-border shrink-0">
        <div className="flex items-center gap-2">
          <span className="text-bb-amber text-sm font-mono font-bold">OV</span>
          <span className="text-bb-muted text-xs font-mono">Options Valuation</span>
        </div>
        {ticker && <span className="text-bb-muted text-2xs font-mono">{ticker}</span>}
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto min-h-0 p-2">
        <div className="flex gap-4 flex-wrap">
          {/* Left: Inputs */}
          <div className="shrink-0">
            <div className="text-xs text-bb-amber font-mono font-bold mb-1 uppercase tracking-wider">
              Parameters
            </div>
            <div className="border border-bb-border bg-bb-bg-alt p-2 space-y-1.5">
              {/* Call/Put toggle */}
              <div className="flex items-center gap-2 mb-2">
                <label className="text-bb-muted text-xs font-mono w-16 text-right">Type</label>
                <button
                  onClick={() => setIsCall(true)}
                  className={`px-2 py-0.5 text-xs font-mono border ${
                    isCall ? 'border-bb-amber text-bb-amber bg-bb-bg-hover' : 'border-bb-border text-bb-muted-2'
                  }`}
                >
                  CALL
                </button>
                <button
                  onClick={() => setIsCall(false)}
                  className={`px-2 py-0.5 text-xs font-mono border ${
                    !isCall ? 'border-bb-amber text-bb-amber bg-bb-bg-hover' : 'border-bb-border text-bb-muted-2'
                  }`}
                >
                  PUT
                </button>
              </div>
              <NumberInput label="Spot" value={spot} onChange={setSpot} step={0.5} min={0} suffix="$" />
              <NumberInput label="Strike" value={strike} onChange={setStrike} step={1} min={0} suffix="$" />
              <NumberInput label="Vol" value={vol} onChange={setVol} step={0.5} min={0.1} max={200} suffix="%" />
              <NumberInput label="Rate" value={rate} onChange={setRate} step={0.25} min={0} max={50} suffix="%" />
              <NumberInput label="DTE" value={time} onChange={setTime} step={1} min={0} max={3650} suffix="days" />
            </div>
          </div>

          {/* Right: Results */}
          <div className="flex-1 min-w-[200px]">
            {/* Theoretical Price */}
            <div className="text-xs text-bb-amber font-mono font-bold mb-1 uppercase tracking-wider">
              Theoretical Price
            </div>
            <div className="border border-bb-border bg-bb-bg-alt p-2 mb-3">
              <div className="flex items-baseline gap-3">
                <span className="text-lg font-mono font-bold text-bb-green">
                  {formatNumber(result.price, 4)}
                </span>
                <span className="text-2xs text-bb-muted font-mono">
                  {isCall ? 'CALL' : 'PUT'} | S={formatNumber(spot)} K={formatNumber(strike)}
                </span>
              </div>
              <div className="text-2xs text-bb-muted-2 font-mono mt-0.5">
                d1={result.d1.toFixed(4)} &nbsp; d2={result.d2.toFixed(4)}
              </div>
            </div>

            {/* Greeks */}
            <div className="text-xs text-bb-amber font-mono font-bold mb-1 uppercase tracking-wider">
              Greeks
            </div>
            <div className="border border-bb-border bg-bb-bg-alt mb-3">
              <GreekRow label="Delta (Δ)" value={result.delta} />
              <GreekRow label="Gamma (Γ)" value={result.gamma} decimals={6} />
              <GreekRow label="Theta (Θ)" value={result.theta} />
              <GreekRow label="Vega (ν)" value={result.vega} />
              <GreekRow label="Rho (ρ)" value={result.rho} />
            </div>

            {/* Greeks interpretation */}
            <div className="border border-bb-border bg-bb-bg-alt p-2 mb-3 text-2xs font-mono text-bb-muted space-y-0.5">
              <div>Delta: option price changes by <span className="text-bb-white">{Math.abs(result.delta).toFixed(4)}</span> per $1 move in spot</div>
              <div>Gamma: delta changes by <span className="text-bb-white">{result.gamma.toFixed(6)}</span> per $1 move in spot</div>
              <div>Theta: option loses <span className="text-bb-white">{Math.abs(result.theta).toFixed(4)}</span> per day from time decay</div>
              <div>Vega: option changes by <span className="text-bb-white">{result.vega.toFixed(4)}</span> per 1% vol change</div>
              <div>Rho: option changes by <span className="text-bb-white">{result.rho.toFixed(4)}</span> per 1% rate change</div>
            </div>
          </div>
        </div>

        {/* Sensitivity Table */}
        <div className="mt-3">
          <div className="text-xs text-bb-amber font-mono font-bold mb-1 uppercase tracking-wider">
            Sensitivity Table — Price vs Spot/Vol Changes
          </div>
          <SensitivityTable inputs={inputs} />
        </div>
      </div>
    </div>
  );
}
