'use client';

import { createContext, useContext, useEffect, ReactNode } from 'react';
import { useMarketStore } from './marketStore';

interface SocketContextValue {
  connected: boolean;
  subscribe: (tickers: string[]) => void;
  unsubscribe: (tickers: string[]) => void;
}

const SocketContext = createContext<SocketContextValue>({
  connected: false,
  subscribe: () => {},
  unsubscribe: () => {},
});

export function SocketProvider({ children }: { children: ReactNode }) {
  const connected = useMarketStore((s) => s.connected);
  const subscribe = useMarketStore((s) => s.subscribe);
  const unsubscribe = useMarketStore((s) => s.unsubscribe);

  return (
    <SocketContext.Provider value={{ connected, subscribe, unsubscribe }}>
      {children}
    </SocketContext.Provider>
  );
}

export function useSocket(): SocketContextValue {
  return useContext(SocketContext);
}
