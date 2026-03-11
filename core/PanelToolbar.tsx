'use client';

import type { PanelConfig } from './types';
import { usePanelStore } from './panelStore';

// ---------------------------------------------------------------------------
// Data-source indicator — maps every function code to its upstream source.
// 'live' = real external API, 'synthetic' = generated/mock data, 'stub' = not implemented
// ---------------------------------------------------------------------------
type DataSourceTag = 'finnhub' | 'fmp' | 'fred' | 'coingecko' | 'yahoo' | 'synthetic' | 'local' | 'stub';

const DATA_SOURCE: Record<string, DataSourceTag> = {
  // Equity — live via Finnhub (quotes) + Yahoo Finance (charts)
  Q: 'finnhub', QR: 'finnhub', GP: 'yahoo', HP: 'yahoo', COMP: 'yahoo',
  // Equity — live via FMP (profile + financials); ANR falls back to synthetic (premium endpoint)
  DES: 'fmp', FA: 'fmp', IS: 'fmp', BS: 'fmp', CF: 'fmp', ANR: 'synthetic',
  // Equity — synthetic generators
  ERN: 'synthetic', DVD: 'synthetic', HDS: 'synthetic',
  MGMT: 'synthetic', RV: 'synthetic', ESG: 'synthetic', SPLC: 'synthetic',
  // Equity — stubs
  SI: 'stub', MEMB: 'stub',
  // Options — all synthetic
  OMON: 'synthetic', OSA: 'synthetic', OV: 'synthetic', GV: 'synthetic', SKEW: 'synthetic',
  // Fixed Income — FRED
  GC: 'fred', IYC: 'fred', YAS: 'fred',
  // Economics — FRED + FMP (calendar is premium, falls back to synthetic)
  ECO: 'synthetic', ECST: 'fred', ECOD: 'fred', WIRP: 'fred', FEDS: 'fred',
  // Markets — Finnhub
  MMON: 'finnhub', MOV: 'finnhub', MOST: 'finnhub',
  WEI: 'synthetic', GLCO: 'synthetic', MMAP: 'synthetic', IMAP: 'synthetic',
  // FX & Crypto
  FXIP: 'yahoo', FXC: 'yahoo', FXFM: 'stub',
  // News — Finnhub + local sentiment engine
  TOP: 'finnhub', N: 'finnhub', CN: 'finnhub', NWSA: 'finnhub',
  NI: 'stub',
  // Portfolio & Trading — local user data
  PORT: 'local', PRTU: 'local', MARS: 'local',
  EMSX: 'stub', BTST: 'stub',
  // Screening (screener is premium on FMP free tier)
  EQS: 'synthetic', SRCH: 'synthetic', SECF: 'synthetic',
  // Corporate — synthetic
  MA: 'synthetic', IPO: 'synthetic', FLOW: 'stub',
  // Other — local
  MSG: 'local', BLP: 'local', ALRT: 'local',
};

const TAG_STYLE: Record<DataSourceTag, { label: string; className: string }> = {
  finnhub:   { label: 'LIVE',      className: 'text-bb-green' },
  fmp:       { label: 'LIVE',      className: 'text-bb-green' },
  fred:      { label: 'LIVE',      className: 'text-bb-green' },
  coingecko: { label: 'LIVE',      className: 'text-bb-green' },
  yahoo:     { label: 'LIVE',      className: 'text-bb-green' },
  local:     { label: 'LOCAL',     className: 'text-bb-cyan' },
  synthetic: { label: 'SYNTHETIC', className: 'text-bb-amber' },
  stub:      { label: 'STUB',      className: 'text-bb-red' },
};

interface PanelToolbarProps {
  config: PanelConfig;
  isActive: boolean;
}

export function PanelToolbar({ config, isActive }: PanelToolbarProps) {
  const { maximizePanel, restoreLayout, goBack } = usePanelStore();

  const source = DATA_SOURCE[config.functionCode];
  const tag = source ? TAG_STYLE[source] : null;

  return (
    <div className="flex items-center h-6 bg-bb-bg border-b border-bb-border px-2 text-2xs select-none">
      <div className="flex-1 flex items-center gap-2">
        <span
          className={`font-mono font-bold px-1 py-px ${
            isActive
              ? 'text-bb-bg bg-bb-amber'
              : 'text-bb-muted border border-bb-border'
          }`}
        >
          P{config.id.replace('panel-', '')}
        </span>
        {config.ticker ? (
          <>
            <span className="text-bb-amber font-bold">{config.ticker}</span>
            <span className="text-bb-yellow">&lt;{config.yellowKey}&gt;</span>
          </>
        ) : (
          <span className="text-bb-muted">No Security</span>
        )}
        <span className="text-bb-muted">|</span>
        <span className={isActive ? 'text-bb-white' : 'text-bb-muted'}>
          {config.functionCode}
        </span>
        {tag && (
          <span className={`font-mono font-semibold opacity-60 ${tag.className}`}>
            [{tag.label}]
          </span>
        )}
      </div>
      <div className="flex items-center gap-1">
        {config.functionHistory.length > 0 && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              goBack(config.id);
            }}
            className="text-bb-muted hover:text-bb-amber px-1"
            title="Back"
          >
            ←
          </button>
        )}
        <button
          onClick={(e) => {
            e.stopPropagation();
            config.isMaximized ? restoreLayout() : maximizePanel(config.id);
          }}
          className="text-bb-muted hover:text-bb-amber px-1"
          title={config.isMaximized ? 'Restore' : 'Maximize'}
        >
          {config.isMaximized ? '⊡' : '⊞'}
        </button>
      </div>
    </div>
  );
}
