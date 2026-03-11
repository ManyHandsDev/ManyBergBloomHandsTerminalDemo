'use client';

import { useMemo } from 'react';
import type { FunctionScreenProps } from '@/core/types';
import { createSeededRng } from '@/shared/seededRng';
import { formatNumber } from '@/shared/format';

// ============================================================
// ESG — ESG Dashboard
// Overall ESG rating, E/S/G category scores with bar gauges,
// sub-category breakdown, and peer comparison table
// ============================================================

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface ESGScores {
  overall: number;       // 0-100
  environmental: number;
  social: number;
  governance: number;
  grade: string;         // AAA, AA, A, BBB, BB, B, CCC
  percentile: number;    // vs industry (0-100)
  subScores: {
    label: string;
    category: 'E' | 'S' | 'G';
    score: number;
  }[];
}

interface PeerESG {
  ticker: string;
  name: string;
  overall: number;
  environmental: number;
  social: number;
  governance: number;
  grade: string;
}

// ---------------------------------------------------------------------------
// Mock data generation
// ---------------------------------------------------------------------------

const GRADES = ['CCC', 'B', 'BB', 'BBB', 'A', 'AA', 'AAA'];

function scoreToGrade(score: number): string {
  const idx = Math.min(GRADES.length - 1, Math.floor(score / 15));
  return GRADES[idx];
}

const SUB_CATEGORIES: { label: string; category: 'E' | 'S' | 'G' }[] = [
  { label: 'Carbon Emissions', category: 'E' },
  { label: 'Water Usage', category: 'E' },
  { label: 'Waste Management', category: 'E' },
  { label: 'Renewable Energy', category: 'E' },
  { label: 'Biodiversity Impact', category: 'E' },
  { label: 'Employee Relations', category: 'S' },
  { label: 'Diversity & Inclusion', category: 'S' },
  { label: 'Community Impact', category: 'S' },
  { label: 'Data Privacy', category: 'S' },
  { label: 'Product Safety', category: 'S' },
  { label: 'Board Independence', category: 'G' },
  { label: 'Executive Compensation', category: 'G' },
  { label: 'Shareholder Rights', category: 'G' },
  { label: 'Business Ethics', category: 'G' },
  { label: 'Audit & Risk', category: 'G' },
];

const PEER_COMPANIES: { ticker: string; name: string }[] = [
  { ticker: 'MSFT', name: 'Microsoft Corp' },
  { ticker: 'GOOGL', name: 'Alphabet Inc' },
  { ticker: 'AMZN', name: 'Amazon.com Inc' },
  { ticker: 'META', name: 'Meta Platforms' },
  { ticker: 'NVDA', name: 'NVIDIA Corp' },
  { ticker: 'CRM', name: 'Salesforce Inc' },
  { ticker: 'ADBE', name: 'Adobe Inc' },
  { ticker: 'INTC', name: 'Intel Corp' },
];

function generateESGData(ticker: string): ESGScores {
  const rng = createSeededRng(`esg-${ticker}`);
  const environmental = 35 + rng() * 55;
  const social = 35 + rng() * 55;
  const governance = 40 + rng() * 50;
  const overall = (environmental * 0.35 + social * 0.30 + governance * 0.35);

  const subScores = SUB_CATEGORIES.map((sub) => {
    const base = sub.category === 'E' ? environmental : sub.category === 'S' ? social : governance;
    return {
      ...sub,
      score: Math.max(10, Math.min(100, base + (rng() - 0.5) * 25)),
    };
  });

  return {
    overall,
    environmental,
    social,
    governance,
    grade: scoreToGrade(overall),
    percentile: 20 + rng() * 70,
    subScores,
  };
}

function generatePeers(ticker: string): PeerESG[] {
  return PEER_COMPANIES
    .filter((p) => p.ticker !== ticker)
    .slice(0, 6)
    .map((p) => {
      const rng = createSeededRng(`esg-peer-${p.ticker}`);
      const e = 30 + rng() * 60;
      const s = 30 + rng() * 60;
      const g = 35 + rng() * 55;
      const overall = e * 0.35 + s * 0.30 + g * 0.35;
      return {
        ...p,
        overall,
        environmental: e,
        social: s,
        governance: g,
        grade: scoreToGrade(overall),
      };
    });
}

// ---------------------------------------------------------------------------
// Visual components
// ---------------------------------------------------------------------------

function gradeColor(grade: string): string {
  switch (grade) {
    case 'AAA': case 'AA': return 'text-bb-green';
    case 'A': case 'BBB': return 'text-bb-amber';
    case 'BB': case 'B': return 'text-bb-red';
    default: return 'text-bb-red';
  }
}

function scoreBarColor(score: number): string {
  if (score >= 70) return 'bg-bb-green';
  if (score >= 50) return 'bg-bb-amber';
  return 'bg-bb-red';
}

function ScoreBar({ label, score, letter }: { label: string; score: number; letter: string }) {
  const pct = Math.min(100, Math.max(0, score));
  return (
    <div className="flex items-center gap-2 py-0.5">
      <span className="text-bb-muted text-xs font-mono w-6 shrink-0">{letter}</span>
      <span className="text-bb-muted text-2xs font-mono w-24 shrink-0 truncate">{label}</span>
      <div className="flex-1 h-3 bg-bb-bg-row border border-bb-border relative overflow-hidden">
        <div
          className={`absolute inset-y-0 left-0 ${scoreBarColor(score)}`}
          style={{ width: `${pct}%`, opacity: 0.7 }}
        />
      </div>
      <span className="text-bb-white text-xs font-mono w-8 text-right">{score.toFixed(0)}</span>
    </div>
  );
}

function GradeCircle({ grade, overall }: { grade: string; overall: number }) {
  return (
    <div className="flex flex-col items-center justify-center border border-bb-border bg-bb-bg-alt w-24 h-24 shrink-0">
      <span className={`text-lg font-mono font-bold ${gradeColor(grade)}`}>{grade}</span>
      <span className="text-bb-white text-sm font-mono font-bold">{overall.toFixed(1)}</span>
      <span className="text-bb-muted-2 text-2xs font-mono">/ 100</span>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main ESG Screen
// ---------------------------------------------------------------------------

export default function ESG({ panelId, ticker }: FunctionScreenProps) {
  const data = useMemo(() => (ticker ? generateESGData(ticker) : null), [ticker]);
  const peers = useMemo(() => (ticker ? generatePeers(ticker) : []), [ticker]);

  if (!ticker) {
    return (
      <div className="flex items-center justify-center h-full text-bb-muted text-xs font-mono">
        No security loaded. Type a ticker in the command bar.
      </div>
    );
  }

  if (!data) return null;

  const eSubScores = data.subScores.filter((s) => s.category === 'E');
  const sSubScores = data.subScores.filter((s) => s.category === 'S');
  const gSubScores = data.subScores.filter((s) => s.category === 'G');

  // Peer comparison sorted by overall score descending
  const allCompanies = [
    { ticker, name: ticker, overall: data.overall, environmental: data.environmental, social: data.social, governance: data.governance, grade: data.grade },
    ...peers,
  ].sort((a, b) => b.overall - a.overall);

  return (
    <div className="flex flex-col h-full bg-bb-bg" data-panel={panelId}>
      {/* Header */}
      <div className="flex items-center justify-between px-2 py-1 border-b border-bb-border shrink-0">
        <div className="flex items-center gap-2">
          <span className="text-bb-amber text-sm font-mono font-bold">ESG</span>
          <span className="text-bb-muted text-xs font-mono">ESG Dashboard</span>
        </div>
        <span className="text-bb-muted text-2xs font-mono">{ticker}</span>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto min-h-0 p-2 space-y-3">
        {/* Top row: Grade circle + category bars */}
        <div className="flex gap-3">
          <GradeCircle grade={data.grade} overall={data.overall} />
          <div className="flex-1 space-y-1">
            <div className="text-xs text-bb-amber font-mono font-bold uppercase tracking-wider mb-1">
              Category Scores
            </div>
            <ScoreBar label="Environmental" score={data.environmental} letter="E" />
            <ScoreBar label="Social" score={data.social} letter="S" />
            <ScoreBar label="Governance" score={data.governance} letter="G" />
            <div className="text-2xs text-bb-muted font-mono mt-1">
              Industry Percentile: <span className="text-bb-white">{data.percentile.toFixed(0)}th</span>
            </div>
          </div>
        </div>

        {/* Sub-categories */}
        <div className="grid grid-cols-3 gap-2">
          {/* Environmental */}
          <div>
            <div className="text-2xs text-bb-green font-mono font-bold border-b border-bb-border pb-0.5 mb-1 uppercase tracking-wider">
              Environmental
            </div>
            {eSubScores.map((s) => (
              <div key={s.label} className="flex items-center justify-between py-px">
                <span className="text-bb-muted text-2xs font-mono truncate mr-1">{s.label}</span>
                <span className="text-bb-white text-2xs font-mono shrink-0">{s.score.toFixed(0)}</span>
              </div>
            ))}
          </div>
          {/* Social */}
          <div>
            <div className="text-2xs text-bb-blue font-mono font-bold border-b border-bb-border pb-0.5 mb-1 uppercase tracking-wider">
              Social
            </div>
            {sSubScores.map((s) => (
              <div key={s.label} className="flex items-center justify-between py-px">
                <span className="text-bb-muted text-2xs font-mono truncate mr-1">{s.label}</span>
                <span className="text-bb-white text-2xs font-mono shrink-0">{s.score.toFixed(0)}</span>
              </div>
            ))}
          </div>
          {/* Governance */}
          <div>
            <div className="text-2xs text-bb-amber font-mono font-bold border-b border-bb-border pb-0.5 mb-1 uppercase tracking-wider">
              Governance
            </div>
            {gSubScores.map((s) => (
              <div key={s.label} className="flex items-center justify-between py-px">
                <span className="text-bb-muted text-2xs font-mono truncate mr-1">{s.label}</span>
                <span className="text-bb-white text-2xs font-mono shrink-0">{s.score.toFixed(0)}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Peer Comparison Table */}
        <div>
          <div className="text-xs text-bb-amber font-mono font-bold uppercase tracking-wider mb-1">
            Peer Comparison
          </div>
          <div className="overflow-auto">
            <table className="w-full text-2xs font-mono border-collapse">
              <thead>
                <tr>
                  <th className="px-1 py-0.5 text-left text-bb-muted border border-bb-border bg-bb-bg-alt">Ticker</th>
                  <th className="px-1 py-0.5 text-left text-bb-muted border border-bb-border bg-bb-bg-alt">Name</th>
                  <th className="px-1 py-0.5 text-right text-bb-muted border border-bb-border bg-bb-bg-alt">Grade</th>
                  <th className="px-1 py-0.5 text-right text-bb-muted border border-bb-border bg-bb-bg-alt">Overall</th>
                  <th className="px-1 py-0.5 text-right text-bb-muted border border-bb-border bg-bb-bg-alt">E</th>
                  <th className="px-1 py-0.5 text-right text-bb-muted border border-bb-border bg-bb-bg-alt">S</th>
                  <th className="px-1 py-0.5 text-right text-bb-muted border border-bb-border bg-bb-bg-alt">G</th>
                </tr>
              </thead>
              <tbody>
                {allCompanies.map((c) => {
                  const isTarget = c.ticker === ticker;
                  return (
                    <tr key={c.ticker} className={isTarget ? 'bg-bb-bg-hover' : ''}>
                      <td className={`px-1 py-0.5 border border-bb-border ${isTarget ? 'text-bb-amber font-bold' : 'text-bb-white'}`}>
                        {c.ticker}
                      </td>
                      <td className="px-1 py-0.5 border border-bb-border text-bb-muted truncate max-w-[120px]">
                        {c.name}
                      </td>
                      <td className={`px-1 py-0.5 border border-bb-border text-right font-bold ${gradeColor(c.grade)}`}>
                        {c.grade}
                      </td>
                      <td className="px-1 py-0.5 border border-bb-border text-right text-bb-white">
                        {formatNumber(c.overall, 1)}
                      </td>
                      <td className="px-1 py-0.5 border border-bb-border text-right text-bb-white">
                        {formatNumber(c.environmental, 1)}
                      </td>
                      <td className="px-1 py-0.5 border border-bb-border text-right text-bb-white">
                        {formatNumber(c.social, 1)}
                      </td>
                      <td className="px-1 py-0.5 border border-bb-border text-right text-bb-white">
                        {formatNumber(c.governance, 1)}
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
