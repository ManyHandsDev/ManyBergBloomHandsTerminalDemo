'use client';

import { create } from 'zustand';

/**
 * Portfolio UI state store.
 *
 * This store manages client-side UI state only (selected portfolio, view mode).
 * Portfolio DATA is owned by TanStack Query via usePortfolios()/usePortfolio() hooks.
 * This store is NOT the data owner — it reads from TanStack Query cache.
 */
interface PortfolioStoreState {
  /** Currently selected portfolio ID (null = auto-select first) */
  selectedPortfolioId: string | null;

  /** Actions */
  setSelectedPortfolioId: (id: string | null) => void;
}

export const usePortfolioStore = create<PortfolioStoreState>((set) => ({
  selectedPortfolioId: null,
  setSelectedPortfolioId: (id) => set({ selectedPortfolioId: id }),
}));
