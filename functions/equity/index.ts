// functions/equity/index.ts — Barrel export for all equity function screens
// Real implementations
export { default as Q } from './Q';
export { default as DES } from './DES';

// Placeholder components for screens not yet implemented.
// Each is a minimal functional component that satisfies FunctionScreenProps.
import { createElement, type ComponentType } from 'react';
import type { FunctionScreenProps } from '@/core/types';

function stub(code: string, name: string): ComponentType<FunctionScreenProps> {
  const Comp = ({ ticker }: FunctionScreenProps) =>
    createElement('div', { className: 'flex flex-col h-full bg-bb-bg' },
      // Header
      createElement('div', { className: 'flex items-center justify-between px-2 py-1 border-b border-bb-border shrink-0' },
        createElement('div', { className: 'flex items-center gap-2' },
          createElement('span', { className: 'text-bb-amber text-sm font-mono font-bold' }, code),
          createElement('span', { className: 'text-bb-muted text-xs font-mono' }, name),
        ),
        ticker
          ? createElement('span', { className: 'text-bb-muted text-2xs font-mono' }, ticker)
          : null,
      ),
      // Body
      createElement('div', { className: 'flex-1 flex flex-col items-center justify-center gap-2 p-4' },
        createElement('div', { className: 'text-bb-amber text-sm font-mono font-bold' }, `${code} — ${name}`),
        createElement('div', { className: 'text-bb-muted text-xs font-mono' }, 'This function is not yet available.'),
        createElement('div', { className: 'text-bb-muted-2 text-2xs font-mono mt-1' }, 'Check back in a future release.'),
      ),
    );
  Comp.displayName = code;
  return Comp;
}

export { default as QR } from './QR';
export { default as FA } from './FA';
export { default as IS } from './IS';
export { default as BS } from './BS';
export { default as CF } from './CF';
export { default as GP } from './GP';
export { default as HP } from './HP';
export { default as COMP } from './COMP';
export { default as ANR } from './ANR';
export { default as ERN } from './ERN';
export { default as DVD } from './DVD';
export { default as HDS } from './HDS';
export { default as MGMT } from './MGMT';
export { default as RV } from './RV';
export const SI = stub('SI', 'Short Interest');
export { default as ESG } from './ESG';
export { default as SPLC } from './SPLC';
export const MEMB = stub('MEMB', 'Index Members');
