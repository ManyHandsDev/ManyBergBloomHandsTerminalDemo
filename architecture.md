# Bloomberg Terminal Web Clone — Architecture

## Overview

A single-page web application replicating Bloomberg Terminal's interface: command bar navigation, 4-panel workspace, real-time market data streaming, 80+ technical indicators, options analytics with Greeks and volatility surfaces, fixed income yield curve tools, portfolio management, economic data dashboards, news with sentiment, equity/bond screening, and integrated messaging. Every Bloomberg function code (GP, OMON, PORT, YAS, EQS, ECO, etc.) is accessible via the command bar.

---

## 1. Directory Structure

Files are organized by **domain** — code that changes together lives together. Shared infrastructure that genuinely crosses multiple domains lives in `shared/`, `widgets/`, or `calculations/`.

```
/
├── app/                                  # Next.js App Router (routing layer only)
│   ├── layout.tsx                        # Root layout: <html>, <body>, Providers wrapper
│   ├── page.tsx                          # Renders <Workspace /> from core/
│   ├── globals.css                       # Tailwind directives + Bloomberg CSS variables
│   ├── providers.tsx                     # Client component: QueryClientProvider, SocketProvider
│   └── api/                              # API route handlers (thin wrappers → market-data/)
│       ├── market/
│       │   ├── quote/[ticker]/route.ts   # GET - real-time quote
│       │   ├── historical/[ticker]/route.ts # GET - OHLCV history
│       │   └── search/route.ts           # GET ?q= - ticker search
│       ├── company/[ticker]/
│       │   ├── info/route.ts             # GET - company description, fundamentals
│       │   ├── financials/route.ts       # GET ?statement=income|balance|cashflow
│       │   └── news/route.ts             # GET - company-specific news
│       ├── options/[ticker]/route.ts     # GET - options chain
│       ├── bonds/route.ts               # GET - bond data, yields
│       ├── economics/
│       │   ├── calendar/route.ts         # GET - economic calendar
│       │   ├── series/route.ts           # GET ?id= - FRED series data
│       │   └── rates/route.ts            # GET - fed funds, rate probabilities
│       ├── fx/route.ts                   # GET - FX rates, crosses, forwards
│       ├── crypto/route.ts              # GET - crypto prices
│       ├── news/route.ts               # GET ?topic=&sentiment= - news search
│       ├── screener/
│       │   ├── equity/route.ts           # POST - equity screening
│       │   └── bonds/route.ts            # POST - bond screening
│       ├── portfolios/route.ts          # GET/POST/PUT/DELETE - portfolio CRUD
│       ├── orders/route.ts              # GET/POST - simulated order entry
│       ├── watchlists/route.ts          # GET/POST/DELETE - watchlist CRUD
│       ├── alerts/route.ts             # GET/POST/DELETE - alert rules
│       ├── chat/route.ts              # GET/POST - messaging
│       └── launchpad/route.ts          # GET/PUT - widget layout persistence
│
├── core/                                 # Application shell: command bar, panels, navigation
│   ├── CommandBar.tsx                    # Bloomberg command bar input + autocomplete
│   ├── commandParser.ts                 # Parses "AAPL <Equity> GP" → { ticker, yellowKey, functionCode }
│   ├── Workspace.tsx                    # Top-level layout: CommandBar + PanelSystem + StatusBar
│   ├── PanelSystem.tsx                  # 4-panel grid manager with split/maximize
│   ├── Panel.tsx                        # Single panel container with header tabs
│   ├── PanelToolbar.tsx                 # Panel-level toolbar: security context, function tabs
│   ├── StatusBar.tsx                    # Bottom bar: clock, connection status, alerts count
│   ├── panelStore.ts                    # Zustand: panel layout, active panel, security context per panel
│   └── types.ts                         # Core-specific types (PanelConfig, CommandParseResult)
│
├── market-data/                          # Data fetching, caching, normalization, streaming
│   ├── clients/                          # External API adapters (raw → normalized)
│   │   ├── finnhub.ts                    # Real-time quotes, company profiles, news
│   │   ├── alphaVantage.ts              # Historical OHLCV, technical indicators
│   │   ├── polygon.ts                   # Real-time trades/quotes, aggregates
│   │   ├── fmp.ts                       # Fundamentals, financials, analyst ratings
│   │   ├── fred.ts                      # Economic series data (GDP, CPI, rates)
│   │   ├── coingecko.ts                # Crypto prices, market caps
│   │   ├── treasury.ts                 # US Treasury yield curve data
│   │   └── types.ts                    # Raw API response types (before normalization)
│   ├── mock/                            # Mock data generators (used when API keys unavailable)
│   │   ├── quotes.ts                   # Random walk price generator
│   │   ├── historical.ts              # Synthetic OHLCV history
│   │   ├── fundamentals.ts           # Template company financials
│   │   ├── options.ts                 # Synthetic options chains
│   │   ├── bonds.ts                   # Synthetic bond data
│   │   ├── economics.ts              # Sample economic series
│   │   ├── news.ts                    # Sample news articles with sentiment
│   │   ├── fx.ts                      # Synthetic FX rates
│   │   ├── crypto.ts                 # Synthetic crypto data
│   │   └── index.ts                  # Mock data registry and toggle
│   ├── adapters.ts                     # Transform functions: raw API → shared types
│   ├── db.ts                           # SQLite initialization, migrations, helpers
│   ├── cache.ts                        # API response caching layer (SQLite-backed)
│   ├── queryClient.ts                  # TanStack Query client configuration
│   ├── hooks.ts                        # Shared data-fetching hooks (useQuote, useHistorical, etc.)
│   ├── marketStore.ts                  # Zustand: real-time prices, subscriptions, connection state
│   ├── watchlistStore.ts              # Zustand: watchlists (cross-domain: used by MMON, equity screens)
│   └── types.ts                        # Market-data layer types (CacheEntry, Subscription)
│
├── functions/                            # Bloomberg function screens (organized by domain)
│   ├── equity/                          # 20 screens: company analysis, fundamentals, price
│   │   ├── Q.tsx                       # Quote
│   │   ├── QR.tsx                      # Quote Recap (intraday summary)
│   │   ├── DES.tsx                     # Company Description
│   │   ├── FA.tsx                      # Financial Analysis (tabbed: IS/BS/CF)
│   │   ├── IS.tsx                      # Income Statement
│   │   ├── BS.tsx                      # Balance Sheet
│   │   ├── CF.tsx                      # Cash Flow Statement
│   │   ├── GP.tsx                      # Price Chart (candlestick + indicators)
│   │   ├── HP.tsx                      # Historical Prices table
│   │   ├── COMP.tsx                    # Comparison Chart (multi-security overlay)
│   │   ├── ANR.tsx                     # Analyst Recommendations
│   │   ├── ERN.tsx                     # Earnings (history + estimates)
│   │   ├── DVD.tsx                     # Dividends
│   │   ├── HDS.tsx                     # Holders (institutional + insider)
│   │   ├── MGMT.tsx                    # Management & Board
│   │   ├── RV.tsx                      # Relative Valuation (peer comparison)
│   │   ├── SI.tsx                      # Short Interest
│   │   ├── ESG.tsx                     # ESG Dashboard
│   │   ├── SPLC.tsx                    # Supply Chain map
│   │   ├── MEMB.tsx                    # Index Members
│   │   └── index.ts                    # Exports: { Q, QR, DES, FA, IS, BS, CF, GP, HP, COMP, ANR, ERN, DVD, HDS, MGMT, RV, SI, ESG, SPLC, MEMB }
│   │
│   ├── options/                         # 5 screens + domain-specific math & viz
│   │   ├── OMON.tsx                    # Options Monitor (chain with Greeks)
│   │   ├── OSA.tsx                     # Options Scenario Analysis
│   │   ├── OV.tsx                      # Options Valuation (Black-Scholes pricer)
│   │   ├── GV.tsx                      # Volatility Surface (3D + 2D heatmap)
│   │   ├── SKEW.tsx                    # Volatility Skew chart
│   │   ├── VolSurface.tsx             # 3D volatility surface component (Three.js + r3f)
│   │   ├── VolHeatmap.tsx             # 2D volatility heatmap fallback (Visx)
│   │   ├── PayoffDiagram.tsx          # Options strategy payoff chart
│   │   ├── blackScholes.ts            # Black-Scholes pricing model
│   │   ├── greeks.ts                  # Greeks calculation (delta, gamma, theta, vega, rho)
│   │   └── index.ts                    # Exports: { OMON, OSA, OV, GV, SKEW }
│   │
│   ├── fixed-income/                    # 3 screens + bond math
│   │   ├── YAS.tsx                     # Yield & Spread Analysis
│   │   ├── GC.tsx                      # Yield Curve (Treasury curve chart)
│   │   ├── IYC.tsx                     # Interactive Yield Curve (historical comparison)
│   │   ├── YieldCurveChart.tsx        # Shared yield curve visualization component
│   │   ├── bondMath.ts                # Duration, convexity, YTM, spread calculations
│   │   └── index.ts                    # Exports: { YAS, GC, IYC }
│   │
│   ├── economics/                       # 5 screens
│   │   ├── ECO.tsx                     # Economic Calendar
│   │   ├── ECST.tsx                    # Economic Statistics
│   │   ├── ECOD.tsx                    # Economic Data by Country
│   │   ├── WIRP.tsx                    # Rate Probability (Fed Funds futures)
│   │   ├── FEDS.tsx                    # Fed Monitor
│   │   └── index.ts                    # Exports: { ECO, ECST, ECOD, WIRP, FEDS }
│   │
│   ├── markets/                         # 7 screens: market overview, movers, maps
│   │   ├── MMON.tsx                    # Market Monitor / Watchlist
│   │   ├── MOV.tsx                     # Market Movers
│   │   ├── MOST.tsx                    # Most Active
│   │   ├── WEI.tsx                     # World Equity Indices
│   │   ├── GLCO.tsx                    # Global Commodities
│   │   ├── MMAP.tsx                    # Market Map (Treemap)
│   │   ├── IMAP.tsx                    # Industry Map
│   │   └── index.ts                    # Exports: { MMON, MOV, MOST, WEI, GLCO, MMAP, IMAP }
│   │
│   ├── fx-crypto/                       # 3 screens
│   │   ├── FXIP.tsx                    # FX Info Page
│   │   ├── FXC.tsx                     # FX Cross Rates matrix
│   │   ├── FXFM.tsx                    # FX Forward Monitor
│   │   └── index.ts                    # Exports: { FXIP, FXC, FXFM }
│   │
│   ├── news/                            # 5 screens
│   │   ├── TOP.tsx                     # Top News headlines
│   │   ├── N.tsx                       # News Search
│   │   ├── CN.tsx                      # Company News
│   │   ├── NI.tsx                      # News by Topic
│   │   ├── NWSA.tsx                    # News Sentiment Analysis
│   │   └── index.ts                    # Exports: { TOP, N, CN, NI, NWSA }
│   │
│   ├── portfolio/                       # 5 screens + portfolio math + stores
│   │   ├── PORT.tsx                    # Portfolio Analytics (performance, attribution)
│   │   ├── PRTU.tsx                    # Portfolio Manager (positions CRUD)
│   │   ├── MARS.tsx                    # Risk Analytics (VaR, stress testing)
│   │   ├── EMSX.tsx                    # Trading / Order Entry
│   │   ├── BTST.tsx                    # Backtester
│   │   ├── portfolioMath.ts           # Sharpe, VaR, attribution, beta, correlation
│   │   ├── portfolioStore.ts          # Zustand: portfolios, positions, P&L
│   │   └── index.ts                    # Exports: { PORT, PRTU, MARS, EMSX, BTST }
│   │
│   ├── screening/                       # 3 screens
│   │   ├── EQS.tsx                     # Equity Screener
│   │   ├── SRCH.tsx                    # Bond Screener
│   │   ├── SECF.tsx                    # Security Finder (universal search)
│   │   └── index.ts                    # Exports: { EQS, SRCH, SECF }
│   │
│   ├── corporate/                       # 3 screens
│   │   ├── MA.tsx                      # M&A activity
│   │   ├── IPO.tsx                     # IPO Calendar
│   │   ├── FLOW.tsx                    # Fund Flows
│   │   └── index.ts                    # Exports: { MA, IPO, FLOW }
│   │
│   ├── messaging/                       # 1 screen + store
│   │   ├── MSG.tsx                     # Messaging interface
│   │   ├── chatStore.ts               # Zustand: conversations, messages, unread count
│   │   └── index.ts                    # Exports: { MSG }
│   │
│   ├── launchpad/                       # 1 screen + store
│   │   ├── BLP.tsx                     # Launchpad (customizable widget dashboard)
│   │   ├── launchpadStore.ts          # Zustand: widget layout, widget configs
│   │   └── index.ts                    # Exports: { BLP }
│   │
│   ├── alerts/                          # 1 screen + store
│   │   ├── ALRT.tsx                    # Alerts management
│   │   ├── alertStore.ts              # Zustand: alert rules, triggered alerts
│   │   └── index.ts                    # Exports: { ALRT }
│   │
│   └── registry.ts                     # Master function registry: code string → lazy React component
│
├── widgets/                              # Shared UI components (used across 2+ domains)
│   ├── DataGrid.tsx                     # TanStack Table wrapper with Bloomberg styling
│   ├── BloombergChart.tsx              # Lightweight Charts wrapper with indicator overlay
│   ├── MiniChart.tsx                   # Sparkline chart for inline/table use
│   ├── TreeMap.tsx                     # D3 treemap (used by MMAP, IMAP)
│   ├── HeatMap.tsx                     # D3/Canvas heatmap (used by FXC, sector maps)
│   ├── PieChart.tsx                    # SVG pie/donut chart (portfolio allocation)
│   ├── SentimentBadge.tsx             # Bullish/Bearish/Neutral pill badge
│   ├── PriceFlash.tsx                 # Green/red flash animation on price change
│   ├── NotificationToast.tsx          # Toast notification for alerts
│   ├── LoadingSpinner.tsx             # Consistent loading state
│   ├── ErrorBoundary.tsx              # Error boundary with retry
│   └── types.ts                        # Widget prop types
│
├── calculations/                         # Shared financial math (used by 2+ domains)
│   ├── technicalIndicators.ts          # Wrapper around trading-signals library
│   ├── statistics.ts                   # Correlation, regression, std dev, percentile
│   └── types.ts                        # Calculation result types
│
├── shared/                               # Cross-cutting: types, constants, formatting
│   ├── types.ts                         # ALL shared TypeScript types (see Section 3)
│   ├── constants.ts                     # Color tokens, default tickers, Bloomberg yellow keys
│   ├── format.ts                       # Number/date/currency/percentage formatters
│   ├── queryKeys.ts                    # TanStack Query key factory (prevents key collisions)
│   └── seededRng.ts                    # Deterministic PRNG for consistent mock data across refreshes
│
├── server.ts                             # Socket.IO standalone server for WebSocket streaming
├── tailwind.config.ts                   # Tailwind config with Bloomberg theme extension
├── next.config.mjs                      # Next.js config (experimental, webpack, env)
├── tsconfig.json                        # TypeScript strict mode config
├── package.json                         # Dependencies and scripts
├── startup.sh                           # Install deps, init DB, start both servers
├── .env.example                         # Template for required API keys
└── .gitignore
```

---

## 2. Interface Contracts

### 2.1 Core — Command Bar & Panel System

```typescript
// core/commandParser.ts

/**
 * Parse Bloomberg-style command input.
 * Input formats:
 *   "AAPL US Equity GP"  → ticker=AAPL, yellowKey=Equity, func=GP
 *   "AAPL GP"            → ticker=AAPL, yellowKey=Equity (default), func=GP
 *   "GP"                 → ticker=null (uses panel's current security), func=GP
 *   "AAPL"               → ticker=AAPL, func=null (shows default: DES)
 *   "TOP"                → ticker=null, func=TOP (no security needed)
 */
export function parseCommand(input: string): CommandParseResult;

// core/types.ts
export type YellowKey = 'Equity' | 'Corp' | 'Govt' | 'Mtge' | 'Muni' | 'Pfd' | 'Cmdty' | 'Index' | 'Crncy' | 'Comdty';

export interface CommandParseResult {
  ticker: string | null;
  yellowKey: YellowKey;
  functionCode: string | null;
  raw: string;
}

export interface PanelConfig {
  id: string;                      // "panel-1" through "panel-4"
  ticker: string | null;           // Currently loaded security
  yellowKey: YellowKey;
  functionCode: string;            // Current function (default: 'DES')
  functionHistory: string[];       // Stack of previously loaded functions
  isMaximized: boolean;
}

export type PanelLayout = '1x1' | '2x1' | '1x2' | '2x2';
```

```typescript
// core/panelStore.ts — Zustand store

interface PanelStoreState {
  panels: Record<string, PanelConfig>;   // keyed by panel id
  activePanelId: string;                 // which panel has focus
  layout: PanelLayout;                   // current grid arrangement
  previousLayout: PanelLayout | null;    // saved layout before maximize (for restore)

  // Actions
  setActivePanel: (panelId: string) => void;
  loadFunction: (panelId: string, functionCode: string) => void;
  loadSecurity: (panelId: string, ticker: string, yellowKey: YellowKey) => void;
  setLayout: (layout: PanelLayout) => void;
  maximizePanel: (panelId: string) => void;
  restoreLayout: () => void;
  goBack: (panelId: string) => void;     // pop functionHistory
}
```

### 2.2 Function Registry

```typescript
// functions/registry.ts

import { lazy, ComponentType } from 'react';

export interface FunctionRegistryEntry {
  code: string;                          // "GP", "OMON", etc.
  name: string;                          // "Price Chart", "Options Monitor"
  domain: string;                        // "equity", "options", etc.
  requiresSecurity: boolean;             // true = needs a ticker in panel context
  component: React.LazyExoticComponent<ComponentType<FunctionScreenProps>>;
}

export interface FunctionScreenProps {
  panelId: string;
  ticker: string | null;
  yellowKey: YellowKey;
}

/**
 * All function screens are lazy-loaded. The registry maps code → component.
 * Usage: const entry = FUNCTION_REGISTRY['GP'];
 *        <entry.component panelId={id} ticker={ticker} yellowKey={key} />
 */
export const FUNCTION_REGISTRY: Record<string, FunctionRegistryEntry> = {
  // Equity (20)
  Q:    { code: 'Q',    name: 'Quote',                domain: 'equity',       requiresSecurity: true,  component: lazy(() => import('./equity').then(m => ({ default: m.Q }))) },
  QR:   { code: 'QR',   name: 'Quote Recap',          domain: 'equity',       requiresSecurity: true,  component: lazy(() => import('./equity').then(m => ({ default: m.QR }))) },
  DES:  { code: 'DES',  name: 'Description',          domain: 'equity',       requiresSecurity: true,  component: lazy(() => import('./equity').then(m => ({ default: m.DES }))) },
  FA:   { code: 'FA',   name: 'Financial Analysis',   domain: 'equity',       requiresSecurity: true,  component: lazy(() => import('./equity').then(m => ({ default: m.FA }))) },
  IS:   { code: 'IS',   name: 'Income Statement',     domain: 'equity',       requiresSecurity: true,  component: lazy(() => import('./equity').then(m => ({ default: m.IS }))) },
  BS:   { code: 'BS',   name: 'Balance Sheet',        domain: 'equity',       requiresSecurity: true,  component: lazy(() => import('./equity').then(m => ({ default: m.BS }))) },
  CF:   { code: 'CF',   name: 'Cash Flow',            domain: 'equity',       requiresSecurity: true,  component: lazy(() => import('./equity').then(m => ({ default: m.CF }))) },
  GP:   { code: 'GP',   name: 'Price Chart',          domain: 'equity',       requiresSecurity: true,  component: lazy(() => import('./equity').then(m => ({ default: m.GP }))) },
  HP:   { code: 'HP',   name: 'Historical Prices',    domain: 'equity',       requiresSecurity: true,  component: lazy(() => import('./equity').then(m => ({ default: m.HP }))) },
  COMP: { code: 'COMP', name: 'Comparison Chart',     domain: 'equity',       requiresSecurity: true,  component: lazy(() => import('./equity').then(m => ({ default: m.COMP }))) },
  ANR:  { code: 'ANR',  name: 'Analyst Recommendations', domain: 'equity',   requiresSecurity: true,  component: lazy(() => import('./equity').then(m => ({ default: m.ANR }))) },
  ERN:  { code: 'ERN',  name: 'Earnings',             domain: 'equity',       requiresSecurity: true,  component: lazy(() => import('./equity').then(m => ({ default: m.ERN }))) },
  DVD:  { code: 'DVD',  name: 'Dividends',            domain: 'equity',       requiresSecurity: true,  component: lazy(() => import('./equity').then(m => ({ default: m.DVD }))) },
  HDS:  { code: 'HDS',  name: 'Holders',              domain: 'equity',       requiresSecurity: true,  component: lazy(() => import('./equity').then(m => ({ default: m.HDS }))) },
  MGMT: { code: 'MGMT', name: 'Management',           domain: 'equity',       requiresSecurity: true,  component: lazy(() => import('./equity').then(m => ({ default: m.MGMT }))) },
  RV:   { code: 'RV',   name: 'Relative Valuation',   domain: 'equity',       requiresSecurity: true,  component: lazy(() => import('./equity').then(m => ({ default: m.RV }))) },
  SI:   { code: 'SI',   name: 'Short Interest',       domain: 'equity',       requiresSecurity: true,  component: lazy(() => import('./equity').then(m => ({ default: m.SI }))) },
  ESG:  { code: 'ESG',  name: 'ESG Dashboard',        domain: 'equity',       requiresSecurity: true,  component: lazy(() => import('./equity').then(m => ({ default: m.ESG }))) },
  SPLC: { code: 'SPLC', name: 'Supply Chain',         domain: 'equity',       requiresSecurity: true,  component: lazy(() => import('./equity').then(m => ({ default: m.SPLC }))) },
  MEMB: { code: 'MEMB', name: 'Index Members',        domain: 'equity',       requiresSecurity: true,  component: lazy(() => import('./equity').then(m => ({ default: m.MEMB }))) },

  // Options (5)
  OMON: { code: 'OMON', name: 'Options Monitor',      domain: 'options',      requiresSecurity: true,  component: lazy(() => import('./options').then(m => ({ default: m.OMON }))) },
  OSA:  { code: 'OSA',  name: 'Scenario Analysis',    domain: 'options',      requiresSecurity: true,  component: lazy(() => import('./options').then(m => ({ default: m.OSA }))) },
  OV:   { code: 'OV',   name: 'Options Valuation',    domain: 'options',      requiresSecurity: true,  component: lazy(() => import('./options').then(m => ({ default: m.OV }))) },
  GV:   { code: 'GV',   name: 'Volatility Surface',   domain: 'options',      requiresSecurity: true,  component: lazy(() => import('./options').then(m => ({ default: m.GV }))) },
  SKEW: { code: 'SKEW', name: 'Volatility Skew',      domain: 'options',      requiresSecurity: true,  component: lazy(() => import('./options').then(m => ({ default: m.SKEW }))) },

  // Fixed Income (3)
  YAS:  { code: 'YAS',  name: 'Yield & Spread',       domain: 'fixed-income', requiresSecurity: true,  component: lazy(() => import('./fixed-income').then(m => ({ default: m.YAS }))) },
  GC:   { code: 'GC',   name: 'Yield Curve',          domain: 'fixed-income', requiresSecurity: false, component: lazy(() => import('./fixed-income').then(m => ({ default: m.GC }))) },
  IYC:  { code: 'IYC',  name: 'Interactive Yield Curve', domain: 'fixed-income', requiresSecurity: false, component: lazy(() => import('./fixed-income').then(m => ({ default: m.IYC }))) },

  // Economics (5)
  ECO:  { code: 'ECO',  name: 'Economic Calendar',    domain: 'economics',    requiresSecurity: false, component: lazy(() => import('./economics').then(m => ({ default: m.ECO }))) },
  ECST: { code: 'ECST', name: 'Economic Statistics',   domain: 'economics',    requiresSecurity: false, component: lazy(() => import('./economics').then(m => ({ default: m.ECST }))) },
  ECOD: { code: 'ECOD', name: 'Econ Data by Country',  domain: 'economics',    requiresSecurity: false, component: lazy(() => import('./economics').then(m => ({ default: m.ECOD }))) },
  WIRP: { code: 'WIRP', name: 'Rate Probability',      domain: 'economics',    requiresSecurity: false, component: lazy(() => import('./economics').then(m => ({ default: m.WIRP }))) },
  FEDS: { code: 'FEDS', name: 'Fed Monitor',           domain: 'economics',    requiresSecurity: false, component: lazy(() => import('./economics').then(m => ({ default: m.FEDS }))) },

  // Markets (7)
  MMON: { code: 'MMON', name: 'Market Monitor',       domain: 'markets',      requiresSecurity: false, component: lazy(() => import('./markets').then(m => ({ default: m.MMON }))) },
  MOV:  { code: 'MOV',  name: 'Market Movers',        domain: 'markets',      requiresSecurity: false, component: lazy(() => import('./markets').then(m => ({ default: m.MOV }))) },
  MOST: { code: 'MOST', name: 'Most Active',          domain: 'markets',      requiresSecurity: false, component: lazy(() => import('./markets').then(m => ({ default: m.MOST }))) },
  WEI:  { code: 'WEI',  name: 'World Equity Indices',  domain: 'markets',      requiresSecurity: false, component: lazy(() => import('./markets').then(m => ({ default: m.WEI }))) },
  GLCO: { code: 'GLCO', name: 'Global Commodities',    domain: 'markets',      requiresSecurity: false, component: lazy(() => import('./markets').then(m => ({ default: m.GLCO }))) },
  MMAP: { code: 'MMAP', name: 'Market Map',           domain: 'markets',      requiresSecurity: false, component: lazy(() => import('./markets').then(m => ({ default: m.MMAP }))) },
  IMAP: { code: 'IMAP', name: 'Industry Map',         domain: 'markets',      requiresSecurity: false, component: lazy(() => import('./markets').then(m => ({ default: m.IMAP }))) },

  // FX & Crypto (3)
  FXIP: { code: 'FXIP', name: 'FX Info Page',         domain: 'fx-crypto',    requiresSecurity: false, component: lazy(() => import('./fx-crypto').then(m => ({ default: m.FXIP }))) },
  FXC:  { code: 'FXC',  name: 'FX Cross Rates',       domain: 'fx-crypto',    requiresSecurity: false, component: lazy(() => import('./fx-crypto').then(m => ({ default: m.FXC }))) },
  FXFM: { code: 'FXFM', name: 'FX Forward Monitor',   domain: 'fx-crypto',    requiresSecurity: false, component: lazy(() => import('./fx-crypto').then(m => ({ default: m.FXFM }))) },

  // News (5)
  TOP:  { code: 'TOP',  name: 'Top News',             domain: 'news',         requiresSecurity: false, component: lazy(() => import('./news').then(m => ({ default: m.TOP }))) },
  N:    { code: 'N',    name: 'News Search',           domain: 'news',         requiresSecurity: false, component: lazy(() => import('./news').then(m => ({ default: m.N }))) },
  CN:   { code: 'CN',   name: 'Company News',          domain: 'news',         requiresSecurity: true,  component: lazy(() => import('./news').then(m => ({ default: m.CN }))) },
  NI:   { code: 'NI',   name: 'News by Topic',         domain: 'news',         requiresSecurity: false, component: lazy(() => import('./news').then(m => ({ default: m.NI }))) },
  NWSA: { code: 'NWSA', name: 'News Sentiment',        domain: 'news',         requiresSecurity: false, component: lazy(() => import('./news').then(m => ({ default: m.NWSA }))) },

  // Portfolio & Trading (5)
  PORT: { code: 'PORT', name: 'Portfolio Analytics',   domain: 'portfolio',    requiresSecurity: false, component: lazy(() => import('./portfolio').then(m => ({ default: m.PORT }))) },
  PRTU: { code: 'PRTU', name: 'Portfolio Manager',     domain: 'portfolio',    requiresSecurity: false, component: lazy(() => import('./portfolio').then(m => ({ default: m.PRTU }))) },
  MARS: { code: 'MARS', name: 'Risk Analytics',        domain: 'portfolio',    requiresSecurity: false, component: lazy(() => import('./portfolio').then(m => ({ default: m.MARS }))) },
  EMSX: { code: 'EMSX', name: 'Order Entry',           domain: 'portfolio',    requiresSecurity: true,  component: lazy(() => import('./portfolio').then(m => ({ default: m.EMSX }))) },
  BTST: { code: 'BTST', name: 'Backtester',            domain: 'portfolio',    requiresSecurity: false, component: lazy(() => import('./portfolio').then(m => ({ default: m.BTST }))) },

  // Screening (3)
  EQS:  { code: 'EQS',  name: 'Equity Screener',      domain: 'screening',    requiresSecurity: false, component: lazy(() => import('./screening').then(m => ({ default: m.EQS }))) },
  SRCH: { code: 'SRCH', name: 'Bond Screener',         domain: 'screening',    requiresSecurity: false, component: lazy(() => import('./screening').then(m => ({ default: m.SRCH }))) },
  SECF: { code: 'SECF', name: 'Security Finder',       domain: 'screening',    requiresSecurity: false, component: lazy(() => import('./screening').then(m => ({ default: m.SECF }))) },

  // Corporate Events (3)
  MA:   { code: 'MA',   name: 'M&A',                  domain: 'corporate',    requiresSecurity: false, component: lazy(() => import('./corporate').then(m => ({ default: m.MA }))) },
  IPO:  { code: 'IPO',  name: 'IPO Calendar',          domain: 'corporate',    requiresSecurity: false, component: lazy(() => import('./corporate').then(m => ({ default: m.IPO }))) },
  FLOW: { code: 'FLOW', name: 'Fund Flows',            domain: 'corporate',    requiresSecurity: false, component: lazy(() => import('./corporate').then(m => ({ default: m.FLOW }))) },

  // Messaging (1)
  MSG:  { code: 'MSG',  name: 'Messaging',             domain: 'messaging',    requiresSecurity: false, component: lazy(() => import('./messaging').then(m => ({ default: m.MSG }))) },

  // Launchpad (1)
  BLP:  { code: 'BLP',  name: 'Launchpad',             domain: 'launchpad',    requiresSecurity: false, component: lazy(() => import('./launchpad').then(m => ({ default: m.BLP }))) },

  // Alerts (1)
  ALRT: { code: 'ALRT', name: 'Alerts',                domain: 'alerts',       requiresSecurity: false, component: lazy(() => import('./alerts').then(m => ({ default: m.ALRT }))) },
};
```

### 2.3 API Route Contracts

Every API route handler follows this pattern:

```typescript
// Pattern for all route.ts files in app/api/

import { NextRequest, NextResponse } from 'next/server';

// Success response
NextResponse.json({ data: T }, { status: 200 })

// Error response
NextResponse.json({ error: string, code: string }, { status: 400 | 404 | 500 })
```

**Market Quote** `GET /api/market/quote/[ticker]`
```typescript
// Response: QuoteData (see Section 3)
// Calls: finnhub.ts or polygon.ts → adapters.ts → cache.ts → respond
// Cache TTL: 15 seconds
// Fallback: mock/quotes.ts when no API key
```

**Historical Data** `GET /api/market/historical/[ticker]?period=1D|1W|1M|3M|6M|1Y|5Y&interval=1m|5m|15m|1h|1d`
```typescript
// Response: HistoricalBar[]
// Calls: alphaVantage.ts or polygon.ts → adapters.ts → cache.ts → respond
// Cache TTL: 5 minutes (intraday), 1 hour (daily+)
// Fallback: mock/historical.ts
```

**Company Info** `GET /api/company/[ticker]/info`
```typescript
// Response: CompanyProfile
// Calls: fmp.ts → adapters.ts → cache.ts → respond
// Cache TTL: 24 hours
```

**Company Financials** `GET /api/company/[ticker]/financials?statement=income|balance|cashflow&period=annual|quarterly&limit=8`
```typescript
// Response: FinancialStatement[]
// Calls: fmp.ts → adapters.ts → cache.ts → respond
// Cache TTL: 6 hours
```

**Options Chain** `GET /api/options/[ticker]?expiration=YYYY-MM-DD`
```typescript
// Response: OptionsChain
// Calls: polygon.ts or finnhub.ts → adapters.ts → cache.ts → respond
// Cache TTL: 1 minute
```

**Bond Data** `GET /api/bonds?type=treasury|corporate&maturity=2Y|5Y|10Y|30Y`
```typescript
// Response: BondData[]
// Calls: treasury.ts + fmp.ts → adapters.ts → respond
// Cache TTL: 15 minutes
```

**Economic Series** `GET /api/economics/series?id=GDP|UNRATE|CPIAUCSL`
```typescript
// Response: EconomicSeries[]
// Calls: fred.ts → adapters.ts → cache.ts → respond
// Cache TTL: 1 hour
```

**Economic Calendar** `GET /api/economics/calendar?from=YYYY-MM-DD&to=YYYY-MM-DD`
```typescript
// Response: EconomicEvent[]
// Calls: fmp.ts → adapters.ts → cache.ts → respond
// Cache TTL: 30 minutes
```

**FX Rates** `GET /api/fx?pairs=EURUSD,GBPUSD,USDJPY`
```typescript
// Response: FxRate[]
// Calls: polygon.ts or finnhub.ts → adapters.ts → respond
// Cache TTL: 30 seconds
```

**Crypto** `GET /api/crypto?ids=bitcoin,ethereum`
```typescript
// Response: CryptoQuote[]
// Calls: coingecko.ts → adapters.ts → cache.ts → respond
// Cache TTL: 60 seconds
```

**News** `GET /api/news?ticker=&category=`
```typescript
// Response: NewsArticle[]
// Query params: ticker (optional), category (optional: "Markets"|"Economy"|"Tech"|"Crypto"|"Commodities")
// Calls: finnhub.ts → adapters.ts → cache.ts → respond
// Cache TTL: 5 minutes
```

**Equity Screener** `GET /api/screener/equity`
```typescript
// GET: query params (sector, marketCapMin, marketCapMax, peMin, peMax, dividendYieldMin)
// Response: ScreenerResult[]
// Calls: fmp.ts → adapters.ts → respond (or mock data when USE_MOCK_DATA=true)
// Cache TTL: 5 minutes (keyed by criteria hash)
// Note: EQS.tsx uses a "submitted criteria" pattern — queries only run after user clicks "Screen" button or presses Enter
```

**Ticker Search** `GET /api/market/search?q=AAPL`
```typescript
// Response: SearchResult[]
// Calls: finnhub.ts or fmp.ts → adapters.ts → cache.ts → respond
// Cache TTL: 1 hour
```

**Portfolios** `GET/POST/PUT/DELETE /api/portfolios`
```typescript
// GET: Portfolio[] (all portfolios)
// POST: { name: string } → Portfolio (create)
// PUT: { id: string, positions: Position[] } → Portfolio (update)
// DELETE: { id: string } → { success: boolean }
// Storage: SQLite only (no external API)
```

**Watchlists** `GET/POST/DELETE /api/watchlists`
```typescript
// GET: Watchlist[] (all watchlists)
// POST: { name: string, tickers: string[] } → Watchlist
// DELETE: { id: string } → { success: boolean }
// Storage: SQLite only
```

**Alerts** `GET/POST/DELETE /api/alerts`
```typescript
// GET: AlertRule[]
// POST: { ticker: string, condition: AlertCondition, threshold: number } → AlertRule
// DELETE: { id: string } → { success: boolean }
// Storage: SQLite only
```

**Chat** `GET/POST /api/chat`
```typescript
// GET ?conversationId=: ChatMessage[]
// POST: { conversationId: string, content: string } → ChatMessage
// Storage: SQLite only
```

**Launchpad Layout** `GET/PUT /api/launchpad`
```typescript
// GET: LaunchpadLayout
// PUT: { layout: WidgetLayoutItem[] } → LaunchpadLayout
// Storage: SQLite only
```

### 2.4 Market Data Client Adapters

Each client in `market-data/clients/` exports async functions that return raw API types. The `adapters.ts` module transforms them to shared types.

```typescript
// market-data/clients/finnhub.ts
export async function fetchQuote(ticker: string): Promise<FinnhubQuoteRaw>;
export async function fetchCompanyProfile(ticker: string): Promise<FinnhubProfileRaw>;
export async function fetchCompanyNews(ticker: string, from: string, to: string): Promise<FinnhubNewsRaw[]>;
export async function fetchSearchResults(query: string): Promise<FinnhubSearchRaw[]>;

// market-data/clients/alphaVantage.ts
export async function fetchDailyHistory(ticker: string, outputsize: 'compact' | 'full'): Promise<AlphaVantageDailyRaw>;
export async function fetchIntradayHistory(ticker: string, interval: '1min' | '5min' | '15min' | '60min'): Promise<AlphaVantageIntradayRaw>;

// market-data/clients/polygon.ts
export async function fetchSnapshot(ticker: string): Promise<PolygonSnapshotRaw>;
export async function fetchAggregates(ticker: string, from: string, to: string, timespan: string): Promise<PolygonAggregateRaw>;
export async function fetchOptionsChain(ticker: string, expDate: string): Promise<PolygonOptionsRaw>;

// market-data/clients/fmp.ts
export async function fetchProfile(ticker: string): Promise<FmpProfileRaw>;
export async function fetchIncomeStatement(ticker: string, period: 'annual' | 'quarterly', limit: number): Promise<FmpFinancialRaw[]>;
export async function fetchBalanceSheet(ticker: string, period: 'annual' | 'quarterly', limit: number): Promise<FmpFinancialRaw[]>;
export async function fetchCashFlow(ticker: string, period: 'annual' | 'quarterly', limit: number): Promise<FmpFinancialRaw[]>;
export async function fetchAnalystRatings(ticker: string): Promise<FmpAnalystRaw[]>;
export async function fetchScreener(criteria: Record<string, unknown>): Promise<FmpScreenerRaw[]>;
export async function fetchEconomicCalendar(from: string, to: string): Promise<FmpEconEventRaw[]>;

// market-data/clients/fred.ts
export async function fetchSeries(seriesId: string, start: string, end: string): Promise<FredSeriesRaw>;
export async function fetchSeriesInfo(seriesId: string): Promise<FredSeriesInfoRaw>;

// market-data/clients/coingecko.ts
export async function fetchCryptoQuotes(ids: string[]): Promise<CoinGeckoQuoteRaw[]>;
export async function fetchCryptoHistory(id: string, days: number): Promise<CoinGeckoHistoryRaw>;

// market-data/clients/treasury.ts
export async function fetchYieldCurve(date?: string): Promise<TreasuryYieldRaw>;
export async function fetchHistoricalYields(from: string, to: string): Promise<TreasuryYieldRaw[]>;
```

```typescript
// market-data/adapters.ts — Central normalization layer

export function normalizeQuote(raw: FinnhubQuoteRaw | PolygonSnapshotRaw, source: 'finnhub' | 'polygon'): QuoteData;
export function normalizeHistorical(raw: AlphaVantageDailyRaw | PolygonAggregateRaw, source: string): HistoricalBar[];
export function normalizeCompanyProfile(raw: FmpProfileRaw | FinnhubProfileRaw, source: string): CompanyProfile;
export function normalizeFinancials(raw: FmpFinancialRaw[], statementType: string): FinancialStatement[];
export function normalizeOptionsChain(raw: PolygonOptionsRaw): OptionsChain;
export function normalizeNews(raw: FinnhubNewsRaw[]): NewsArticle[];
export function normalizeFxRates(raw: unknown, source: string): FxRate[];
export function normalizeCrypto(raw: CoinGeckoQuoteRaw[]): CryptoQuote[];
export function normalizeEconomicSeries(raw: FredSeriesRaw): EconomicSeries;
export function normalizeYieldCurve(raw: TreasuryYieldRaw): YieldCurvePoint[];
export function normalizeSearchResults(raw: FinnhubSearchRaw[] | FmpProfileRaw[]): SearchResult[];
```

### 2.5 Database Interface

```typescript
// market-data/db.ts

import Database from 'better-sqlite3';

/** Initialize database, create tables, run migrations. Call once at app startup. */
export function initDatabase(): Database.Database;

/** Get the singleton database connection. */
export function getDb(): Database.Database;

// ---------- Cache table ----------
export function getCachedResponse(key: string): { data: string; expires_at: number } | undefined;
export function setCachedResponse(key: string, data: string, ttlMs: number): void;
export function clearExpiredCache(): number; // returns rows deleted

// ---------- Watchlists table ----------
export function getWatchlists(): Watchlist[];
export function createWatchlist(name: string, tickers: string[]): Watchlist;
export function deleteWatchlist(id: string): boolean;
export function addTickerToWatchlist(watchlistId: string, ticker: string): void;
export function removeTickerFromWatchlist(watchlistId: string, ticker: string): void;

// ---------- Portfolios table ----------
export function getPortfolios(): Portfolio[];
export function getPortfolio(id: string): Portfolio | undefined;
export function createPortfolio(name: string): Portfolio;
export function updatePortfolio(id: string, positions: Position[]): Portfolio;
export function deletePortfolio(id: string): boolean;

// ---------- Alerts table ----------
export function getAlertRules(): AlertRule[];
export function createAlertRule(rule: Omit<AlertRule, 'id' | 'createdAt'>): AlertRule;
export function deleteAlertRule(id: string): boolean;
export function getTriggeredAlerts(since: string): TriggeredAlert[];
export function insertTriggeredAlert(alert: Omit<TriggeredAlert, 'id'>): void;

// ---------- Chat table ----------
export function getConversations(): Conversation[];
export function getMessages(conversationId: string): ChatMessage[];
export function insertMessage(conversationId: string, content: string, sender: string): ChatMessage;

// ---------- Launchpad table ----------
export function getLaunchpadLayout(): WidgetLayoutItem[];
export function saveLaunchpadLayout(layout: WidgetLayoutItem[]): void;

// ---------- User Preferences table ----------
export function getPreference(key: string): string | undefined;
export function setPreference(key: string, value: string): void;
```

### 2.6 WebSocket Server

```typescript
// server.ts — Socket.IO standalone server

/**
 * Runs on port 3001 (separate from Next.js on 3000).
 * Streams real-time market data to connected clients.
 */

// Events emitted by server → client:
interface ServerToClientEvents {
  'quote:update': (data: { ticker: string; price: number; change: number; changePercent: number; volume: number; timestamp: number }) => void;
  'trade:new': (data: { ticker: string; price: number; size: number; timestamp: number }) => void;
  'alert:triggered': (data: { ruleId: string; ticker: string; message: string; severity: 'info' | 'warning' | 'critical' }) => void;
  'news:breaking': (data: { headline: string; source: string; ticker: string | null; timestamp: number }) => void;
}

// Events emitted by server → client (also includes 'pong'):
//   'pong': () => void;

// Events emitted by client → server:
interface ClientToServerEvents {
  'subscribe': (tickers: string[]) => void;
  'unsubscribe': (tickers: string[]) => void;
  'ping': () => void;
}

// All event names are defined in shared/constants.ts WS_EVENTS:
// QUOTE_UPDATE, TRADE_NEW, ALERT_TRIGGERED, NEWS_BREAKING, SUBSCRIBE, UNSUBSCRIBE, PING, PONG
// server.ts MUST import and use WS_EVENTS constants — never hardcode event strings.
```

### 2.7 TanStack Query Hooks

All hooks use a shared `fetchApi<T>` helper that automatically unwraps `{ data: T }` API responses:

```typescript
// market-data/hooks.ts

async function fetchApi<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error ?? `API error ${res.status}: ${res.statusText}`);
  }
  const json = await res.json();
  return (json.data ?? json) as T;  // Unwraps { data: T } if present
}

export function useQuote(ticker: string | null): UseQueryResult<QuoteData>;
// queryKey: ['quote', ticker], staleTime: 15_000, refetchInterval: 15_000

export function useHistorical(ticker: string | null, period: string, interval: string): UseQueryResult<HistoricalBar[]>;
// queryKey: ['historical', ticker, period, interval], staleTime: 60_000

export function useCompanyProfile(ticker: string | null): UseQueryResult<CompanyProfile>;
// queryKey: ['company', 'profile', ticker], staleTime: 86_400_000 (24h)

export function useFinancials(ticker: string | null, statement: string, period: string): UseQueryResult<FinancialStatement[]>;
// queryKey: ['company', 'financials', ticker, statement, period], staleTime: 3_600_000

export function useOptionsChain(ticker: string | null, expiration?: string): UseQueryResult<OptionsChain>;
// queryKey: ['options', ticker, expiration], staleTime: 60_000

export function useNews(params: { ticker?: string; category?: string }): UseQueryResult<NewsArticle[]>;
// queryKey: ['news', params], staleTime: 300_000
// NOTE: uses `category` (not `topic`/`sentiment`). Builds query string dynamically.

export function useCompanyNews(ticker: string | null): UseQueryResult<NewsArticle[]>;
// queryKey: ['company', 'news', ticker], staleTime: 300_000

export function useAnalystRatings(ticker: string | null): UseQueryResult<AnalystRating[]>;
// queryKey: ['company', 'analysts', ticker], staleTime: 3_600_000

export function useEarnings(ticker: string | null): UseQueryResult<EarningsRecord[]>;
// queryKey: ['company', 'earnings', ticker], staleTime: 3_600_000

export function useDividends(ticker: string | null): UseQueryResult<DividendRecord[]>;
// queryKey: ['company', 'dividends', ticker], staleTime: 3_600_000

export function useHolders(ticker: string | null): UseQueryResult<HolderRecord[]>;
// queryKey: ['company', 'holders', ticker], staleTime: 3_600_000

export function useEconomicSeries(seriesId: string): UseQueryResult<EconomicSeries>;
// queryKey: ['economics', 'series', seriesId], staleTime: 3_600_000

export function useYieldCurve(date?: string): UseQueryResult<YieldCurvePoint[]>;
// queryKey: ['bonds', 'yieldcurve', date], staleTime: 900_000

export function useFxRates(pairs: string[]): UseQueryResult<FxRate[]>;
// queryKey: ['fx', pairs], staleTime: 30_000

export function useCrypto(ids: string[]): UseQueryResult<CryptoQuote[]>;
// queryKey: ['crypto', ids], staleTime: 60_000

export function useSearch(query: string): UseQueryResult<SearchResult[]>;
// queryKey: ['search', query], staleTime: 3_600_000, enabled: query.length >= 1

export function useEquityScreener(criteria: ScreenerCriteria): UseQueryResult<ScreenerResult[]>;
// queryKey: ['screener', 'equity', criteria], staleTime: 300_000

export function useWatchlists(): UseQueryResult<Watchlist[]>;
// queryKey: ['watchlists'], staleTime: Infinity (only invalidated on mutation)

export function usePortfolios(): UseQueryResult<Portfolio[]>;
// queryKey: ['portfolios'], staleTime: Infinity

export function usePortfolio(id: string): UseQueryResult<Portfolio>;
// queryKey: ['portfolios', id], staleTime: Infinity, enabled: !!id
```

### 2.8 Financial Calculations

```typescript
// functions/options/blackScholes.ts

/** Calculate European call/put option price using Black-Scholes model. */
export function blackScholesPrice(
  spot: number,           // Current stock price
  strike: number,         // Option strike price
  timeToExpiry: number,   // Time to expiration in years
  riskFreeRate: number,   // Annual risk-free rate (decimal, e.g. 0.05)
  volatility: number,     // Annual volatility (decimal, e.g. 0.20)
  type: 'call' | 'put'
): number;

/** Calculate implied volatility from market price using Newton-Raphson. */
export function impliedVolatility(
  marketPrice: number,
  spot: number,
  strike: number,
  timeToExpiry: number,
  riskFreeRate: number,
  type: 'call' | 'put'
): number;
```

```typescript
// functions/options/greeks.ts

export interface Greeks {
  delta: number;    // dPrice/dSpot
  gamma: number;    // d2Price/dSpot2
  theta: number;    // dPrice/dTime (per day)
  vega: number;     // dPrice/dVol (per 1% vol change)
  rho: number;      // dPrice/dRate (per 1% rate change)
}

export function calculateGreeks(
  spot: number,
  strike: number,
  timeToExpiry: number,
  riskFreeRate: number,
  volatility: number,
  type: 'call' | 'put'
): Greeks;
```

```typescript
// functions/fixed-income/bondMath.ts

export function yieldToMaturity(faceValue: number, couponRate: number, price: number, yearsToMaturity: number, frequency: 1 | 2 | 4): number;
export function modifiedDuration(faceValue: number, couponRate: number, ytm: number, yearsToMaturity: number, frequency: 1 | 2 | 4): number;
export function convexity(faceValue: number, couponRate: number, ytm: number, yearsToMaturity: number, frequency: 1 | 2 | 4): number;
export function spreadToTreasury(bondYtm: number, treasuryYield: number): number; // basis points
export function bondPrice(faceValue: number, couponRate: number, ytm: number, yearsToMaturity: number, frequency: 1 | 2 | 4): number;
```

```typescript
// functions/portfolio/portfolioMath.ts

export function portfolioReturn(positions: Position[], quotes: Record<string, QuoteData>): number;
export function sharpeRatio(returns: number[], riskFreeRate: number): number;
export function valueAtRisk(returns: number[], confidence: 0.95 | 0.99): number;
export function beta(assetReturns: number[], marketReturns: number[]): number;
export function correlationMatrix(returnSeries: number[][]): number[][];
export function sectorAllocation(positions: Position[], profiles: Record<string, CompanyProfile>): Record<string, number>;
export function performanceAttribution(positions: Position[], benchmarkReturns: number[], assetReturns: number[][]): { allocation: number; selection: number; interaction: number };
```

```typescript
// calculations/technicalIndicators.ts
// Wrapper around trading-signals library. All functions accept HistoricalBar[] and return annotated data.

import { SMA, EMA, RSI, MACD, FasterBBands, ATR, Stochastic } from 'trading-signals';

export interface IndicatorResult {
  name: string;
  values: { timestamp: number; value: number | null }[];
  params: Record<string, number>;
}

export interface BollingerBandsResult {
  name: 'BBands';
  values: { timestamp: number; upper: number | null; middle: number | null; lower: number | null }[];
  params: { period: number; multiplier: number };
}

export interface MACDResult {
  name: 'MACD';
  values: { timestamp: number; macd: number | null; signal: number | null; histogram: number | null }[];
  params: { fast: number; slow: number; signal: number };
}

export function computeSMA(bars: HistoricalBar[], period: number): IndicatorResult;
export function computeEMA(bars: HistoricalBar[], period: number): IndicatorResult;
export function computeRSI(bars: HistoricalBar[], period: number): IndicatorResult;
export function computeMACD(bars: HistoricalBar[], fast: number, slow: number, signal: number): MACDResult;
export function computeBollingerBands(bars: HistoricalBar[], period: number, multiplier: number): BollingerBandsResult;
export function computeATR(bars: HistoricalBar[], period: number): IndicatorResult;
export function computeStochastic(bars: HistoricalBar[], period: number, smoothK: number, smoothD: number): { k: IndicatorResult; d: IndicatorResult };
```

### 2.9 Shared Widget Contracts

```typescript
// widgets/DataGrid.tsx
interface DataGridProps<T> {
  data: T[];
  columns: ColumnDef<T>[];
  onRowClick?: (row: T) => void;
  sortable?: boolean;              // default: true
  filterable?: boolean;            // default: false
  pageSize?: number;               // default: 50
  stickyHeader?: boolean;          // default: true
  rowClassName?: (row: T) => string;
  emptyMessage?: string;
}

// widgets/BloombergChart.tsx
interface BloombergChartProps {
  bars: HistoricalBar[];
  chartType?: 'candlestick' | 'line' | 'area' | 'bar'; // default: 'candlestick'
  indicators?: IndicatorConfig[];
  height?: number;                 // default: 400
  showVolume?: boolean;            // default: true
  showDrawingTools?: boolean;      // default: false
  overlayData?: { label: string; data: { time: number; value: number }[]; color: string }[];
  onCrosshairMove?: (point: { time: number; price: number } | null) => void;
}

interface IndicatorConfig {
  type: 'SMA' | 'EMA' | 'RSI' | 'MACD' | 'BBands' | 'ATR' | 'Stochastic';
  params: Record<string, number>;
  color?: string;
  pane?: 'main' | 'separate';     // 'main' = overlay on price, 'separate' = new pane below
}

// widgets/MiniChart.tsx
interface MiniChartProps {
  data: { time: number; value: number }[];
  width?: number;                  // default: 120
  height?: number;                 // default: 40
  color?: string;                  // default: theme-dependent
  showLastPrice?: boolean;         // default: false
}

// widgets/TreeMap.tsx
interface TreeMapProps {
  data: TreeMapNode[];
  width: number;
  height: number;
  colorScale?: (value: number) => string;  // maps change% to color
  onNodeClick?: (node: TreeMapNode) => void;
  labelField?: string;             // default: 'name'
  valueField?: string;             // default: 'marketCap'
  colorField?: string;             // default: 'changePercent'
}

// widgets/HeatMap.tsx
interface HeatMapProps {
  rows: string[];
  columns: string[];
  values: number[][];              // rows x columns matrix
  colorScale?: (value: number) => string;
  onCellClick?: (row: string, col: string, value: number) => void;
  showLabels?: boolean;            // default: true
  cellSize?: number;
}
```

---

## 3. Shared Types / Models

All types below live in `shared/types.ts`. Every domain imports from `@/shared/types`.

```typescript
// ============================================================
// MARKET DATA
// ============================================================

export interface QuoteData {
  ticker: string;
  name: string;
  price: number;
  open: number;
  high: number;
  low: number;
  previousClose: number;
  change: number;
  changePercent: number;
  volume: number;
  avgVolume: number;
  marketCap: number | null;
  peRatio: number | null;
  week52High: number;
  week52Low: number;
  timestamp: number;               // Unix ms
}

export interface HistoricalBar {
  time: number;                    // Unix seconds (Lightweight Charts format)
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface SearchResult {
  ticker: string;
  name: string;
  type: 'Common Stock' | 'ETF' | 'ADR' | 'Index' | 'Crypto' | 'Forex' | 'Bond';
  exchange: string;
  currency: string;
}

// ============================================================
// COMPANY DATA
// ============================================================

export interface CompanyProfile {
  ticker: string;
  name: string;
  description: string;
  sector: string;
  industry: string;
  exchange: string;
  ceo: string;
  employees: number | null;
  website: string;
  country: string;
  ipoDate: string | null;         // ISO date
  marketCap: number;
  beta: number | null;
  dividendYield: number | null;
  peRatio: number | null;
  epsTrailing: number | null;
}

export interface FinancialStatement {
  date: string;                    // ISO date "2024-12-31"
  period: 'annual' | 'quarterly';
  reportedCurrency: string;
  // Income Statement fields (null when statement is balance/cashflow)
  revenue: number | null;
  costOfRevenue: number | null;
  grossProfit: number | null;
  operatingIncome: number | null;
  netIncome: number | null;
  eps: number | null;
  epsDiluted: number | null;
  ebitda: number | null;
  // Balance Sheet fields
  totalAssets: number | null;
  totalLiabilities: number | null;
  totalEquity: number | null;
  totalDebt: number | null;
  cashAndEquivalents: number | null;
  // Cash Flow fields
  operatingCashFlow: number | null;
  capitalExpenditure: number | null;
  freeCashFlow: number | null;
  dividendsPaid: number | null;
}

export interface AnalystRating {
  date: string;
  firm: string;
  analyst: string;
  rating: 'Strong Buy' | 'Buy' | 'Hold' | 'Sell' | 'Strong Sell';
  priceTarget: number | null;
}

export interface EarningsRecord {
  date: string;
  quarter: string;                 // "Q1 2024"
  epsEstimate: number | null;
  epsActual: number | null;
  revenueEstimate: number | null;
  revenueActual: number | null;
  surprise: number | null;         // percentage
}

export interface DividendRecord {
  date: string;                    // ex-dividend date
  paymentDate: string;
  amount: number;
  frequency: 'annual' | 'semi-annual' | 'quarterly' | 'monthly';
  yield: number | null;            // trailing yield at time of record
}

export interface HolderRecord {
  name: string;
  shares: number;
  percentOwnership: number;
  changeShares: number | null;
  dateReported: string;
  type: 'institutional' | 'insider';
}

export interface ManagementPerson {
  name: string;
  title: string;
  age: number | null;
  since: string | null;
  compensation: number | null;
}

// ============================================================
// OPTIONS
// ============================================================

export interface OptionsChain {
  ticker: string;
  expirations: string[];           // Available expiration dates
  calls: OptionContract[];
  puts: OptionContract[];
}

export interface OptionContract {
  contractSymbol: string;
  strike: number;
  expiration: string;              // ISO date
  type: 'call' | 'put';
  lastPrice: number;
  bid: number;
  ask: number;
  volume: number;
  openInterest: number;
  impliedVolatility: number;
  delta: number | null;
  gamma: number | null;
  theta: number | null;
  vega: number | null;
  rho: number | null;
  inTheMoney: boolean;
}

export interface VolatilitySurfacePoint {
  strike: number;
  tenor: number;                   // days to expiration
  impliedVol: number;
}

// ============================================================
// FIXED INCOME
// ============================================================

export interface BondData {
  cusip: string;
  issuer: string;
  coupon: number;
  maturityDate: string;
  yieldToMaturity: number;
  price: number;
  rating: string | null;           // "AAA", "BBB+", etc.
  duration: number;
  convexity: number;
  spread: number | null;           // OAS in basis points
  type: 'treasury' | 'corporate' | 'municipal' | 'agency';
}

export interface YieldCurvePoint {
  maturity: string;                // "1M", "3M", "6M", "1Y", "2Y", "5Y", "10Y", "30Y"
  maturityYears: number;           // 0.083, 0.25, 0.5, 1, 2, 5, 10, 30
  yield: number;
  date: string;                    // ISO date of observation
}

// ============================================================
// ECONOMICS
// ============================================================

export interface EconomicSeries {
  id: string;                      // FRED series ID e.g. "GDP", "UNRATE"
  title: string;
  units: string;
  frequency: string;
  observations: { date: string; value: number | null }[];
}

export interface EconomicEvent {
  date: string;
  time: string | null;             // "08:30" ET
  country: string;
  event: string;
  actual: number | null;
  forecast: number | null;
  previous: number | null;
  impact: 'low' | 'medium' | 'high';
}

// ============================================================
// FX & CRYPTO
// ============================================================

export interface FxRate {
  pair: string;                    // "EUR/USD"
  bid: number;
  ask: number;
  mid: number;
  change: number;
  changePercent: number;
  timestamp: number;
}

export interface CryptoQuote {
  id: string;                      // "bitcoin"
  symbol: string;                  // "BTC"
  name: string;
  price: number;
  marketCap: number;
  volume24h: number;
  change24h: number;
  changePercent24h: number;
  rank: number;
}

// ============================================================
// NEWS
// ============================================================

export interface NewsArticle {
  id: string;
  headline: string;
  summary: string;
  source: string;
  url: string;
  publishedAt: string;             // ISO datetime
  tickers: string[];               // Related tickers
  sentiment: 'bullish' | 'bearish' | 'neutral' | null;
  sentimentScore: number | null;   // -1 to 1
  category: string | null;
}

// ============================================================
// SCREENING
// ============================================================

export interface ScreenerCriteria {
  marketCapMin?: number;
  marketCapMax?: number;
  peMin?: number;
  peMax?: number;
  dividendYieldMin?: number;
  sector?: string;
  industry?: string;
  exchange?: string;
  country?: string;
  priceMin?: number;
  priceMax?: number;
  volumeMin?: number;
  betaMin?: number;
  betaMax?: number;
}

export interface ScreenerResult {
  ticker: string;
  name: string;
  price: number;
  change: number;
  changePercent: number;
  marketCap: number;
  peRatio: number | null;
  dividendYield: number | null;
  sector: string;
  volume: number;
}

// ============================================================
// PORTFOLIO
// ============================================================

export interface Portfolio {
  id: string;
  name: string;
  positions: Position[];
  createdAt: string;
  updatedAt: string;
}

export interface Position {
  ticker: string;
  shares: number;
  avgCost: number;
  side: 'long' | 'short';
}

export interface Order {
  id: string;
  ticker: string;
  side: 'buy' | 'sell';
  type: 'market' | 'limit' | 'stop';
  quantity: number;
  limitPrice: number | null;
  stopPrice: number | null;
  status: 'pending' | 'filled' | 'cancelled';
  filledPrice: number | null;
  filledAt: string | null;
  createdAt: string;
}

// ============================================================
// WATCHLIST & ALERTS
// ============================================================

export interface Watchlist {
  id: string;
  name: string;
  tickers: string[];
  createdAt: string;
}

export interface AlertRule {
  id: string;
  ticker: string;
  condition: 'above' | 'below' | 'pctChangeAbove' | 'pctChangeBelow' | 'volumeAbove';
  threshold: number;
  enabled: boolean;
  createdAt: string;
}

export interface TriggeredAlert {
  id: string;
  ruleId: string;
  ticker: string;
  message: string;
  price: number;
  triggeredAt: string;
  acknowledged: boolean;
}

// ============================================================
// MESSAGING
// ============================================================

export interface Conversation {
  id: string;
  name: string;
  lastMessage: string | null;
  lastMessageAt: string | null;
  unreadCount: number;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  content: string;
  sender: string;
  createdAt: string;
}

// ============================================================
// LAUNCHPAD
// ============================================================

export interface WidgetLayoutItem {
  i: string;                       // unique widget id
  x: number;
  y: number;
  w: number;
  h: number;
  widgetType: string;              // 'quote' | 'chart' | 'news' | 'watchlist' | 'alert' | 'custom'
  config: Record<string, unknown>; // widget-specific config (e.g. { ticker: 'AAPL' })
}

export interface LaunchpadLayout {
  widgets: WidgetLayoutItem[];
  updatedAt: string;
}

// ============================================================
// TREE MAP
// ============================================================

export interface TreeMapNode {
  name: string;
  ticker?: string;
  value: number;                   // size dimension (e.g. market cap)
  changePercent: number;           // color dimension
  children?: TreeMapNode[];
}
```

---

## 4. Configuration Patterns

### 4.1 Environment Variables

File: `.env.local` (never committed — use `.env.example` as template)

```bash
# Required: at least one quote provider
FINNHUB_API_KEY=
ALPHA_VANTAGE_API_KEY=

# Optional: enhanced data
POLYGON_API_KEY=
FMP_API_KEY=
FRED_API_KEY=

# CoinGecko: free tier has no key requirement
# US Treasury: public API, no key required

# App configuration
NEXT_PUBLIC_WS_URL=http://localhost:3001     # Socket.IO server URL
DATABASE_PATH=./data/bloomberg.db            # SQLite database file path
USE_MOCK_DATA=false                          # true = bypass all API calls, use mock generators

# Server
PORT=3000                                    # Next.js port
WS_PORT=3001                                 # Socket.IO port
```

### 4.2 API Key Fallback Strategy

Every API client function checks for its key. If absent, it falls through to mock data. Order of precedence for market quotes:

1. **Polygon** (if `POLYGON_API_KEY` set) — best real-time data
2. **Finnhub** (if `FINNHUB_API_KEY` set) — good free tier
3. **Alpha Vantage** (if `ALPHA_VANTAGE_API_KEY` set) — reliable historical
4. **Mock data** (if `USE_MOCK_DATA=true` or no keys available)

Implement this in each API route handler:

```typescript
// Example: app/api/market/quote/[ticker]/route.ts
const quote = await fetchWithFallback(ticker, [
  { check: () => !!process.env.POLYGON_API_KEY,       fetch: () => polygon.fetchSnapshot(ticker) },
  { check: () => !!process.env.FINNHUB_API_KEY,       fetch: () => finnhub.fetchQuote(ticker) },
  { check: () => process.env.USE_MOCK_DATA === 'true', fetch: () => mock.generateQuote(ticker) },
]);
```

### 4.3 SQLite Database Schema

```sql
-- Cache table: API response caching
CREATE TABLE IF NOT EXISTS cache (
  key TEXT PRIMARY KEY,
  data TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_cache_expires ON cache(expires_at);

-- Watchlists
CREATE TABLE IF NOT EXISTS watchlists (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  tickers TEXT NOT NULL,           -- JSON array: '["AAPL","MSFT"]'
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Portfolios
CREATE TABLE IF NOT EXISTS portfolios (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  positions TEXT NOT NULL,         -- JSON array of Position objects
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Alert Rules
CREATE TABLE IF NOT EXISTS alert_rules (
  id TEXT PRIMARY KEY,
  ticker TEXT NOT NULL,
  condition TEXT NOT NULL,         -- 'above' | 'below' | 'pctChangeAbove' | etc.
  threshold REAL NOT NULL,
  enabled INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Triggered Alerts
CREATE TABLE IF NOT EXISTS triggered_alerts (
  id TEXT PRIMARY KEY,
  rule_id TEXT NOT NULL REFERENCES alert_rules(id),
  ticker TEXT NOT NULL,
  message TEXT NOT NULL,
  price REAL NOT NULL,
  triggered_at TEXT NOT NULL DEFAULT (datetime('now')),
  acknowledged INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_triggered_alerts_time ON triggered_alerts(triggered_at);

-- Chat Conversations
CREATE TABLE IF NOT EXISTS conversations (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Chat Messages
CREATE TABLE IF NOT EXISTS messages (
  id TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL REFERENCES conversations(id),
  content TEXT NOT NULL,
  sender TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_messages_conversation ON messages(conversation_id, created_at);

-- Launchpad Layout
CREATE TABLE IF NOT EXISTS launchpad_layout (
  id INTEGER PRIMARY KEY CHECK (id = 1),  -- singleton row
  layout TEXT NOT NULL,            -- JSON array of WidgetLayoutItem
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- User Preferences
CREATE TABLE IF NOT EXISTS preferences (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
```

### 4.4 TanStack Query Configuration

The global QueryClient has **no default `staleTime`** — each hook sets its own `staleTime` using the appropriate `CACHE_TTL` constant from `shared/constants.ts`. This ensures quotes refetch at 15s while company profiles cache for 24 hours.

```typescript
// app/providers.tsx — QueryClient created here, NOT in a separate queryClient.ts

function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        // NO global staleTime — each hook sets its own via CACHE_TTL
        gcTime: 5 * 60_000,             // 5 minutes garbage collection
        retry: 1,
        refetchOnWindowFocus: true,
        refetchOnReconnect: true,
      },
      mutations: {
        retry: 0,
      },
    },
  });
}

// Providers wraps QueryClientProvider + SocketProvider
export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(makeQueryClient);
  return (
    <QueryClientProvider client={queryClient}>
      <SocketProvider>
        {children}
      </SocketProvider>
    </QueryClientProvider>
  );
}
```

**Per-hook staleTime values** (from `shared/constants.ts` CACHE_TTL):
| Hook | staleTime | Constant |
|------|-----------|----------|
| `useQuote` | 15s | `CACHE_TTL.QUOTE` |
| `useHistorical` (daily) | 1h | `CACHE_TTL.HISTORICAL_DAILY` |
| `useHistorical` (intraday) | 5m | `CACHE_TTL.HISTORICAL_INTRADAY` |
| `useCompanyProfile` | 24h | `CACHE_TTL.COMPANY_PROFILE` |
| `useFinancials` | 6h | `CACHE_TTL.FINANCIALS` |
| `useOptionsChain` | 1m | `CACHE_TTL.OPTIONS_CHAIN` |
| `useYieldCurve` | 15m | `CACHE_TTL.BOND_DATA` |
| `useEconomicSeries` | 1h | `CACHE_TTL.ECONOMIC_SERIES` |
| `useFxRates` | 30s | `CACHE_TTL.FX_RATES` |
| `useCrypto` | 1m | `CACHE_TTL.CRYPTO` |
| `useNews` | 5m | `CACHE_TTL.NEWS` |
| `useSearch` | 1h | `CACHE_TTL.SEARCH` |
| `useWatchlists` | Infinity | Invalidated on mutation |
| `usePortfolios` | Infinity | Invalidated on mutation |

### 4.5 Tailwind Theme Configuration

```typescript
// tailwind.config.ts

import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './app/**/*.{ts,tsx}',
    './core/**/*.{ts,tsx}',
    './functions/**/*.{ts,tsx}',
    './widgets/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        bb: {
          bg:        '#000000',    // Primary background
          'bg-alt':  '#0a0a0a',    // Panel backgrounds
          'bg-row':  '#111111',    // Alternate table row
          'bg-hover':'#1a1a1a',    // Hover state
          border:    '#333333',    // Panel/cell borders
          green:     '#00FF00',    // Command bar text, positive
          amber:     '#FF8C00',    // Highlights, active tabs, section headers
          red:       '#FF0000',    // Negative changes, sell
          blue:      '#4488FF',    // Links, selected items
          white:     '#FFFFFF',    // Primary data text
          muted:     '#888888',    // Labels, secondary text
          'muted-2': '#555555',    // Tertiary text, disabled
          cyan:      '#00DDDD',    // Bloomberg cyan accent
          yellow:    '#FFDD00',    // Yellow key indicators
        },
      },
      fontFamily: {
        mono: ['"SF Mono"', '"Cascadia Code"', '"Fira Code"', 'Consolas', 'monospace'],
      },
      fontSize: {
        '2xs': ['0.625rem', { lineHeight: '0.75rem' }],   // 10px — dense data
        xs:    ['0.6875rem', { lineHeight: '0.875rem' }],  // 11px — table data
        sm:    ['0.75rem', { lineHeight: '1rem' }],        // 12px — default body
        base:  ['0.8125rem', { lineHeight: '1.125rem' }],  // 13px — headers
        lg:    ['0.875rem', { lineHeight: '1.25rem' }],    // 14px — section titles
      },
      spacing: {
        'panel-gap': '2px',       // Gap between panels
        'cell-px': '6px',         // Table cell horizontal padding
        'cell-py': '2px',         // Table cell vertical padding
      },
      borderRadius: {
        none: '0',                 // Bloomberg uses square corners
      },
    },
  },
  plugins: [],
};

export default config;
```

---

## 5. Integration Points

### 5.1 Command Execution Flow

```
User types "AAPL GP" in CommandBar
  → commandParser.parseCommand("AAPL GP")
  → returns { ticker: "AAPL", yellowKey: "Equity", functionCode: "GP" }
  → panelStore.loadSecurity(activePanelId, "AAPL", "Equity")
  → panelStore.loadFunction(activePanelId, "GP")
  → PanelSystem re-renders active panel
  → Panel looks up FUNCTION_REGISTRY["GP"]
  → Lazy-loads equity/GP.tsx
  → GP.tsx receives { panelId, ticker: "AAPL", yellowKey: "Equity" }
  → GP.tsx calls useHistorical("AAPL", "6M", "1d")
  → TanStack Query fetches /api/market/historical/AAPL?period=6M&interval=1d
  → API route calls alphaVantage.fetchDailyHistory("AAPL", "compact")
  → adapters.normalizeHistorical(raw, "alphaVantage")
  → Returns HistoricalBar[] to component
  → GP.tsx renders <BloombergChart bars={data} />
```

### 5.2 Real-Time Data Flow

```
Frontend: Component mounts, calls useQuote("AAPL")
  → TanStack Query fetches /api/market/quote/AAPL (initial data)
  → Component also connects to Socket.IO via marketStore.subscribe(["AAPL"])

Socket.IO server (server.ts):
  → Receives 'subscribe' event with ["AAPL"]
  → Adds ticker to polling set
  → Polls Finnhub/Polygon every 5s for subscribed tickers
  → Emits 'quote:update' with { ticker, price, change, ... }

Frontend: marketStore receives 'quote:update'
  → Updates Zustand store: marketStore.prices["AAPL"] = newData
  → Invalidates TanStack Query cache: queryClient.setQueryData(['quote', 'AAPL'], newData)
  → All components using useQuote("AAPL") re-render with fresh data
```

### 5.3 Panel ↔ Function Communication

Every function screen receives `FunctionScreenProps` and reads additional context from stores:

```typescript
// Pattern for every function screen component
export default function GP({ panelId, ticker, yellowKey }: FunctionScreenProps) {
  // Data from TanStack Query (API layer)
  const { data: bars } = useHistorical(ticker, '6M', '1d');
  const { data: quote } = useQuote(ticker);

  // Real-time data from Zustand (WebSocket layer)
  const livePrice = useMarketStore(s => s.prices[ticker ?? '']);

  // Panel-specific state
  const panel = usePanelStore(s => s.panels[panelId]);

  return (/* ... */);
}
```

### 5.4 Launchpad Widget System

```
BLP.tsx (Launchpad)
  → Uses react-grid-layout for drag/drop grid
  → Each widget renders a function screen or custom mini-view
  → Layout persisted: launchpadStore → /api/launchpad → SQLite
  → Widget types: 'quote' (MiniChart + price), 'watchlist' (ticker list),
    'news' (headlines), 'chart' (BloombergChart), 'alert' (alert feed)
```

### 5.5 Cross-Domain Dependencies

| Consumer | Provider | Data | Access Method |
|----------|----------|------|---------------|
| All function screens | `market-data/hooks.ts` | Quotes, historical | TanStack Query hooks |
| All function screens | `core/panelStore.ts` | Current ticker, panel state | Zustand selector |
| GP, COMP, BTST | `calculations/technicalIndicators.ts` | SMA, EMA, RSI, MACD | Direct function call |
| OMON, OSA, OV, GV, SKEW | `functions/options/blackScholes.ts` | Option prices | Direct function call |
| OMON, OSA, OV, GV, SKEW | `functions/options/greeks.ts` | Greeks | Direct function call |
| YAS, GC, IYC | `functions/fixed-income/bondMath.ts` | Duration, convexity | Direct function call |
| PORT, MARS, BTST | `functions/portfolio/portfolioMath.ts` | Sharpe, VaR | Direct function call |
| MMON | `market-data/watchlistStore.ts` | Watchlist data | Zustand selector |
| All screens | `shared/format.ts` | Formatting utilities | Direct function call |
| MMAP, IMAP | `widgets/TreeMap.tsx` | Treemap visualization | React component |
| GV | `functions/options/VolSurface.tsx` | 3D vol surface | React component |
| GC, IYC | `functions/fixed-income/YieldCurveChart.tsx` | Yield curve chart | React component |

---

## 6. Dependency List

### Production Dependencies

| Package | Version | Purpose | Used By |
|---------|---------|---------|---------|
| `next` | `^14.2.0` | Framework, routing, API routes | app/ |
| `react` | `^18.3.0` | UI library | All components |
| `react-dom` | `^18.3.0` | React DOM renderer | app/ |
| `zustand` | `^4.5.0` | State management (stores) | core/, market-data/, functions/ |
| `@tanstack/react-query` | `^5.52.0` | Server state / data fetching | market-data/hooks.ts, all function screens |
| `@tanstack/react-table` | `^8.17.0` | Data tables | widgets/DataGrid.tsx |
| `lightweight-charts` | `^4.1.0` | Financial charting (TradingView) | widgets/BloombergChart.tsx |
| `d3` | `^7.9.0` | Custom visualizations (treemap, heatmap) | widgets/TreeMap.tsx, widgets/HeatMap.tsx |
| `three` | `^0.164.0` | 3D rendering (volatility surface) | functions/options/VolSurface.tsx |
| `@react-three/fiber` | `^8.15.0` | React Three.js integration | functions/options/VolSurface.tsx |
| `@react-three/drei` | `^9.105.0` | Three.js utilities (OrbitControls) | functions/options/VolSurface.tsx |
| `@visx/heatmap` | `^3.5.0` | 2D heatmap fallback for vol surface | functions/options/VolHeatmap.tsx |
| `@visx/responsive` | `^3.10.0` | Responsive container | functions/options/VolHeatmap.tsx |
| `@visx/scale` | `^3.5.0` | D3-based scales | functions/options/VolHeatmap.tsx |
| `@visx/tooltip` | `^3.3.0` | Tooltip component | functions/options/VolHeatmap.tsx |
| `react-grid-layout` | `^1.4.4` | Drag-and-drop widget grid | functions/launchpad/BLP.tsx |
| `socket.io` | `^4.7.0` | WebSocket server | server.ts |
| `socket.io-client` | `^4.7.0` | WebSocket client | market-data/marketStore.ts |
| `better-sqlite3` | `^11.0.0` | SQLite database | market-data/db.ts |
| `trading-signals` | `^7.4.3` | Technical indicators (SMA, RSI, etc.) | calculations/technicalIndicators.ts |
| `mathjs` | `^13.0.0` | Financial math (matrix ops, statistics) | calculations/statistics.ts, functions/portfolio/ |
| `date-fns` | `^3.6.0` | Date formatting/manipulation | shared/format.ts |
| `lucide-react` | `^0.390.0` | UI icons | All components |
| `uuid` | `^10.0.0` | Generate unique IDs | market-data/db.ts |

### Dev Dependencies

| Package | Version | Purpose |
|---------|---------|---------|
| `typescript` | `^5.5.0` | TypeScript compiler |
| `@types/react` | `^18.3.0` | React type definitions |
| `@types/better-sqlite3` | `^7.6.0` | SQLite type definitions |
| `@types/d3` | `^7.4.0` | D3 type definitions |
| `@types/three` | `^0.164.0` | Three.js type definitions |
| `@types/react-grid-layout` | `^1.3.6` | Grid layout types |
| `@tanstack/react-query-devtools` | `^5.52.0` | Query debugging |
| `tailwindcss` | `^3.4.0` | CSS framework |
| `postcss` | `^8.4.0` | CSS processing |
| `autoprefixer` | `^10.4.0` | CSS vendor prefixes |
| `eslint` | `^8.57.0` | Linting |
| `eslint-config-next` | `^14.2.0` | Next.js ESLint rules |

---

## 7. Data Boundary Contracts

### 7.1 External API → Internal Types

Every external API returns data in a different format. The boundary layer in `market-data/adapters.ts` is the **single place** that handles this transformation. No module downstream of the adapter ever receives raw API data.

#### Finnhub Quote API → QuoteData

```typescript
// Raw from Finnhub: GET https://finnhub.io/api/v1/quote?symbol=AAPL
interface FinnhubQuoteRaw {
  c: number;    // current price (nullable if market closed or invalid ticker)
  d: number;    // change (nullable)
  dp: number;   // change percent (nullable)
  h: number;    // high (nullable)
  l: number;    // low (nullable)
  o: number;    // open (nullable)
  pc: number;   // previous close (nullable)
  t: number;    // timestamp (Unix seconds, 0 when unavailable)
}

// Transform in adapters.ts:
function normalizeFinnhubQuote(raw: FinnhubQuoteRaw, ticker: string): QuoteData {
  return {
    ticker,
    name: '',                              // Finnhub quote doesn't include name — backfill from profile
    price: raw.c ?? 0,
    open: raw.o ?? 0,
    high: raw.h ?? 0,
    low: raw.l ?? 0,
    previousClose: raw.pc ?? 0,
    change: raw.d ?? 0,
    changePercent: raw.dp ?? 0,
    volume: 0,                             // Finnhub quote doesn't include volume
    avgVolume: 0,                          // Not available from this endpoint
    marketCap: null,                       // Not available
    peRatio: null,                         // Not available
    week52High: 0,                         // Not available
    week52Low: 0,                          // Not available
    timestamp: (raw.t ?? Math.floor(Date.now() / 1000)) * 1000,
  };
}
// Missing fields (name, volume, marketCap, etc.) are enriched by
// merging with CompanyProfile data when both are available.
```

#### Alpha Vantage Daily → HistoricalBar[]

```typescript
// Raw from Alpha Vantage: GET https://www.alphavantage.co/query?function=TIME_SERIES_DAILY
interface AlphaVantageDailyRaw {
  'Meta Data': {
    '1. Information': string;
    '2. Symbol': string;
    '3. Last Refreshed': string;  // may be date only or date+time
    '4. Output Size': string;
    '5. Time Zone': string;
  };
  'Time Series (Daily)': Record<string, {
    '1. open': string;             // String numbers, never null but could be "0.0000"
    '2. high': string;
    '3. low': string;
    '4. close': string;
    '5. volume': string;
  }>;
  // Error case: { "Error Message": string } or { "Note": string } (rate limit)
}

// Transform:
function normalizeAlphaVantageDaily(raw: AlphaVantageDailyRaw): HistoricalBar[] {
  const timeSeries = raw['Time Series (Daily)'];
  if (!timeSeries) return [];      // Handle error/rate-limit responses

  return Object.entries(timeSeries)
    .map(([dateStr, values]) => ({
      time: Math.floor(new Date(dateStr).getTime() / 1000), // Unix seconds
      open: parseFloat(values['1. open']) || 0,
      high: parseFloat(values['2. high']) || 0,
      low: parseFloat(values['3. low']) || 0,
      close: parseFloat(values['4. close']) || 0,
      volume: parseInt(values['5. volume']) || 0,
    }))
    .sort((a, b) => a.time - b.time); // Ensure chronological order
}
```

#### FMP Financials → FinancialStatement[]

```typescript
// Raw from FMP: GET https://financialmodelingprep.com/api/v3/income-statement/AAPL
interface FmpFinancialRaw {
  date: string;                    // "2024-09-28" (fiscal year end)
  symbol: string;
  reportedCurrency: string;
  fillingDate: string;             // Note: FMP typo — "filling" not "filing"
  revenue: number | null;          // Can be null for some companies
  costOfRevenue: number | null;
  grossProfit: number | null;
  operatingIncome: number | null;
  netIncome: number | null;
  eps: number | null;
  epsdiluted: number | null;       // Note: lowercase 'd'
  ebitda: number | null;
  // ... 40+ other fields, most nullable
  [key: string]: unknown;          // FMP returns many extra fields
}

// Transform: Pick only the fields we use, normalize naming:
function normalizeFmpFinancials(raw: FmpFinancialRaw[], statementType: string): FinancialStatement[] {
  return raw.map(r => ({
    date: r.date,
    period: r.date ? 'annual' : 'quarterly', // determined by API endpoint called
    reportedCurrency: r.reportedCurrency ?? 'USD',
    revenue: r.revenue,
    costOfRevenue: r.costOfRevenue,
    grossProfit: r.grossProfit,
    operatingIncome: r.operatingIncome,
    netIncome: r.netIncome,
    eps: r.eps,
    epsDiluted: r.epsdiluted,      // Rename: epsdiluted → epsDiluted
    ebitda: r.ebitda,
    totalAssets: null,              // Only available from balance sheet endpoint
    totalLiabilities: null,
    totalEquity: null,
    totalDebt: null,
    cashAndEquivalents: null,
    operatingCashFlow: null,        // Only available from cash flow endpoint
    capitalExpenditure: null,
    freeCashFlow: null,
    dividendsPaid: null,
  }));
}
```

#### FRED Series → EconomicSeries

```typescript
// Raw from FRED: GET https://api.stlouisfed.org/fred/series/observations
interface FredSeriesRaw {
  observations: {
    date: string;                  // "2024-01-01"
    value: string;                 // String number, or "." for missing data
  }[];
}

// Transform:
function normalizeFredSeries(raw: FredSeriesRaw, seriesId: string, title: string): EconomicSeries {
  return {
    id: seriesId,
    title,
    units: '',                     // Requires separate series/info call
    frequency: '',                 // Requires separate series/info call
    observations: raw.observations.map(obs => ({
      date: obs.date,
      value: obs.value === '.' ? null : parseFloat(obs.value),  // "." means missing
    })),
  };
}
```

#### US Treasury → YieldCurvePoint[]

```typescript
// Raw from US Treasury: GET https://api.fiscaldata.treasury.gov/services/api/fiscal_service/...
interface TreasuryYieldRaw {
  data: {
    record_date: string;
    '1_month': string | null;      // All yield fields are nullable strings
    '2_month': string | null;
    '3_month': string | null;
    '6_month': string | null;
    '1_year': string | null;
    '2_year': string | null;
    '3_year': string | null;
    '5_year': string | null;
    '7_year': string | null;
    '10_year': string | null;
    '20_year': string | null;
    '30_year': string | null;
  }[];
}

// Transform:
const MATURITY_MAP: Record<string, { label: string; years: number }> = {
  '1_month':  { label: '1M',  years: 1/12 },
  '3_month':  { label: '3M',  years: 0.25 },
  '6_month':  { label: '6M',  years: 0.5 },
  '1_year':   { label: '1Y',  years: 1 },
  '2_year':   { label: '2Y',  years: 2 },
  '5_year':   { label: '5Y',  years: 5 },
  '10_year':  { label: '10Y', years: 10 },
  '30_year':  { label: '30Y', years: 30 },
};

function normalizeYieldCurve(raw: TreasuryYieldRaw): YieldCurvePoint[] {
  const latest = raw.data[0];
  if (!latest) return [];
  return Object.entries(MATURITY_MAP)
    .map(([field, meta]) => ({
      maturity: meta.label,
      maturityYears: meta.years,
      yield: latest[field] ? parseFloat(latest[field]) : 0,
      date: latest.record_date,
    }))
    .filter(p => p.yield > 0);    // Skip maturities without data
}
```

### 7.2 SQLite → Application Types

SQLite stores JSON strings for complex fields. The db.ts module handles serialization/deserialization:

```typescript
// Boundary: SQLite row → Portfolio
// Raw from SQLite: { id: TEXT, name: TEXT, positions: TEXT, created_at: TEXT, updated_at: TEXT }
// positions is a JSON string: '[{"ticker":"AAPL","shares":100,"avgCost":150.00,"side":"long"}]'

function rowToPortfolio(row: Record<string, unknown>): Portfolio {
  return {
    id: row.id as string,
    name: row.name as string,
    positions: JSON.parse(row.positions as string) as Position[],
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string,
  };
}

// Boundary: Portfolio → SQLite INSERT
function portfolioToRow(portfolio: Portfolio): Record<string, unknown> {
  return {
    id: portfolio.id,
    name: portfolio.name,
    positions: JSON.stringify(portfolio.positions),
    created_at: portfolio.createdAt,
    updated_at: portfolio.updatedAt,
  };
}
```

### 7.3 Mock Data Boundary

Mock generators in `market-data/mock/` return data in the **same format as the normalized output** (shared types), NOT raw API format. This means mocks bypass the adapter layer entirely:

```typescript
// market-data/mock/quotes.ts
export function generateQuote(ticker: string): QuoteData;
// Returns a valid QuoteData with realistic random-walk prices.
// All fields are populated (no nulls except marketCap for non-equity).

// market-data/mock/historical.ts
export function generateHistorical(ticker: string, bars: number): HistoricalBar[];
// Returns chronologically sorted bars with realistic OHLCV data.
```

---

## 8. State Ownership Map

Each data domain has exactly ONE authoritative owner. All other consumers read from the owner — never maintain a parallel copy.

| Data Domain | Owner | Module | Access Pattern |
|-------------|-------|--------|----------------|
| **Panel layout & navigation** | `panelStore` | `core/panelStore.ts` | Zustand selector: `usePanelStore(s => s.panels)` |
| **Current security per panel** | `panelStore` | `core/panelStore.ts` | Each panel's `ticker` + `yellowKey` fields |
| **Real-time market prices** | `marketStore` | `market-data/marketStore.ts` | Zustand selector: `useMarketStore(s => s.prices[ticker])` |
| **WebSocket subscriptions** | `marketStore` | `market-data/marketStore.ts` | `marketStore.subscribe(tickers)` / `.unsubscribe(tickers)` |
| **Cached API responses** | SQLite `cache` table | `market-data/cache.ts` | `getCachedResponse(key)` / `setCachedResponse(key, data, ttl)` |
| **Server state (quotes, historical, company, etc.)** | TanStack Query cache | `market-data/queryClient.ts` | `useQuery` hooks in `market-data/hooks.ts` |
| **Watchlists** | `watchlistStore` | `market-data/watchlistStore.ts` | Zustand selector; mutations invalidate TanStack Query `['watchlists']` |
| **Portfolios & positions** | API routes + TanStack Query | `app/api/portfolios/` + `market-data/hooks.ts` | `usePortfolios()` / `usePortfolio(id)` hooks. **KNOWN ISSUE**: Currently backed by ephemeral in-memory Map (`_store.ts`). Should migrate to SQLite via `market-data/db.ts` — see `docs/research/portfolio_storage.md`. `portfolioStore.ts` is NOT the owner; it must read from TanStack Query cache. |
| **Alert rules & triggered alerts** | `alertStore` | `functions/alerts/alertStore.ts` | Zustand selector; mutations invalidate `['alerts']` |
| **Chat messages** | `chatStore` | `functions/messaging/chatStore.ts` | Zustand selector |
| **Launchpad widget layout** | `launchpadStore` | `functions/launchpad/launchpadStore.ts` | Zustand selector; persisted to SQLite via `/api/launchpad` |
| **User preferences** | SQLite `preferences` table | `market-data/db.ts` | `getPreference(key)` / `setPreference(key, value)` |

### Rules

1. **One store per data domain.** Never split portfolio data across `portfolioStore` and `marketStore`. Portfolio positions live in `portfolioStore`; the current market value of those positions is computed by reading `marketStore.prices` at render time.

2. **Zustand for client-side owned state.** Data that originates on the client (panel layout, subscriptions, UI preferences) lives in Zustand stores.

3. **TanStack Query for server-derived state.** Data that comes from API calls (quotes, historical, company info) lives in TanStack Query cache. Components access it via `useQuery` hooks, never by copying into Zustand.

4. **WebSocket updates flow through both.** When a WebSocket `quote:update` arrives, `marketStore` updates its `prices` map AND calls `queryClient.setQueryData(['quote', ticker], updatedQuote)` so TanStack Query consumers also see the update.

5. **Mutations invalidate, not duplicate.** When a user adds a ticker to a watchlist, `watchlistStore` sends POST to `/api/watchlists`, then calls `queryClient.invalidateQueries({ queryKey: ['watchlists'] })`. The TanStack Query cache refetches and the UI updates. The store does NOT maintain a second copy of watchlist data.

---

## 9. Visual & Interaction Design Language

### Personality

Bloomberg Terminal's visual identity is **dense, technical, authoritative**. Every pixel serves a purpose. There is no decoration — only data. The interface should feel like mission-critical infrastructure, not a consumer app. It communicates competence through information density and visual clarity.

### Color Philosophy

The palette is deliberately constrained to create a cockpit-like environment where data hierarchy is instantly legible:

- **Black (#000000)** is the canvas. Everything sits on absolute black. This maximizes contrast for dense numerical data and reduces eye strain during long sessions.
- **White (#FFFFFF)** is for primary data — prices, values, quantities. The most important numbers are white.
- **Amber/Orange (#FF8C00)** is for structure and navigation — section headers, active tab indicators, field labels, the command bar prompt. Amber draws the eye to actionable UI without competing with data.
- **Green (#00FF00)** is the Bloomberg green — used for the command bar input text and positive price changes. This specific neon green on black is the terminal's most iconic visual element.
- **Red (#FF0000)** is for negative changes and warnings. Used sparingly.
- **Blue (#4488FF)** is for interactive elements — links, selected rows, clickable items. Blue means "you can act on this."
- **Muted gray (#888888)** is for labels, units, and secondary information that provides context without demanding attention.
- **Cyan (#00DDDD)** is a secondary accent for chart highlights and data callouts.

**Forbidden**: No gradients. No shadows. No rounded corners. No opacity/transparency on data elements. No background colors other than black/near-black. No decorative borders. Every color choice must be functional.

### Typography

All text uses a monospace font. This is non-negotiable — tabular data must align column-by-column.

- **Font stack**: `"SF Mono", "Cascadia Code", "Fira Code", Consolas, monospace`
- **Base size**: 12px (0.75rem). Bloomberg is deliberately small to maximize information density.
- **Dense data**: 10-11px for table cells, option chains, and data grids.
- **Section headers**: 13-14px in amber.
- **Line height**: Tight. 1.2-1.3 maximum. Vertical space is precious.
- **Letter spacing**: Default or slightly tightened. Never expanded.

### Spacing Rhythm

**Tight and information-dense.** The entire application is built on a compact spacing system:

- Panel gaps: 2px (just enough to distinguish panels)
- Table cell padding: 6px horizontal, 2px vertical
- Section margins: 8px between major sections within a panel
- Within-section spacing: 4px between related items
- No generous whitespace. If the screen doesn't feel packed with data, it's too spacious.

### Animation & Interaction

**Snappy and mechanical.** Interactions should feel instantaneous, like pressing physical buttons on hardware.

- **Price updates**: Flash green/red for 300ms on change, then return to white. Use CSS `transition: background-color 0.3s`.
- **Tab switches**: Immediate. No slide transitions, no fade. Content appears instantly.
- **Panel resize/split**: Instant reflow. No animation.
- **Command bar**: Autocomplete dropdown appears immediately (0ms delay). Selected item highlights with amber background.
- **Hover states**: Subtle — change `bg-bb-hover` (#1a1a1a). No transform, no scale, no shadow.
- **Loading states**: Show previous data with reduced opacity (0.5) while refetching. Never show blank screens or skeleton loaders for data that was previously loaded.
- **Tooltips**: Appear after 200ms hover delay. Plain black background with white text. No arrow, no shadow.

### Component Patterns

**Panels**: Black background, 1px `#333333` border. No rounded corners. Panel header is a single row: amber section title on the left, tab buttons on the right. Active tab has amber underline (2px).

**Tables (DataGrid)**: No cell borders between data rows — use alternating row backgrounds (`#000000` / `#111111`). Column headers are muted gray text, uppercase, with amber bottom border. Numeric columns right-aligned. Text columns left-aligned. Price change columns: green text for positive, red for negative.

**Charts**: Black background. Grid lines are `#222222`. Price line is white or amber. Volume bars are `#333333` with amber highlight for above-average. Crosshair is a thin dotted gray line.

**Buttons**: No visible border by default. Muted gray text. On hover: amber text. Active/selected: amber text + amber underline. No background change, no shadows, no rounded corners.

**Input fields**: Black background, 1px `#333333` border bottom only (no full border). Green text for input (command bar) or white text (form fields). Focus: amber border bottom.

**Scrollbars**: Thin (6px), `#333333` thumb on `#111111` track. No scrollbar arrows.

### Semantic Token Usage

All workers MUST use the Tailwind `bb-*` color tokens defined in `tailwind.config.ts`. Raw hex values are forbidden in component code.

```
text-bb-white       # Primary data text
text-bb-amber       # Headers, labels, active states
text-bb-green       # Command bar text, positive changes
text-bb-red         # Negative changes, errors
text-bb-blue        # Links, interactive text
text-bb-muted       # Secondary labels, units
text-bb-muted-2     # Disabled text, tertiary info
text-bb-cyan        # Accent highlights

bg-bb-bg            # Primary background (#000)
bg-bb-bg-alt        # Panel/card background (#0a0a0a)
bg-bb-bg-row        # Alternate row background (#111)
bg-bb-bg-hover      # Hover state (#1a1a1a)

border-bb-border    # All borders (#333)
```

### CSS Variables (globals.css)

```css
@tailwind base;
@tailwind components;
@tailwind utilities;

:root {
  --bb-bg: #000000;
  --bb-bg-alt: #0a0a0a;
  --bb-bg-row: #111111;
  --bb-bg-hover: #1a1a1a;
  --bb-border: #333333;
  --bb-green: #00FF00;
  --bb-amber: #FF8C00;
  --bb-red: #FF0000;
  --bb-blue: #4488FF;
  --bb-white: #FFFFFF;
  --bb-muted: #888888;
  --bb-muted-2: #555555;
  --bb-cyan: #00DDDD;
  --bb-yellow: #FFDD00;
  --font-mono: 'SF Mono', 'Cascadia Code', 'Fira Code', Consolas, monospace;
}

html, body {
  background-color: var(--bb-bg);
  color: var(--bb-white);
  font-family: var(--font-mono);
  font-size: 12px;
  line-height: 1.25;
  -webkit-font-smoothing: antialiased;
}

/* Thin scrollbars everywhere */
::-webkit-scrollbar { width: 6px; height: 6px; }
::-webkit-scrollbar-track { background: #111111; }
::-webkit-scrollbar-thumb { background: #333333; border-radius: 0; }
::-webkit-scrollbar-thumb:hover { background: #555555; }

/* Price flash animation */
@keyframes flash-green { 0% { background-color: rgba(0, 255, 0, 0.3); } 100% { background-color: transparent; } }
@keyframes flash-red { 0% { background-color: rgba(255, 0, 0, 0.3); } 100% { background-color: transparent; } }
.flash-positive { animation: flash-green 0.3s ease-out; }
.flash-negative { animation: flash-red 0.3s ease-out; }
```

---

## 10. Implementation Guide — Function Screens

### 10.0 Current State

Of the 62 function screens in `functions/registry.ts`, **35 are fully implemented** and **27 remain as stubs**. All 13 domain directories exist with barrel-export `index.ts` files. Stubs use a lightweight `stub()` helper that renders the function code, name, and current ticker — they satisfy `FunctionScreenProps` and load without errors.

**Implementation status (35 real / 27 stub):**
| Domain | Implemented | Stubs |
|--------|------------|-------|
| Equity (20) | Q, QR, DES, FA, IS, BS, CF, GP, HP, COMP, ANR, ERN, DVD, HDS | MGMT, RV, SI, ESG, SPLC, MEMB |
| Options (5) | OMON | OSA, OV, GV, SKEW |
| Fixed Income (3) | YAS, GC | IYC |
| Economics (5) | ECO, ECST | ECOD, WIRP, FEDS |
| Markets (7) | MMON, MOV, MOST, WEI, GLCO | MMAP, IMAP |
| FX & Crypto (3) | FXIP, FXC | FXFM |
| News (5) | TOP, N, CN, NWSA | NI |
| Portfolio (5) | PORT | PRTU, MARS, EMSX, BTST |
| Screening (3) | EQS | SRCH, SECF |
| Corporate (3) | — | MA, IPO, FLOW |
| Messaging (1) | MSG | — |
| Launchpad (1) | BLP | — |
| Alerts (1) | ALRT | — |

**Also complete:**
- All 7 API client files in `market-data/clients/` (finnhub, alphaVantage, polygon, fmp, fred, coingecko, treasury + types)
- All 10 mock data generators in `market-data/mock/` (quotes, historical, fundamentals, options, bonds, economics, news, fx, crypto + index)
- 21 React Query hooks in `market-data/hooks.ts`
- 27 working API routes in `app/api/`
- Core shell: CommandBar (with active panel indicator), PanelSystem, Panel, StatusBar, Workspace, panelStore
- Function registry with barrel imports for all 62 entries
- Shared utilities: `shared/format.ts`, `shared/constants.ts`, `shared/types.ts`, `shared/queryKeys.ts`, `shared/seededRng.ts`
- Chart research docs in `docs/research/chart_library_selection.md` and `docs/research/chart_patterns_quickref.md`

**Known issues:**
- Portfolio storage uses ephemeral in-memory Map (`app/api/portfolios/_store.ts`) — data lost on server restart. Research recommends migrating to SQLite-backed storage (see `docs/research/portfolio_storage.md`). The `portfolioStore` Zustand store in `functions/portfolio/portfolioStore.ts` is disconnected from the API store.

This section below defines what each worker must build for the remaining stub screens.

### 10.1 Function Screen Contract

Every function screen is a React component that:
1. **Receives** `FunctionScreenProps` (`{ panelId, ticker, yellowKey }`)
2. **Exports** a default export matching the function code name
3. **Lives** in `functions/<domain>/<CODE>.tsx`
4. **Uses** hooks from `market-data/hooks.ts` for data
5. **Uses** shared widgets from `widgets/` for common UI
6. **Uses** `shared/format.ts` for number/date formatting
7. **Uses** only `bb-*` Tailwind tokens — no raw hex values

```typescript
// Template: functions/<domain>/<CODE>.tsx
'use client';

import type { FunctionScreenProps } from '@/core/types';
import { useQuote } from '@/market-data/hooks';
import { formatCurrency, formatPercent } from '@/shared/format';

export default function CODE({ panelId, ticker, yellowKey }: FunctionScreenProps) {
  // Guard: most screens require a ticker
  if (!ticker) {
    return (
      <div className="flex items-center justify-center h-full text-bb-muted text-xs">
        No security loaded. Type a ticker in the command bar.
      </div>
    );
  }

  const { data, isLoading, error } = useQuote(ticker);
  if (isLoading) return <div className="text-bb-muted text-xs p-2">Loading...</div>;
  if (error) return <div className="text-bb-red text-xs p-2">Error loading data</div>;

  return (
    <div className="flex flex-col h-full overflow-hidden text-xs">
      {/* Content */}
    </div>
  );
}
```

### 10.2 Domain Index Files

Each domain directory has an `index.ts` that re-exports all function screens. Implemented screens use `export { default as CODE } from './CODE'`. Screens not yet implemented use a `stub()` helper that returns a minimal component satisfying `FunctionScreenProps`:

```typescript
// functions/equity/index.ts — example showing mix of real and stub exports
import { createElement, type ComponentType } from 'react';
import type { FunctionScreenProps } from '@/core/types';

function stub(code: string, name: string): ComponentType<FunctionScreenProps> {
  const Comp = ({ ticker }: FunctionScreenProps) =>
    createElement('div', { className: 'p-2' },
      createElement('div', { className: 'text-bb-amber text-sm mb-1' }, `${code} — ${name}`),
      ticker
        ? createElement('div', { className: 'text-bb-muted text-xs' }, `Security: ${ticker}`)
        : createElement('div', { className: 'text-bb-muted-2 text-xs' }, 'No security loaded'),
    );
  Comp.displayName = code;
  return Comp;
}

// Real implementations
export { default as Q } from './Q';
export { default as DES } from './DES';
export { default as FA } from './FA';
export { default as GP } from './GP';
// ...

// Stubs (to be replaced as screens are implemented)
export const QR = stub('QR', 'Quote Recap');
export const COMP = stub('COMP', 'Comparison Chart');
// ...
```

When implementing a new screen, replace its `stub()` export with a real file import:
```diff
- export const QR = stub('QR', 'Quote Recap');
+ export { default as QR } from './QR';
```

The `stub()` helper can be removed from an index file once all screens in that domain are implemented.

The registry.ts lazy-loads from domain barrel exports:
```typescript
component: lazy(() => import('./equity').then(m => ({ default: m.GP })))
```

### 10.3 Shared Widget Implementations Required

Before function screens can be built, these shared widgets in `widgets/` must exist. Type contracts are in `widgets/types.ts`.

#### `widgets/DataGrid.tsx` — TanStack Table with Bloomberg styling
- Wraps `@tanstack/react-table` with Bloomberg visual treatment
- Alternating row colors: `bg-bb-bg` / `bg-bb-bg-row`
- Column headers: uppercase `text-bb-muted` with amber bottom border
- Numeric columns right-aligned, text left-aligned
- Positive values `text-bb-green`, negative `text-bb-red`
- Sticky header, sortable columns, optional pagination
- Used by: HP, FA, IS, BS, CF, ANR, ERN, DVD, HDS, MGMT, OMON, EQS, SRCH, MMON, MOV, MOST, WEI, GLCO

#### `widgets/BloombergChart.tsx` — Lightweight Charts wrapper
- Uses the custom `useChart` hook pattern (see `docs/research/lightweight_charts_react.md`)
- React 18 strict mode compatible with `initRef` guard
- ResizeObserver for container-aware sizing
- Supports: candlestick, line, area, bar chart types
- Volume bars rendered as a secondary price scale at bottom 20%
- Technical indicator overlays via `calculations/technicalIndicators.ts`
- Crosshair with tooltip showing OHLCV + indicators
- Time period switching without re-mount (update series data in-place)
- Used by: GP, COMP, HP (miniature), BTST

#### `widgets/MiniChart.tsx` — Sparkline for tables
- Tiny area chart rendered via lightweight-charts (or Canvas 2D for performance)
- No axes, no labels — just the line shape
- Color follows price direction (green up, red down)
- Used by: MMON rows, Q, MOV, MOST

#### `widgets/TreeMap.tsx` — D3 Treemap
- Uses `d3-hierarchy` for treemap layout, React for rendering SVG rects
- Color scale: red (negative change%) → gray (0) → green (positive change%)
- Click to drill down into sectors → industries → stocks
- Tooltip on hover with ticker, name, change%, market cap
- Used by: MMAP, IMAP

#### `widgets/HeatMap.tsx` — Matrix Heatmap
- CSS Grid or Canvas-based matrix display
- Color gradient from color scale function
- Row/column labels along edges
- Click handler for cell selection
- Used by: FXC (cross rates matrix), GV (2D vol heatmap fallback)

#### `widgets/PieChart.tsx` — SVG Pie/Donut Chart
- Pure SVG with React rendering (no D3 dependency needed)
- Donut variant with center label (total value)
- Legend with labels and percentages
- Used by: PORT (sector allocation), HDS (ownership breakdown)

#### `widgets/SentimentBadge.tsx` — Pill Badge
- Colored pill: green "BULLISH", red "BEARISH", gray "NEUTRAL"
- Used by: news screens, ANR

#### `widgets/PriceFlash.tsx` — Flash Animation Wrapper
- Wraps a price display element
- On value change: applies `.flash-positive` or `.flash-negative` CSS class
- Detects direction from previous value via useRef
- Used by: Q, MMON, real-time price displays

#### `widgets/LoadingSpinner.tsx` — Consistent Loading State
- Simple amber dots or pulse animation
- Small footprint for dense layouts
- Used by: all function screens as loading fallback

### 10.4 Calculation Implementations Required

#### `calculations/technicalIndicators.ts`
- Wraps `trading-signals` library (v7.4.3)
- All functions accept `HistoricalBar[]` and return typed results
- Implements: `computeSMA`, `computeEMA`, `computeRSI`, `computeMACD`, `computeBollingerBands`, `computeATR`, `computeStochastic`
- Used by: GP.tsx (chart overlays), BTST.tsx (backtest signals)

#### `calculations/statistics.ts`
- Uses `mathjs` for matrix operations
- Implements: correlation, linear regression, standard deviation, percentile
- Used by: COMP.tsx, MARS.tsx, RV.tsx

### 10.5 Equity Domain (20 screens) — `functions/equity/`

#### `Q.tsx` — Quote Screen
**Data**: `useQuote(ticker)`, `useCompanyProfile(ticker)`
**Layout**: Header row with ticker/name/exchange. Large price display with change/change%. Grid of quote details: Open, High, Low, Previous Close, Volume, Avg Volume, Market Cap, P/E, 52W High, 52W Low, Beta, Dividend Yield. MiniChart sparkline. Real-time price flashing via WebSocket.
**Widgets**: PriceFlash, MiniChart

#### `QR.tsx` — Quote Recap
**Data**: `useQuote(ticker)`, `useHistorical(ticker, '1D', '5m')`
**Layout**: Intraday price summary with OHLCV. Intraday chart (area chart). Volume profile by time of day. Key statistics row.

#### `DES.tsx` — Company Description
**Data**: `useCompanyProfile(ticker)`, `useQuote(ticker)`
**Layout**: Company name, sector, industry, exchange header. Multi-line description text. Key stats grid: Market Cap, Enterprise Value, P/E, EPS, Beta, Dividend Yield, 52W Range. Management section (CEO, CFO). Company details: Address, Website, IPO Date, Employees.

#### `FA.tsx` — Financial Analysis (Tabbed)
**Data**: `useFinancials(ticker, statement, period)`
**Layout**: Tab bar: Income Statement | Balance Sheet | Cash Flow. Period toggle: Annual | Quarterly. DataGrid showing 4-8 periods as columns, line items as rows. Key ratios section below: Margins, Returns, Leverage.
**Widgets**: DataGrid

#### `IS.tsx`, `BS.tsx`, `CF.tsx` — Individual Financial Statements
**Data**: `useFinancials(ticker, 'income'|'balance'|'cashflow', period)`
**Layout**: Same as FA but for a single statement. DataGrid with period columns. Growth rates column. Sparkline trend for each line item.
**Widgets**: DataGrid

#### `GP.tsx` — Price Chart (THE MOST IMPORTANT SCREEN)
**Data**: `useHistorical(ticker, period, interval)`, `useQuote(ticker)` for real-time overlay
**Layout**: Chart toolbar: period buttons (1D, 1W, 1M, 3M, 6M, 1Y, 5Y, MAX), chart type toggle (Candlestick/Line/Area), indicator dropdown. Full-height BloombergChart. Volume bars at bottom. Real-time price line from WebSocket. Optional indicator overlays (SMA, EMA, RSI, MACD, BBands).
**Widgets**: BloombergChart
**Key**: Period switching MUST NOT re-mount the chart. Update series data in-place and call `fitContent()`.

#### `HP.tsx` — Historical Prices Table
**Data**: `useHistorical(ticker, '1Y', '1d')`
**Layout**: DataGrid with columns: Date, Open, High, Low, Close, Volume, Change, Change%. Sorted newest-first. Color-coded change column.
**Widgets**: DataGrid

#### `COMP.tsx` — Comparison Chart
**Data**: `useHistorical(ticker1, period)`, additional tickers from user input
**Layout**: Text input for adding comparison tickers (up to 5). BloombergChart with multiple line series (different colors). Legend showing each ticker's total return. Normalized to percentage change from start.
**Widgets**: BloombergChart

#### `ANR.tsx` — Analyst Recommendations
**Data**: `useAnalystRatings(ticker)`
**Layout**: Summary bar: count of Strong Buy / Buy / Hold / Sell / Strong Sell. Consensus rating and average price target. DataGrid of individual ratings: Date, Firm, Analyst, Rating, Price Target.
**Widgets**: DataGrid

#### `ERN.tsx` — Earnings
**Data**: `useEarnings(ticker)`
**Layout**: EPS surprise chart (bar chart: estimate vs actual). Revenue surprise chart. DataGrid: Quarter, EPS Est, EPS Actual, Surprise%, Revenue Est, Revenue Actual.
**Widgets**: DataGrid, BloombergChart (bar mode)

#### `DVD.tsx` — Dividends
**Data**: `useDividends(ticker)`
**Layout**: Current yield, annual dividend, payout ratio header. Dividend history chart (bar chart). DataGrid: Ex-Date, Payment Date, Amount, Yield, Frequency.
**Widgets**: DataGrid

#### `HDS.tsx` — Holders
**Data**: `useHolders(ticker)`
**Layout**: Two tabs: Institutional | Insider. PieChart showing top 10 holders. DataGrid: Name, Shares, % Ownership, Change, Date Reported.
**Widgets**: DataGrid, PieChart

#### `MGMT.tsx` — Management
**Data**: `useCompanyProfile(ticker)` (includes management info)
**Layout**: DataGrid: Name, Title, Age, Since, Compensation. Board members section.
**Widgets**: DataGrid

#### `RV.tsx` — Relative Valuation
**Data**: `useCompanyProfile(ticker)` for peers, `useQuote()` for each peer
**Layout**: Peer comparison DataGrid: Ticker, Name, Price, P/E, P/B, EV/EBITDA, Div Yield, Market Cap. Current ticker highlighted in amber.
**Widgets**: DataGrid

#### `SI.tsx` — Short Interest
**Data**: `useQuote(ticker)` (mock short interest fields)
**Layout**: Key metrics: Short Interest, Short Ratio (Days to Cover), Short % of Float. Historical short interest chart.

#### `ESG.tsx` — ESG Dashboard
**Data**: Mock ESG scores (no real API for free tier)
**Layout**: Overall ESG score gauge. Environmental / Social / Governance sub-scores. Peer comparison table.

#### `SPLC.tsx` — Supply Chain
**Data**: Mock supply chain data
**Layout**: Top suppliers and customers lists. Revenue exposure percentages.

#### `MEMB.tsx` — Index Members
**Data**: `useEquityScreener({})` (full market list)
**Layout**: DataGrid of index constituents: Ticker, Name, Weight, Price, Change. Search/filter bar.
**Widgets**: DataGrid

### 10.6 Options Domain (5 screens) — `functions/options/`

#### `OMON.tsx` — Options Monitor (Options Chain)
**Data**: `useOptionsChain(ticker)`
**Layout**: Expiration date selector (dropdown/tabs). Calls on left, Strike in center (sticky), Puts on right (see `docs/research/options_chain_layout.md`). Columns: Last, Bid, Ask, Vol, OI, IV, Delta, Gamma, Theta, Vega. In-the-money rows highlighted with subtle bg. At-the-money strike row amber-highlighted.
**Widgets**: DataGrid (with custom column grouping)

#### `OSA.tsx` — Options Scenario Analysis
**Data**: `useOptionsChain(ticker)`, `useQuote(ticker)`
**Chart library**: D3.js custom SVG (copy GC.tsx pattern, add area fills for profit/loss regions). See `docs/research/chart_library_selection.md` and `docs/research/chart_patterns_quickref.md` → "D3 Area Chart with P&L Shading".
**Layout**: Strategy builder: select legs (calls/puts at different strikes). Payoff diagram with green area for profit (above zero), red area for loss (below zero), dashed zero-line reference. P&L table at various underlying prices. Greeks summary for combined position.
**Helpers**: `functions/options/PayoffDiagram.tsx`, `functions/options/greeks.ts`

#### `OV.tsx` — Options Valuation
**Data**: `useQuote(ticker)` for spot price
**Layout**: Black-Scholes pricer form: Spot, Strike, Expiry, Rate, Vol, Type. Calculated: Price, Delta, Gamma, Theta, Vega, Rho. Sensitivity matrix: price vs vol changes.
**Helpers**: `functions/options/blackScholes.ts`, `functions/options/greeks.ts`

#### `GV.tsx` — Volatility Surface
**Data**: `useOptionsChain(ticker)` → extract implied vols
**Layout**: Toggle: 3D Surface | 2D Heatmap. 3D: Three.js mesh colored by IV (see `docs/research/3d_volatility_surface_library.md`). 2D: Visx heatmap fallback (strike × tenor, colored by IV).
**Helpers**: `functions/options/VolSurface.tsx`, `functions/options/VolHeatmap.tsx`

#### `SKEW.tsx` — Volatility Skew
**Data**: `useOptionsChain(ticker)` → extract IVs by strike for single expiry
**Chart library**: D3.js custom SVG multi-series overlay (copy GC.tsx pattern). Three series: 25-delta call IV, ATM IV, 25-delta put IV. See `docs/research/chart_patterns_quickref.md` → "D3 Multi-Series Line Chart".
**Layout**: Expiration selector. Line chart: X = Strike (moneyness), Y = Implied Vol. Three overlaid IV curves. Skew shape classification (positive/negative/symmetric).

### 10.7 Fixed Income Domain (3 screens) — `functions/fixed-income/`

#### `YAS.tsx` — Yield & Spread Analysis
**Data**: `useYieldCurve()`, mock bond data
**Layout**: Bond details header: Coupon, Maturity, Rating, Price, YTM. Spread to Treasury in basis points. Duration and convexity display. Price/yield sensitivity table.
**Helpers**: `functions/fixed-income/bondMath.ts`

#### `GC.tsx` — Yield Curve
**Data**: `useYieldCurve()`
**Layout**: Yield curve line chart (X = maturity, Y = yield). Key rates table below. Curve shape indicator (normal/inverted/flat).
**Helpers**: `functions/fixed-income/YieldCurveChart.tsx`

#### `IYC.tsx` — Interactive Yield Curve
**Data**: `useYieldCurve(date1)`, `useYieldCurve(date2)`
**Chart library**: D3.js custom SVG (extend GC.tsx pattern for dual-curve overlay). Two line series with different colors (#00CC00 for today, #FF9900 for comparison). See `docs/research/chart_patterns_quickref.md` → "D3 Multi-Series Line Chart".
**Layout**: Date picker for historical comparison. Two yield curves overlaid (green = current, orange = historical). Spread between curves shown. Curve shape classification for both curves. 10Y-2Y spread comparison.
**Helpers**: `functions/fixed-income/YieldCurveChart.tsx`

### 10.8 Economics Domain (5 screens) — `functions/economics/`

#### `ECO.tsx` — Economic Calendar
**Data**: `useEconomicCalendar()`
**Layout**: Date-grouped event list. Columns: Time, Country, Event, Actual, Forecast, Previous, Impact. Impact badge: red (high), amber (medium), gray (low). Filter by country, impact level.
**Widgets**: DataGrid

#### `ECST.tsx` — Economic Statistics
**Data**: `useEconomicSeries('GDP')`, `useEconomicSeries('UNRATE')`, etc.
**Layout**: Grid of economic indicators with current value, change, and sparkline. Click to expand with full time series chart.
**Widgets**: MiniChart, DataGrid

#### `ECOD.tsx` — Economic Data by Country
**Data**: Multiple `useEconomicSeries()` calls
**Layout**: Country selector. Key indicators table for selected country: GDP, Unemployment, CPI, Rates. Comparison view.

#### `WIRP.tsx` — Rate Probability
**Data**: Mock fed funds futures data
**Layout**: Meeting date table with probability of each rate outcome. Bar chart showing probability distribution. Current effective rate display.

#### `FEDS.tsx` — Fed Monitor
**Data**: `useEconomicSeries('FEDFUNDS')`, `useEconomicSeries('DGS2')`, `useEconomicSeries('DGS10')`, mock FOMC participant projections
**Chart library**: D3.js custom SVG scatter plot with jitter for dot plot. X-axis: ordinal band scale for years (2025, 2026, 2027, Long-Run). Y-axis: linear scale for fed rate (0-6%). Point scale inside each band for jitter positioning. See `docs/research/chart_patterns_quickref.md` → "D3 Scatter Plot with Jitter" and [FOMC Dot Plot reference](https://rubenhm.org/blog/2017/01/03/fomc-dotplot-with-d3-and-python/).
**Layout**: FOMC dot plot showing individual participant rate projections. Color-coded by hawk/dove/neutral. Median line overlay. Current Fed Funds rate display. Key indicators grid.

### 10.9 Markets Domain (7 screens) — `functions/markets/`

#### `MMON.tsx` — Market Monitor / Watchlist
**Data**: `useWatchlists()`, `useQuote(ticker)` for each ticker, WebSocket real-time
**Layout**: Watchlist selector. DataGrid with real-time updating rows: Ticker, Name, Last, Change, Change%, Volume, MiniChart. PriceFlash on updates. Add/remove ticker buttons.
**Widgets**: DataGrid, MiniChart, PriceFlash

#### `MOV.tsx` — Market Movers
**Data**: `useEquityScreener({})` sorted by change%
**Layout**: Three tabs: Gainers | Losers | Most Active. DataGrid: Ticker, Name, Last, Change%, Volume. Top 20 per category. MiniChart per row.
**Widgets**: DataGrid, MiniChart

#### `MOST.tsx` — Most Active
**Data**: `useEquityScreener({})` sorted by volume
**Layout**: DataGrid: Ticker, Name, Last, Change%, Volume, Avg Volume, Vol Ratio. Top 50 most traded.
**Widgets**: DataGrid

#### `WEI.tsx` — World Equity Indices
**Data**: `useQuote()` for major indices (SPY, QQQ, DIA, IWM, EFA, EEM)
**Layout**: DataGrid: Index, Last, Change, Change%, YTD%. Regional grouping: Americas, Europe, Asia. MiniChart per row.
**Widgets**: DataGrid, MiniChart

#### `GLCO.tsx` — Global Commodities
**Data**: Mock commodity quotes or FX-based proxy
**Layout**: DataGrid by category: Energy, Metals, Agriculture. Ticker, Last, Change, Change%. Color-coded changes.
**Widgets**: DataGrid

#### `MMAP.tsx` — Market Map (Treemap)
**Data**: `useEquityScreener({})` for S&P 500 constituents
**Layout**: Full-panel TreeMap visualization. Sectors as groups, stocks as tiles. Size = market cap, Color = daily change%. Click to drill into sector.
**Widgets**: TreeMap

#### `IMAP.tsx` — Industry Map
**Data**: Same as MMAP, grouped by industry
**Layout**: Same TreeMap but with industry-level grouping.
**Widgets**: TreeMap

### 10.10 FX & Crypto Domain (3 screens) — `functions/fx-crypto/`

#### `FXIP.tsx` — FX Info Page
**Data**: `useFxRates()`, `useCrypto()`
**Layout**: Major pairs table: EUR/USD, GBP/USD, USD/JPY, etc. Crypto section: BTC, ETH, etc. Bid, Ask, Mid, Change, Change%. MiniChart per pair.
**Widgets**: DataGrid, MiniChart

#### `FXC.tsx` — FX Cross Rates Matrix
**Data**: `useFxRates()` for all pairs
**Layout**: HeatMap showing cross rates: rows and columns are currencies (USD, EUR, GBP, JPY, CHF, CAD, AUD). Cell = exchange rate, color = change direction.
**Widgets**: HeatMap

#### `FXFM.tsx` — FX Forward Monitor
**Data**: Mock forward rates
**Layout**: Forward points table by tenor (O/N, 1W, 1M, 3M, 6M, 1Y). Forward outright rates. Forward curve chart.
**Widgets**: DataGrid

### 10.11 News Domain (5 screens) — `functions/news/`

#### `TOP.tsx` — Top News
**Data**: `useNews()`
**Layout**: Headline list sorted by recency. Each row: Timestamp, Headline, Source, SentimentBadge. Click headline to expand summary. Filter by source.
**Widgets**: SentimentBadge

#### `N.tsx` — News Search
**Data**: `useNews({ topic: searchTerm })`
**Layout**: Search input at top. Results list like TOP but filtered. Topic filter chips.

#### `CN.tsx` — Company News
**Data**: `useCompanyNews(ticker)`
**Layout**: News articles specific to the loaded ticker. Same row format as TOP. Requires ticker context.
**Widgets**: SentimentBadge

#### `NI.tsx` — News by Topic
**Data**: `useNews({ topic })` with category filter
**Layout**: Topic tabs: Markets, Economy, Tech, Energy, etc. News list filtered by selected topic.

#### `NWSA.tsx` — News Sentiment Analysis
**Data**: `useNews()` aggregated by sentiment
**Layout**: Sentiment distribution pie chart. Bullish/Bearish/Neutral counts. Recent headlines with sentiment scores. Sentiment trend over time.
**Widgets**: PieChart, SentimentBadge

### 10.12 Portfolio & Trading Domain (5 screens) — `functions/portfolio/`

#### `PORT.tsx` — Portfolio Analytics
**Data**: `usePortfolios()`, `useQuote()` for each position
**Layout**: Portfolio selector. Summary: Total Value, Day P&L, Total Return. Sector allocation PieChart. Performance chart vs benchmark. Holdings DataGrid: Ticker, Shares, Avg Cost, Current Price, P&L, Weight.
**Helpers**: `functions/portfolio/portfolioMath.ts`, `functions/portfolio/portfolioStore.ts`
**Widgets**: DataGrid, PieChart, BloombergChart

#### `PRTU.tsx` — Portfolio Manager
**Data**: `usePortfolios()` with mutations
**Layout**: Create/delete portfolio buttons. Position editor: Add ticker, shares, cost. Current positions DataGrid with inline edit. Save/discard changes.
**Widgets**: DataGrid

#### `MARS.tsx` — Risk Analytics
**Data**: `usePortfolios()`, `useHistorical()` for positions
**Layout**: Portfolio VaR (95%, 99%). Correlation matrix heatmap. Beta to S&P 500. Stress test scenarios table.
**Helpers**: `functions/portfolio/portfolioMath.ts`
**Widgets**: HeatMap, DataGrid

#### `EMSX.tsx` — Order Entry
**Data**: `useQuote(ticker)` for current price, portfolio mutations
**Layout**: Order form: Side (Buy/Sell), Type (Market/Limit/Stop), Quantity, Price. Current quote display. Open orders DataGrid. Order history.
**Widgets**: DataGrid

#### `BTST.tsx` — Backtester
**Data**: `useHistorical(ticker, 'MAX', '1d')`
**Chart library**: lightweight-charts Line Series for equity curve (copy GP.tsx pattern, simplify to line-only). See `docs/research/chart_patterns_quickref.md` → "lightweight-charts Line Chart (BTST.tsx)".
**Layout**: Strategy selector (SMA crossover, RSI, MACD). Parameter inputs. Run backtest button. Results: Total Return, Sharpe, Max Drawdown, Win Rate. Equity curve chart with dark theme. Trade log DataGrid.
**Helpers**: `calculations/technicalIndicators.ts`, `functions/portfolio/portfolioMath.ts`
**Widgets**: DataGrid

### 10.13 Screening Domain (3 screens) — `functions/screening/`

#### `EQS.tsx` — Equity Screener
**Data**: `useEquityScreener(criteria)` with mutation on filter change
**Layout**: Filter panel: Market Cap range, P/E range, Dividend Yield, Sector, Country. Results DataGrid: Ticker, Name, Price, Change%, Market Cap, P/E, Yield, Sector. Sort by any column. Click row to load ticker in panel.
**Widgets**: DataGrid

#### `SRCH.tsx` — Bond Screener
**Data**: POST `/api/screener/bonds` with criteria
**Layout**: Filter panel: Type, Rating, Maturity range, Yield range, Coupon. Results DataGrid: CUSIP, Issuer, Coupon, Maturity, YTM, Rating, Spread.
**Widgets**: DataGrid

#### `SECF.tsx` — Security Finder
**Data**: `useSearch(query)`
**Layout**: Universal search input. Results DataGrid: Ticker, Name, Type, Exchange, Currency. Click row to load in panel.
**Widgets**: DataGrid

### 10.14 Corporate Events Domain (3 screens) — `functions/corporate/`

#### `MA.tsx` — M&A Activity
**Data**: Mock M&A data (no free API)
**Layout**: Recent deals DataGrid: Date, Acquirer, Target, Deal Value, Premium, Status.
**Widgets**: DataGrid

#### `IPO.tsx` — IPO Calendar
**Data**: Mock IPO data
**Layout**: Upcoming and recent IPOs. DataGrid: Date, Company, Ticker, Price Range, Exchange, Status.
**Widgets**: DataGrid

#### `FLOW.tsx` — Fund Flows
**Data**: Mock fund flow data
**Layout**: ETF flow DataGrid: Fund, AUM, 1D Flow, 1W Flow, 1M Flow. Bar chart of top inflows/outflows.
**Widgets**: DataGrid

### 10.15 Messaging Domain — `functions/messaging/`

#### `MSG.tsx` — Messaging
**Data**: `/api/chat` endpoints, `functions/messaging/chatStore.ts`
**Layout**: Left sidebar: conversation list. Right panel: message thread. Input box at bottom. Timestamps on messages. Unread count badges.

### 10.16 Launchpad Domain — `functions/launchpad/`

#### `BLP.tsx` — Launchpad (Widget Dashboard)
**Data**: `/api/launchpad` for layout persistence, `functions/launchpad/launchpadStore.ts`
**Layout**: Full-panel `react-grid-layout` grid. Draggable, resizable widgets. Add widget button with type selector. Widget types: Quote (MiniChart + price), Chart (BloombergChart), News (headline feed), Watchlist (ticker list), Alert (triggered alerts feed). Layout persisted to SQLite via API.
**Helpers**: `functions/launchpad/launchpadStore.ts`

### 10.17 Alerts Domain — `functions/alerts/`

#### `ALRT.tsx` — Alerts
**Data**: `/api/alerts` endpoints, `functions/alerts/alertStore.ts`
**Layout**: Two tabs: Rules | Triggered. Rules tab: DataGrid of alert rules with enable/disable toggle. Create rule form: Ticker, Condition, Threshold. Triggered tab: Recent alerts with acknowledge button.
**Widgets**: DataGrid

### 10.18 Registry Update Procedure

The registry (`functions/registry.ts`) already uses barrel imports for all 62 entries and does **NOT** need to change when implementing a new screen. The lazy import pattern is already in place:

```typescript
GP: { code: 'GP', name: 'Price Chart', domain: 'equity', requiresSecurity: true,
  component: lazy(() => import('./equity').then(m => ({ default: m.GP }))) },
```

To implement a new screen:
1. Create `functions/<domain>/<CODE>.tsx` with a default export
2. In `functions/<domain>/index.ts`, replace the `stub()` export with a real import:
   ```diff
   - export const GP = stub('GP', 'Price Chart');
   + export { default as GP } from './GP';
   ```
3. The registry entry does NOT change — the lazy import already resolves through the barrel export.

### 10.19 SocketProvider Contract

```typescript
// market-data/SocketProvider.tsx
// Already implemented — provides Socket.IO context to the component tree.

interface SocketContextValue {
  subscribe: (tickers: string[]) => void;
  unsubscribe: (tickers: string[]) => void;
  isConnected: boolean;
}

// Usage in function screens:
const { subscribe, unsubscribe } = useSocket();
useEffect(() => {
  if (ticker) {
    subscribe([ticker]);
    return () => unsubscribe([ticker]);
  }
}, [ticker, subscribe, unsubscribe]);
```

### 10.20 Error Boundary

`Panel.tsx` already wraps every function screen in a `PanelErrorBoundary` class component. If a function screen throws during rendering, the error is caught and displayed within the panel with a RETRY button. Function screen implementations do NOT need their own error boundaries.

### 10.21 Chart Library Decision (for remaining stub screens)

Two chart libraries are already installed and battle-tested in the codebase. **Do not add Recharts, Nivo, or full Visx** — they are unnecessary.

| Library | Already Used In | Use For |
|---------|----------------|---------|
| **D3.js** (`d3@7.9.0`) | `GC.tsx` (yield curve) | Custom visualizations: payoff diagrams (OSA), yield curve overlays (IYC), volatility skew (SKEW), dot plots (FEDS), treemaps (MMAP, IMAP) |
| **lightweight-charts** (`4.1.0`) | `GP.tsx` (candlestick) | Time-series financial data: equity curves (BTST), price charts with indicators |

**Decision tree for new chart screens:**
1. Real-time candlestick/OHLCV → **lightweight-charts** (copy GP.tsx pattern)
2. Time-series line/equity curve → **lightweight-charts** (simplify GP.tsx to line-only)
3. Custom financial viz (payoff, dot plot, yield curve) → **D3.js** (copy GC.tsx pattern)
4. Treemap/heatmap → **D3.js** (use d3-hierarchy, d3-scale)

Full analysis: `docs/research/chart_library_selection.md`
Copy-paste patterns: `docs/research/chart_patterns_quickref.md`
Implementation checklist: `docs/research/IMPLEMENTATION_CHECKLIST.md`

### 10.22 Mock Data Pattern (for screens without API data)

Many remaining stub screens (ESG, SPLC, SI, FEDS dot plot, etc.) have no free API source. Use the deterministic PRNG from `shared/seededRng.ts` to generate mock data client-side:

```typescript
import { createSeededRng } from '@/shared/seededRng';

// Returns a () => number function that always produces the same sequence for the same key
const rng = createSeededRng('feds-dotplot-2026');
const rate = 3.5 + (rng() - 0.5) * 2; // Deterministic "random" value
```

This ensures mock data is consistent across page refreshes (same seed = same numbers).

### 10.23 Priority Order for Remaining Implementation

Tiers 0-3 are complete. Remaining work:

**Tier 4 — Chart-Heavy Screens** (requires D3/lightweight-charts expertise):
1. `OSA.tsx` (Options Scenario Analysis — D3 payoff diagram)
2. `IYC.tsx` (Interactive Yield Curve — D3 dual-curve overlay)
3. `BTST.tsx` (Backtester — lightweight-charts equity curve)
4. `SKEW.tsx` (Volatility Skew — D3 multi-series)
5. `FEDS.tsx` (Fed Monitor — D3 dot plot, most complex)

**Tier 5 — Visualization Screens** (D3 treemaps, 3D):
6. `GV.tsx` (Volatility Surface — Three.js + Visx heatmap)
7. `MMAP.tsx` (Market Map — D3 treemap)
8. `IMAP.tsx` (Industry Map — D3 treemap)

**Tier 6 — Data Table Screens** (straightforward DataGrid usage):
9. `OV.tsx` (Options Valuation — form + calculated output)
10. `PRTU.tsx` (Portfolio Manager — CRUD + DataGrid)
11. `EMSX.tsx` (Order Entry — form + DataGrid)
12. `MARS.tsx` (Risk Analytics — computed values + HeatMap)
13. `SRCH.tsx` (Bond Screener — form + DataGrid)
14. `SECF.tsx` (Security Finder — search + DataGrid)
15. `FXFM.tsx` (FX Forward Monitor — DataGrid)

**Tier 7 — Simple Mock Screens** (mock data only, minimal logic):
16. `NI.tsx`, `ECOD.tsx`, `WIRP.tsx`
17. `MGMT.tsx`, `RV.tsx`, `SI.tsx`, `ESG.tsx`, `SPLC.tsx`, `MEMB.tsx`
18. `MA.tsx`, `IPO.tsx`, `FLOW.tsx`

**Infrastructure fix** (can be done in parallel with any tier):
- Migrate portfolio storage from in-memory Map to SQLite (see `docs/research/portfolio_storage.md`)
