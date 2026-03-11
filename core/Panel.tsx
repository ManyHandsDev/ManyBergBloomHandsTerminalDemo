'use client';

import { Component, Suspense, type ErrorInfo, type ReactNode } from 'react';
import type { PanelConfig } from './types';
import { PanelToolbar } from './PanelToolbar';
import { FUNCTION_REGISTRY } from '@/functions/registry';

class PanelErrorBoundary extends Component<
  { children: ReactNode; functionCode: string },
  { error: Error | null }
> {
  state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(`[Panel] ${this.props.functionCode} crashed:`, error, info.componentStack);
  }

  render() {
    if (this.state.error) {
      return (
        <div className="flex flex-col items-center justify-center h-full gap-2 p-4 text-center">
          <span className="text-bb-red text-xs font-mono">
            ERROR: {this.props.functionCode} crashed
          </span>
          <span className="text-bb-muted text-2xs font-mono max-w-full truncate">
            {this.state.error.message}
          </span>
          <button
            className="text-bb-amber text-xs hover:text-bb-white mt-1"
            onClick={() => this.setState({ error: null })}
          >
            RETRY
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

interface PanelProps {
  config: PanelConfig;
  isActive: boolean;
  onActivate: () => void;
}

export function Panel({ config, isActive, onActivate }: PanelProps) {
  const entry = FUNCTION_REGISTRY[config.functionCode];
  const FunctionComponent = entry?.component;

  return (
    <div
      className={`flex flex-col bg-bb-bg-alt overflow-hidden ${
        isActive ? 'border-2 border-bb-amber' : 'border border-bb-border'
      }`}
      onClick={onActivate}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onActivate();
        }
      }}
      tabIndex={0}
      role="region"
      aria-label={`Panel ${config.id}${config.ticker ? ` — ${config.ticker}` : ''} ${config.functionCode}`}
    >
      <PanelToolbar config={config} isActive={isActive} />
      <div className="flex-1 overflow-auto p-1">
        {FunctionComponent ? (
          <PanelErrorBoundary functionCode={config.functionCode}>
            <Suspense
              fallback={
                <div className="flex items-center justify-center h-full text-bb-muted text-xs">
                  Loading...
                </div>
              }
            >
              <FunctionComponent
                panelId={config.id}
                ticker={config.ticker}
                yellowKey={config.yellowKey}
              />
            </Suspense>
          </PanelErrorBoundary>
        ) : (
          <div className="flex items-center justify-center h-full text-bb-muted text-xs">
            {config.ticker ? (
              <span>
                <span className="text-bb-amber">{config.ticker}</span>{' '}
                <span className="text-bb-yellow">&lt;{config.yellowKey}&gt;</span>{' '}
                — Function <span className="text-bb-white">{config.functionCode}</span> not found
              </span>
            ) : (
              <span>Type a ticker and function code in the command bar</span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
