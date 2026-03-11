'use client';

import { useState, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { FunctionScreenProps } from '@/core/types';
import type { AlertRule, TriggeredAlert } from '@/shared/types';
import { queryKeys } from '@/shared/queryKeys';
import { formatNumber, formatDate } from '@/shared/format';
import { createSeededRng } from '@/shared/seededRng';

// ============================================================
// ALRT — Alerts Manager
// Create, manage, and view price alerts.
// ============================================================

type Condition = AlertRule['condition'];

const CONDITION_LABELS: Record<Condition, string> = {
  above: 'Price Above',
  below: 'Price Below',
  pctChangeAbove: '% Change Above',
  pctChangeBelow: '% Change Below',
  volumeAbove: 'Volume Above',
};

const CONDITIONS: Condition[] = ['above', 'below', 'pctChangeAbove', 'pctChangeBelow', 'volumeAbove'];

// ---------------------------------------------------------------------------
// API helpers
// ---------------------------------------------------------------------------

async function fetchAlertRules(): Promise<AlertRule[]> {
  const res = await fetch('/api/alerts');
  if (!res.ok) throw new Error(`Failed to fetch alerts: ${res.status}`);
  const json = await res.json();
  return (json.data ?? json) as AlertRule[];
}

async function createAlertRule(rule: { ticker: string; condition: Condition; threshold: number }): Promise<AlertRule> {
  const res = await fetch('/api/alerts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(rule),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error ?? `Failed to create alert: ${res.status}`);
  }
  const json = await res.json();
  return (json.data ?? json) as AlertRule;
}

async function deleteAlertRule(id: string): Promise<void> {
  const res = await fetch(`/api/alerts?id=${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  if (!res.ok) throw new Error(`Failed to delete alert: ${res.status}`);
}

// ---------------------------------------------------------------------------
// Generate mock triggered alerts (deterministic)
// ---------------------------------------------------------------------------

function generateTriggeredAlerts(rules: AlertRule[]): TriggeredAlert[] {
  const rng = createSeededRng('alrt-triggered-history');
  const triggered: TriggeredAlert[] = [];

  for (const rule of rules) {
    // Each rule has a ~60% chance of having been triggered in the past
    if (rng() < 0.4) continue;

    const count = Math.floor(rng() * 3) + 1;
    for (let i = 0; i < count; i++) {
      const daysAgo = Math.floor(rng() * 14) + 1;
      const date = new Date();
      date.setDate(date.getDate() - daysAgo);
      date.setHours(Math.floor(rng() * 8) + 9, Math.floor(rng() * 60));

      const priceVariation = rule.threshold * (0.98 + rng() * 0.04);
      triggered.push({
        id: `trig-${rule.id}-${i}`,
        ruleId: rule.id,
        ticker: rule.ticker,
        message: `${rule.ticker} ${CONDITION_LABELS[rule.condition]} ${formatNumber(rule.threshold)} — triggered at ${formatNumber(priceVariation)}`,
        price: priceVariation,
        triggeredAt: date.toISOString(),
        acknowledged: rng() > 0.3,
      });
    }
  }

  triggered.sort((a, b) => new Date(b.triggeredAt).getTime() - new Date(a.triggeredAt).getTime());
  return triggered;
}

// ---------------------------------------------------------------------------
// Threshold formatting
// ---------------------------------------------------------------------------

function formatThreshold(condition: Condition, threshold: number): string {
  if (condition === 'pctChangeAbove' || condition === 'pctChangeBelow') {
    return `${threshold.toFixed(2)}%`;
  }
  if (condition === 'volumeAbove') {
    if (threshold >= 1_000_000) return `${(threshold / 1_000_000).toFixed(1)}M`;
    if (threshold >= 1_000) return `${(threshold / 1_000).toFixed(1)}K`;
    return String(threshold);
  }
  return formatNumber(threshold);
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function AlertsScreen({ panelId }: FunctionScreenProps) {
  const queryClient = useQueryClient();

  // Form state
  const [ticker, setTicker] = useState('');
  const [condition, setCondition] = useState<Condition>('above');
  const [threshold, setThreshold] = useState('');
  const [formError, setFormError] = useState('');

  // Active tab
  const [tab, setTab] = useState<'active' | 'triggered'>('active');

  // Fetch alert rules
  const { data: rules = [], isLoading, isError, error } = useQuery<AlertRule[]>({
    queryKey: queryKeys.alertRules(),
    queryFn: fetchAlertRules,
    staleTime: Infinity,
  });

  // Create mutation
  const createMutation = useMutation({
    mutationFn: createAlertRule,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.alertRules() });
      setTicker('');
      setThreshold('');
      setFormError('');
    },
    onError: (err: Error) => {
      setFormError(err.message);
    },
  });

  // Delete mutation
  const deleteMutation = useMutation({
    mutationFn: deleteAlertRule,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.alertRules() });
    },
  });

  // Generate triggered alerts from rules
  const triggeredAlerts = generateTriggeredAlerts(rules);

  // Submit handler
  const handleSubmit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      const trimmedTicker = ticker.trim().toUpperCase();
      if (!trimmedTicker) {
        setFormError('Ticker is required');
        return;
      }
      const parsedThreshold = parseFloat(threshold);
      if (isNaN(parsedThreshold) || parsedThreshold <= 0) {
        setFormError('Threshold must be a positive number');
        return;
      }
      setFormError('');
      createMutation.mutate({ ticker: trimmedTicker, condition, threshold: parsedThreshold });
    },
    [ticker, condition, threshold, createMutation]
  );

  return (
    <div className="flex flex-col h-full bg-bb-bg overflow-hidden" data-panel={panelId}>
      {/* Header */}
      <div className="flex items-center gap-2 px-2 py-1 border-b border-bb-border bg-bb-bg-alt shrink-0">
        <span className="text-bb-amber font-bold text-sm font-mono">ALRT</span>
        <span className="text-bb-muted text-xs font-mono">Alerts Manager</span>
        <span className="text-bb-muted text-2xs font-mono ml-auto">
          {rules.length} rule{rules.length !== 1 ? 's' : ''}
        </span>
      </div>

      {/* Create Alert Form */}
      <form
        onSubmit={handleSubmit}
        className="shrink-0 border-b border-bb-border bg-bb-bg-alt px-2 py-2"
      >
        <div className="text-2xs text-bb-amber font-bold uppercase tracking-wider mb-1.5">
          New Alert
        </div>
        <div className="flex items-end gap-1.5">
          {/* Ticker */}
          <div className="flex flex-col gap-0.5">
            <label className="text-2xs text-bb-muted">Ticker</label>
            <input
              type="text"
              value={ticker}
              onChange={(e) => setTicker(e.target.value)}
              placeholder="AAPL"
              className="w-20 bg-bb-bg border border-bb-border text-bb-white text-xs font-mono px-1.5 py-1
                         focus:border-bb-amber focus:outline-none placeholder:text-bb-muted-2"
            />
          </div>

          {/* Condition */}
          <div className="flex flex-col gap-0.5">
            <label className="text-2xs text-bb-muted">Condition</label>
            <select
              value={condition}
              onChange={(e) => setCondition(e.target.value as Condition)}
              className="bg-bb-bg border border-bb-border text-bb-white text-xs font-mono px-1 py-1
                         focus:border-bb-amber focus:outline-none"
            >
              {CONDITIONS.map((c) => (
                <option key={c} value={c}>{CONDITION_LABELS[c]}</option>
              ))}
            </select>
          </div>

          {/* Threshold */}
          <div className="flex flex-col gap-0.5">
            <label className="text-2xs text-bb-muted">Threshold</label>
            <input
              type="number"
              value={threshold}
              onChange={(e) => setThreshold(e.target.value)}
              placeholder="0.00"
              step="any"
              className="w-24 bg-bb-bg border border-bb-border text-bb-white text-xs font-mono px-1.5 py-1
                         focus:border-bb-amber focus:outline-none placeholder:text-bb-muted-2"
            />
          </div>

          {/* Submit */}
          <button
            type="submit"
            disabled={createMutation.isPending}
            className="px-3 py-1 bg-bb-amber/20 border border-bb-amber text-bb-amber text-xs font-mono
                       hover:bg-bb-amber/30 transition-colors disabled:opacity-50"
          >
            {createMutation.isPending ? 'Adding...' : 'Add'}
          </button>
        </div>

        {formError && (
          <div className="text-bb-red text-2xs mt-1">{formError}</div>
        )}
      </form>

      {/* Tab bar */}
      <div className="flex border-b border-bb-border bg-bb-bg-alt shrink-0">
        <button
          onClick={() => setTab('active')}
          className={`px-3 py-1.5 text-2xs font-mono border-b-2 transition-colors ${
            tab === 'active'
              ? 'text-bb-amber border-bb-amber bg-bb-bg-row'
              : 'text-bb-muted border-transparent hover:text-bb-white hover:bg-bb-bg-hover'
          }`}
        >
          Active Rules ({rules.filter((r) => r.enabled).length})
        </button>
        <button
          onClick={() => setTab('triggered')}
          className={`px-3 py-1.5 text-2xs font-mono border-b-2 transition-colors ${
            tab === 'triggered'
              ? 'text-bb-amber border-bb-amber bg-bb-bg-row'
              : 'text-bb-muted border-transparent hover:text-bb-white hover:bg-bb-bg-hover'
          }`}
        >
          Triggered ({triggeredAlerts.length})
        </button>
      </div>

      {/* Content area */}
      <div className="flex-1 overflow-y-auto min-h-0">
        {isLoading && (
          <div className="flex items-center justify-center h-full">
            <span className="text-bb-amber animate-pulse text-xs">Loading alerts...</span>
          </div>
        )}

        {isError && (
          <div className="flex items-center justify-center h-full">
            <span className="text-bb-red text-xs">
              {error instanceof Error ? error.message : 'Failed to load alerts'}
            </span>
          </div>
        )}

        {!isLoading && !isError && tab === 'active' && (
          <ActiveRulesTable
            rules={rules}
            onDelete={(id) => deleteMutation.mutate(id)}
            deletingId={deleteMutation.isPending ? (deleteMutation.variables as string) : null}
          />
        )}

        {!isLoading && !isError && tab === 'triggered' && (
          <TriggeredAlertsTable alerts={triggeredAlerts} />
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Active Rules Table
// ---------------------------------------------------------------------------

function ActiveRulesTable({
  rules,
  onDelete,
  deletingId,
}: {
  rules: AlertRule[];
  onDelete: (id: string) => void;
  deletingId: string | null;
}) {
  const [confirmId, setConfirmId] = useState<string | null>(null);

  if (rules.length === 0) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center">
          <div className="text-bb-muted text-xs">No alert rules configured.</div>
          <div className="text-bb-muted-2 text-2xs mt-1">Use the form above to create one.</div>
        </div>
      </div>
    );
  }

  return (
    <table className="w-full border-collapse">
      <thead className="sticky top-0 z-10">
        <tr className="bg-bb-bg-alt border-b border-bb-border">
          <th className="px-2 py-1 text-left text-2xs text-bb-amber font-semibold uppercase">Ticker</th>
          <th className="px-2 py-1 text-left text-2xs text-bb-amber font-semibold uppercase">Condition</th>
          <th className="px-2 py-1 text-right text-2xs text-bb-amber font-semibold uppercase">Threshold</th>
          <th className="px-2 py-1 text-center text-2xs text-bb-amber font-semibold uppercase">Status</th>
          <th className="px-2 py-1 text-right text-2xs text-bb-amber font-semibold uppercase">Created</th>
          <th className="px-2 py-1 text-center text-2xs text-bb-amber font-semibold uppercase w-16">Action</th>
        </tr>
      </thead>
      <tbody>
        {rules.map((rule) => (
          <tr
            key={rule.id}
            className="border-b border-bb-border/30 hover:bg-bb-bg-hover transition-colors"
          >
            <td className="px-2 py-1.5 text-xs text-bb-white font-mono font-bold">
              {rule.ticker}
            </td>
            <td className="px-2 py-1.5 text-xs text-bb-muted font-mono">
              {CONDITION_LABELS[rule.condition]}
            </td>
            <td className="px-2 py-1.5 text-xs text-bb-white font-mono text-right">
              {formatThreshold(rule.condition, rule.threshold)}
            </td>
            <td className="px-2 py-1.5 text-center">
              <span
                className={`inline-block px-1.5 py-0.5 text-2xs font-mono rounded ${
                  rule.enabled
                    ? 'bg-bb-green/20 text-bb-green'
                    : 'bg-bb-muted-2/20 text-bb-muted'
                }`}
              >
                {rule.enabled ? 'ON' : 'OFF'}
              </span>
            </td>
            <td className="px-2 py-1.5 text-2xs text-bb-muted font-mono text-right">
              {formatDate(rule.createdAt, 'short')}
            </td>
            <td className="px-2 py-1.5 text-center">
              {confirmId === rule.id ? (
                <span className="inline-flex gap-1">
                  <button
                    onClick={() => { onDelete(rule.id); setConfirmId(null); }}
                    disabled={deletingId === rule.id}
                    className="text-bb-red text-2xs font-mono font-bold hover:text-bb-red/80 transition-colors disabled:opacity-50"
                  >
                    {deletingId === rule.id ? '...' : 'YES'}
                  </button>
                  <button
                    onClick={() => setConfirmId(null)}
                    className="text-bb-muted text-2xs font-mono hover:text-bb-white transition-colors"
                  >
                    NO
                  </button>
                </span>
              ) : (
                <button
                  onClick={() => setConfirmId(rule.id)}
                  disabled={deletingId === rule.id}
                  className="text-bb-red text-2xs font-mono hover:text-bb-red/80 transition-colors disabled:opacity-50"
                >
                  {deletingId === rule.id ? '...' : 'DEL'}
                </button>
              )}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

// ---------------------------------------------------------------------------
// Triggered Alerts Table
// ---------------------------------------------------------------------------

function TriggeredAlertsTable({ alerts }: { alerts: TriggeredAlert[] }) {
  if (alerts.length === 0) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-bb-muted text-xs">No triggered alerts yet.</div>
      </div>
    );
  }

  return (
    <table className="w-full border-collapse">
      <thead className="sticky top-0 z-10">
        <tr className="bg-bb-bg-alt border-b border-bb-border">
          <th className="px-2 py-1 text-left text-2xs text-bb-amber font-semibold uppercase">Ticker</th>
          <th className="px-2 py-1 text-left text-2xs text-bb-amber font-semibold uppercase">Message</th>
          <th className="px-2 py-1 text-right text-2xs text-bb-amber font-semibold uppercase">Price</th>
          <th className="px-2 py-1 text-right text-2xs text-bb-amber font-semibold uppercase">Triggered</th>
          <th className="px-2 py-1 text-center text-2xs text-bb-amber font-semibold uppercase">Ack</th>
        </tr>
      </thead>
      <tbody>
        {alerts.map((alert) => (
          <tr
            key={alert.id}
            className={`border-b border-bb-border/30 hover:bg-bb-bg-hover transition-colors ${
              !alert.acknowledged ? 'bg-bb-amber/5' : ''
            }`}
          >
            <td className="px-2 py-1.5 text-xs text-bb-white font-mono font-bold">
              {alert.ticker}
            </td>
            <td className="px-2 py-1.5 text-2xs text-bb-muted font-mono truncate max-w-[300px]">
              {alert.message}
            </td>
            <td className="px-2 py-1.5 text-xs text-bb-white font-mono text-right">
              {formatNumber(alert.price)}
            </td>
            <td className="px-2 py-1.5 text-2xs text-bb-muted font-mono text-right">
              {formatDate(alert.triggeredAt, 'short')}
            </td>
            <td className="px-2 py-1.5 text-center">
              {alert.acknowledged ? (
                <span className="text-bb-green text-2xs">&#10003;</span>
              ) : (
                <span className="text-bb-amber text-2xs font-bold">NEW</span>
              )}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
