/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { VeloProvider, useVelo } from './kernel/VeloContext';
import { DesktopCanvas } from './components/shell/DesktopCanvas';
import { WindowFrame } from './components/shell/WindowFrame';
import { TopMenuBar } from './components/shell/TopMenuBar';
import { Taskbar } from './components/shell/Taskbar';
import { AppLauncher } from './components/shell/AppLauncher';
import { QuickSearchPalette } from './components/shell/QuickSearchPalette';
import { FilesEditorApp } from './components/apps/FilesEditorApp';
import { TerminalApp } from './components/apps/TerminalApp';
import { NotesApp } from './components/apps/NotesApp';
import { SettingsTweaksApp } from './components/apps/SettingsTweaksApp';
import { GuideApp } from './components/apps/GuideApp';

const AppRouter = React.memo(({ appId, launchArgs }: { appId: string; launchArgs?: Record<string, string> }) => {
  switch (appId) {
    case 'files':
      return <FilesEditorApp launchArgs={launchArgs} />;
    case 'terminal':
      return <TerminalApp />;
    case 'notes':
      return <NotesApp launchArgs={launchArgs} />;
    case 'settings':
      return <SettingsTweaksApp launchArgs={launchArgs} />;
    case 'guide':
      return <GuideApp />;
    default:
      return null;
  }
});

const VeloShell: React.FC = () => {
  const { windows, settings, toast } = useVelo();
  const dimmerOpacity = Math.max(0, Math.min(0.65, (100 - settings.brightness) / 100));

  return (
    <div className="relative w-screen h-screen overflow-hidden">
      {settings.customCss.trim() && <style>{settings.customCss}</style>}

      <DesktopCanvas />

      {windows.map((win) => (
        <WindowFrame key={win.id} win={win}>
          <AppRouter appId={win.appId} launchArgs={win.launchArgs} />
        </WindowFrame>
      ))}

      <AppLauncher />
      <QuickSearchPalette />
      <TopMenuBar />
      <Taskbar />

      {toast && (
        <div
          className={`velo-toast-in fixed right-4 z-[9999] px-3 py-1.5 rounded border border-slate-300 dark:border-[#2C323E] text-slate-900 dark:text-slate-100 text-xs font-medium pointer-events-none shadow-md ${
            settings.tweaks.taskbarStyler.shellLayout === 'top-bar-dock' ? 'top-9' : 'top-4'
          }`}
          style={{ backgroundColor: settings.windowColor }}
        >
          {toast}
        </div>
      )}

      {dimmerOpacity > 0 && (
        <div
          className="fixed inset-0 z-[10001] pointer-events-none bg-black"
          style={{ opacity: dimmerOpacity }}
        />
      )}
    </div>
  );
};

export default function App() {
  return (
    <VeloProvider>
      <VeloShell />
    </VeloProvider>
  );
}
