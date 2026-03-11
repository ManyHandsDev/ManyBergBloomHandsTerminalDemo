import type { CommandParseResult, YellowKey } from './types';

const YELLOW_KEY_MAP = new Map<string, YellowKey>([
  ['EQUITY', 'Equity'], ['CORP', 'Corp'], ['GOVT', 'Govt'], ['MTGE', 'Mtge'],
  ['MUNI', 'Muni'], ['PFD', 'Pfd'], ['CMDTY', 'Cmdty'], ['INDEX', 'Index'],
  ['CRNCY', 'Crncy'], ['COMDTY', 'Comdty'],
]);

// Function codes that don't require a security context
const STANDALONE_FUNCTIONS = new Set([
  'TOP', 'N', 'NI', 'NWSA', 'ECO', 'ECST', 'ECOD', 'WIRP', 'FEDS',
  'MMON', 'MOV', 'MOST', 'WEI', 'GLCO', 'MMAP', 'IMAP',
  'FXIP', 'FXC', 'FXFM', 'GC', 'IYC',
  'PORT', 'PRTU', 'MARS', 'BTST', 'EQS', 'SRCH', 'SECF',
  'IPO', 'FLOW', 'MSG', 'BLP', 'ALRT',
]);

// All known function codes
const FUNCTION_CODES = new Set([
  ...STANDALONE_FUNCTIONS,
  'Q', 'QR', 'DES', 'FA', 'IS', 'BS', 'CF', 'GP', 'HP', 'COMP',
  'ANR', 'ERN', 'DVD', 'HDS', 'MGMT', 'RV', 'SI', 'ESG', 'SPLC', 'MEMB',
  'OMON', 'OSA', 'OV', 'GV', 'SKEW',
  'YAS', 'CN', 'EMSX', 'MA',
]);

/**
 * Parse Bloomberg-style command input.
 * Formats:
 *   "AAPL US Equity GP"  → ticker=AAPL, yellowKey=Equity, func=GP
 *   "AAPL GP"            → ticker=AAPL, yellowKey=Equity (default), func=GP
 *   "TOP"                → ticker=null, func=TOP (standalone, no security needed)
 *   "MA"                 → ticker=MA (Mastercard), func=null (ambiguous codes prefer ticker)
 *   "AAPL"               → ticker=AAPL, func=null (shows default: DES)
 */
export function parseCommand(input: string): CommandParseResult {
  const raw = input.trim();
  const tokens = raw.split(/\s+/).filter(Boolean);

  if (tokens.length === 0) {
    return { ticker: null, yellowKey: 'Equity', functionCode: null, raw };
  }

  let ticker: string | null = null;
  let yellowKey: YellowKey = 'Equity';
  let functionCode: string | null = null;
  let explicitYellowKey = false;

  // Check if any token is a yellow key (case-insensitive)
  const yellowKeyIdx = tokens.findIndex((t) => YELLOW_KEY_MAP.has(t.toUpperCase()));
  if (yellowKeyIdx !== -1) {
    yellowKey = YELLOW_KEY_MAP.get(tokens[yellowKeyIdx].toUpperCase())!;
    explicitYellowKey = true;
    tokens.splice(yellowKeyIdx, 1);
  }

  // Also handle "US" before "Equity" pattern: "AAPL US Equity GP"
  const usIdx = tokens.findIndex((t) => t.toUpperCase() === 'US');
  if (usIdx !== -1) {
    tokens.splice(usIdx, 1);
  }

  // Now tokens are just [ticker?, functionCode?]
  const upper = tokens.map((t) => t.toUpperCase());

  if (tokens.length === 0) {
    return { ticker: null, yellowKey, functionCode: null, raw };
  }

  if (tokens.length === 1) {
    const single = upper[0];
    // Standalone single-token: only trigger as function code if it's a
    // standalone function (doesn't require a security). This avoids
    // ambiguity with tickers like 'MA' (Mastercard), 'Q', etc.
    // If a yellow key was explicitly given (e.g., "MA Equity"),
    // always treat as a ticker.
    if (!explicitYellowKey && STANDALONE_FUNCTIONS.has(single)) {
      functionCode = single;
    } else {
      ticker = single;
    }
  } else {
    // Two or more tokens: first is ticker, last is function code
    const last = upper[upper.length - 1];
    if (FUNCTION_CODES.has(last)) {
      functionCode = last;
      ticker = upper.slice(0, -1).join(' ');
    } else {
      ticker = upper.join(' ');
    }
  }

  return { ticker, yellowKey, functionCode, raw };
}
