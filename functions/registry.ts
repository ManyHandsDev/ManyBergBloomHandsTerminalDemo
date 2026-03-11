import { lazy, type ComponentType } from 'react';
import type { FunctionScreenProps } from '@/core/types';

export interface FunctionRegistryEntry {
  code: string;
  name: string;
  domain: string;
  requiresSecurity: boolean;
  component: React.LazyExoticComponent<ComponentType<FunctionScreenProps>>;
}

export const FUNCTION_REGISTRY: Record<string, FunctionRegistryEntry> = {
  // Equity (20)
  Q:    { code: 'Q',    name: 'Quote',                     domain: 'equity',       requiresSecurity: true,  component: lazy(() => import('./equity').then(m => ({ default: m.Q }))) },
  QR:   { code: 'QR',   name: 'Quote Recap',               domain: 'equity',       requiresSecurity: true,  component: lazy(() => import('./equity').then(m => ({ default: m.QR }))) },
  DES:  { code: 'DES',  name: 'Description',               domain: 'equity',       requiresSecurity: true,  component: lazy(() => import('./equity').then(m => ({ default: m.DES }))) },
  FA:   { code: 'FA',   name: 'Financial Analysis',        domain: 'equity',       requiresSecurity: true,  component: lazy(() => import('./equity').then(m => ({ default: m.FA }))) },
  IS:   { code: 'IS',   name: 'Income Statement',          domain: 'equity',       requiresSecurity: true,  component: lazy(() => import('./equity').then(m => ({ default: m.IS }))) },
  BS:   { code: 'BS',   name: 'Balance Sheet',             domain: 'equity',       requiresSecurity: true,  component: lazy(() => import('./equity').then(m => ({ default: m.BS }))) },
  CF:   { code: 'CF',   name: 'Cash Flow',                 domain: 'equity',       requiresSecurity: true,  component: lazy(() => import('./equity').then(m => ({ default: m.CF }))) },
  GP:   { code: 'GP',   name: 'Price Chart',               domain: 'equity',       requiresSecurity: true,  component: lazy(() => import('./equity').then(m => ({ default: m.GP }))) },
  HP:   { code: 'HP',   name: 'Historical Prices',         domain: 'equity',       requiresSecurity: true,  component: lazy(() => import('./equity').then(m => ({ default: m.HP }))) },
  COMP: { code: 'COMP', name: 'Comparison Chart',          domain: 'equity',       requiresSecurity: true,  component: lazy(() => import('./equity').then(m => ({ default: m.COMP }))) },
  ANR:  { code: 'ANR',  name: 'Analyst Recommendations',   domain: 'equity',       requiresSecurity: true,  component: lazy(() => import('./equity').then(m => ({ default: m.ANR }))) },
  ERN:  { code: 'ERN',  name: 'Earnings',                  domain: 'equity',       requiresSecurity: true,  component: lazy(() => import('./equity').then(m => ({ default: m.ERN }))) },
  DVD:  { code: 'DVD',  name: 'Dividends',                 domain: 'equity',       requiresSecurity: true,  component: lazy(() => import('./equity').then(m => ({ default: m.DVD }))) },
  HDS:  { code: 'HDS',  name: 'Holders',                   domain: 'equity',       requiresSecurity: true,  component: lazy(() => import('./equity').then(m => ({ default: m.HDS }))) },
  MGMT: { code: 'MGMT', name: 'Management',                domain: 'equity',       requiresSecurity: true,  component: lazy(() => import('./equity').then(m => ({ default: m.MGMT }))) },
  RV:   { code: 'RV',   name: 'Relative Valuation',        domain: 'equity',       requiresSecurity: true,  component: lazy(() => import('./equity').then(m => ({ default: m.RV }))) },
  SI:   { code: 'SI',   name: 'Short Interest',            domain: 'equity',       requiresSecurity: true,  component: lazy(() => import('./equity').then(m => ({ default: m.SI }))) },
  ESG:  { code: 'ESG',  name: 'ESG Dashboard',             domain: 'equity',       requiresSecurity: true,  component: lazy(() => import('./equity').then(m => ({ default: m.ESG }))) },
  SPLC: { code: 'SPLC', name: 'Supply Chain',              domain: 'equity',       requiresSecurity: true,  component: lazy(() => import('./equity').then(m => ({ default: m.SPLC }))) },
  MEMB: { code: 'MEMB', name: 'Index Members',             domain: 'equity',       requiresSecurity: true,  component: lazy(() => import('./equity').then(m => ({ default: m.MEMB }))) },

  // Options (5)
  OMON: { code: 'OMON', name: 'Options Monitor',           domain: 'options',      requiresSecurity: true,  component: lazy(() => import('./options').then(m => ({ default: m.OMON }))) },
  OSA:  { code: 'OSA',  name: 'Scenario Analysis',         domain: 'options',      requiresSecurity: true,  component: lazy(() => import('./options').then(m => ({ default: m.OSA }))) },
  OV:   { code: 'OV',   name: 'Options Valuation',         domain: 'options',      requiresSecurity: true,  component: lazy(() => import('./options').then(m => ({ default: m.OV }))) },
  GV:   { code: 'GV',   name: 'Volatility Surface',        domain: 'options',      requiresSecurity: true,  component: lazy(() => import('./options').then(m => ({ default: m.GV }))) },
  SKEW: { code: 'SKEW', name: 'Volatility Skew',           domain: 'options',      requiresSecurity: true,  component: lazy(() => import('./options').then(m => ({ default: m.SKEW }))) },

  // Fixed Income (3)
  YAS:  { code: 'YAS',  name: 'Yield & Spread',            domain: 'fixed-income', requiresSecurity: true,  component: lazy(() => import('./fixed-income').then(m => ({ default: m.YAS }))) },
  GC:   { code: 'GC',   name: 'Yield Curve',               domain: 'fixed-income', requiresSecurity: false, component: lazy(() => import('./fixed-income').then(m => ({ default: m.GC }))) },
  IYC:  { code: 'IYC',  name: 'Interactive Yield Curve',    domain: 'fixed-income', requiresSecurity: false, component: lazy(() => import('./fixed-income').then(m => ({ default: m.IYC }))) },

  // Economics (5)
  ECO:  { code: 'ECO',  name: 'Economic Calendar',         domain: 'economics',    requiresSecurity: false, component: lazy(() => import('./economics').then(m => ({ default: m.ECO }))) },
  ECST: { code: 'ECST', name: 'Economic Statistics',        domain: 'economics',    requiresSecurity: false, component: lazy(() => import('./economics').then(m => ({ default: m.ECST }))) },
  ECOD: { code: 'ECOD', name: 'Econ Data by Country',       domain: 'economics',    requiresSecurity: false, component: lazy(() => import('./economics').then(m => ({ default: m.ECOD }))) },
  WIRP: { code: 'WIRP', name: 'Rate Probability',           domain: 'economics',    requiresSecurity: false, component: lazy(() => import('./economics').then(m => ({ default: m.WIRP }))) },
  FEDS: { code: 'FEDS', name: 'Fed Monitor',                domain: 'economics',    requiresSecurity: false, component: lazy(() => import('./economics').then(m => ({ default: m.FEDS }))) },

  // Markets (7)
  MMON: { code: 'MMON', name: 'Market Monitor',            domain: 'markets',      requiresSecurity: false, component: lazy(() => import('./markets').then(m => ({ default: m.MMON }))) },
  MOV:  { code: 'MOV',  name: 'Market Movers',             domain: 'markets',      requiresSecurity: false, component: lazy(() => import('./markets').then(m => ({ default: m.MOV }))) },
  MOST: { code: 'MOST', name: 'Most Active',               domain: 'markets',      requiresSecurity: false, component: lazy(() => import('./markets').then(m => ({ default: m.MOST }))) },
  WEI:  { code: 'WEI',  name: 'World Equity Indices',       domain: 'markets',      requiresSecurity: false, component: lazy(() => import('./markets').then(m => ({ default: m.WEI }))) },
  GLCO: { code: 'GLCO', name: 'Global Commodities',         domain: 'markets',      requiresSecurity: false, component: lazy(() => import('./markets').then(m => ({ default: m.GLCO }))) },
  MMAP: { code: 'MMAP', name: 'Market Map',                domain: 'markets',      requiresSecurity: false, component: lazy(() => import('./markets').then(m => ({ default: m.MMAP }))) },
  IMAP: { code: 'IMAP', name: 'Industry Map',              domain: 'markets',      requiresSecurity: false, component: lazy(() => import('./markets').then(m => ({ default: m.IMAP }))) },

  // FX & Crypto (3)
  FXIP: { code: 'FXIP', name: 'FX Info Page',              domain: 'fx-crypto',    requiresSecurity: false, component: lazy(() => import('./fx-crypto').then(m => ({ default: m.FXIP }))) },
  FXC:  { code: 'FXC',  name: 'FX Cross Rates',            domain: 'fx-crypto',    requiresSecurity: false, component: lazy(() => import('./fx-crypto').then(m => ({ default: m.FXC }))) },
  FXFM: { code: 'FXFM', name: 'FX Forward Monitor',        domain: 'fx-crypto',    requiresSecurity: false, component: lazy(() => import('./fx-crypto').then(m => ({ default: m.FXFM }))) },

  // News (5)
  TOP:  { code: 'TOP',  name: 'Top News',                  domain: 'news',         requiresSecurity: false, component: lazy(() => import('./news').then(m => ({ default: m.TOP }))) },
  N:    { code: 'N',    name: 'News Search',                domain: 'news',         requiresSecurity: false, component: lazy(() => import('./news').then(m => ({ default: m.N }))) },
  CN:   { code: 'CN',   name: 'Company News',               domain: 'news',         requiresSecurity: true,  component: lazy(() => import('./news').then(m => ({ default: m.CN }))) },
  NI:   { code: 'NI',   name: 'News by Topic',              domain: 'news',         requiresSecurity: false, component: lazy(() => import('./news').then(m => ({ default: m.NI }))) },
  NWSA: { code: 'NWSA', name: 'News Sentiment',             domain: 'news',         requiresSecurity: false, component: lazy(() => import('./news').then(m => ({ default: m.NWSA }))) },

  // Portfolio & Trading (5)
  PORT: { code: 'PORT', name: 'Portfolio Analytics',        domain: 'portfolio',    requiresSecurity: false, component: lazy(() => import('./portfolio').then(m => ({ default: m.PORT }))) },
  PRTU: { code: 'PRTU', name: 'Portfolio Manager',          domain: 'portfolio',    requiresSecurity: false, component: lazy(() => import('./portfolio').then(m => ({ default: m.PRTU }))) },
  MARS: { code: 'MARS', name: 'Risk Analytics',             domain: 'portfolio',    requiresSecurity: false, component: lazy(() => import('./portfolio').then(m => ({ default: m.MARS }))) },
  EMSX: { code: 'EMSX', name: 'Order Entry',                domain: 'portfolio',    requiresSecurity: true,  component: lazy(() => import('./portfolio').then(m => ({ default: m.EMSX }))) },
  BTST: { code: 'BTST', name: 'Backtester',                 domain: 'portfolio',    requiresSecurity: false, component: lazy(() => import('./portfolio').then(m => ({ default: m.BTST }))) },

  // Screening (3)
  EQS:  { code: 'EQS',  name: 'Equity Screener',           domain: 'screening',    requiresSecurity: false, component: lazy(() => import('./screening').then(m => ({ default: m.EQS }))) },
  SRCH: { code: 'SRCH', name: 'Bond Screener',              domain: 'screening',    requiresSecurity: false, component: lazy(() => import('./screening').then(m => ({ default: m.SRCH }))) },
  SECF: { code: 'SECF', name: 'Security Finder',            domain: 'screening',    requiresSecurity: false, component: lazy(() => import('./screening').then(m => ({ default: m.SECF }))) },

  // Corporate Events (3)
  MA:   { code: 'MA',   name: 'M&A',                       domain: 'corporate',    requiresSecurity: false, component: lazy(() => import('./corporate').then(m => ({ default: m.MA }))) },
  IPO:  { code: 'IPO',  name: 'IPO Calendar',               domain: 'corporate',    requiresSecurity: false, component: lazy(() => import('./corporate').then(m => ({ default: m.IPO }))) },
  FLOW: { code: 'FLOW', name: 'Fund Flows',                 domain: 'corporate',    requiresSecurity: false, component: lazy(() => import('./corporate').then(m => ({ default: m.FLOW }))) },

  // Messaging (1)
  MSG:  { code: 'MSG',  name: 'Messaging',                  domain: 'messaging',    requiresSecurity: false, component: lazy(() => import('./messaging').then(m => ({ default: m.MSG }))) },

  // Launchpad (1)
  BLP:  { code: 'BLP',  name: 'Launchpad',                  domain: 'launchpad',    requiresSecurity: false, component: lazy(() => import('./launchpad').then(m => ({ default: m.BLP }))) },

  // Alerts (1)
  ALRT: { code: 'ALRT', name: 'Alerts',                     domain: 'alerts',       requiresSecurity: false, component: lazy(() => import('./alerts').then(m => ({ default: m.ALRT }))) },
};
