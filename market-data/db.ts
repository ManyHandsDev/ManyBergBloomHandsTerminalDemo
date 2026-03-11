import Database from 'better-sqlite3';
import { v4 as uuidv4 } from 'uuid';
import type {
  Watchlist,
  Portfolio,
  Position,
  AlertRule,
  TriggeredAlert,
  Conversation,
  ChatMessage,
  WidgetLayoutItem,
} from '@/shared/types';

const DATABASE_PATH = process.env.DATABASE_PATH || './data/bloomberg.db';

let db: Database.Database | null = null;

const SCHEMA = `
CREATE TABLE IF NOT EXISTS cache (
  key TEXT PRIMARY KEY,
  data TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_cache_expires ON cache(expires_at);

CREATE TABLE IF NOT EXISTS watchlists (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  tickers TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS portfolios (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  positions TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS alert_rules (
  id TEXT PRIMARY KEY,
  ticker TEXT NOT NULL,
  condition TEXT NOT NULL,
  threshold REAL NOT NULL,
  enabled INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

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

CREATE TABLE IF NOT EXISTS conversations (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS messages (
  id TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL REFERENCES conversations(id),
  content TEXT NOT NULL,
  sender TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_messages_conversation ON messages(conversation_id, created_at);

CREATE TABLE IF NOT EXISTS launchpad_layout (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  layout TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS preferences (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
`;

export function initDatabase(): Database.Database {
  if (db) return db;
  db = new Database(DATABASE_PATH);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.exec(SCHEMA);
  return db;
}

export function getDb(): Database.Database {
  if (!db) return initDatabase();
  return db;
}

// ---------- Cache ----------

export function getCachedResponse(key: string): { data: string; expires_at: number } | undefined {
  const row = getDb().prepare('SELECT data, expires_at FROM cache WHERE key = ? AND expires_at > ?').get(key, Date.now()) as { data: string; expires_at: number } | undefined;
  return row;
}

export function setCachedResponse(key: string, data: string, ttlMs: number): void {
  const now = Date.now();
  getDb().prepare(
    'INSERT OR REPLACE INTO cache (key, data, created_at, expires_at) VALUES (?, ?, ?, ?)'
  ).run(key, data, now, now + ttlMs);
}

export function clearExpiredCache(): number {
  const result = getDb().prepare('DELETE FROM cache WHERE expires_at <= ?').run(Date.now());
  return result.changes;
}

// ---------- Watchlists ----------

export function getWatchlists(): Watchlist[] {
  const rows = getDb().prepare('SELECT * FROM watchlists ORDER BY created_at DESC').all() as { id: string; name: string; tickers: string; created_at: string }[];
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    tickers: JSON.parse(r.tickers) as string[],
    createdAt: r.created_at,
  }));
}

export function createWatchlist(name: string, tickers: string[]): Watchlist {
  const id = uuidv4();
  const createdAt = new Date().toISOString();
  getDb().prepare('INSERT INTO watchlists (id, name, tickers, created_at) VALUES (?, ?, ?, ?)').run(id, name, JSON.stringify(tickers), createdAt);
  return { id, name, tickers, createdAt };
}

export function deleteWatchlist(id: string): boolean {
  const result = getDb().prepare('DELETE FROM watchlists WHERE id = ?').run(id);
  return result.changes > 0;
}

export function addTickerToWatchlist(watchlistId: string, ticker: string): void {
  const row = getDb().prepare('SELECT tickers FROM watchlists WHERE id = ?').get(watchlistId) as { tickers: string } | undefined;
  if (!row) return;
  const tickers: string[] = JSON.parse(row.tickers);
  if (!tickers.includes(ticker)) {
    tickers.push(ticker);
    getDb().prepare('UPDATE watchlists SET tickers = ? WHERE id = ?').run(JSON.stringify(tickers), watchlistId);
  }
}

export function removeTickerFromWatchlist(watchlistId: string, ticker: string): void {
  const row = getDb().prepare('SELECT tickers FROM watchlists WHERE id = ?').get(watchlistId) as { tickers: string } | undefined;
  if (!row) return;
  const tickers: string[] = JSON.parse(row.tickers);
  const filtered = tickers.filter((t) => t !== ticker);
  getDb().prepare('UPDATE watchlists SET tickers = ? WHERE id = ?').run(JSON.stringify(filtered), watchlistId);
}

// ---------- Portfolios ----------

export function getPortfolios(): Portfolio[] {
  const rows = getDb().prepare('SELECT * FROM portfolios ORDER BY updated_at DESC').all() as { id: string; name: string; positions: string; created_at: string; updated_at: string }[];
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    positions: JSON.parse(r.positions) as Position[],
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }));
}

export function getPortfolio(id: string): Portfolio | undefined {
  const r = getDb().prepare('SELECT * FROM portfolios WHERE id = ?').get(id) as { id: string; name: string; positions: string; created_at: string; updated_at: string } | undefined;
  if (!r) return undefined;
  return {
    id: r.id,
    name: r.name,
    positions: JSON.parse(r.positions) as Position[],
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

export function createPortfolio(name: string): Portfolio {
  const id = uuidv4();
  const now = new Date().toISOString();
  getDb().prepare('INSERT INTO portfolios (id, name, positions, created_at, updated_at) VALUES (?, ?, ?, ?, ?)').run(id, name, '[]', now, now);
  return { id, name, positions: [], createdAt: now, updatedAt: now };
}

export function updatePortfolio(id: string, updates: { name?: string; positions?: Position[] }): Portfolio | undefined {
  const existing = getPortfolio(id);
  if (!existing) return undefined;
  const now = new Date().toISOString();
  const newName = updates.name ?? existing.name;
  const newPositions = updates.positions ?? existing.positions;
  getDb().prepare('UPDATE portfolios SET name = ?, positions = ?, updated_at = ? WHERE id = ?').run(newName, JSON.stringify(newPositions), now, id);
  return getPortfolio(id)!;
}

export function deletePortfolio(id: string): boolean {
  const result = getDb().prepare('DELETE FROM portfolios WHERE id = ?').run(id);
  return result.changes > 0;
}

// ---------- Alerts ----------

export function getAlertRules(): AlertRule[] {
  const rows = getDb().prepare('SELECT * FROM alert_rules ORDER BY created_at DESC').all() as { id: string; ticker: string; condition: string; threshold: number; enabled: number; created_at: string }[];
  return rows.map((r) => ({
    id: r.id,
    ticker: r.ticker,
    condition: r.condition as AlertRule['condition'],
    threshold: r.threshold,
    enabled: r.enabled === 1,
    createdAt: r.created_at,
  }));
}

export function createAlertRule(rule: Omit<AlertRule, 'id' | 'createdAt'>): AlertRule {
  const id = uuidv4();
  const createdAt = new Date().toISOString();
  getDb().prepare('INSERT INTO alert_rules (id, ticker, condition, threshold, enabled, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(id, rule.ticker, rule.condition, rule.threshold, rule.enabled ? 1 : 0, createdAt);
  return { id, ...rule, createdAt };
}

export function deleteAlertRule(id: string): boolean {
  const result = getDb().prepare('DELETE FROM alert_rules WHERE id = ?').run(id);
  return result.changes > 0;
}

export function getTriggeredAlerts(since: string): TriggeredAlert[] {
  const rows = getDb().prepare('SELECT * FROM triggered_alerts WHERE triggered_at >= ? ORDER BY triggered_at DESC').all(since) as { id: string; rule_id: string; ticker: string; message: string; price: number; triggered_at: string; acknowledged: number }[];
  return rows.map((r) => ({
    id: r.id,
    ruleId: r.rule_id,
    ticker: r.ticker,
    message: r.message,
    price: r.price,
    triggeredAt: r.triggered_at,
    acknowledged: r.acknowledged === 1,
  }));
}

export function insertTriggeredAlert(alert: Omit<TriggeredAlert, 'id'>): void {
  const id = uuidv4();
  getDb().prepare('INSERT INTO triggered_alerts (id, rule_id, ticker, message, price, triggered_at, acknowledged) VALUES (?, ?, ?, ?, ?, ?, ?)').run(id, alert.ruleId, alert.ticker, alert.message, alert.price, alert.triggeredAt, alert.acknowledged ? 1 : 0);
}

// ---------- Chat ----------

export function getConversations(): Conversation[] {
  const rows = getDb().prepare(`
    SELECT c.id, c.name, c.created_at,
      (SELECT content FROM messages m WHERE m.conversation_id = c.id ORDER BY m.created_at DESC LIMIT 1) as last_message,
      (SELECT created_at FROM messages m WHERE m.conversation_id = c.id ORDER BY m.created_at DESC LIMIT 1) as last_message_at
    FROM conversations c
    ORDER BY COALESCE(last_message_at, c.created_at) DESC
  `).all() as { id: string; name: string; created_at: string; last_message: string | null; last_message_at: string | null }[];
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    lastMessage: r.last_message,
    lastMessageAt: r.last_message_at,
    unreadCount: 0,
    createdAt: r.created_at,
  }));
}

export function getMessages(conversationId: string): ChatMessage[] {
  const rows = getDb().prepare('SELECT * FROM messages WHERE conversation_id = ? ORDER BY created_at ASC').all(conversationId) as { id: string; conversation_id: string; content: string; sender: string; created_at: string }[];
  return rows.map((r) => ({
    id: r.id,
    conversationId: r.conversation_id,
    content: r.content,
    sender: r.sender,
    createdAt: r.created_at,
  }));
}

export function insertMessage(conversationId: string, content: string, sender: string): ChatMessage {
  const id = uuidv4();
  const createdAt = new Date().toISOString();
  getDb().prepare('INSERT INTO messages (id, conversation_id, content, sender, created_at) VALUES (?, ?, ?, ?, ?)').run(id, conversationId, content, sender, createdAt);
  return { id, conversationId, content, sender, createdAt };
}

// ---------- Launchpad ----------

export function getLaunchpadLayout(): WidgetLayoutItem[] {
  const row = getDb().prepare('SELECT layout FROM launchpad_layout WHERE id = 1').get() as { layout: string } | undefined;
  if (!row) return [];
  return JSON.parse(row.layout) as WidgetLayoutItem[];
}

export function saveLaunchpadLayout(layout: WidgetLayoutItem[]): void {
  getDb().prepare(
    'INSERT OR REPLACE INTO launchpad_layout (id, layout, updated_at) VALUES (1, ?, datetime(\'now\'))'
  ).run(JSON.stringify(layout));
}

// ---------- User Preferences ----------

export function getPreference(key: string): string | undefined {
  const row = getDb().prepare('SELECT value FROM preferences WHERE key = ?').get(key) as { value: string } | undefined;
  return row?.value;
}

export function setPreference(key: string, value: string): void {
  getDb().prepare('INSERT OR REPLACE INTO preferences (key, value) VALUES (?, ?)').run(key, value);
}
