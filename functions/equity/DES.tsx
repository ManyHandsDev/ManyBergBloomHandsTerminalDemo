'use client';

import type { FunctionScreenProps } from '@/core/types';
import { useCompanyProfile } from '@/market-data/hooks';
import { formatCompact, formatNumber, formatDate } from '@/shared/format';

function Row({ label, value, cls }: { label: string; value: string; cls?: string }) {
  return (
    <div className="flex justify-between py-px">
      <span className="text-bb-muted">{label}</span>
      <span className={cls ?? 'text-bb-white'}>{value}</span>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="space-y-0.5">
      <div className="text-bb-amber text-2xs font-bold border-b border-bb-border pb-0.5">
        {title}
      </div>
      {children}
    </div>
  );
}

function fmtEmployees(n: number | null): string {
  if (n == null) return '—';
  return n.toLocaleString('en-US');
}

function fmtPctValue(v: number | null | undefined): string {
  if (v == null || isNaN(v)) return '—';
  return `${v.toFixed(2)}%`;
}

function fmtDecimal(v: number | null | undefined, decimals = 2): string {
  if (v == null || isNaN(v)) return '—';
  return v.toFixed(decimals);
}

export default function DES({ ticker }: FunctionScreenProps) {
  const { data, isLoading, error } = useCompanyProfile(ticker);

  if (!ticker) {
    return (
      <div className="flex items-center justify-center h-full text-bb-muted text-xs font-mono">
        No security loaded. Type a ticker in the command bar.
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full text-bb-muted text-xs font-mono">
        Loading...
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center h-full text-bb-red text-xs font-mono">
        Error loading profile: {error.message}
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex items-center justify-center h-full text-bb-muted text-xs font-mono">
        No data available for {ticker}
      </div>
    );
  }

  return (
    <div className="p-1 font-mono text-xs space-y-1.5 overflow-y-auto">
      {/* Header */}
      <div className="border-b border-bb-border pb-1">
        <div className="flex items-baseline gap-2">
          <span className="text-bb-amber text-sm font-bold">{data.ticker}</span>
          <span className="text-bb-white text-sm">{data.name}</span>
        </div>
        <div className="flex gap-2 text-2xs text-bb-muted mt-0.5">
          <span>{data.exchange}</span>
          <span>|</span>
          <span>{data.sector}</span>
          <span>|</span>
          <span>{data.industry}</span>
        </div>
      </div>

      {/* Description */}
      <Section title="COMPANY DESCRIPTION">
        <p className="text-bb-white text-2xs leading-relaxed whitespace-pre-wrap">
          {data.description}
        </p>
      </Section>

      {/* Key Information */}
      <div className="grid grid-cols-2 gap-x-4">
        <Section title="COMPANY INFO">
          <div className="text-2xs space-y-0">
            <Row label="CEO" value={data.ceo} />
            <Row label="Employees" value={fmtEmployees(data.employees)} />
            <Row label="Country" value={data.country} />
            <Row label="IPO Date" value={formatDate(data.ipoDate, 'full')} />
            <div className="flex justify-between py-px">
              <span className="text-bb-muted">Website</span>
              <a
                href={data.website.startsWith('http') ? data.website : `https://${data.website}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-bb-blue hover:underline"
              >
                {data.website.replace(/^https?:\/\//, '')}
              </a>
            </div>
          </div>
        </Section>

        <Section title="KEY STATISTICS">
          <div className="text-2xs space-y-0">
            <Row label="Market Cap" value={formatCompact(data.marketCap)} />
            <Row label="Beta" value={fmtDecimal(data.beta)} />
            <Row label="P/E Ratio" value={fmtDecimal(data.peRatio)} />
            <Row label="EPS (TTM)" value={data.epsTrailing != null ? `$${fmtDecimal(data.epsTrailing)}` : '—'} />
            <Row label="Div Yield" value={fmtPctValue(data.dividendYield)} />
          </div>
        </Section>
      </div>

      {/* Classification */}
      <Section title="CLASSIFICATION">
        <div className="grid grid-cols-2 gap-x-4 text-2xs">
          <Row label="Exchange" value={data.exchange} />
          <Row label="Sector" value={data.sector} />
          <Row label="Industry" value={data.industry} />
          <Row label="Country" value={data.country} />
        </div>
      </Section>
    </div>
  );
}
