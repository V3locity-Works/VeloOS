import React, { useEffect, useState } from 'react';
import { Battery, Download, Search, SunMedium, Volume2, WifiOff } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../../kernel/pwa';
import { useVelo } from '../../kernel/VeloContext';

type MenuId = 'file' | 'view' | 'window' | 'tweaks' | 'help' | null;

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return `rgba(22, 25, 30, ${alpha})`;
  return `rgba(${(num >> 16) & 255}, ${(num >> 8) & 255}, ${num & 255}, ${alpha})`;
}

export const TopMenuBar: React.FC = () => {
  const {
    settings,
    updateSettings,
    updateTweak,
    openApp,
    windows,
    tileAllWindows,
    cascadeWindows,
    minimizeAllWindows,
    exportWorkspaceJson,
    setLauncherOpen,
    setSearchOpen,
    notify,
  } = useVelo();

  const isOnline = useOnlineStatus();
  const { isInstallable, isInstalled, install } = usePWAInstall();
  const [openMenu, setOpenMenu] = useState<MenuId>(null);
  const [zenHover, setZenHover] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const [batteryPct, setBatteryPct] = useState<number | null>(null);
  const [trayFps, setTrayFps] = useState<number | null>(null);

  const tb = settings.tweaks.taskbarStyler;
  const clk = settings.tweaks.clockMetrics;
  const tc = settings.tweaks.translucentChrome;
  const scrollVol = settings.tweaks.taskbarScrollVolume;

  const isVisibleLayout = tb.enabled && tb.shellLayout === 'top-bar-dock';

  useEffect(() => {
    if (!isVisibleLayout) return;
    const interval = clk.showSeconds ? 1000 : 15000;
    const timer = window.setInterval(() => setNow(new Date()), interval);
    return () => window.clearInterval(timer);
  }, [clk.showSeconds, isVisibleLayout]);

  useEffect(() => {
    if (!isVisibleLayout || !clk.enabled || !clk.inlineFps) {
      setTrayFps(null);
      return;
    }
    let raf = 0;
    let frames = 0;
    let last = performance.now();
    const tick = (t: number) => {
      frames++;
      if (t - last >= 1000) {
        setTrayFps(Math.round((frames * 1000) / (t - last)));
        frames = 0;
        last = t;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [clk.enabled, clk.inlineFps, isVisibleLayout]);

  useEffect(() => {
    let mounted = true;
    const nav = navigator as unknown as {
      getBattery?: () => Promise<{ level: number; addEventListener: (ev: string, fn: () => void) => void }>;
    };
    if (!nav.getBattery) return;
    nav.getBattery().then((bat) => {
      if (!mounted) return;
      const update = () => setBatteryPct(Math.round(bat.level * 100));
      update();
      bat.addEventListener('levelchange', update);
    }).catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  if (!isVisibleLayout) return null;

  const hiddenByZen = settings.zenMode && !zenHover && openMenu === null;

  const barBg = tc.enabled
    ? hexToRgba(settings.taskbarColor, tc.taskbarOpacity / 100)
    : settings.taskbarColor;

  const handleExport = () => {
    const json = exportWorkspaceJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `velo-backup-${new Date().toISOString().slice(0, 10)}.velo.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Exported .velo.json backup');
    setOpenMenu(null);
  };

  const handleWheel = (e: React.WheelEvent) => {
    if (!scrollVol.enabled) return;
    e.preventDefault();
    const delta = e.deltaY < 0 ? scrollVol.step : -scrollVol.step;
    if (scrollVol.target === 'volume') {
      const next = Math.max(0, Math.min(100, settings.volume + delta));
      updateSettings({ volume: next });
      notify(`Volume ${next}%`);
    } else {
      const next = Math.max(35, Math.min(100, settings.brightness + delta));
      updateSettings({ brightness: next });
      notify(`Screen Dimmer ${next}%`);
    }
  };

  const timeStr = now.toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
    second: clk.showSeconds ? '2-digit' : undefined,
    hour12: !clk.format24h,
  });

  const dateStr = now.toLocaleDateString([], {
    weekday: clk.showWeekday ? 'short' : undefined,
    month: 'short',
    day: 'numeric',
  });

  const menus: { id: Exclude<MenuId, null>; label: string; items: { label: string; shortcut?: string; action: () => void }[] }[] = [
    {
      id: 'file',
      label: 'File',
      items: [
        { label: 'New File / Editor', shortcut: 'Alt+E', action: () => openApp('files') },
        { label: 'New Terminal', shortcut: 'Alt+T', action: () => openApp('terminal', undefined, true) },
        { label: 'New Note / Checklist', shortcut: 'Alt+N', action: () => openApp('notes') },
        { label: 'Export Workspace (.velo.json)', action: handleExport },
      ],
    },
    {
      id: 'view',
      label: 'View',
      items: [
        {
          label: settings.tweaks.desktopIcons.enabled ? 'Hide Desktop Icons' : 'Show Desktop Icons',
          shortcut: 'Ctrl+Shift+D',
          action: () => updateTweak('desktopIcons', { enabled: !settings.tweaks.desktopIcons.enabled }),
        },
        {
          label: settings.zenMode ? 'Exit Zen Mode' : 'Enter Zen Mode',
          shortcut: 'Ctrl+Shift+Z',
          action: () => updateSettings({ zenMode: !settings.zenMode }),
        },
        {
          label: settings.theme === 'dark' ? 'Switch to Light Theme' : 'Switch to Dark Theme',
          action: () =>
            updateSettings({
              theme: settings.theme === 'dark' ? 'light' : 'dark',
              desktopColor: settings.theme === 'dark' ? '#EEF2F6' : '#111317',
              windowColor: settings.theme === 'dark' ? '#FFFFFF' : '#181B20',
              chromeColor: settings.theme === 'dark' ? '#F1F5F9' : '#20242C',
              taskbarColor: settings.theme === 'dark' ? '#F8FAFC' : '#16191E',
            }),
        },
        { label: 'Appearance & Tweaks', shortcut: 'Alt+S', action: () => openApp('settings', { tab: 'tweaks' }) },
      ],
    },
    {
      id: 'window',
      label: 'Window',
      items: [
        {
          label: settings.tweaks.autoTile.enabled ? 'Disable Auto-Tile' : 'Enable Auto-Tile',
          shortcut: 'Alt+Shift+T',
          action: () => updateTweak('autoTile', { enabled: !settings.tweaks.autoTile.enabled }),
        },
        { label: 'Tile All Open Windows', action: tileAllWindows },
        { label: 'Cascade Windows', action: cascadeWindows },
        { label: 'Minimize All', action: minimizeAllWindows },
      ],
    },
    {
      id: 'tweaks',
      label: 'Mods',
      items: [
        { label: 'Desktop & Wallpaper Clock', action: () => openApp('settings', { tab: 'desktop' }) },
        { label: 'Shell Mods', action: () => openApp('settings', { tab: 'tweaks' }) },
        { label: 'Switch to Classic Single Bar', action: () => updateTweak('taskbarStyler', { shellLayout: 'single-bar', layout: 'bar' }) },
        { label: 'Switch to Split Islands', action: () => updateTweak('taskbarStyler', { shellLayout: 'islands', layout: 'islands' }) },
        { label: 'Hardware Performance Tiers', action: () => openApp('settings', { tab: 'performance' }) },
      ],
    },
    {
      id: 'help',
      label: 'Help',
      items: [
        { label: 'About VeloOS', shortcut: 'Alt+H', action: () => openApp('guide') },
        { label: 'System Monitor', action: () => openApp('settings', { tab: 'monitor' }) },
      ],
    },
  ];

  return (
    <>
      {settings.zenMode && (
        <div
          onMouseEnter={() => setZenHover(true)}
          className="fixed top-0 inset-x-0 h-2.5 z-[9996]"
        />
      )}

      {openMenu && (
        <div onClick={() => setOpenMenu(null)} className="fixed inset-0 z-[9993]" />
      )}

      <header
        onMouseLeave={() => settings.zenMode && setZenHover(false)}
        style={{
          backgroundColor: barBg,
          backdropFilter: tc.enabled ? `blur(${tc.blurPx}px) saturate(${tc.saturatePct}%)` : undefined,
        }}
        className={`fixed top-0 inset-x-0 h-7 z-[9995] px-3 flex items-center justify-between border-b border-slate-300/70 dark:border-[#2C323E]/90 text-xs text-slate-800 dark:text-slate-100 transition-transform duration-200 ease-out ${
          hiddenByZen ? '-translate-y-full pointer-events-none' : 'translate-y-0'
        }`}
      >
        {/* Left: Brand + Menus */}
        <div className="flex items-center gap-1 min-w-0">
          <button
            type="button"
            onClick={() => {
              setOpenMenu(null);
              setSearchOpen(false);
              setLauncherOpen((p) => !p);
            }}
            className="flex items-center gap-1.5 px-2 py-0.5 rounded hover:bg-black/10 dark:hover:bg-white/10 font-display font-bold whitespace-nowrap"
          >
            <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: settings.accentColor }} />
            <span>VELO</span>
          </button>

          <nav className="hidden sm:flex items-center gap-0.5 relative">
            {menus.map((m) => (
              <div key={m.id} className="relative">
                <button
                  type="button"
                  onClick={() => setOpenMenu((cur) => (cur === m.id ? null : m.id))}
                  onMouseEnter={() => openMenu && setOpenMenu(m.id)}
                  className={`px-2 py-0.5 rounded text-xs transition-colors whitespace-nowrap ${
                    openMenu === m.id
                      ? 'bg-black/10 dark:bg-white/10 font-medium'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-black/5 dark:hover:bg-white/10'
                  }`}
                >
                  {m.label}
                </button>

                {openMenu === m.id && (
                  <div
                    className="velo-menu-in absolute left-0 top-7 w-56 rounded border border-slate-300 dark:border-[#2C323E] py-1 z-[9997] shadow-lg"
                    style={{ backgroundColor: settings.windowColor }}
                  >
                    {m.items.map((item) => (
                      <button
                        key={item.label}
                        type="button"
                        onClick={() => {
                          item.action();
                          setOpenMenu(null);
                        }}
                        className="w-full px-3 py-1.5 flex items-center justify-between gap-2 text-left text-xs hover:bg-black/5 dark:hover:bg-white/10"
                      >
                        <span className="truncate">{item.label}</span>
                        {item.shortcut && (
                          <span className="font-mono-velo text-[10px] text-slate-400 shrink-0">{item.shortcut}</span>
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </nav>
        </div>

        {/* Center: Date & Clock */}
        {clk.enabled && (
          <div className="font-mono-velo text-[11px] font-medium whitespace-nowrap flex items-center gap-2">
            {clk.showDate && <span>{dateStr}</span>}
            <span>{timeStr}</span>
          </div>
        )}

        {/* Right: Tray & Search */}
        <div onWheel={handleWheel} className="flex items-center gap-2 shrink-0">
          {clk.inlineFps && trayFps !== null && (
            <span className="hidden md:inline font-mono-velo text-[11px] text-emerald-500">{trayFps}fps</span>
          )}
          {clk.inlineBattery && batteryPct !== null && (
            <span className="hidden md:inline-flex items-center gap-1 font-mono-velo text-[11px] text-slate-500 dark:text-slate-400">
              <Battery className="w-3 h-3" />
              {batteryPct}%
            </span>
          )}
          {clk.inlineWindowCount && (
            <span className="hidden md:inline font-mono-velo text-[11px] text-slate-500 dark:text-slate-400">
              {windows.length}w
            </span>
          )}

          {!isOnline && (
            <span title="Offline Mode" className="flex items-center gap-1 text-[11px] text-amber-500 font-medium">
              <WifiOff className="w-3 h-3" />
              <span className="hidden md:inline">Offline</span>
            </span>
          )}

          {!isInstalled && isInstallable && (
            <button
              type="button"
              onClick={install}
              className="px-2 py-0.5 rounded text-[11px] font-medium text-white flex items-center gap-1"
              style={{ backgroundColor: settings.accentColor }}
            >
              <Download className="w-3 h-3" />
              <span>Install</span>
            </button>
          )}

          {scrollVol.enabled && (
            <button
              type="button"
              onClick={() => {
                const next = scrollVol.target === 'volume' ? 'brightness' : 'volume';
                updateTweak('taskbarScrollVolume', { target: next });
                notify(`Tray scroll controls ${next}`);
              }}
              title="Scroll to adjust (click to switch Volume/Dimmer)"
              className="hidden sm:flex items-center gap-1 px-1.5 py-0.5 rounded hover:bg-black/10 dark:hover:bg-white/10 font-mono-velo text-[11px] text-slate-600 dark:text-slate-300"
            >
              {scrollVol.target === 'volume' ? <Volume2 className="w-3 h-3" /> : <SunMedium className="w-3 h-3" />}
              <span>{scrollVol.target === 'volume' ? `${settings.volume}%` : `${settings.brightness}%`}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setOpenMenu(null);
              setLauncherOpen(false);
              setSearchOpen(true);
            }}
            title="Quick Search (Ctrl+K)"
            className="flex items-center gap-1 px-1.5 py-0.5 rounded hover:bg-black/10 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200"
          >
            <Search className="w-3 h-3" />
            <span className="hidden sm:inline text-[11px]">Search</span>
          </button>
        </div>
      </header>
    </>
  );
};
