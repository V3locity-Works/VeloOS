import React, { useEffect, useState } from 'react';
import {
  Battery,
  Columns2,
  Download,
  LayoutGrid,
  Search,
  SunMedium,
  Volume2,
  WifiOff,
} from 'lucide-react';
import { APP_REGISTRY } from '../../kernel/defaults';
import { useOnlineStatus, usePWAInstall } from '../../kernel/pwa';
import { useVelo } from '../../kernel/VeloContext';
import { AppIcon } from './AppIcon';
import { HoverTip, useHoverDelay } from './HoverTip';

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return `rgba(22, 25, 30, ${alpha})`;
  return `rgba(${(num >> 16) & 255}, ${(num >> 8) & 255}, ${num & 255}, ${alpha})`;
}

interface DockFloatButtonProps {
  label: string;
  shortcut?: string;
  index?: number;
  hoveredIndex?: number | null;
  onHoverIndex?: (idx: number | null) => void;
  magnify?: boolean;
  placement?: 'top' | 'bottom' | 'left' | 'right';
  direction?: 'up' | 'down' | 'left' | 'right';
  tipBg?: string;
  className?: string;
  style?: React.CSSProperties;
  onClick: () => void;
  children: React.ReactNode;
}

const DockFloatButton: React.FC<DockFloatButtonProps> = ({
  label,
  shortcut,
  index,
  hoveredIndex,
  onHoverIndex,
  magnify = false,
  placement = 'top',
  direction = 'up',
  tipBg,
  className = '',
  style,
  onClick,
  children,
}) => {
  const { hovered, showTip, handlers } = useHoverDelay(250);

  let liftTransform = 'translate3d(0, 0, 0) scale(1)';
  const isNeighbor =
    !hovered &&
    index !== undefined &&
    hoveredIndex !== null &&
    hoveredIndex !== undefined &&
    Math.abs(index - hoveredIndex) === 1;

  if (hovered) {
    const lift = magnify ? 9 : 7;
    const sc = magnify ? 1.2 : 1.14;
    if (direction === 'down') liftTransform = `translate3d(0, ${lift}px, 0) scale(${sc})`;
    else if (direction === 'right') liftTransform = `translate3d(${lift}px, 0, 0) scale(${sc})`;
    else if (direction === 'left') liftTransform = `translate3d(-${lift}px, 0, 0) scale(${sc})`;
    else liftTransform = `translate3d(0, -${lift}px, 0) scale(${sc})`;
  } else if (isNeighbor) {
    const lift = magnify ? 3.5 : 2.5;
    const sc = magnify ? 1.07 : 1.04;
    if (direction === 'down') liftTransform = `translate3d(0, ${lift}px, 0) scale(${sc})`;
    else liftTransform = `translate3d(0, -${lift}px, 0) scale(${sc})`;
  }

  return (
    <div
      className="relative flex items-center justify-center"
      onMouseEnter={() => {
        if (onHoverIndex && index !== undefined) onHoverIndex(index);
        handlers.onMouseEnter();
      }}
      onMouseLeave={() => {
        if (onHoverIndex) onHoverIndex(null);
        handlers.onMouseLeave();
      }}
    >
      <HoverTip
        visible={showTip}
        label={label}
        shortcut={shortcut}
        placement={placement}
        bgColor={tipBg}
      />
      <button
        type="button"
        aria-label={label}
        onClick={onClick}
        onMouseDown={handlers.onMouseDown}
        onFocus={() => {
          if (onHoverIndex && index !== undefined) onHoverIndex(index);
          handlers.onFocus();
        }}
        onBlur={() => {
          if (onHoverIndex) onHoverIndex(null);
          handlers.onBlur();
        }}
        className={`velo-dock-item ${className}`}
        style={{
          ...style,
          transform: liftTransform,
          boxShadow: hovered ? '0 8px 18px rgba(0,0,0,0.32)' : style?.boxShadow,
        }}
      >
        {children}
      </button>
    </div>
  );
};

export const Taskbar: React.FC = () => {
  const {
    settings,
    updateSettings,
    updateTweak,
    windows,
    activeWindowId,
    openApp,
    toggleMinimizeOrFocus,
    launcherOpen,
    setLauncherOpen,
    setSearchOpen,
    notify,
  } = useVelo();

  const isOnline = useOnlineStatus();
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSModal, setShowIOSModal] = useState(false);
  const [zenHover, setZenHover] = useState(false);
  const [hoveredDockIdx, setHoveredDockIdx] = useState<number | null>(null);

  const tb = settings.tweaks.taskbarStyler;
  const grp = settings.tweaks.taskbarGrouping;
  const clk = settings.tweaks.clockMetrics;
  const scrollVol = settings.tweaks.taskbarScrollVolume;
  const tc = settings.tweaks.translucentChrome;

  const [now, setNow] = useState(() => new Date());
  const [batteryPct, setBatteryPct] = useState<number | null>(null);
  const [heapMb, setHeapMb] = useState<number | null>(null);
  const [trayFps, setTrayFps] = useState<number | null>(null);

  useEffect(() => {
    if (tb.shellLayout === 'top-bar-dock') return;
    const interval = clk.showSeconds || clk.inlineMemory ? 1000 : 15000;
    const timer = window.setInterval(() => {
      setNow(new Date());
      const perfMem = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
      if (perfMem && typeof perfMem.usedJSHeapSize === 'number') {
        setHeapMb(Math.round(perfMem.usedJSHeapSize / (1024 * 1024)));
      }
    }, interval);
    return () => window.clearInterval(timer);
  }, [clk.inlineMemory, clk.showSeconds, tb.shellLayout]);

  useEffect(() => {
    if (tb.shellLayout === 'top-bar-dock' || !clk.enabled || !clk.inlineFps) {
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
  }, [clk.enabled, clk.inlineFps, tb.shellLayout]);

  useEffect(() => {
    if (tb.shellLayout === 'top-bar-dock') return;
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
  }, [tb.shellLayout]);

  if (!tb.enabled) return null;

  const hiddenByZen = settings.zenMode && !zenHover && !launcherOpen;
  const barBg = tc.enabled
    ? hexToRgba(settings.taskbarColor, tc.taskbarOpacity / 100)
    : settings.taskbarColor;

  // 1. Lumen-inspired Centered Floating App Dock when shellLayout === 'top-bar-dock'
  if (tb.shellLayout === 'top-bar-dock') {
    const iconBoxSize = tb.density === 'compact' ? 'w-8 h-8' : tb.density === 'standard' ? 'w-9 h-9' : 'w-10 h-10';
    return (
      <>
        {settings.zenMode && (
          <div
            onMouseEnter={() => setZenHover(true)}
            className="fixed bottom-0 inset-x-0 h-3 z-[9996]"
          />
        )}

        <div
          onMouseLeave={() => {
            setHoveredDockIdx(null);
            if (settings.zenMode) setZenHover(false);
          }}
          style={{
            backgroundColor: barBg,
            borderRadius: `${Math.max(10, tb.cornerRadius || 12)}px`,
            backdropFilter: tc.enabled ? `blur(${tc.blurPx}px) saturate(${tc.saturatePct}%)` : undefined,
            boxShadow:
              settings.tweaks.windowChrome.shadowLevel === 'deep'
                ? '0 14px 36px rgba(0,0,0,0.45)'
                : settings.tweaks.windowChrome.shadowLevel === 'crisp'
                  ? '0 6px 20px rgba(0,0,0,0.22)'
                  : undefined,
            bottom: `${tb.dockMargin}px`,
          }}
          className={`fixed left-1/2 -translate-x-1/2 z-[9995] px-2 py-1.5 flex items-center gap-1 border border-slate-300/80 dark:border-[#2C323E] text-slate-900 dark:text-slate-100 transition-transform duration-150 ${
            hiddenByZen ? 'translate-y-24 pointer-events-none' : 'translate-y-0'
          }`}
        >
          <DockFloatButton
            label="App Launcher"
            index={0}
            hoveredIndex={hoveredDockIdx}
            onHoverIndex={setHoveredDockIdx}
            magnify={tb.dockMagnify}
            tipBg={settings.windowColor}
            onClick={() => {
              setSearchOpen(false);
              setLauncherOpen((p) => !p);
            }}
            className={`velo-taskbar-btn ${iconBoxSize} rounded-lg flex items-center justify-center ${
              launcherOpen ? 'text-white' : 'hover:bg-black/10 dark:hover:bg-white/10'
            }`}
            style={launcherOpen ? { backgroundColor: settings.accentColor } : undefined}
          >
            <LayoutGrid className="w-4 h-4" />
          </DockFloatButton>

          {tb.showDivider && (
            <div className="h-5 w-px bg-slate-300 dark:bg-[#2C323E] mx-0.5" />
          )}

          {APP_REGISTRY.map((app, idx) => {
            const appWins = windows.filter((w) => w.appId === app.id);
            const isOpen = appWins.length > 0;
            const isFocused = appWins.some((w) => w.id === activeWindowId && !w.isMinimized);
            return (
              <DockFloatButton
                key={app.id}
                label={app.name}
                shortcut={app.shortcut}
                index={idx + 1}
                hoveredIndex={hoveredDockIdx}
                onHoverIndex={setHoveredDockIdx}
                magnify={tb.dockMagnify}
                tipBg={settings.windowColor}
                onClick={() => {
                  if (appWins.length > 0) {
                    toggleMinimizeOrFocus(appWins[0].id);
                  } else {
                    openApp(app.id);
                  }
                }}
                className={`velo-taskbar-btn relative ${iconBoxSize} rounded-lg flex items-center justify-center ${
                  isFocused
                    ? 'bg-black/10 dark:bg-white/15'
                    : 'hover:bg-black/10 dark:hover:bg-white/10'
                }`}
              >
                <AppIcon appId={app.id} className="w-4 h-4" />
                {isOpen && (
                  <span
                    className="absolute bottom-0.5 w-1.5 h-1 rounded-full"
                    style={{
                      backgroundColor: isFocused ? settings.accentColor : 'currentColor',
                      opacity: isFocused ? 1 : 0.45,
                    }}
                  />
                )}
              </DockFloatButton>
            );
          })}

          {tb.showDivider && (
            <div className="h-5 w-px bg-slate-300 dark:bg-[#2C323E] mx-0.5" />
          )}

          <DockFloatButton
            label={settings.tweaks.autoTile.enabled ? 'Auto-Tile: On' : 'Auto-Tile'}
            shortcut="Alt+Shift+T"
            index={APP_REGISTRY.length + 1}
            hoveredIndex={hoveredDockIdx}
            onHoverIndex={setHoveredDockIdx}
            magnify={tb.dockMagnify}
            tipBg={settings.windowColor}
            onClick={() => {
              const next = !settings.tweaks.autoTile.enabled;
              updateTweak('autoTile', { enabled: next });
              notify(next ? 'Auto-Tile Mode ON' : 'Floating Window Mode');
            }}
            className={`velo-taskbar-btn ${iconBoxSize} rounded-lg flex items-center justify-center ${
              settings.tweaks.autoTile.enabled ? 'text-white' : 'hover:bg-black/10 dark:hover:bg-white/10'
            }`}
            style={settings.tweaks.autoTile.enabled ? { backgroundColor: settings.accentColor } : undefined}
          >
            <Columns2 className="w-4 h-4" />
          </DockFloatButton>
        </div>
      </>
    );
  }

  // 2. Classic Single Bar or Split Islands Mode (Windhawk customizable!)
  const isVertical = tb.position === 'left' || tb.position === 'right';
  const isDock = tb.layout === 'dock';
  const isIslands = (tb.shellLayout === 'islands' || tb.layout === 'islands') && !isVertical;
  const sizePx = tb.density === 'compact' ? 38 : tb.density === 'standard' ? 46 : 54;
  const dockRadius = tb.layout !== 'bar' || isIslands ? Math.max(8, tb.cornerRadius || 10) : tb.cornerRadius;
  const tipPlacement: 'top' | 'bottom' | 'left' | 'right' =
    tb.position === 'top' ? 'bottom' : tb.position === 'left' ? 'right' : tb.position === 'right' ? 'left' : 'top';
  const liftDir: 'up' | 'down' | 'left' | 'right' =
    tb.position === 'top' ? 'down' : tb.position === 'left' ? 'right' : tb.position === 'right' ? 'left' : 'up';

  const surfaceStyle: React.CSSProperties = {
    backgroundColor: barBg,
    borderRadius: `${dockRadius}px`,
    backdropFilter: tc.enabled ? `blur(${tc.blurPx}px) saturate(${tc.saturatePct}%)` : undefined,
    boxShadow:
      settings.tweaks.windowChrome.shadowLevel === 'deep'
        ? '0 10px 30px rgba(0,0,0,0.35)'
        : settings.tweaks.windowChrome.shadowLevel === 'crisp'
          ? '0 4px 14px rgba(0,0,0,0.2)'
          : undefined,
  };

  const handleTrayWheel = (e: React.WheelEvent) => {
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

  const formattedTime = now.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: clk.showSeconds ? '2-digit' : undefined,
    hour12: !clk.format24h,
  });

  const formattedDate = now.toLocaleDateString([], {
    weekday: clk.showWeekday ? 'short' : undefined,
    month: 'short',
    day: 'numeric',
  });

  const combineMode = grp.enabled && grp.mode === 'combine-icons';
  const groupedApps = APP_REGISTRY.map((app) => ({
    app,
    wins: windows.filter((w) => w.appId === app.id),
  })).filter((item) => item.wins.length > 0);

  const leftZone = (
    <div className={`flex ${isVertical ? 'flex-col' : 'flex-row'} items-center gap-1 shrink-0`}>
      <DockFloatButton
        label="App Launcher"
        placement={tipPlacement}
        direction={liftDir}
        magnify={tb.dockMagnify}
        tipBg={settings.windowColor}
        onClick={() => {
          setSearchOpen(false);
          setLauncherOpen((prev) => !prev);
        }}
        className={`velo-taskbar-btn h-7 px-2 flex items-center justify-center gap-1.5 rounded font-display text-xs font-bold tracking-tight ${
          launcherOpen
            ? 'text-white'
            : 'hover:bg-black/10 dark:hover:bg-white/10 text-slate-900 dark:text-slate-100'
        }`}
        style={launcherOpen ? { backgroundColor: settings.accentColor } : undefined}
      >
        <LayoutGrid className="w-3.5 h-3.5 shrink-0" />
        {!isVertical && <span className="whitespace-nowrap">VELO</span>}
      </DockFloatButton>

      <DockFloatButton
        label="Quick Search"
        shortcut="Ctrl+K"
        placement={tipPlacement}
        direction={liftDir}
        magnify={tb.dockMagnify}
        tipBg={settings.windowColor}
        onClick={() => {
          setLauncherOpen(false);
          setSearchOpen(true);
        }}
        className="velo-taskbar-btn h-7 px-2 flex items-center gap-1.5 rounded hover:bg-black/10 dark:hover:bg-white/10 text-slate-600 dark:text-slate-300 text-xs"
      >
        <Search className="w-3.5 h-3.5 shrink-0" />
        {!isVertical && !isDock && !isIslands && (
          <span className="hidden md:inline text-slate-500 dark:text-slate-400 whitespace-nowrap">Search</span>
        )}
      </DockFloatButton>

      {tb.showDivider && (
        <div className={isVertical ? 'w-5 h-px bg-slate-300 dark:bg-[#2C323E] my-0.5' : 'h-4 w-px bg-slate-300 dark:bg-[#2C323E] mx-0.5'} />
      )}

      {!isVertical &&
        APP_REGISTRY.slice(0, 4).map((app) => {
          const hasOpen = windows.some((w) => w.appId === app.id);
          if (hasOpen) return null;
          return (
            <DockFloatButton
              key={app.id}
              label={app.name}
              shortcut={app.shortcut}
              placement={tipPlacement}
              direction={liftDir}
              magnify={tb.dockMagnify}
              tipBg={settings.windowColor}
              onClick={() => openApp(app.id)}
              className="velo-taskbar-btn w-7 h-7 flex items-center justify-center rounded hover:bg-black/10 dark:hover:bg-white/10 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
            >
              <AppIcon appId={app.id} className="w-3.5 h-3.5" />
            </DockFloatButton>
          );
        })}
    </div>
  );

  const centerZone = (
    <div
      className={`flex ${isVertical ? 'flex-col' : 'flex-row'} items-center gap-1 ${
        isIslands ? '' : 'flex-1 min-w-0 min-h-0 px-1'
      }`}
    >
      {combineMode
        ? groupedApps.map(({ app, wins }) => {
            const isGroupActive = wins.some((w) => w.id === activeWindowId && !w.isMinimized);
            return (
              <DockFloatButton
                key={app.id}
                label={`${app.name}${wins.length > 1 ? ` (${wins.length})` : ''}`}
                shortcut={app.shortcut}
                placement={tipPlacement}
                direction={liftDir}
                magnify={tb.dockMagnify}
                tipBg={settings.windowColor}
                onClick={() => toggleMinimizeOrFocus(wins[0].id)}
                className={`velo-taskbar-btn h-7 px-2 flex items-center gap-1.5 rounded text-xs shrink-0 ${
                  isGroupActive
                    ? 'bg-black/10 dark:bg-white/15 text-slate-900 dark:text-white font-medium'
                    : 'hover:bg-black/5 dark:hover:bg-white/10 text-slate-600 dark:text-slate-300'
                }`}
                style={
                  isGroupActive
                    ? grp.activeIndicator === 'accent-fill'
                      ? { backgroundColor: settings.accentColor, color: '#fff' }
                      : grp.activeIndicator === 'topline'
                        ? { boxShadow: `inset 0 2px 0 ${settings.accentColor}` }
                        : grp.activeIndicator === 'pill'
                          ? { border: `1px solid ${settings.accentColor}` }
                          : { boxShadow: `inset 0 -2px 0 ${settings.accentColor}` }
                    : undefined
                }
              >
                <AppIcon appId={app.id} className="w-3.5 h-3.5 shrink-0" />
                {!isVertical && wins.length > 1 && (
                  <span className="font-mono-velo text-[11px] opacity-80">{wins.length}</span>
                )}
              </DockFloatButton>
            );
          })
        : windows.map((w) => {
            const isWinActive = w.id === activeWindowId && !w.isMinimized;
            const showTitle = !isVertical && (!grp.enabled || grp.showWindowTitle);
            const activeStyle: React.CSSProperties | undefined = isWinActive
              ? grp.activeIndicator === 'accent-fill'
                ? { backgroundColor: settings.accentColor, color: '#fff' }
                : grp.activeIndicator === 'topline'
                  ? { boxShadow: `inset 0 2px 0 ${settings.accentColor}` }
                  : grp.activeIndicator === 'pill'
                    ? { border: `1px solid ${settings.accentColor}` }
                    : {
                        boxShadow: isVertical
                          ? `inset 2px 0 0 ${settings.accentColor}`
                          : `inset 0 -2px 0 ${settings.accentColor}`,
                      }
              : undefined;

            return (
              <DockFloatButton
                key={w.id}
                label={w.title}
                placement={tipPlacement}
                direction={liftDir}
                magnify={tb.dockMagnify}
                tipBg={settings.windowColor}
                onClick={() => toggleMinimizeOrFocus(w.id)}
                className={`velo-taskbar-btn h-7 px-2 flex items-center gap-1.5 rounded text-xs min-w-0 ${
                  isWinActive
                    ? 'bg-black/10 dark:bg-white/15 text-slate-900 dark:text-white font-medium'
                    : w.isMinimized
                      ? 'opacity-55 hover:opacity-100 hover:bg-black/5 dark:hover:bg-white/10 text-slate-600 dark:text-slate-400'
                      : 'hover:bg-black/5 dark:hover:bg-white/10 text-slate-700 dark:text-slate-300'
                }`}
                style={{
                  maxWidth: showTitle ? `${grp.enabled ? grp.maxButtonWidth : 160}px` : undefined,
                  ...activeStyle,
                }}
              >
                <AppIcon appId={w.appId} className="w-3.5 h-3.5 shrink-0" />
                {showTitle && <span className="truncate whitespace-nowrap">{w.title}</span>}
              </DockFloatButton>
            );
          })}
    </div>
  );

  const rightZone = (
    <div
      onWheel={handleTrayWheel}
      title={scrollVol.enabled ? `Scroll over tray to adjust ${scrollVol.target}` : undefined}
      className={`flex ${isVertical ? 'flex-col' : 'flex-row'} items-center gap-1.5 shrink-0`}
    >
      {!isOnline && (
        <div
          title="Offline Mode"
          className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-600 dark:text-amber-400 text-[11px] font-medium"
        >
          <WifiOff className="w-3 h-3 shrink-0" />
          {!isVertical && <span className="whitespace-nowrap">Offline</span>}
        </div>
      )}

      {!isInstalled && isInstallable && (
        <button
          type="button"
          onClick={install}
          title="Install VELO PWA"
          className="h-7 px-2 flex items-center gap-1 rounded text-xs font-medium text-white whitespace-nowrap shrink-0"
          style={{ backgroundColor: settings.accentColor }}
        >
          <Download className="w-3 h-3 shrink-0" />
          {!isVertical && <span>Install</span>}
        </button>
      )}

      {!isInstalled && !isInstallable && isIOS && (
        <button
          type="button"
          onClick={() => setShowIOSModal(true)}
          className="h-7 px-2 flex items-center gap-1 rounded border border-slate-300 dark:border-[#2C323E] text-xs font-medium whitespace-nowrap shrink-0"
        >
          <Download className="w-3 h-3 shrink-0" />
          {!isVertical && <span>Install</span>}
        </button>
      )}

      <button
        type="button"
        onClick={() => {
          const next = !settings.tweaks.autoTile.enabled;
          updateTweak('autoTile', { enabled: next });
          notify(next ? 'Auto-Tile Mode ON' : 'Floating Window Mode');
        }}
        title="Toggle Auto-Tile Mode (Alt+Shift+T)"
        className={`h-7 px-1.5 flex items-center gap-1 rounded text-xs shrink-0 ${
          settings.tweaks.autoTile.enabled
            ? 'text-white'
            : 'hover:bg-black/10 dark:hover:bg-white/10 text-slate-600 dark:text-slate-300'
        }`}
        style={settings.tweaks.autoTile.enabled ? { backgroundColor: settings.accentColor } : undefined}
      >
        <Columns2 className="w-3.5 h-3.5 shrink-0" />
        {!isVertical && !isDock && !isIslands && <span className="hidden lg:inline whitespace-nowrap">Tile</span>}
      </button>

      {!isVertical && scrollVol.enabled && (
        <button
          type="button"
          onClick={() => {
            const nextTarget = scrollVol.target === 'volume' ? 'brightness' : 'volume';
            updateTweak('taskbarScrollVolume', { target: nextTarget });
            notify(`Tray scroll controls ${nextTarget}`);
          }}
          className="hidden sm:flex h-7 px-1.5 items-center gap-1 rounded hover:bg-black/10 dark:hover:bg-white/10 text-slate-600 dark:text-slate-300 text-[11px] font-mono-velo"
        >
          {scrollVol.target === 'volume' ? (
            <>
              <Volume2 className="w-3 h-3 shrink-0" />
              <span>{settings.volume}%</span>
            </>
          ) : (
            <>
              <SunMedium className="w-3 h-3 shrink-0" />
              <span>{settings.brightness}%</span>
            </>
          )}
        </button>
      )}

      {clk.enabled && !isVertical && (
        <div className="flex items-center gap-2 pl-1.5 pr-1 text-[11px] text-slate-700 dark:text-slate-200 font-mono-velo whitespace-nowrap">
          {clk.inlineFps && trayFps !== null && <span className="hidden md:inline text-emerald-500">{trayFps}fps</span>}
          {clk.inlineBattery && batteryPct !== null && (
            <span className="hidden md:inline-flex items-center gap-1 text-slate-500 dark:text-slate-400">
              <Battery className="w-3 h-3" />
              {batteryPct}%
            </span>
          )}
          {clk.inlineMemory && heapMb !== null && (
            <span className="hidden md:inline text-slate-500 dark:text-slate-400">{heapMb}MB</span>
          )}
          {clk.inlineWindowCount && (
            <span className="hidden md:inline text-slate-500 dark:text-slate-400">{windows.length}w</span>
          )}
          <div className="flex items-center gap-1.5">
            {clk.showDate && <span className="text-slate-500 dark:text-slate-400">{formattedDate}</span>}
            <span className="font-medium">{formattedTime}</span>
          </div>
        </div>
      )}

      {clk.enabled && isVertical && (
        <div className="text-[10px] font-mono-velo text-center leading-tight py-1">
          {now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })}
        </div>
      )}
    </div>
  );

  if (isIslands) {
    return (
      <div
        className="fixed left-3 right-3 z-[9995] flex items-center justify-between gap-2 pointer-events-none"
        style={{
          height: `${sizePx}px`,
          bottom: tb.position === 'bottom' ? `${tb.dockMargin}px` : undefined,
          top: tb.position === 'top' ? `${tb.dockMargin}px` : undefined,
        }}
      >
        <div
          style={surfaceStyle}
          className="pointer-events-auto h-full px-2 flex items-center border border-slate-300/80 dark:border-[#2C323E] text-slate-900 dark:text-slate-100"
        >
          {leftZone}
        </div>
        {windows.length > 0 && (
          <div
            style={surfaceStyle}
            className="pointer-events-auto h-full px-2 flex items-center border border-slate-300/80 dark:border-[#2C323E] text-slate-900 dark:text-slate-100 max-w-[50vw] overflow-hidden"
          >
            {centerZone}
          </div>
        )}
        <div
          style={surfaceStyle}
          className="pointer-events-auto h-full px-2.5 flex items-center border border-slate-300/80 dark:border-[#2C323E] text-slate-900 dark:text-slate-100"
        >
          {rightZone}
        </div>
      </div>
    );
  }

  const posStyle: React.CSSProperties = {
    ...surfaceStyle,
    zIndex: 9995,
    ...(isVertical
      ? {
          width: `${sizePx}px`,
          top: isDock ? `${tb.dockMargin}px` : '0px',
          bottom: isDock ? `${tb.dockMargin}px` : '0px',
          left: tb.position === 'left' ? (isDock ? `${tb.dockMargin}px` : '0px') : undefined,
          right: tb.position === 'right' ? (isDock ? `${tb.dockMargin}px` : '0px') : undefined,
        }
      : {
          height: `${sizePx}px`,
          left: isDock ? '50%' : '0px',
          right: isDock ? undefined : '0px',
          transform: isDock ? 'translateX(-50%)' : undefined,
          maxWidth: isDock ? 'calc(100vw - 24px)' : undefined,
          bottom: tb.position === 'bottom' ? (isDock ? `${tb.dockMargin}px` : '0px') : undefined,
          top: tb.position === 'top' ? (isDock ? `${tb.dockMargin}px` : '0px') : undefined,
        }),
  };

  return (
    <>
      <div
        style={posStyle}
        className={`fixed flex ${isVertical ? 'flex-col py-2 px-1' : 'flex-row px-2'} items-center justify-between gap-2 text-slate-900 dark:text-slate-100 ${
          isDock
            ? 'border border-slate-300/80 dark:border-[#2C323E]'
            : tb.position === 'bottom'
              ? 'border-t border-slate-300/80 dark:border-[#2C323E]'
              : tb.position === 'top'
                ? 'border-b border-slate-300/80 dark:border-[#2C323E]'
                : tb.position === 'left'
                  ? 'border-r border-slate-300/80 dark:border-[#2C323E]'
                  : 'border-l border-slate-300/80 dark:border-[#2C323E]'
        }`}
      >
        {leftZone}
        {centerZone}
        {rightZone}
      </div>

      {showIOSModal && (
        <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm rounded-lg border border-slate-300 dark:border-[#2C323E] bg-white dark:bg-[#181B20] p-5 text-slate-900 dark:text-slate-100">
            <h3 className="font-display text-base font-semibold">Install VELO on iOS</h3>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
              1. Tap Share in Safari. 2. Tap Add to Home Screen.
            </p>
            <button
              type="button"
              onClick={() => setShowIOSModal(false)}
              className="mt-4 w-full py-2 rounded text-xs font-medium text-white"
              style={{ backgroundColor: settings.accentColor }}
            >
              Close
            </button>
          </div>
        </div>
      )}
    </>
  );
};
