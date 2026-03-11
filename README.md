# Bloomberg Terminal Clone

A full-featured Bloomberg Terminal replica built with Next.js 14, featuring real-time market data streaming, 57 Bloomberg function screens, options pricing with 3D volatility surfaces, portfolio analytics, fixed income calculations, and a 4-panel workspace system. Connects to 7 financial data APIs with a complete mock data fallback.

## Features

### Workspace & Navigation
- **4-panel grid system** — Split, maximize, and independently navigate panels (just like a real Bloomberg terminal)
- **Command bar** — Bloomberg-style command input (e.g., `AAPL US Equity GP`, `SPY OMON`, `ECO`)
- **Launchpad (BLP)** — Drag-and-drop widget dashboard with persistent layout
- **Real-time streaming** — Socket.IO WebSocket server pushes live price updates every 5 seconds

### 57 Bloomberg Function Screens

| Domain | Functions | Description |
|--------|-----------|-------------|
| **Equity** (20) | Q, QR, DES, FA, IS, BS, CF, GP, HP, COMP, ANR, ERN, DVD, HDS, MGMT, RV, SI, ESG, SPLC, MEMB | Quotes, descriptions, financials, charts, comparables, analyst ratings, earnings, dividends, holders, management, ESG, supply chain |
| **Options** (5) | OMON, OSA, OV, GV, SKEW | Options chain, strategy analyzer, volatility surface (3D via Three.js), Greeks visualization, skew analysis |
| **Fixed Income** (3) | YAS, GC, IYC | Bond analytics (duration, convexity, YTM, spreads), government curve, interactive yield curve |
| **Economics** (5) | ECO, ECST, ECOD, WIRP, FEDS | Economic calendar, statistics, daily data, rate probability, Fed monitor |
| **Markets** (7) | MMON, MOV, MOST, WEI, GLCO, MMAP, IMAP | Market monitor, movers, most active, world equity indexes, commodities, market/industry maps |
| **FX/Crypto** (3) | FXIP, FXC, FXFM | FX information page, crypto monitor, FX forward matrix |
| **News** (5) | TOP, N, CN, NI, NWSA | Top news, general news, company news, news intelligence, sentiment analysis |
| **Portfolio** (5) | PORT, PRTU, MARS, EMSX, BTST | Portfolio analytics (Sharpe, VaR, attribution), trade management, risk, execution, backtesting |
| **Screening** (3) | EQS, SRCH, SECF | Equity screening, multi-asset search, security finder |
| **Corporate** (3) | MA, IPO, FLOW | M&A activity, IPO calendar, fund flow analysis |
| **Other** (3) | MSG, ALRT, BLP | Messaging, price alerts, launchpad dashboard |

### Financial Calculations
- **Options pricing** — Black-Scholes model with full Greeks (delta, gamma, theta, vega, rho)
- **3D volatility surfaces** — Interactive Three.js rendering of implied vol across strikes and expirations
- **Bond math** — Duration, modified duration, convexity, YTM, spread calculations
- **Portfolio analytics** — Sharpe ratio, Value at Risk (VaR), beta, correlation matrix, sector attribution
- **Technical indicators** — SMA, EMA, RSI, MACD, Bollinger Bands, ATR, Stochastic (via `trading-signals`)

## Prerequisites

- **Node.js 18+** and npm
- **Two available ports**: 3000 (Next.js) and 3001 (WebSocket server)
- No external database required — uses embedded SQLite (auto-created on first run)

## API Keys

The app connects to **7 external financial data APIs**. All are optional — if no keys are configured, the app automatically falls back to a complete mock data system with realistic synthetic data.

### Required (at least one quote provider)

| API | Env Variable | Free Tier | Get a key at | Used for |
|-----|-------------|-----------|--------------|----------|
| **Finnhub** | `FINNHUB_API_KEY` | Yes (60 calls/min) | [finnhub.io/register](https://finnhub.io/register) | Real-time stock quotes, company profiles, company news, ticker search/autocomplete |
| **Alpha Vantage** | `ALPHA_VANTAGE_API_KEY` | Yes (5 calls/min, 500/day) | [alphavantage.co/support/#api-key](https://www.alphavantage.co/support/#api-key) | Daily and intraday historical OHLCV price data |

### Optional (enhanced data coverage)

| API | Env Variable | Free Tier | Get a key at | Used for |
|-----|-------------|-----------|--------------|----------|
| **Polygon.io** | `POLYGON_API_KEY` | Yes (5 calls/min) | [polygon.io/dashboard/signup](https://polygon.io/dashboard/signup) | Market snapshots, historical aggregated bars, options chain data with Greeks |
| **Financial Modeling Prep** | `FMP_API_KEY` | Yes (250 calls/day) | [site.financialmodelingprep.com/developer](https://site.financialmodelingprep.com/developer) | Company financials (income statement, balance sheet, cash flow), analyst ratings, equity screening, economic calendar |
| **FRED** | `FRED_API_KEY` | Yes (unlimited, free) | [fred.stlouisfed.org/docs/api/api_key.html](https://fred.stlouisfed.org/docs/api/api_key.html) | Federal Reserve economic data — GDP, CPI, unemployment, Fed Funds rate, Treasury yields, yield curve |
| **CoinGecko** | `COINGECKO_API_KEY` | Yes (works without key) | [coingecko.com/en/api](https://www.coingecko.com/en/api) | Cryptocurrency prices and historical data. Free tier works without a key; a key gives higher rate limits |

### Public APIs (no key required)

- **US Treasury Fiscal Data API** — Treasury yield curve data (used automatically)
- **CoinGecko free tier** — Crypto data works without any key (key is optional for rate limits)

## Setup

### 1. Clone and install

```bash
git clone https://github.com/ManyHandsDev/ManyBergBloomHandsTerminalDemo.git
cd ManyBergBloomHandsTerminalDemo
npm install
```

### 2. Configure environment variables

```bash
cp .env.example .env.local
```

Edit `.env.local` with your API keys:

```env
# Required: at least one quote provider
FINNHUB_API_KEY=your-finnhub-key
ALPHA_VANTAGE_API_KEY=your-alpha-vantage-key

# Optional: enhanced data coverage
POLYGON_API_KEY=your-polygon-key
FMP_API_KEY=your-fmp-key
FRED_API_KEY=your-fred-key
COINGECKO_API_KEY=your-coingecko-key

# App configuration (defaults work out of the box)
NEXT_PUBLIC_WS_URL=http://localhost:3001
DATABASE_PATH=./data/bloomberg.db
USE_MOCK_DATA=false

# Server ports
PORT=3000
WS_PORT=3001
```

Set `USE_MOCK_DATA=true` to run entirely on synthetic data without any API keys.

### 3. Run the app

Using the startup script (recommended):

```bash
bash startup.sh
```

Or manually:

```bash
npm run dev:all
```

This starts both the Next.js dev server (port 3000) and the Socket.IO WebSocket server (port 3001) concurrently.

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Quick Command Reference

Once running, type commands in the command bar at the top:

| Command | What it opens |
|---------|--------------|
| `AAPL US Equity` | Load Apple as the active security |
| `GP` | Price chart for active security |
| `DES` | Company description |
| `FA` | Financial analysis |
| `OMON` | Options chain |
| `OV` | 3D volatility surface |
| `ECO` | Economic calendar |
| `PORT` | Portfolio analytics |
| `TOP` | Top news |
| `BLP` | Launchpad dashboard |

## Architecture

```
├── app/                    # Next.js App Router
│   ├── api/                # 20+ API route handlers
│   │   ├── market/         # Quotes, historical, search
│   │   ├── company/[ticker]/ # Financials, earnings, news, analysts
│   │   ├── options/[ticker]/ # Options chain
│   │   ├── economics/      # Calendar, series, rates
│   │   ├── fx/, crypto/    # Foreign exchange, cryptocurrency
│   │   ├── news/           # News feed
│   │   ├── screener/       # Equity and bond screening
│   │   ├── portfolios/     # CRUD operations
│   │   ├── watchlists/     # CRUD operations
│   │   └── ...
│   └── page.tsx            # Main workspace entry
├── core/                   # Application shell
│   ├── CommandBar.tsx       # Bloomberg command input with autocomplete
│   ├── commandParser.ts    # Parses "AAPL US Equity GP" → structured command
│   ├── PanelSystem.tsx     # 4-panel grid manager (split/maximize)
│   ├── Panel.tsx           # Individual panel with tab navigation
│   └── panelStore.ts       # Zustand store for panel state
├── functions/              # 57 Bloomberg function screens
│   ├── equity/             # 20 equity screens (Q, DES, FA, GP, etc.)
│   ├── options/            # 5 options screens (OMON, OV, GV, etc.)
│   ├── fixedIncome/        # 3 bond screens (YAS, GC, IYC)
│   ├── economics/          # 5 economics screens
│   ├── markets/            # 7 market overview screens
│   ├── fx/                 # 3 FX/crypto screens
│   ├── news/               # 5 news screens
│   ├── portfolio/          # 5 portfolio/trading screens
│   ├── screening/          # 3 screening screens
│   ├── corporate/          # 3 corporate action screens
│   ├── messaging/          # MSG chat screen
│   ├── launchpad/          # BLP dashboard screen
│   ├── alerts/             # ALRT price alerts
│   └── registry.ts        # Function registry with lazy loading
├── market-data/            # Data layer
│   ├── clients/            # 7 API adapter modules
│   │   ├── finnhub.ts
│   │   ├── alphaVantage.ts
│   │   ├── polygon.ts
│   │   ├── fmp.ts
│   │   ├── fred.ts
│   │   ├── coingecko.ts
│   │   └── treasury.ts
│   ├── mock/               # 10 mock data generators (full fallback)
│   ├── db.ts               # SQLite database (auto-creates schema)
│   ├── cache.ts            # SQLite-backed API response caching
│   ├── hooks.ts            # 20+ TanStack Query data hooks
│   ├── marketStore.ts      # Zustand store for WebSocket prices
│   └── adapters.ts         # API response normalization
├── calculations/           # Financial math & technical indicators
├── widgets/                # Shared UI (DataGrid, TreeMap)
├── shared/                 # Constants, types, formatters
├── server.ts               # Socket.IO WebSocket server
└── data/                   # SQLite database (auto-created)
```

## Tech Stack

- **Framework**: Next.js 14 (App Router, Server Components)
- **Charts**: TradingView Lightweight Charts (candlestick/line charts)
- **3D**: Three.js via React Three Fiber (volatility surfaces)
- **Visualizations**: D3 (treemaps, heatmaps), Visx (2D heatmap fallback)
- **Tables**: TanStack Table (sortable, filterable data grids)
- **Layout**: react-grid-layout (draggable dashboard widgets)
- **State**: Zustand (panels, market data, portfolios, alerts, chat)
- **Data Fetching**: TanStack Query (caching, background refresh)
- **Real-time**: Socket.IO (WebSocket price streaming)
- **Database**: better-sqlite3 (embedded, zero-config)
- **Financial Math**: trading-signals, mathjs
- **Styling**: Tailwind CSS (Bloomberg dark theme)

## Built With

Built using [ManyHands](https://github.com/ManyHandsDev) — a multi-agent orchestration system that decomposes projects into parallel tasks for AI workers powered by Claude Code.
