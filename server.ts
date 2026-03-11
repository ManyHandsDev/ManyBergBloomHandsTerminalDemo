import { createServer } from 'http';
import { Server } from 'socket.io';
import { WS_EVENTS } from './shared/constants';
import { createSeededRng } from './shared/seededRng';

const PORT = parseInt(process.env.WS_PORT || '3001', 10);

const httpServer = createServer();
const io = new Server(httpServer, {
  cors: {
    origin: ['http://localhost:3000', 'http://localhost:5173'],
    methods: ['GET', 'POST'],
    credentials: true,
  },
});

const subscriptions = new Map<string, Set<string>>(); // socketId → Set<ticker>

// Realistic seed prices for common tickers
const SEED_PRICES: Record<string, number> = {
  AAPL: 185, MSFT: 420, GOOGL: 175, AMZN: 190, NVDA: 880,
  META: 500, TSLA: 250, JPM: 195, V: 280, JNJ: 155,
  WMT: 170, PG: 165, UNH: 530, HD: 370, MA: 460,
  BAC: 35, DIS: 110, NFLX: 630, ADBE: 560, CRM: 300,
  SPY: 510, QQQ: 440, IWM: 205, DIA: 390, VTI: 260,
};

// Persistent price state with previous close for proper change calculation
const tickerState = new Map<string, { price: number; prevClose: number }>();

function getTickerState(ticker: string): { price: number; prevClose: number } {
  let state = tickerState.get(ticker);
  if (!state) {
    const rng = createSeededRng(`ws-${ticker}`);
    const seed = SEED_PRICES[ticker] ?? (50 + rng() * 250);
    // Simulate a previous close slightly different from current for initial change display
    const prevClose = parseFloat((seed * (1 + (rng() - 0.5) * 0.02)).toFixed(2));
    state = { price: seed, prevClose };
    tickerState.set(ticker, state);
  }
  return state;
}

function validateTickers(data: unknown): string[] | null {
  if (!Array.isArray(data)) return null;
  if (!data.every((item) => typeof item === 'string')) return null;
  return data as string[];
}

io.on('connection', (socket) => {
  console.log(`[WS] Client connected: ${socket.id}`);
  subscriptions.set(socket.id, new Set());

  socket.on(WS_EVENTS.SUBSCRIBE, (data: unknown) => {
    const tickers = validateTickers(data);
    if (!tickers) return;
    const subs = subscriptions.get(socket.id);
    if (subs) {
      tickers.forEach((t) => subs.add(t.toUpperCase()));
      console.log(`[WS] ${socket.id} subscribed: ${tickers.join(', ')}`);
    }
  });

  socket.on(WS_EVENTS.UNSUBSCRIBE, (data: unknown) => {
    const tickers = validateTickers(data);
    if (!tickers) return;
    const subs = subscriptions.get(socket.id);
    if (subs) {
      tickers.forEach((t) => subs.delete(t.toUpperCase()));
    }
  });

  socket.on(WS_EVENTS.PING, () => {
    socket.emit(WS_EVENTS.PONG);
  });

  socket.on('disconnect', () => {
    subscriptions.delete(socket.id);
    console.log(`[WS] Client disconnected: ${socket.id}`);
  });
});

// Mock price streaming: simulate random price updates every 5 seconds
const priceInterval = setInterval(() => {
  for (const [socketId, tickers] of subscriptions.entries()) {
    const socket = io.sockets.sockets.get(socketId);
    if (!socket || tickers.size === 0) continue;

    for (const ticker of tickers) {
      const state = getTickerState(ticker);
      // Random walk: ±1% max move per tick
      const delta = state.price * (Math.random() - 0.5) * 0.02;
      state.price = parseFloat((state.price + delta).toFixed(2));
      // Change is relative to previous close (like real markets)
      const change = parseFloat((state.price - state.prevClose).toFixed(2));
      const changePercent = parseFloat(((change / state.prevClose) * 100).toFixed(2));
      socket.emit(WS_EVENTS.QUOTE_UPDATE, {
        ticker,
        price: state.price,
        change,
        changePercent,
        volume: Math.floor(Math.random() * 10000000),
        timestamp: Date.now(),
      });
    }
  }
}, 5000);

// Graceful shutdown
function shutdown() {
  console.log('[WS] Shutting down...');
  clearInterval(priceInterval);
  io.close(() => {
    httpServer.close(() => {
      subscriptions.clear();
      console.log('[WS] Server stopped');
      process.exit(0);
    });
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

httpServer.listen(PORT, () => {
  console.log(`[WS] Socket.IO server running on port ${PORT}`);
});
