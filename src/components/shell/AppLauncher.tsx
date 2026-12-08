import React from 'react';
import { Columns2, FileText, Moon, Search, Sun } from 'lucide-react';
import { APP_REGISTRY, getProfileLabel } from '../../kernel/defaults';
import { useVelo } from '../../kernel/VeloContext';
import { AppIcon } from './AppIcon';

export const AppLauncher: React.FC = () => {
  const {
    settings,
    updateSettings,
    updateTweak,
    launcherOpen,
    setLauncherOpen,
    setSearchOpen,
    openApp,
    vfsNodes,
    notify,
  } = useVelo();

  if (!launcherOpen) return null;

  const tb = settings.tweaks.taskbarStyler;
  const ls = settings.tweaks.launcherStyler;
  const compact = ls.enabled && ls.compactDensity;
  const listMode = ls.enabled && ls.layout === 'list';
  const widthPx = ls.enabled ? ls.width : 340;

  const recentFiles = vfsNodes
    .filter((n) => n.type === 'file')
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, 4);

  const anchorClass = (() => {
    if (tb.shellLayout === 'top-bar-dock') {
      return 'bottom-16 left-1/2 -translate-x-1/2';
    }
    switch (tb.position) {
      case 'top':
        return 'top-14 left-3';
      case 'left':
        return 'top-3 left-16';
      case 'right':
        return 'top-3 right-16';
      case 'bottom':
      default:
        return 'bottom-14 left-3';
    }
  })();

  return (
    <>
      <div
        onClick={() => setLauncherOpen(false)}
        className="velo-fade-in fixed inset-0 z-[9992]"
      />
      <div
        className={`velo-launcher-in fixed ${anchorClass} z-[9996] max-w-[calc(100vw-24px)] rounded border border-slate-300 dark:border-[#2C323E] text-slate-900 dark:text-slate-100 overflow-hidden`}
        style={{
          width: `${widthPx}px`,
          backgroundColor: settings.windowColor,
          borderRadius: `${settings.tweaks.windowChrome.cornerRadius}px`,
          boxShadow:
            settings.tweaks.windowChrome.shadowLevel !== 'none'
              ? '0 16px 40px rgba(0,0,0,0.32)'
              : undefined,
        }}
      >
        <div
          className="p-3 border-b border-slate-200 dark:border-[#2C323E] flex items-center justify-between gap-2"
          style={{ backgroundColor: settings.chromeColor }}
        >
          <div>
            <div className="font-display text-sm font-semibold">VELO Launcher</div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              {getProfileLabel(settings.performanceProfile)} Mode
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setLauncherOpen(false);
              setSearchOpen(true);
            }}
            className="h-7 px-2.5 rounded border border-slate-300 dark:border-[#2C323E] hover:bg-black/5 dark:hover:bg-white/10 text-xs flex items-center gap-1.5 whitespace-nowrap"
          >
            <Search className="w-3.5 h-3.5" />
            <span>Ctrl+K</span>
          </button>
        </div>

        <div className={compact ? 'p-2.5' : 'p-3.5'}>
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-2">
            Applications
          </div>
          <div className={listMode ? 'flex flex-col gap-1' : 'grid grid-cols-2 gap-1.5'}>
            {APP_REGISTRY.map((app) => (
              <button
                key={app.id}
                type="button"
                onClick={() => openApp(app.id)}
                className={`flex items-center gap-2.5 rounded border border-transparent hover:border-slate-300/60 dark:hover:border-[#2C323E] hover:bg-black/5 dark:hover:bg-white/5 text-left ${
                  compact ? 'p-2' : 'p-2.5'
                }`}
              >
                <div
                  className="w-7 h-7 rounded flex items-center justify-center shrink-0 text-white"
                  style={{ backgroundColor: settings.accentColor }}
                >
                  <AppIcon appId={app.id} className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-medium truncate">{app.shortName}</div>
                  {(!ls.enabled || ls.showShortcuts) && (
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono-velo">{app.shortcut}</div>
                  )}
                </div>
              </button>
            ))}
          </div>
        </div>

        {(!ls.enabled || ls.showRecentFiles) && recentFiles.length > 0 && (
          <div className="px-3 pb-3 pt-2 border-t border-slate-200 dark:border-[#2C323E]">
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1.5">
              Recent Offline Files
            </div>
            <div className="flex flex-col gap-0.5">
              {recentFiles.map((file) => (
                <button
                  key={file.id}
                  type="button"
                  onClick={() => openApp('files', { fileId: file.id })}
                  className="flex items-center justify-between gap-2 px-2 py-1.5 rounded hover:bg-black/5 dark:hover:bg-white/5 text-left text-xs"
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <FileText className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="truncate">{file.name}</span>
                  </span>
                  <span className="text-[11px] text-slate-400 font-mono-velo shrink-0">
                    {file.sizeBytes} B
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        <div
          className="px-3 py-2 border-t border-slate-200 dark:border-[#2C323E] flex items-center justify-between gap-2"
          style={{ backgroundColor: settings.chromeColor }}
        >
          <button
            type="button"
            onClick={() =>
              updateSettings({
                theme: settings.theme === 'dark' ? 'light' : 'dark',
                desktopColor: settings.theme === 'dark' ? '#EEF2F6' : '#111317',
                windowColor: settings.theme === 'dark' ? '#FFFFFF' : '#181B20',
                chromeColor: settings.theme === 'dark' ? '#F1F5F9' : '#20242C',
                taskbarColor: settings.theme === 'dark' ? '#F8FAFC' : '#16191E',
              })
            }
            className="h-7 px-2.5 rounded hover:bg-black/10 dark:hover:bg-white/10 text-xs flex items-center gap-1.5 whitespace-nowrap"
          >
            {settings.theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            <span>{settings.theme === 'dark' ? 'Light Theme' : 'Dark Theme'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              const next = !settings.tweaks.autoTile.enabled;
              updateTweak('autoTile', { enabled: next });
              notify(next ? 'Auto-Tile Mode ON' : 'Floating Window Mode');
              setLauncherOpen(false);
            }}
            className="h-7 px-2.5 rounded hover:bg-black/10 dark:hover:bg-white/10 text-xs flex items-center gap-1.5 whitespace-nowrap"
          >
            <Columns2 className="w-3.5 h-3.5" />
            <span>{settings.tweaks.autoTile.enabled ? 'Disable Tile' : 'Auto-Tile'}</span>
          </button>
        </div>
      </div>
    </>
  );
};
