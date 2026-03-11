'use client';

import { usePanelStore } from './panelStore';
import { Panel } from './Panel';

// Responsive grid classes per layout type
// Small (<768px): single column, scrollable
// Medium (768-1023px): 2 columns for 2x2, otherwise as specified
// Large (1024px+): full grid as specified
const LAYOUT_GRID: Record<string, string> = {
  '1x1': 'grid-cols-1 grid-rows-1',
  '2x1': 'grid-cols-1 md:grid-cols-2 grid-rows-2 md:grid-rows-1',
  '1x2': 'grid-cols-1 grid-rows-2',
  '2x2': 'grid-cols-1 md:grid-cols-2 grid-rows-4 md:grid-rows-2',
};

export function PanelSystem() {
  const { panels, layout, activePanelId, setActivePanel } = usePanelStore();
  const gridClass = LAYOUT_GRID[layout] ?? LAYOUT_GRID['2x2'];

  // For 1x1 layout, only show the maximized/active panel
  const panelIds = layout === '1x1' ? [activePanelId] : Object.keys(panels);

  return (
    <div className={`flex-1 grid ${gridClass} gap-panel-gap overflow-hidden min-h-0`}>
      {panelIds.map((id) => {
        const panel = panels[id];
        if (!panel) return null;
        return (
          <Panel
            key={id}
            config={panel}
            isActive={id === activePanelId}
            onActivate={() => setActivePanel(id)}
          />
        );
      })}
    </div>
  );
}
