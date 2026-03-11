'use client';

import { CommandBar } from './CommandBar';
import { PanelSystem } from './PanelSystem';
import { StatusBar } from './StatusBar';

export function Workspace() {
  return (
    <div className="flex flex-col h-screen w-screen overflow-hidden bg-bb-bg">
      <CommandBar />
      <PanelSystem />
      <StatusBar />
    </div>
  );
}
