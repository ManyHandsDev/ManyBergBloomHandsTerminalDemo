import { create } from 'zustand';
import type { PanelConfig, PanelLayout, PanelStoreState, YellowKey } from './types';

const DEFAULT_PANELS: Record<string, PanelConfig> = {
  'panel-1': { id: 'panel-1', ticker: null, yellowKey: 'Equity', functionCode: 'DES', functionHistory: [], isMaximized: false },
  'panel-2': { id: 'panel-2', ticker: null, yellowKey: 'Equity', functionCode: 'DES', functionHistory: [], isMaximized: false },
  'panel-3': { id: 'panel-3', ticker: null, yellowKey: 'Equity', functionCode: 'DES', functionHistory: [], isMaximized: false },
  'panel-4': { id: 'panel-4', ticker: null, yellowKey: 'Equity', functionCode: 'DES', functionHistory: [], isMaximized: false },
};

export const usePanelStore = create<PanelStoreState>((set) => ({
  panels: { ...DEFAULT_PANELS },
  activePanelId: 'panel-1',
  layout: '2x2' as PanelLayout,
  previousLayout: null,

  setActivePanel: (panelId: string) => set({ activePanelId: panelId }),

  loadFunction: (panelId: string, functionCode: string) =>
    set((state) => {
      const panel = state.panels[panelId];
      if (!panel) return state;
      return {
        panels: {
          ...state.panels,
          [panelId]: {
            ...panel,
            functionHistory: [...panel.functionHistory, panel.functionCode],
            functionCode,
          },
        },
      };
    }),

  loadSecurity: (panelId: string, ticker: string, yellowKey: YellowKey) =>
    set((state) => {
      const panel = state.panels[panelId];
      if (!panel) return state;
      return {
        panels: {
          ...state.panels,
          [panelId]: { ...panel, ticker, yellowKey },
        },
      };
    }),

  setLayout: (layout: PanelLayout) => set({ layout }),

  maximizePanel: (panelId: string) =>
    set((state) => {
      const panel = state.panels[panelId];
      if (!panel) return state;
      return {
        panels: {
          ...state.panels,
          [panelId]: { ...panel, isMaximized: true },
        },
        previousLayout: state.layout,
        layout: '1x1' as PanelLayout,
      };
    }),

  restoreLayout: () =>
    set((state) => {
      const panels = { ...state.panels };
      for (const id of Object.keys(panels)) {
        panels[id] = { ...panels[id], isMaximized: false };
      }
      return { panels, layout: state.previousLayout ?? '2x2', previousLayout: null };
    }),

  goBack: (panelId: string) =>
    set((state) => {
      const panel = state.panels[panelId];
      if (!panel || panel.functionHistory.length === 0) return state;
      const history = [...panel.functionHistory];
      const prev = history.pop()!;
      return {
        panels: {
          ...state.panels,
          [panelId]: { ...panel, functionCode: prev, functionHistory: history },
        },
      };
    }),
}));
