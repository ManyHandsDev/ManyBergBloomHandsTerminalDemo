import { createElement, type ComponentType } from 'react';
import type { FunctionScreenProps } from '@/core/types';

function stub(code: string, name: string): ComponentType<FunctionScreenProps> {
  const Comp = ({ ticker }: FunctionScreenProps) =>
    createElement('div', { className: 'flex flex-col h-full bg-bb-bg' },
      createElement('div', { className: 'flex items-center justify-between px-2 py-1 border-b border-bb-border shrink-0' },
        createElement('div', { className: 'flex items-center gap-2' },
          createElement('span', { className: 'text-bb-amber text-sm font-mono font-bold' }, code),
          createElement('span', { className: 'text-bb-muted text-xs font-mono' }, name),
        ),
        ticker
          ? createElement('span', { className: 'text-bb-muted text-2xs font-mono' }, ticker)
          : null,
      ),
      createElement('div', { className: 'flex-1 flex flex-col items-center justify-center gap-2 p-4' },
        createElement('div', { className: 'text-bb-amber text-sm font-mono font-bold' }, `${code} — ${name}`),
        createElement('div', { className: 'text-bb-muted text-xs font-mono' }, 'This function is not yet available.'),
        createElement('div', { className: 'text-bb-muted-2 text-2xs font-mono mt-1' }, 'Check back in a future release.'),
      ),
    );
  Comp.displayName = code;
  return Comp;
}

export { default as ECO } from './ECO';
export { default as ECST } from './ECST';
export { default as ECOD } from './ECOD';
export { default as WIRP } from './WIRP';
export { default as FEDS } from './FEDS';
