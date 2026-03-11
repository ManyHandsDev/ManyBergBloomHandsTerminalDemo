'use client';

import { create } from 'zustand';
import { io, Socket } from 'socket.io-client';
import type { MarketStoreState } from './types';
import { WS_EVENTS } from '@/shared/constants';

const WS_URL = process.env.NEXT_PUBLIC_WS_URL || 'http://localhost:3001';

let socket: Socket | null = null;

function getSocket(): Socket {
  if (!socket) {
    socket = io(WS_URL, {
      autoConnect: false,
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
    });
  }
  return socket;
}

export const useMarketStore = create<MarketStoreState>((set, get) => {
  // Initialize socket connection lazily on first store creation
  const s = getSocket();

  s.on('connect', () => {
    set({ connected: true });
    // Re-subscribe to any tickers we were tracking before reconnect
    const { subscriptions } = get();
    if (subscriptions.size > 0) {
      s.emit(WS_EVENTS.SUBSCRIBE, Array.from(subscriptions));
    }
  });

  s.on('disconnect', () => {
    set({ connected: false });
  });

  s.on(WS_EVENTS.QUOTE_UPDATE, (data: {
    ticker: string;
    price: number;
    change: number;
    changePercent: number;
    volume: number;
    timestamp: number;
  }) => {
    set((state) => ({
      prices: {
        ...state.prices,
        [data.ticker]: {
          price: data.price,
          change: data.change,
          changePercent: data.changePercent,
          volume: data.volume,
          timestamp: data.timestamp,
        },
      },
    }));
  });

  // Connect immediately
  s.connect();

  return {
    prices: {},
    subscriptions: new Set<string>(),
    connected: false,

    subscribe: (tickers: string[]) => {
      const upper = tickers.map((t) => t.toUpperCase());
      set((state) => {
        const next = new Set(state.subscriptions);
        upper.forEach((t) => next.add(t));
        return { subscriptions: next };
      });
      const s = getSocket();
      if (s.connected) {
        s.emit(WS_EVENTS.SUBSCRIBE, upper);
      }
    },

    unsubscribe: (tickers: string[]) => {
      const upper = tickers.map((t) => t.toUpperCase());
      set((state) => {
        const next = new Set(state.subscriptions);
        upper.forEach((t) => next.delete(t));
        return { subscriptions: next };
      });
      const s = getSocket();
      if (s.connected) {
        s.emit(WS_EVENTS.UNSUBSCRIBE, upper);
      }
    },

    updatePrice: (ticker, data) => {
      set((state) => ({
        prices: {
          ...state.prices,
          [ticker]: data,
        },
      }));
    },

    setConnected: (connected: boolean) => {
      set({ connected });
    },
  };
});
