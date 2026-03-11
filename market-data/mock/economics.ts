import type { EconomicSeries, EconomicEvent } from '@/shared/types';
import { FRED_SERIES } from '@/shared/constants';

function hash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (Math.imul(31, h) + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

// Realistic base values for known FRED series
const SERIES_DEFAULTS: Record<string, { value: number; units: string; frequency: string; volatility: number }> = {
  GDP:      { value: 27.5e12, units: 'Billions of Dollars',  frequency: 'Quarterly', volatility: 0.02 },
  UNRATE:   { value: 3.7,    units: 'Percent',               frequency: 'Monthly',   volatility: 0.1 },
  CPIAUCSL: { value: 312,    units: 'Index 1982-84=100',     frequency: 'Monthly',   volatility: 0.003 },
  FEDFUNDS: { value: 5.33,   units: 'Percent',               frequency: 'Monthly',   volatility: 0.02 },
  DGS10:    { value: 4.25,   units: 'Percent',               frequency: 'Daily',     volatility: 0.03 },
  DGS2:     { value: 4.15,   units: 'Percent',               frequency: 'Daily',     volatility: 0.04 },
  T10Y2Y:   { value: 0.10,   units: 'Percent',               frequency: 'Daily',     volatility: 0.15 },
  VIXCLS:   { value: 16.5,   units: 'Index',                 frequency: 'Daily',     volatility: 0.08 },
};

/**
 * Generate synthetic economic series data mimicking FRED.
 */
export function generateEconomicSeries(seriesId: string, observations: number = 120): EconomicSeries {
  const h = hash(seriesId);
  const known = SERIES_DEFAULTS[seriesId];
  const meta = (FRED_SERIES as Record<string, { id: string; name: string }>)[seriesId];

  const title = meta?.name ?? `Economic Series ${seriesId}`;
  const baseValue = known?.value ?? 100 + (h % 900);
  const units = known?.units ?? 'Index';
  const frequency = known?.frequency ?? 'Monthly';
  const vol = known?.volatility ?? 0.02;

  const isDaily = frequency === 'Daily';
  const isQuarterly = frequency === 'Quarterly';
  const stepMs = isDaily ? 86400000 : isQuarterly ? 90 * 86400000 : 30 * 86400000;

  // Simple LCG PRNG
  let seed = h;
  function nextRandom(): number {
    seed = (seed * 1664525 + 1013904223) & 0xffffffff;
    return (seed >>> 0) / 0xffffffff;
  }

  let value = baseValue;
  const obs: { date: string; value: number | null }[] = [];
  const now = Date.now();

  for (let i = observations - 1; i >= 0; i--) {
    const date = new Date(now - i * stepMs);
    const drift = vol * (nextRandom() - 0.48); // slight upward bias
    value = value * (1 + drift);
    if (value < 0 && seriesId !== 'T10Y2Y') value = 0.01;

    obs.push({
      date: date.toISOString().slice(0, 10),
      value: Math.round(value * 100) / 100,
    });
  }

  return {
    id: seriesId,
    title,
    units,
    frequency,
    observations: obs,
  };
}

/**
 * Generate mock economic calendar events.
 */
export function generateEconomicCalendar(days: number = 14): EconomicEvent[] {
  const events: EconomicEvent[] = [];
  const eventTemplates = [
    { event: 'Nonfarm Payrolls', impact: 'high' as const, base: 250000, unit: 1000 },
    { event: 'CPI m/m', impact: 'high' as const, base: 0.3, unit: 0.1 },
    { event: 'Core CPI m/m', impact: 'high' as const, base: 0.2, unit: 0.1 },
    { event: 'Fed Interest Rate Decision', impact: 'high' as const, base: 5.5, unit: 0.25 },
    { event: 'GDP Growth Rate QoQ', impact: 'high' as const, base: 2.1, unit: 0.5 },
    { event: 'Unemployment Rate', impact: 'high' as const, base: 3.7, unit: 0.1 },
    { event: 'Retail Sales m/m', impact: 'medium' as const, base: 0.4, unit: 0.2 },
    { event: 'Industrial Production m/m', impact: 'medium' as const, base: 0.2, unit: 0.3 },
    { event: 'Consumer Confidence', impact: 'medium' as const, base: 102, unit: 3 },
    { event: 'ISM Manufacturing PMI', impact: 'medium' as const, base: 49.5, unit: 1.5 },
    { event: 'Housing Starts', impact: 'low' as const, base: 1.42, unit: 0.05 },
    { event: 'Initial Jobless Claims', impact: 'low' as const, base: 210000, unit: 10000 },
  ];

  const h = hash('calendar');
  let seed = h;
  function nextRandom(): number {
    seed = (seed * 1664525 + 1013904223) & 0xffffffff;
    return (seed >>> 0) / 0xffffffff;
  }

  const now = Date.now();
  for (let d = -3; d < days; d++) {
    const date = new Date(now + d * 86400000);
    if (date.getDay() === 0 || date.getDay() === 6) continue; // Skip weekends

    // 1-3 events per day
    const numEvents = 1 + Math.floor(nextRandom() * 3);
    for (let e = 0; e < numEvents; e++) {
      const tmpl = eventTemplates[Math.floor(nextRandom() * eventTemplates.length)];
      const prev = Math.round((tmpl.base + (nextRandom() - 0.5) * tmpl.unit * 2) * 100) / 100;
      const forecast = Math.round((tmpl.base + (nextRandom() - 0.5) * tmpl.unit) * 100) / 100;
      const isPast = d < 0;

      events.push({
        date: date.toISOString().slice(0, 10),
        time: `${String(8 + Math.floor(nextRandom() * 4)).padStart(2, '0')}:${nextRandom() > 0.5 ? '30' : '00'}`,
        country: 'US',
        event: tmpl.event,
        actual: isPast ? Math.round((forecast + (nextRandom() - 0.5) * tmpl.unit) * 100) / 100 : null,
        forecast,
        previous: prev,
        impact: tmpl.impact,
      });
    }
  }

  return events.sort((a, b) => a.date.localeCompare(b.date));
}
