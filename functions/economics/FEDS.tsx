'use client';

import { useState, useMemo, useRef, useCallback } from 'react';
import type { FunctionScreenProps } from '@/core/types';
import { createSeededRng } from '@/shared/seededRng';
import { COLORS } from '@/shared/constants';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface FomcScheduleEntry {
  date: string;
  label: string;
  type: 'decision' | 'minutes';
  status: 'past' | 'upcoming';
  decision?: string;
}

interface DotPlotDot {
  year: string;
  rate: number;
  participantId: number;
}

interface StatementSummary {
  date: string;
  headline: string;
  targetRate: string;
  keyPoints: string[];
  voteSplit: string;
  tone: 'hawkish' | 'dovish' | 'neutral';
}

// ---------------------------------------------------------------------------
// Mock data generation
// ---------------------------------------------------------------------------

function generateFomcSchedule(): FomcScheduleEntry[] {
  return [
    { date: '2026-01-28', label: 'Jan 28, 2026', type: 'decision', status: 'past', decision: 'Hold (4.25-4.50%)' },
    { date: '2026-02-18', label: 'Feb 18, 2026', type: 'minutes', status: 'past' },
    { date: '2026-03-18', label: 'Mar 18, 2026', type: 'decision', status: 'upcoming' },
    { date: '2026-04-08', label: 'Apr 8, 2026', type: 'minutes', status: 'upcoming' },
    { date: '2026-05-06', label: 'May 6, 2026', type: 'decision', status: 'upcoming' },
    { date: '2026-05-27', label: 'May 27, 2026', type: 'minutes', status: 'upcoming' },
    { date: '2026-06-17', label: 'Jun 17, 2026', type: 'decision', status: 'upcoming' },
    { date: '2026-07-08', label: 'Jul 8, 2026', type: 'minutes', status: 'upcoming' },
    { date: '2026-07-29', label: 'Jul 29, 2026', type: 'decision', status: 'upcoming' },
    { date: '2026-08-19', label: 'Aug 19, 2026', type: 'minutes', status: 'upcoming' },
    { date: '2026-09-16', label: 'Sep 16, 2026', type: 'decision', status: 'upcoming' },
    { date: '2026-10-07', label: 'Oct 7, 2026', type: 'minutes', status: 'upcoming' },
    { date: '2026-11-04', label: 'Nov 4, 2026', type: 'decision', status: 'upcoming' },
    { date: '2026-12-16', label: 'Dec 16, 2026', type: 'decision', status: 'upcoming' },
  ];
}

function generateStatementSummary(): StatementSummary {
  return {
    date: 'January 28, 2026',
    headline: 'FOMC Holds Rates Steady at 4.25-4.50%',
    targetRate: '4.25 – 4.50%',
    keyPoints: [
      'Economic activity continued to expand at a solid pace.',
      'Job gains remained solid, and the unemployment rate has stabilized at a low level.',
      'Inflation remains somewhat elevated but has made progress toward the 2% objective.',
      'The Committee judges that the risks to achieving employment and inflation goals are roughly in balance.',
      'The Committee decided to maintain the target range for the federal funds rate at 4-1/4 to 4-1/2 percent.',
      'In considering adjustments, the Committee will carefully assess incoming data and the evolving outlook.',
    ],
    voteSplit: '11-1 (Waller dissent, preferred 25bp cut)',
    tone: 'neutral',
  };
}

function generateDotPlotData(): DotPlotDot[] {
  const rng = createSeededRng('feds-dotplot-2026');
  const years = ['2026', '2027', '2028', 'Long Run'];
  const participants = 19; // 19 FOMC participants

  const dots: DotPlotDot[] = [];

  // Median expectations: gradual easing
  const medians: Record<string, number> = {
    '2026': 4.125,
    '2027': 3.625,
    '2028': 3.125,
    'Long Run': 2.875,
  };

  for (let p = 0; p < participants; p++) {
    for (const year of years) {
      const median = medians[year];
      // Each participant's dot is within ~+/-0.75% of median, quantized to 0.125 (12.5bp)
      const spread = year === 'Long Run' ? 0.5 : 0.75;
      const rawRate = median + (rng() - 0.5) * 2 * spread;
      // Quantize to nearest 0.125%
      const quantized = Math.round(rawRate / 0.125) * 0.125;
      // Clamp to reasonable range
      const clamped = Math.max(2.0, Math.min(5.5, quantized));
      dots.push({ year, rate: clamped, participantId: p });
    }
  }

  return dots;
}

// ---------------------------------------------------------------------------
// Dot Plot Chart (React-controlled SVG with D3-style scales)
// ---------------------------------------------------------------------------

function DotPlotChart({
  dots,
  width,
  height,
}: {
  dots: DotPlotDot[];
  width: number;
  height: number;
}) {
  const [tooltip, setTooltip] = useState<{
    x: number;
    y: number;
    year: string;
    rate: number;
    count: number;
  } | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  const padding = { top: 20, right: 16, bottom: 36, left: 50 };
  const chartW = width - padding.left - padding.right;
  const chartH = height - padding.top - padding.bottom;

  const years = ['2026', '2027', '2028', 'Long Run'];
  const currentRate = 4.375; // midpoint of 4.25-4.50%

  // Group dots by year + rate to stack them
  const grouped = useMemo(() => {
    const map = new Map<string, number>();
    for (const dot of dots) {
      const key = `${dot.year}|${dot.rate.toFixed(3)}`;
      map.set(key, (map.get(key) ?? 0) + 1);
    }
    return map;
  }, [dots]);

  // Find min/max rates for Y scale
  const allRates = dots.map((d) => d.rate);
  const minRate = Math.floor(Math.min(...allRates) * 4) / 4 - 0.25;
  const maxRate = Math.ceil(Math.max(...allRates) * 4) / 4 + 0.25;
  const rateRange = maxRate - minRate || 1;

  // X positions for each year column
  const colWidth = chartW / years.length;
  const xPos = (yearIdx: number) => padding.left + colWidth * yearIdx + colWidth / 2;

  // Y position for a rate
  const yPos = (rate: number) => padding.top + chartH - ((rate - minRate) / rateRange) * chartH;

  // Y axis: generate ticks at 0.25% intervals
  const yTicks = useMemo(() => {
    const ticks: number[] = [];
    for (let r = Math.ceil(minRate * 4) / 4; r <= maxRate; r += 0.25) {
      ticks.push(Math.round(r * 1000) / 1000);
    }
    return ticks;
  }, [minRate, maxRate]);

  // Compute medians per year
  const medians = useMemo(() => {
    const byYear = new Map<string, number[]>();
    for (const dot of dots) {
      const arr = byYear.get(dot.year) ?? [];
      arr.push(dot.rate);
      byYear.set(dot.year, arr);
    }
    const result: Record<string, number> = {};
    for (const [year, rates] of byYear) {
      const sorted = [...rates].sort((a, b) => a - b);
      const mid = Math.floor(sorted.length / 2);
      result[year] = sorted.length % 2 === 0
        ? (sorted[mid - 1] + sorted[mid]) / 2
        : sorted[mid];
    }
    return result;
  }, [dots]);

  const handleMouseMove = useCallback((e: React.MouseEvent<SVGSVGElement>) => {
    if (!svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;

    // Find nearest dot group
    let closest: { year: string; rate: number; count: number; dist: number } | null = null;

    for (const [key, count] of grouped) {
      const [year, rateStr] = key.split('|');
      const rate = parseFloat(rateStr);
      const yearIdx = years.indexOf(year);
      if (yearIdx === -1) continue;
      const cx = xPos(yearIdx);
      const cy = yPos(rate);
      const dist = Math.hypot(mx - cx, my - cy);
      if (dist < 20 && (!closest || dist < closest.dist)) {
        closest = { year, rate, count, dist };
      }
    }

    if (closest) {
      setTooltip({ x: mx, y: my, year: closest.year, rate: closest.rate, count: closest.count });
    } else {
      setTooltip(null);
    }
  }, [grouped, years, xPos, yPos]);

  // Build unique dot positions with counts
  const dotPositions = useMemo(() => {
    const result: { cx: number; cy: number; count: number; rate: number; year: string }[] = [];
    for (const [key, count] of grouped) {
      const [year, rateStr] = key.split('|');
      const rate = parseFloat(rateStr);
      const yearIdx = years.indexOf(year);
      if (yearIdx === -1) continue;
      // Horizontally offset multiple dots at same rate
      const baseX = xPos(yearIdx);
      if (count === 1) {
        result.push({ cx: baseX, cy: yPos(rate), count, rate, year });
      } else {
        // Stack horizontally
        const spacing = 8;
        const totalW = (count - 1) * spacing;
        for (let i = 0; i < count; i++) {
          const cx = baseX - totalW / 2 + i * spacing;
          result.push({ cx, cy: yPos(rate), count: 1, rate, year });
        }
      }
    }
    return result;
  }, [grouped, years, xPos, yPos]);

  const currentRateY = yPos(currentRate);

  return (
    <div className="relative">
      <svg
        ref={svgRef}
        width={width}
        height={height}
        className="block"
        onMouseMove={handleMouseMove}
        onMouseLeave={() => setTooltip(null)}
      >
        {/* Grid lines */}
        {yTicks.map((tick) => (
          <line
            key={`grid-${tick}`}
            x1={padding.left}
            y1={yPos(tick)}
            x2={width - padding.right}
            y2={yPos(tick)}
            stroke={COLORS.BORDER}
            strokeWidth={0.5}
          />
        ))}

        {/* Y axis labels */}
        {yTicks.filter((_, i) => i % 2 === 0).map((tick) => (
          <text
            key={`y-${tick}`}
            x={padding.left - 6}
            y={yPos(tick)}
            textAnchor="end"
            dominantBaseline="middle"
            fill={COLORS.MUTED}
            fontSize={9}
            fontFamily="monospace"
          >
            {tick.toFixed(2)}%
          </text>
        ))}

        {/* Column separators */}
        {years.map((_, i) => (
          <line
            key={`col-${i}`}
            x1={padding.left + colWidth * i}
            y1={padding.top}
            x2={padding.left + colWidth * i}
            y2={padding.top + chartH}
            stroke={COLORS.BORDER}
            strokeWidth={0.5}
            strokeDasharray="2 2"
          />
        ))}

        {/* X axis labels */}
        {years.map((year, i) => (
          <text
            key={`x-${year}`}
            x={xPos(i)}
            y={height - 8}
            textAnchor="middle"
            fill={COLORS.AMBER}
            fontSize={10}
            fontFamily="monospace"
            fontWeight="bold"
          >
            {year}
          </text>
        ))}

        {/* Current rate reference line */}
        <line
          x1={padding.left}
          y1={currentRateY}
          x2={width - padding.right}
          y2={currentRateY}
          stroke={COLORS.AMBER}
          strokeWidth={1.5}
          strokeDasharray="6 3"
        />

        {/* Median markers (larger, distinct) */}
        {years.map((year, i) => {
          const med = medians[year];
          if (med == null) return null;
          return (
            <g key={`median-${year}`}>
              <line
                x1={xPos(i) - 14}
                y1={yPos(med)}
                x2={xPos(i) + 14}
                y2={yPos(med)}
                stroke={COLORS.CYAN}
                strokeWidth={2}
              />
            </g>
          );
        })}

        {/* Dots */}
        {dotPositions.map((d, i) => (
          <circle
            key={i}
            cx={d.cx}
            cy={d.cy}
            r={3.5}
            fill={COLORS.GREEN}
            opacity={0.85}
          />
        ))}

        {/* Chart title */}
        <text
          x={padding.left + 4}
          y={padding.top - 6}
          fill={COLORS.MUTED}
          fontSize={9}
          fontFamily="monospace"
        >
          FOMC Participants&apos; Rate Projections (%)
        </text>
      </svg>

      {/* Tooltip */}
      {tooltip && (
        <div
          className="absolute pointer-events-none bg-bb-bg border border-bb-border px-2 py-1 z-50 text-2xs font-mono"
          style={{
            left: Math.min(tooltip.x + 12, width - 130),
            top: Math.max(tooltip.y - 40, 0),
          }}
        >
          <div className="text-bb-amber">{tooltip.year}</div>
          <div className="text-bb-white">{tooltip.rate.toFixed(3)}%</div>
          <div className="text-bb-muted">{tooltip.count} participant{tooltip.count > 1 ? 's' : ''}</div>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Tone badge
// ---------------------------------------------------------------------------

function ToneBadge({ tone }: { tone: 'hawkish' | 'dovish' | 'neutral' }) {
  const styles: Record<string, string> = {
    hawkish: 'bg-bb-red/20 text-bb-red border-bb-red/30',
    dovish: 'bg-bb-green/20 text-bb-green border-bb-green/30',
    neutral: 'bg-bb-muted/20 text-bb-muted border-bb-muted/30',
  };
  return (
    <span className={`inline-block px-1.5 py-0.5 text-2xs uppercase font-semibold border rounded-sm ${styles[tone]}`}>
      {tone}
    </span>
  );
}

// ---------------------------------------------------------------------------
// FEDS — Fed Monitor Screen
// ---------------------------------------------------------------------------

type Tab = 'overview' | 'dotplot' | 'schedule';

export default function FEDS({ panelId }: FunctionScreenProps) {
  const [activeTab, setActiveTab] = useState<Tab>('overview');

  const schedule = useMemo(() => generateFomcSchedule(), []);
  const statement = useMemo(() => generateStatementSummary(), []);
  const dotPlotDots = useMemo(() => generateDotPlotData(), []);

  const nextMeeting = schedule.find((s) => s.status === 'upcoming' && s.type === 'decision');

  return (
    <div className="flex flex-col h-full bg-bb-bg overflow-hidden" data-panel={panelId}>
      {/* Header */}
      <div className="flex items-center justify-between px-2 py-1 border-b border-bb-border bg-bb-bg-alt shrink-0">
        <div className="flex items-center gap-2">
          <span className="text-bb-amber font-bold text-sm font-mono">FEDS</span>
          <span className="text-bb-muted text-xs font-mono">Federal Reserve Monitor</span>
        </div>
        <div className="flex items-center gap-3 text-2xs font-mono">
          <span className="text-bb-muted">
            Target: <span className="text-bb-white font-semibold">4.25 – 4.50%</span>
          </span>
          <span className="text-bb-muted">
            Eff. Rate: <span className="text-bb-cyan">4.33%</span>
          </span>
        </div>
      </div>

      {/* Tab bar */}
      <div className="flex items-center px-2 border-b border-bb-border bg-bb-bg-alt shrink-0">
        {([
          { key: 'overview' as Tab, label: 'Overview' },
          { key: 'dotplot' as Tab, label: 'Dot Plot' },
          { key: 'schedule' as Tab, label: 'Schedule' },
        ]).map(({ key, label }) => (
          <button
            key={key}
            className={`px-3 py-1 text-xs font-mono border-b-2 transition-colors ${
              activeTab === key
                ? 'text-bb-cyan border-bb-cyan'
                : 'text-bb-muted-2 border-transparent hover:text-bb-muted'
            }`}
            onClick={() => setActiveTab(key)}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="flex-1 overflow-auto">
        {activeTab === 'overview' && (
          <OverviewTab statement={statement} nextMeeting={nextMeeting} dotPlotDots={dotPlotDots} />
        )}
        {activeTab === 'dotplot' && (
          <DotPlotTab dots={dotPlotDots} />
        )}
        {activeTab === 'schedule' && (
          <ScheduleTab schedule={schedule} />
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Overview Tab
// ---------------------------------------------------------------------------

function OverviewTab({
  statement,
  nextMeeting,
  dotPlotDots,
}: {
  statement: StatementSummary;
  nextMeeting: FomcScheduleEntry | undefined;
  dotPlotDots: DotPlotDot[];
}) {
  return (
    <div className="p-2 space-y-3">
      {/* Key rates card */}
      <div className="border border-bb-border bg-bb-bg-alt p-2">
        <div className="text-bb-amber text-2xs font-mono uppercase font-semibold mb-1.5">
          Key Rates
        </div>
        <div className="grid grid-cols-4 gap-3">
          <RateCard label="Fed Funds Target" value="4.25 – 4.50%" color="text-bb-white" />
          <RateCard label="Effective Rate" value="4.33%" color="text-bb-cyan" />
          <RateCard label="Discount Rate" value="4.50%" color="text-bb-white" />
          <RateCard label="IOER" value="4.40%" color="text-bb-white" />
        </div>
      </div>

      {/* Next meeting */}
      {nextMeeting && (
        <div className="border border-bb-border bg-bb-bg-alt p-2">
          <div className="text-bb-amber text-2xs font-mono uppercase font-semibold mb-1">
            Next FOMC Decision
          </div>
          <div className="flex items-center gap-3 text-xs font-mono">
            <span className="text-bb-cyan font-semibold">{nextMeeting.label}</span>
            <span className="text-bb-muted">|</span>
            <span className="text-bb-muted">
              {Math.ceil((new Date(nextMeeting.date).getTime() - Date.now()) / 86400000)} days away
            </span>
          </div>
        </div>
      )}

      {/* Latest statement summary */}
      <div className="border border-bb-border bg-bb-bg-alt p-2">
        <div className="flex items-center justify-between mb-1.5">
          <div className="text-bb-amber text-2xs font-mono uppercase font-semibold">
            Latest FOMC Statement — {statement.date}
          </div>
          <ToneBadge tone={statement.tone} />
        </div>
        <div className="text-bb-white text-xs font-mono font-semibold mb-1.5">
          {statement.headline}
        </div>
        <ul className="space-y-1 mb-2">
          {statement.keyPoints.map((point, i) => (
            <li key={i} className="text-bb-muted text-2xs font-mono flex gap-1.5">
              <span className="text-bb-muted-2 shrink-0">{'\u2022'}</span>
              <span>{point}</span>
            </li>
          ))}
        </ul>
        <div className="text-2xs font-mono text-bb-muted-2">
          Vote: <span className="text-bb-white">{statement.voteSplit}</span>
        </div>
      </div>

      {/* Mini dot plot */}
      <div className="border border-bb-border bg-bb-bg-alt p-2">
        <div className="text-bb-amber text-2xs font-mono uppercase font-semibold mb-1">
          Dot Plot Summary
        </div>
        <DotPlotChart dots={dotPlotDots} width={760} height={220} />
        <div className="flex items-center gap-4 mt-1 text-2xs font-mono">
          <span className="flex items-center gap-1">
            <span className="inline-block w-2 h-2 rounded-full" style={{ backgroundColor: COLORS.GREEN }} />
            <span className="text-bb-muted">Individual Projections</span>
          </span>
          <span className="flex items-center gap-1">
            <span className="inline-block w-4 h-0.5" style={{ backgroundColor: COLORS.CYAN }} />
            <span className="text-bb-muted">Median</span>
          </span>
          <span className="flex items-center gap-1">
            <span className="inline-block w-4 h-0.5 border-t border-dashed" style={{ borderColor: COLORS.AMBER }} />
            <span className="text-bb-muted">Current Rate</span>
          </span>
        </div>
      </div>
    </div>
  );
}

function RateCard({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div>
      <div className="text-bb-muted text-2xs font-mono">{label}</div>
      <div className={`${color} text-sm font-mono font-semibold`}>{value}</div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Dot Plot Tab (full-size)
// ---------------------------------------------------------------------------

function DotPlotTab({ dots }: { dots: DotPlotDot[] }) {
  // Compute summary stats per year
  const stats = useMemo(() => {
    const byYear = new Map<string, number[]>();
    for (const dot of dots) {
      const arr = byYear.get(dot.year) ?? [];
      arr.push(dot.rate);
      byYear.set(dot.year, arr);
    }

    const years = ['2026', '2027', '2028', 'Long Run'];
    return years.map((year) => {
      const rates = (byYear.get(year) ?? []).sort((a, b) => a - b);
      const len = rates.length;
      const median = len % 2 === 0
        ? (rates[len / 2 - 1] + rates[len / 2]) / 2
        : rates[Math.floor(len / 2)];
      const min = rates[0] ?? 0;
      const max = rates[len - 1] ?? 0;
      const centralTendencyLow = rates[Math.round(len * 0.2)] ?? min;
      const centralTendencyHigh = rates[Math.round(len * 0.8)] ?? max;
      return {
        year,
        median: median ?? 0,
        min,
        max,
        centralTendencyLow,
        centralTendencyHigh,
        count: len,
      };
    });
  }, [dots]);

  return (
    <div className="p-2 space-y-3">
      <div className="border border-bb-border bg-bb-bg-alt p-2">
        <div className="text-bb-amber text-2xs font-mono uppercase font-semibold mb-1">
          FOMC Dot Plot — Individual Participants&apos; Rate Projections
        </div>
        <DotPlotChart dots={dots} width={760} height={320} />
        <div className="flex items-center gap-4 mt-1 text-2xs font-mono">
          <span className="flex items-center gap-1">
            <span className="inline-block w-2 h-2 rounded-full" style={{ backgroundColor: COLORS.GREEN }} />
            <span className="text-bb-muted">Individual Projection</span>
          </span>
          <span className="flex items-center gap-1">
            <span className="inline-block w-4 h-0.5" style={{ backgroundColor: COLORS.CYAN }} />
            <span className="text-bb-muted">Median</span>
          </span>
          <span className="flex items-center gap-1">
            <span className="inline-block w-4 h-0.5 border-t border-dashed" style={{ borderColor: COLORS.AMBER }} />
            <span className="text-bb-muted">Current Rate (4.375%)</span>
          </span>
        </div>
      </div>

      {/* Stats summary table */}
      <div className="border border-bb-border bg-bb-bg-alt p-2">
        <div className="text-bb-amber text-2xs font-mono uppercase font-semibold mb-1.5">
          Projection Summary
        </div>
        <table className="w-full border-collapse text-xs font-mono">
          <thead>
            <tr className="border-b border-bb-border">
              <th className="px-cell-px py-cell-py text-left text-bb-amber text-2xs font-semibold uppercase">Year</th>
              <th className="px-cell-px py-cell-py text-right text-bb-amber text-2xs font-semibold uppercase">Median</th>
              <th className="px-cell-px py-cell-py text-right text-bb-amber text-2xs font-semibold uppercase">Central Tendency</th>
              <th className="px-cell-px py-cell-py text-right text-bb-amber text-2xs font-semibold uppercase">Range</th>
              <th className="px-cell-px py-cell-py text-right text-bb-amber text-2xs font-semibold uppercase">Participants</th>
            </tr>
          </thead>
          <tbody>
            {stats.map((s) => (
              <tr key={s.year} className="border-b border-bb-border/50 hover:bg-bb-bg-hover">
                <td className="px-cell-px py-cell-py text-bb-white font-semibold">{s.year}</td>
                <td className="px-cell-px py-cell-py text-right text-bb-cyan">{s.median.toFixed(3)}%</td>
                <td className="px-cell-px py-cell-py text-right text-bb-white">
                  {s.centralTendencyLow.toFixed(3)}–{s.centralTendencyHigh.toFixed(3)}%
                </td>
                <td className="px-cell-px py-cell-py text-right text-bb-muted">
                  {s.min.toFixed(3)}–{s.max.toFixed(3)}%
                </td>
                <td className="px-cell-px py-cell-py text-right text-bb-muted">{s.count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Schedule Tab
// ---------------------------------------------------------------------------

function ScheduleTab({ schedule }: { schedule: FomcScheduleEntry[] }) {
  return (
    <div className="p-2">
      <div className="border border-bb-border bg-bb-bg-alt">
        <div className="px-2 py-1 border-b border-bb-border">
          <span className="text-bb-amber text-2xs font-mono uppercase font-semibold">
            2026 FOMC Calendar
          </span>
        </div>
        <table className="w-full border-collapse text-xs font-mono">
          <thead>
            <tr className="border-b border-bb-border bg-bb-bg-row">
              <th className="px-cell-px py-cell-py text-left text-bb-amber text-2xs font-semibold uppercase w-[140px]">
                Date
              </th>
              <th className="px-cell-px py-cell-py text-left text-bb-amber text-2xs font-semibold uppercase w-[100px]">
                Type
              </th>
              <th className="px-cell-px py-cell-py text-left text-bb-amber text-2xs font-semibold uppercase w-[100px]">
                Status
              </th>
              <th className="px-cell-px py-cell-py text-left text-bb-amber text-2xs font-semibold uppercase">
                Decision
              </th>
            </tr>
          </thead>
          <tbody>
            {schedule.map((entry) => {
              const isPast = entry.status === 'past';
              const isDecision = entry.type === 'decision';
              const isNext = !isPast && isDecision && entry === schedule.find(
                (s) => s.status === 'upcoming' && s.type === 'decision'
              );

              return (
                <tr
                  key={entry.date}
                  className={`border-b border-bb-border/50 transition-colors ${
                    isNext ? 'bg-bb-cyan/5 hover:bg-bb-cyan/10' : isPast ? 'opacity-60 hover:opacity-80' : 'hover:bg-bb-bg-hover'
                  }`}
                >
                  <td className="px-cell-px py-cell-py">
                    <span className={isNext ? 'text-bb-cyan font-semibold' : 'text-bb-white'}>
                      {entry.label}
                    </span>
                    {isNext && <span className="ml-1 text-2xs text-bb-cyan">(NEXT)</span>}
                  </td>
                  <td className="px-cell-px py-cell-py">
                    <span className={`inline-block px-1.5 py-0.5 text-2xs uppercase rounded-sm ${
                      isDecision
                        ? 'bg-bb-amber/20 text-bb-amber'
                        : 'bg-bb-muted/20 text-bb-muted'
                    }`}>
                      {entry.type}
                    </span>
                  </td>
                  <td className="px-cell-px py-cell-py">
                    <span className={isPast ? 'text-bb-muted' : 'text-bb-green'}>
                      {isPast ? 'Completed' : 'Upcoming'}
                    </span>
                  </td>
                  <td className="px-cell-px py-cell-py text-bb-muted">
                    {entry.decision ?? (isPast ? 'See minutes' : '—')}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
