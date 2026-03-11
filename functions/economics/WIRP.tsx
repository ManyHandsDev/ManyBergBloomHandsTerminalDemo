'use client';

import { useMemo } from 'react';
import type { FunctionScreenProps } from '@/core/types';
import { createSeededRng } from '@/shared/seededRng';
import { formatNumber } from '@/shared/format';
import { COLORS } from '@/shared/constants';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface FomcMeeting {
  date: string;
  label: string;
  impliedRate: number;
  probCut25: number;
  probCut50: number;
  probHold: number;
  probHike25: number;
  probHike50: number;
  cumCuts: number;
}

// ---------------------------------------------------------------------------
// Mock data generation — CME FedWatch-style probabilities
// ---------------------------------------------------------------------------

const CURRENT_TARGET_RATE = 4.50; // 4.25 – 4.50 range, using upper bound
const CURRENT_TARGET_LOW = 4.25;

function generateFomcMeetings(): FomcMeeting[] {
  const rng = createSeededRng('wirp-fomc-2026');

  // 8 upcoming FOMC meetings in 2026
  const meetingDates = [
    { date: '2026-03-18', label: 'Mar 18, 2026' },
    { date: '2026-05-06', label: 'May 6, 2026' },
    { date: '2026-06-17', label: 'Jun 17, 2026' },
    { date: '2026-07-29', label: 'Jul 29, 2026' },
    { date: '2026-09-16', label: 'Sep 16, 2026' },
    { date: '2026-11-04', label: 'Nov 4, 2026' },
    { date: '2026-12-16', label: 'Dec 16, 2026' },
    { date: '2027-01-27', label: 'Jan 27, 2027' },
  ];

  // Simulate a gradual easing cycle: probabilities shift towards cuts over time
  let cumulativeCuts = 0;

  return meetingDates.map((m, i) => {
    // As meetings progress, probability of cuts increases
    const easingBias = Math.min(0.85, 0.15 + i * 0.10);
    const r1 = rng();
    const r2 = rng();

    // Hold probability decreases over time
    let probHold = Math.max(0.05, (1 - easingBias) * (0.6 + r1 * 0.3));
    // Cut 25bp
    let probCut25 = easingBias * (0.5 + r2 * 0.3);
    // Cut 50bp: small chance, increases later
    let probCut50 = i > 2 ? easingBias * rng() * 0.2 : easingBias * rng() * 0.05;
    // Hike probability: very small
    let probHike25 = Math.max(0, (1 - easingBias) * rng() * 0.15);
    let probHike50 = Math.max(0, (1 - easingBias) * rng() * 0.03);

    // Normalize to sum to 1
    const total = probHold + probCut25 + probCut50 + probHike25 + probHike50;
    probHold /= total;
    probCut25 /= total;
    probCut50 /= total;
    probHike25 /= total;
    probHike50 /= total;

    // Implied rate: weighted expectation of rate changes
    const expectedChange =
      probCut50 * -0.50 +
      probCut25 * -0.25 +
      probHold * 0 +
      probHike25 * 0.25 +
      probHike50 * 0.50;

    cumulativeCuts += expectedChange;

    const impliedRate = CURRENT_TARGET_RATE + cumulativeCuts;

    return {
      date: m.date,
      label: m.label,
      impliedRate: Math.max(0, impliedRate),
      probCut25: probCut25 * 100,
      probCut50: probCut50 * 100,
      probHold: probHold * 100,
      probHike25: probHike25 * 100,
      probHike50: probHike50 * 100,
      cumCuts: cumulativeCuts * 100, // in bps
    };
  });
}

// ---------------------------------------------------------------------------
// Probability bar sub-component
// ---------------------------------------------------------------------------

function ProbabilityBar({ meeting }: { meeting: FomcMeeting }) {
  const segments = [
    { label: '-50', pct: meeting.probCut50, color: COLORS.RED },
    { label: '-25', pct: meeting.probCut25, color: '#FF6644' },
    { label: 'Hold', pct: meeting.probHold, color: COLORS.MUTED },
    { label: '+25', pct: meeting.probHike25, color: '#66CC66' },
    { label: '+50', pct: meeting.probHike50, color: COLORS.GREEN },
  ].filter(s => s.pct >= 0.5); // Only show segments >= 0.5%

  return (
    <div className="flex h-3 w-full overflow-hidden rounded-sm">
      {segments.map((seg) => (
        <div
          key={seg.label}
          className="h-full transition-all"
          style={{
            width: `${seg.pct}%`,
            backgroundColor: seg.color,
            opacity: 0.7,
            minWidth: seg.pct >= 1 ? '2px' : '0px',
          }}
          title={`${seg.label}bp: ${seg.pct.toFixed(1)}%`}
        />
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Implied rate trajectory chart (SVG)
// ---------------------------------------------------------------------------

function RateTrajectoryChart({
  meetings,
  width,
  height,
}: {
  meetings: FomcMeeting[];
  width: number;
  height: number;
}) {
  const padding = { top: 16, right: 16, bottom: 28, left: 50 };
  const chartW = width - padding.left - padding.right;
  const chartH = height - padding.top - padding.bottom;

  const rates = meetings.map((m) => m.impliedRate);
  const minRate = Math.min(...rates, CURRENT_TARGET_LOW) - 0.25;
  const maxRate = Math.max(...rates, CURRENT_TARGET_RATE) + 0.25;
  const rateRange = maxRate - minRate || 1;

  const points = meetings.map((m, i) => ({
    x: padding.left + (i / (meetings.length - 1)) * chartW,
    y: padding.top + chartH - ((m.impliedRate - minRate) / rateRange) * chartH,
    label: m.label.slice(0, 3),
    rate: m.impliedRate,
  }));

  const currentY = padding.top + chartH - ((CURRENT_TARGET_RATE - minRate) / rateRange) * chartH;
  const polyline = points.map((p) => `${p.x},${p.y}`).join(' ');

  // Y axis ticks
  const yTicks = Array.from({ length: 5 }, (_, i) => {
    const frac = i / 4;
    const val = minRate + frac * rateRange;
    const y = padding.top + chartH - frac * chartH;
    return { val, y };
  });

  return (
    <svg width={width} height={height} className="block">
      {/* Grid lines */}
      {yTicks.map((tick, i) => (
        <line
          key={`grid-${i}`}
          x1={padding.left}
          y1={tick.y}
          x2={width - padding.right}
          y2={tick.y}
          stroke={COLORS.BORDER}
          strokeWidth={0.5}
        />
      ))}

      {/* Y axis labels */}
      {yTicks.map((tick, i) => (
        <text
          key={`y-${i}`}
          x={padding.left - 6}
          y={tick.y}
          textAnchor="end"
          dominantBaseline="middle"
          fill={COLORS.MUTED}
          fontSize={9}
          fontFamily="monospace"
        >
          {tick.val.toFixed(2)}%
        </text>
      ))}

      {/* Current rate reference line */}
      <line
        x1={padding.left}
        y1={currentY}
        x2={width - padding.right}
        y2={currentY}
        stroke={COLORS.AMBER}
        strokeWidth={1}
        strokeDasharray="4 2"
      />
      <text
        x={width - padding.right + 2}
        y={currentY}
        dominantBaseline="middle"
        fill={COLORS.AMBER}
        fontSize={8}
        fontFamily="monospace"
      >
        Current
      </text>

      {/* Implied rate trajectory line */}
      <polyline
        points={polyline}
        fill="none"
        stroke={COLORS.CYAN}
        strokeWidth={2}
        strokeLinejoin="round"
        strokeLinecap="round"
      />

      {/* Data points */}
      {points.map((p, i) => (
        <g key={i}>
          <circle cx={p.x} cy={p.y} r={4} fill={COLORS.CYAN} />
          <text
            x={p.x}
            y={height - 4}
            textAnchor="middle"
            fill={COLORS.MUTED}
            fontSize={8}
            fontFamily="monospace"
          >
            {p.label}
          </text>
        </g>
      ))}

      {/* Title */}
      <text
        x={padding.left + 4}
        y={padding.top - 4}
        fill={COLORS.MUTED}
        fontSize={9}
        fontFamily="monospace"
      >
        Implied Fed Funds Rate (%)
      </text>
    </svg>
  );
}

// ---------------------------------------------------------------------------
// WIRP — Rate Probability Screen
// ---------------------------------------------------------------------------

export default function WIRP({ panelId }: FunctionScreenProps) {
  const meetings = useMemo(() => generateFomcMeetings(), []);

  // Summary stats
  const nextMeeting = meetings[0];
  const totalCutProb = nextMeeting ? nextMeeting.probCut25 + nextMeeting.probCut50 : 0;
  const totalHikeProb = nextMeeting ? nextMeeting.probHike25 + nextMeeting.probHike50 : 0;
  const endRate = meetings[meetings.length - 1]?.impliedRate ?? CURRENT_TARGET_RATE;

  return (
    <div className="flex flex-col h-full bg-bb-bg overflow-hidden" data-panel={panelId}>
      {/* Header */}
      <div className="flex items-center justify-between px-2 py-1 border-b border-bb-border bg-bb-bg-alt shrink-0">
        <div className="flex items-center gap-2">
          <span className="text-bb-amber font-bold text-sm font-mono">WIRP</span>
          <span className="text-bb-muted text-xs font-mono">World Interest Rate Probability</span>
        </div>
        <div className="flex items-center gap-3 text-2xs font-mono">
          <span className="text-bb-muted">
            Target: <span className="text-bb-white">{CURRENT_TARGET_LOW.toFixed(2)}–{CURRENT_TARGET_RATE.toFixed(2)}%</span>
          </span>
        </div>
      </div>

      {/* Summary bar */}
      <div className="flex items-center gap-4 px-2 py-1 border-b border-bb-border bg-bb-bg-alt shrink-0">
        <div className="flex items-center gap-1.5 text-2xs font-mono">
          <span className="text-bb-muted">Next Meeting:</span>
          <span className="text-bb-cyan">{nextMeeting?.label ?? '—'}</span>
        </div>
        <div className="flex items-center gap-1.5 text-2xs font-mono">
          <span className="text-bb-muted">Cut Prob:</span>
          <span className={totalCutProb > 50 ? 'text-bb-red' : 'text-bb-white'}>
            {totalCutProb.toFixed(1)}%
          </span>
        </div>
        <div className="flex items-center gap-1.5 text-2xs font-mono">
          <span className="text-bb-muted">Hold Prob:</span>
          <span className="text-bb-white">{nextMeeting?.probHold.toFixed(1) ?? '—'}%</span>
        </div>
        <div className="flex items-center gap-1.5 text-2xs font-mono">
          <span className="text-bb-muted">Hike Prob:</span>
          <span className={totalHikeProb > 50 ? 'text-bb-green' : 'text-bb-white'}>
            {totalHikeProb.toFixed(1)}%
          </span>
        </div>
        <div className="ml-auto flex items-center gap-1.5 text-2xs font-mono">
          <span className="text-bb-muted">End Rate:</span>
          <span className="text-bb-cyan">{endRate.toFixed(2)}%</span>
        </div>
      </div>

      {/* Implied rate trajectory chart */}
      <div className="shrink-0 border-b border-bb-border">
        <RateTrajectoryChart meetings={meetings} width={800} height={180} />
      </div>

      {/* Probability legend */}
      <div className="flex items-center gap-3 px-2 py-0.5 border-b border-bb-border bg-bb-bg-alt shrink-0 text-2xs font-mono">
        <span className="text-bb-muted">Probability:</span>
        <span className="flex items-center gap-1">
          <span className="inline-block w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: COLORS.RED, opacity: 0.7 }} />
          <span className="text-bb-muted">-50bp</span>
        </span>
        <span className="flex items-center gap-1">
          <span className="inline-block w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: '#FF6644', opacity: 0.7 }} />
          <span className="text-bb-muted">-25bp</span>
        </span>
        <span className="flex items-center gap-1">
          <span className="inline-block w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: COLORS.MUTED, opacity: 0.7 }} />
          <span className="text-bb-muted">Hold</span>
        </span>
        <span className="flex items-center gap-1">
          <span className="inline-block w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: '#66CC66', opacity: 0.7 }} />
          <span className="text-bb-muted">+25bp</span>
        </span>
        <span className="flex items-center gap-1">
          <span className="inline-block w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: COLORS.GREEN, opacity: 0.7 }} />
          <span className="text-bb-muted">+50bp</span>
        </span>
      </div>

      {/* Meetings table */}
      <div className="flex-1 overflow-auto">
        <table className="w-full border-collapse text-xs font-mono">
          <thead className="sticky top-0 z-10">
            <tr className="bg-bb-bg-alt border-b border-bb-border">
              <th className="px-cell-px py-cell-py text-left text-bb-amber text-2xs font-semibold uppercase w-[130px]">
                Meeting
              </th>
              <th className="px-cell-px py-cell-py text-right text-bb-amber text-2xs font-semibold uppercase w-[90px]">
                Implied Rate
              </th>
              <th className="px-cell-px py-cell-py text-right text-bb-amber text-2xs font-semibold uppercase w-[70px]">
                Cut 50
              </th>
              <th className="px-cell-px py-cell-py text-right text-bb-amber text-2xs font-semibold uppercase w-[70px]">
                Cut 25
              </th>
              <th className="px-cell-px py-cell-py text-right text-bb-amber text-2xs font-semibold uppercase w-[70px]">
                Hold
              </th>
              <th className="px-cell-px py-cell-py text-right text-bb-amber text-2xs font-semibold uppercase w-[70px]">
                Hike 25
              </th>
              <th className="px-cell-px py-cell-py text-right text-bb-amber text-2xs font-semibold uppercase w-[70px]">
                Hike 50
              </th>
              <th className="px-cell-px py-cell-py text-right text-bb-amber text-2xs font-semibold uppercase w-[80px]">
                Cum. Chg
              </th>
              <th className="px-cell-px py-cell-py text-bb-amber text-2xs font-semibold uppercase" style={{ minWidth: 120 }}>
                Distribution
              </th>
            </tr>
          </thead>
          <tbody>
            {meetings.map((m, i) => {
              const isNext = i === 0;
              const cutTotal = m.probCut25 + m.probCut50;
              const rowBg = isNext
                ? 'bg-bb-cyan/5 hover:bg-bb-cyan/10'
                : 'hover:bg-bb-bg-hover';

              return (
                <tr
                  key={m.date}
                  className={`${rowBg} border-b border-bb-border/50 transition-colors`}
                >
                  <td className="px-cell-px py-cell-py">
                    <span className={isNext ? 'text-bb-cyan font-semibold' : 'text-bb-white'}>
                      {m.label}
                    </span>
                    {isNext && (
                      <span className="ml-1 text-2xs text-bb-cyan">(NEXT)</span>
                    )}
                  </td>
                  <td className="px-cell-px py-cell-py text-right">
                    <span className={m.impliedRate < CURRENT_TARGET_RATE ? 'text-bb-red' : m.impliedRate > CURRENT_TARGET_RATE ? 'text-bb-green' : 'text-bb-white'}>
                      {formatNumber(m.impliedRate, 2)}%
                    </span>
                  </td>
                  <td className="px-cell-px py-cell-py text-right text-bb-red">
                    {m.probCut50 >= 0.5 ? `${m.probCut50.toFixed(1)}%` : '—'}
                  </td>
                  <td className="px-cell-px py-cell-py text-right" style={{ color: '#FF6644' }}>
                    {m.probCut25 >= 0.5 ? `${m.probCut25.toFixed(1)}%` : '—'}
                  </td>
                  <td className="px-cell-px py-cell-py text-right text-bb-muted font-semibold">
                    {m.probHold.toFixed(1)}%
                  </td>
                  <td className="px-cell-px py-cell-py text-right" style={{ color: '#66CC66' }}>
                    {m.probHike25 >= 0.5 ? `${m.probHike25.toFixed(1)}%` : '—'}
                  </td>
                  <td className="px-cell-px py-cell-py text-right text-bb-green">
                    {m.probHike50 >= 0.5 ? `${m.probHike50.toFixed(1)}%` : '—'}
                  </td>
                  <td className="px-cell-px py-cell-py text-right">
                    <span className={m.cumCuts < 0 ? 'text-bb-red' : m.cumCuts > 0 ? 'text-bb-green' : 'text-bb-muted'}>
                      {m.cumCuts > 0 ? '+' : ''}{m.cumCuts.toFixed(0)} bp
                    </span>
                  </td>
                  <td className="px-cell-px py-1">
                    <ProbabilityBar meeting={m} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Footer */}
      <div className="px-2 py-0.5 border-t border-bb-border bg-bb-bg-alt shrink-0 text-2xs text-bb-muted-2 font-mono">
        Source: Fed Funds Futures (simulated) | Probabilities derived from 30-Day Fed Fund futures pricing
      </div>
    </div>
  );
}
