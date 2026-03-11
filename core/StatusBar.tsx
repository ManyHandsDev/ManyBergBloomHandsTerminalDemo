'use client';

import { useState, useEffect } from 'react';
import { usePanelStore } from './panelStore';
import type { PanelLayout } from './types';

const LAYOUTS: { value: PanelLayout; label: string; title: string }[] = [
  { value: '1x1', label: '⊡', title: '1×1 Single' },
  { value: '2x1', label: '⊞', title: '2×1 Side by Side' },
  { value: '1x2', label: '⊟', title: '1×2 Stacked' },
  { value: '2x2', label: '⊠', title: '2×2 Quad' },
];

export function StatusBar() {
  const [time, setTime] = useState('');
  const { layout, setLayout } = usePanelStore();

  useEffect(() => {
    const update = () => {
      setTime(
        new Date().toLocaleTimeString('en-US', {
          hour12: false,
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          timeZone: 'America/New_York',
        })
      );
    };
    update();
    const interval = setInterval(update, 1000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="flex items-center justify-between h-6 bg-bb-bg border-t border-bb-border px-2 text-2xs">
      <span className="text-bb-muted">Bloomberg Terminal Clone</span>
      <div className="flex items-center gap-1">
        {LAYOUTS.map((l) => (
          <button
            key={l.value}
            onClick={() => setLayout(l.value)}
            className={`px-1 ${layout === l.value ? 'text-bb-amber' : 'text-bb-muted hover:text-bb-amber'}`}
            title={l.title}
          >
            {l.label}
          </button>
        ))}
      </div>
      <span className="text-bb-muted">{time} ET</span>
    </div>
  );
}
