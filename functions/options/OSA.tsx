'use client';

import { useState, useMemo, useCallback } from 'react';
import type { FunctionScreenProps } from '@/core/types';
import { useQuote } from '@/market-data/hooks';
import { blackScholesPrice } from '@/calculations/financial';
import type { OptionType } from '@/calculations/types';
import PayoffDiagram, { type PayoffPoint } from './PayoffDiagram';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface OptionLeg {
  id: number;
  type: OptionType;
  action: 'buy' | 'sell';
  strike: number;
  premium: number;
  quantity: number;
}

interface ScenarioCell {
  price: number;
  pnl: number;
}

type PresetKey = 'long_call' | 'long_put' | 'bull_spread' | 'bear_spread' | 'straddle' | 'strangle' | 'iron_condor';

const PRESETS: { key: PresetKey; label: string }[] = [
  { key: 'long_call', label: 'Long Call' },
  { key: 'long_put', label: 'Long Put' },
  { key: 'bull_spread', label: 'Bull Call Spread' },
  { key: 'bear_spread', label: 'Bear Put Spread' },
  { key: 'straddle', label: 'Straddle' },
  { key: 'strangle', label: 'Strangle' },
  { key: 'iron_condor', label: 'Iron Condor' },
];

// ---------------------------------------------------------------------------
// Scenario parameters
// ---------------------------------------------------------------------------

const PRICE_STEPS = 21; // number of underlying price points in diagram
const PNL_GRID_ROWS = 11;
const VOL_SHIFTS = [-0.10, -0.05, 0, 0.05, 0.10]; // σ shifts
const DTE_VALUES = [30, 21, 14, 7, 0]; // days to expiry

// ---------------------------------------------------------------------------
// Computation helpers
// ---------------------------------------------------------------------------

let nextLegId = 1;

function computeExpirationPayoff(legs: OptionLeg[], underlyingPrice: number): number {
  let total = 0;
  for (const leg of legs) {
    const intrinsic =
      leg.type === 'call'
        ? Math.max(underlyingPrice - leg.strike, 0)
        : Math.max(leg.strike - underlyingPrice, 0);
    const sign = leg.action === 'buy' ? 1 : -1;
    total += sign * (intrinsic - leg.premium) * leg.quantity * 100;
  }
  return total;
}

function computeTheoPnl(
  legs: OptionLeg[],
  underlyingPrice: number,
  daysToExpiry: number,
  baseVol: number,
  volShift: number,
  riskFreeRate: number
): number {
  const t = Math.max(daysToExpiry / 365, 0);
  const vol = Math.max(baseVol + volShift, 0.01);
  let total = 0;
  for (const leg of legs) {
    const theoValue =
      t <= 0
        ? leg.type === 'call'
          ? Math.max(underlyingPrice - leg.strike, 0)
          : Math.max(leg.strike - underlyingPrice, 0)
        : blackScholesPrice(underlyingPrice, leg.strike, t, riskFreeRate, vol, leg.type);
    const sign = leg.action === 'buy' ? 1 : -1;
    total += sign * (theoValue - leg.premium) * leg.quantity * 100;
  }
  return total;
}

function generatePriceRange(spot: number, steps: number): number[] {
  const low = spot * 0.7;
  const high = spot * 1.3;
  const step = (high - low) / (steps - 1);
  const prices: number[] = [];
  for (let i = 0; i < steps; i++) {
    prices.push(parseFloat((low + step * i).toFixed(2)));
  }
  return prices;
}

function computeBreakevens(legs: OptionLeg[], prices: number[]): number[] {
  const breakevens: number[] = [];
  for (let i = 1; i < prices.length; i++) {
    const pnlPrev = computeExpirationPayoff(legs, prices[i - 1]);
    const pnlCur = computeExpirationPayoff(legs, prices[i]);
    if ((pnlPrev < 0 && pnlCur >= 0) || (pnlPrev >= 0 && pnlCur < 0)) {
      // Linear interpolation
      const frac = Math.abs(pnlPrev) / (Math.abs(pnlPrev) + Math.abs(pnlCur));
      breakevens.push(parseFloat((prices[i - 1] + frac * (prices[i] - prices[i - 1])).toFixed(2)));
    }
  }
  return breakevens;
}

function buildPresetLegs(key: PresetKey, spot: number, vol: number): OptionLeg[] {
  const roundStrike = (v: number) => Math.round(v / 5) * 5 || Math.round(v);
  const atmStrike = roundStrike(spot);
  const otmCallStrike = roundStrike(spot * 1.05);
  const otmPutStrike = roundStrike(spot * 0.95);
  const farOtmCallStrike = roundStrike(spot * 1.10);
  const farOtmPutStrike = roundStrike(spot * 0.90);

  const t = 30 / 365;
  const r = 0.05;
  const premium = (strike: number, type: OptionType) =>
    parseFloat(blackScholesPrice(spot, strike, t, r, vol, type).toFixed(2));

  switch (key) {
    case 'long_call':
      return [{ id: nextLegId++, type: 'call', action: 'buy', strike: atmStrike, premium: premium(atmStrike, 'call'), quantity: 1 }];
    case 'long_put':
      return [{ id: nextLegId++, type: 'put', action: 'buy', strike: atmStrike, premium: premium(atmStrike, 'put'), quantity: 1 }];
    case 'bull_spread':
      return [
        { id: nextLegId++, type: 'call', action: 'buy', strike: atmStrike, premium: premium(atmStrike, 'call'), quantity: 1 },
        { id: nextLegId++, type: 'call', action: 'sell', strike: otmCallStrike, premium: premium(otmCallStrike, 'call'), quantity: 1 },
      ];
    case 'bear_spread':
      return [
        { id: nextLegId++, type: 'put', action: 'buy', strike: atmStrike, premium: premium(atmStrike, 'put'), quantity: 1 },
        { id: nextLegId++, type: 'put', action: 'sell', strike: otmPutStrike, premium: premium(otmPutStrike, 'put'), quantity: 1 },
      ];
    case 'straddle':
      return [
        { id: nextLegId++, type: 'call', action: 'buy', strike: atmStrike, premium: premium(atmStrike, 'call'), quantity: 1 },
        { id: nextLegId++, type: 'put', action: 'buy', strike: atmStrike, premium: premium(atmStrike, 'put'), quantity: 1 },
      ];
    case 'strangle':
      return [
        { id: nextLegId++, type: 'call', action: 'buy', strike: otmCallStrike, premium: premium(otmCallStrike, 'call'), quantity: 1 },
        { id: nextLegId++, type: 'put', action: 'buy', strike: otmPutStrike, premium: premium(otmPutStrike, 'put'), quantity: 1 },
      ];
    case 'iron_condor':
      return [
        { id: nextLegId++, type: 'put', action: 'buy', strike: farOtmPutStrike, premium: premium(farOtmPutStrike, 'put'), quantity: 1 },
        { id: nextLegId++, type: 'put', action: 'sell', strike: otmPutStrike, premium: premium(otmPutStrike, 'put'), quantity: 1 },
        { id: nextLegId++, type: 'call', action: 'sell', strike: otmCallStrike, premium: premium(otmCallStrike, 'call'), quantity: 1 },
        { id: nextLegId++, type: 'call', action: 'buy', strike: farOtmCallStrike, premium: premium(farOtmCallStrike, 'call'), quantity: 1 },
      ];
  }
}

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

function LegRow({ leg, onRemove }: { leg: OptionLeg; onRemove: (id: number) => void }) {
  const sign = leg.action === 'buy' ? '+' : '-';
  const color = leg.action === 'buy' ? 'text-bb-green' : 'text-bb-red';
  return (
    <div className="flex items-center gap-1 px-1 py-0.5 text-2xs font-mono border-b border-bb-border/30">
      <span className={`w-4 text-center font-bold ${color}`}>{sign}{leg.quantity}</span>
      <span className="w-8 text-bb-white">{leg.type === 'call' ? 'Call' : 'Put'}</span>
      <span className="w-12 text-right text-bb-amber">{leg.strike.toFixed(1)}</span>
      <span className="w-12 text-right text-bb-muted">@{leg.premium.toFixed(2)}</span>
      <button
        onClick={() => onRemove(leg.id)}
        className="ml-auto text-bb-red hover:text-bb-white px-1"
        title="Remove leg"
      >
        ×
      </button>
    </div>
  );
}

function PnlCell({ value }: { value: number }) {
  const color = value > 0 ? 'text-bb-green' : value < 0 ? 'text-bb-red' : 'text-bb-muted';
  const bg = value > 0 ? 'bg-green-900/20' : value < 0 ? 'bg-red-900/20' : '';
  return (
    <td className={`px-1 py-0.5 text-right text-2xs font-mono ${color} ${bg} border-r border-bb-border/30`}>
      {value >= 0 ? '+' : ''}{value.toFixed(0)}
    </td>
  );
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

export default function OSA({ panelId, ticker, yellowKey }: FunctionScreenProps) {
  const { data: quote } = useQuote(ticker);
  const spotPrice = quote?.price ?? 100;
  const baseVol = 0.30;
  const riskFreeRate = 0.05;

  // Strategy state
  const [legs, setLegs] = useState<OptionLeg[]>([]);

  // Add leg form state
  const [newType, setNewType] = useState<OptionType>('call');
  const [newAction, setNewAction] = useState<'buy' | 'sell'>('buy');
  const [newStrike, setNewStrike] = useState('');
  const [newPremium, setNewPremium] = useState('');
  const [newQty, setNewQty] = useState('1');

  // Scenario tab
  const [scenarioMode, setScenarioMode] = useState<'expiry' | 'time' | 'vol'>('expiry');

  // Auto-compute premium when strike changes
  const autoComputePremium = useCallback(
    (strike: number, type: OptionType) => {
      const t = 30 / 365;
      return blackScholesPrice(spotPrice, strike, t, riskFreeRate, baseVol, type);
    },
    [spotPrice]
  );

  const handleAddLeg = useCallback(() => {
    const strike = parseFloat(newStrike);
    if (isNaN(strike) || strike <= 0) return;
    let premium = parseFloat(newPremium);
    if (isNaN(premium) || premium < 0) {
      premium = parseFloat(autoComputePremium(strike, newType).toFixed(2));
    }
    const qty = parseInt(newQty, 10);
    if (isNaN(qty) || qty <= 0) return;

    setLegs((prev) => [
      ...prev,
      { id: nextLegId++, type: newType, action: newAction, strike, premium, quantity: qty },
    ]);
    setNewStrike('');
    setNewPremium('');
    setNewQty('1');
  }, [newType, newAction, newStrike, newPremium, newQty, autoComputePremium]);

  const handleRemoveLeg = useCallback((id: number) => {
    setLegs((prev) => prev.filter((l) => l.id !== id));
  }, []);

  const handlePreset = useCallback(
    (key: PresetKey) => {
      setLegs(buildPresetLegs(key, spotPrice, baseVol));
    },
    [spotPrice]
  );

  const handleClear = useCallback(() => setLegs([]), []);

  // Compute payoff diagram data
  const payoffData = useMemo(() => {
    if (legs.length === 0) return { points: [] as PayoffPoint[], breakevens: [] as number[], maxProfit: 0, maxLoss: 0 };
    const prices = generatePriceRange(spotPrice, PRICE_STEPS * 5); // high-res for smooth line
    const points: PayoffPoint[] = prices.map((p) => ({
      price: p,
      pnl: computeExpirationPayoff(legs, p),
    }));
    const breakevens = computeBreakevens(legs, prices);
    const pnls = points.map((p) => p.pnl);
    const maxProfit = Math.max(...pnls);
    const maxLoss = Math.min(...pnls);
    return { points, breakevens, maxProfit, maxLoss };
  }, [legs, spotPrice]);

  // Compute P&L grid
  const pnlGrid = useMemo(() => {
    if (legs.length === 0) return null;
    const gridPrices = generatePriceRange(spotPrice, PNL_GRID_ROWS);

    if (scenarioMode === 'expiry') {
      // Single column: P&L at expiration
      return {
        headers: ['At Expiry'],
        rows: gridPrices.map((p) => ({
          price: p,
          cells: [computeExpirationPayoff(legs, p)],
        })),
      };
    }

    if (scenarioMode === 'time') {
      // Columns: different DTE values
      return {
        headers: DTE_VALUES.map((d) => (d === 0 ? 'Exp' : `${d}d`)),
        rows: gridPrices.map((p) => ({
          price: p,
          cells: DTE_VALUES.map((d) =>
            computeTheoPnl(legs, p, d, baseVol, 0, riskFreeRate)
          ),
        })),
      };
    }

    // scenarioMode === 'vol'
    return {
      headers: VOL_SHIFTS.map((s) => {
        if (s === 0) return `${(baseVol * 100).toFixed(0)}%`;
        const sign = s > 0 ? '+' : '';
        return `${sign}${(s * 100).toFixed(0)}%`;
      }),
      rows: gridPrices.map((p) => ({
        price: p,
        cells: VOL_SHIFTS.map((s) =>
          computeTheoPnl(legs, p, 30, baseVol, s, riskFreeRate)
        ),
      })),
    };
  }, [legs, spotPrice, scenarioMode]);

  // Net debit/credit
  const netCost = useMemo(() => {
    return legs.reduce((sum, leg) => {
      const sign = leg.action === 'buy' ? -1 : 1;
      return sum + sign * leg.premium * leg.quantity * 100;
    }, 0);
  }, [legs]);

  // ── No ticker ──
  if (!ticker) {
    return (
      <div className="flex items-center justify-center h-full bg-bb-bg" data-panel={panelId}>
        <div className="text-center">
          <div className="text-bb-amber text-sm font-bold mb-1">OSA</div>
          <div className="text-bb-muted text-xs">No security loaded. Enter a ticker in the command bar.</div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-bb-bg overflow-hidden" data-panel={panelId}>
      {/* Header */}
      <div className="flex items-center gap-2 px-2 py-1 border-b border-bb-border bg-bb-bg-alt shrink-0">
        <span className="text-bb-amber font-bold text-sm font-mono">OSA</span>
        <span className="text-bb-white text-xs font-mono">{ticker}</span>
        <span className="text-bb-muted text-2xs font-mono">{yellowKey}</span>
        <span className="text-bb-muted text-2xs font-mono ml-1">
          Spot: {spotPrice.toFixed(2)}
        </span>
        {legs.length > 0 && (
          <span className={`text-2xs font-mono ml-auto ${netCost >= 0 ? 'text-bb-green' : 'text-bb-red'}`}>
            Net: {netCost >= 0 ? '+' : ''}{netCost.toFixed(0)} ({netCost >= 0 ? 'Credit' : 'Debit'})
          </span>
        )}
      </div>

      {/* Strategy Builder */}
      <div className="px-2 py-1 border-b border-bb-border bg-bb-bg-alt shrink-0">
        {/* Presets row */}
        <div className="flex items-center gap-1 mb-1 flex-wrap">
          <span className="text-2xs text-bb-muted font-mono mr-1">Presets:</span>
          {PRESETS.map((p) => (
            <button
              key={p.key}
              onClick={() => handlePreset(p.key)}
              className="px-1.5 py-0.5 text-2xs font-mono border border-bb-border text-bb-amber hover:bg-bb-bg-hover"
            >
              {p.label}
            </button>
          ))}
          {legs.length > 0 && (
            <button
              onClick={handleClear}
              className="px-1.5 py-0.5 text-2xs font-mono border border-bb-border text-bb-red hover:bg-bb-bg-hover ml-auto"
            >
              Clear All
            </button>
          )}
        </div>

        {/* Add leg form */}
        <div className="flex items-center gap-1">
          <select
            value={newAction}
            onChange={(e) => setNewAction(e.target.value as 'buy' | 'sell')}
            className="bg-bb-bg border border-bb-border text-bb-white text-2xs font-mono px-1 py-0.5 w-12"
          >
            <option value="buy">Buy</option>
            <option value="sell">Sell</option>
          </select>
          <select
            value={newType}
            onChange={(e) => setNewType(e.target.value as OptionType)}
            className="bg-bb-bg border border-bb-border text-bb-white text-2xs font-mono px-1 py-0.5 w-12"
          >
            <option value="call">Call</option>
            <option value="put">Put</option>
          </select>
          <input
            type="number"
            value={newStrike}
            onChange={(e) => {
              setNewStrike(e.target.value);
              // Auto-compute premium
              const s = parseFloat(e.target.value);
              if (!isNaN(s) && s > 0) {
                setNewPremium(autoComputePremium(s, newType).toFixed(2));
              }
            }}
            placeholder={`Strike (${spotPrice.toFixed(0)})`}
            className="bg-bb-bg border border-bb-border text-bb-white text-2xs font-mono px-1 py-0.5 w-20"
          />
          <input
            type="number"
            value={newPremium}
            onChange={(e) => setNewPremium(e.target.value)}
            placeholder="Premium"
            className="bg-bb-bg border border-bb-border text-bb-white text-2xs font-mono px-1 py-0.5 w-16"
          />
          <input
            type="number"
            value={newQty}
            onChange={(e) => setNewQty(e.target.value)}
            placeholder="Qty"
            min={1}
            className="bg-bb-bg border border-bb-border text-bb-white text-2xs font-mono px-1 py-0.5 w-10"
          />
          <button
            onClick={handleAddLeg}
            className="px-2 py-0.5 text-2xs font-mono bg-bb-amber text-bb-bg font-bold hover:opacity-90"
          >
            Add
          </button>
        </div>
      </div>

      {/* Legs list (compact) */}
      {legs.length > 0 && (
        <div className="border-b border-bb-border bg-bb-bg shrink-0 max-h-24 overflow-y-auto">
          <div className="flex items-center gap-1 px-1 py-0.5 text-2xs font-mono text-bb-muted border-b border-bb-border/50">
            <span className="w-4">Qty</span>
            <span className="w-8">Type</span>
            <span className="w-12 text-right">Strike</span>
            <span className="w-12 text-right">Prem</span>
          </div>
          {legs.map((leg) => (
            <LegRow key={leg.id} leg={leg} onRemove={handleRemoveLeg} />
          ))}
        </div>
      )}

      {/* Main content area: Payoff Diagram + P&L Grid */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Left: Payoff Diagram */}
        <div className="flex-1 flex flex-col min-w-0 border-r border-bb-border">
          <div className="px-2 py-0.5 border-b border-bb-border bg-bb-bg-alt shrink-0">
            <span className="text-2xs font-mono text-bb-amber">Payoff at Expiration</span>
          </div>
          <div className="flex-1 min-h-0">
            <PayoffDiagram
              points={payoffData.points}
              spotPrice={spotPrice}
              breakevens={payoffData.breakevens}
              maxProfit={payoffData.maxProfit}
              maxLoss={payoffData.maxLoss}
            />
          </div>
        </div>

        {/* Right: P&L Grid */}
        <div className="w-[45%] flex flex-col min-w-0">
          {/* Scenario tabs */}
          <div className="flex gap-0 border-b border-bb-border bg-bb-bg-alt shrink-0">
            {(['expiry', 'time', 'vol'] as const).map((mode) => (
              <button
                key={mode}
                onClick={() => setScenarioMode(mode)}
                className={`px-2 py-0.5 text-2xs font-mono border-b-2 ${
                  scenarioMode === mode
                    ? 'text-bb-amber border-bb-amber'
                    : 'text-bb-muted border-transparent hover:text-bb-white'
                }`}
              >
                {mode === 'expiry' ? 'Expiry P&L' : mode === 'time' ? 'Time Decay' : 'Vol Scenarios'}
              </button>
            ))}
          </div>

          {/* Grid */}
          <div className="flex-1 overflow-auto">
            {!pnlGrid ? (
              <div className="flex items-center justify-center h-full">
                <span className="text-bb-muted text-2xs font-mono">Add legs to see P&L grid</span>
              </div>
            ) : (
              <table className="w-full border-collapse text-2xs font-mono">
                <thead className="sticky top-0 z-10">
                  <tr className="bg-bb-bg-alt">
                    <th className="px-1 py-0.5 text-left text-bb-amber border-r border-bb-border">
                      Price
                    </th>
                    {pnlGrid.headers.map((h, i) => (
                      <th
                        key={i}
                        className="px-1 py-0.5 text-right text-bb-amber border-r border-bb-border/30"
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {pnlGrid.rows.map((row) => {
                    const isAtm = Math.abs(row.price - spotPrice) < spotPrice * 0.015;
                    return (
                      <tr
                        key={row.price}
                        className={`border-b border-bb-border/20 ${isAtm ? 'bg-bb-bg-row' : ''}`}
                      >
                        <td className={`px-1 py-0.5 text-right border-r border-bb-border ${isAtm ? 'text-bb-amber font-bold' : 'text-bb-white'}`}>
                          {row.price.toFixed(1)}
                        </td>
                        {row.cells.map((c, i) => (
                          <PnlCell key={i} value={c} />
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
