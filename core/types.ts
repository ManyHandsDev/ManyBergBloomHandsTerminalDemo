// ============================================================
// Core Shell Types — Command Bar, Panels, Navigation
// ============================================================

export type YellowKey =
  | 'Equity'
  | 'Corp'
  | 'Govt'
  | 'Mtge'
  | 'Muni'
  | 'Pfd'
  | 'Cmdty'
  | 'Index'
  | 'Crncy'
  | 'Comdty';

export interface CommandParseResult {
  ticker: string | null;
  yellowKey: YellowKey;
  functionCode: string | null;
  raw: string;
}

export interface PanelConfig {
  id: string; // "panel-1" through "panel-4"
  ticker: string | null; // Currently loaded security
  yellowKey: YellowKey;
  functionCode: string; // Current function (default: 'DES')
  functionHistory: string[]; // Stack of previously loaded functions
  isMaximized: boolean;
}

export type PanelLayout = '1x1' | '2x1' | '1x2' | '2x2';

export interface PanelStoreState {
  panels: Record<string, PanelConfig>;
  activePanelId: string;
  layout: PanelLayout;
  previousLayout: PanelLayout | null;

  // Actions
  setActivePanel: (panelId: string) => void;
  loadFunction: (panelId: string, functionCode: string) => void;
  loadSecurity: (panelId: string, ticker: string, yellowKey: YellowKey) => void;
  setLayout: (layout: PanelLayout) => void;
  maximizePanel: (panelId: string) => void;
  restoreLayout: () => void;
  goBack: (panelId: string) => void;
}

/**
 * Props passed to every function screen component.
 * The function registry renders each screen with these props.
 */
export interface FunctionScreenProps {
  panelId: string;
  ticker: string | null;
  yellowKey: YellowKey;
}
