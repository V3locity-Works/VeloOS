import React, { useEffect, useState } from 'react';
import { APP_REGISTRY } from '../../kernel/defaults';
import { getShellInsets, useVelo } from '../../kernel/VeloContext';
import { AppDefinition } from '../../types/velo';
import { AppIcon } from './AppIcon';
import { HoverTip, useHoverDelay } from './HoverTip';

const DesktopIconItem: React.FC<{
  app: AppDefinition;
  scale: number;
  iconBoxPx: number;
  accentColor: string;
  windowColor: string;
  showLabels: boolean;
  onActivate: () => void;
}> = ({ app, scale, iconBoxPx, accentColor, windowColor, showLabels, onActivate }) => {
  const { hovered, showTip, handlers } = useHoverDelay(250);

  return (
    <div
      className="relative flex flex-col items-center"
      onMouseEnter={handlers.onMouseEnter}
      onMouseLeave={handlers.onMouseLeave}
    >
      <HoverTip
        visible={showTip}
        label={app.name}
        shortcut={app.shortcut}
        placement="bottom"
        bgColor={windowColor}
      />
      <button
        type="button"
        aria-label={app.name}
        onDoubleClick={onActivate}
        onClick={onActivate}
        onMouseDown={handlers.onMouseDown}
        onFocus={handlers.onFocus}
        onBlur={handlers.onBlur}
        className="velo-dock-item p-2 rounded-lg flex flex-col items-center gap-1.5 text-center hover:bg-black/10 dark:hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
        style={{
          width: `${Math.round(74 * scale)}px`,
          transform: hovered ? 'translate3d(0, -5px, 0) scale(1.06)' : 'translate3d(0, 0, 0) scale(1)',
        }}
      >
        <div
          className="velo-dock-item rounded-lg flex items-center justify-center border border-slate-300/80 dark:border-[#2C323E]"
          style={{
            width: `${iconBoxPx}px`,
            height: `${iconBoxPx}px`,
            color: accentColor,
            backgroundColor: windowColor,
            boxShadow: hovered ? '0 8px 18px rgba(0,0,0,0.32)' : undefined,
          }}
        >
          <AppIcon appId={app.id} className="w-4 h-4" />
        </div>
        {showLabels && (
          <span className="text-[11px] font-medium leading-tight text-slate-800 dark:text-slate-100 truncate w-full">
            {app.shortName}
          </span>
        )}
      </button>
    </div>
  );
};

export const DesktopCanvas: React.FC = () => {
  const { settings, openApp } = useVelo();
  const [now, setNow] = useState(() => new Date());

  const di = settings.tweaks.desktopIcons;
  const wc = settings.tweaks.wallpaperClock;
  const insets = getShellInsets(settings);

  useEffect(() => {
    if (!wc.enabled || wc.size === 'off') return;
    const t = window.setInterval(() => setNow(new Date()), 15000);
    return () => window.clearInterval(t);
  }, [wc.enabled, wc.size]);

  const wallpaperStyle: React.CSSProperties = (() => {
    const dark = settings.theme === 'dark';
    const baseColor = settings.desktopColor || (dark ? '#111317' : '#EEF2F6');
    const alpha = Math.max(0.1, Math.min(1, settings.wallpaperPatternOpacity / 100));

    if (settings.wallpaper === 'custom-image' && settings.wallpaperImageData) {
      return {
        backgroundColor: baseColor,
        backgroundImage: `url("${settings.wallpaperImageData}")`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      };
    }

    switch (settings.wallpaper) {
      case 'grid': {
        const line = dark ? `rgba(255,255,255,${0.045 * alpha})` : `rgba(15,23,42,${0.06 * alpha})`;
        return {
          backgroundColor: baseColor,
          backgroundImage: `linear-gradient(to right, ${line} 1px, transparent 1px), linear-gradient(to bottom, ${line} 1px, transparent 1px)`,
          backgroundSize: '32px 32px',
        };
      }
      case 'dots': {
        const dot = dark ? `rgba(255,255,255,${0.12 * alpha})` : `rgba(15,23,42,${0.14 * alpha})`;
        return {
          backgroundColor: baseColor,
          backgroundImage: `radial-gradient(${dot} 1px, transparent 1px)`,
          backgroundSize: '20px 20px',
        };
      }
      case 'blueprint': {
        const major = `${settings.accentColor}24`;
        const minor = `${settings.accentColor}0F`;
        return {
          backgroundColor: baseColor,
          backgroundImage: `linear-gradient(to right, ${major} 1px, transparent 1px), linear-gradient(to bottom, ${major} 1px, transparent 1px), linear-gradient(to right, ${minor} 1px, transparent 1px), linear-gradient(to bottom, ${minor} 1px, transparent 1px)`,
          backgroundSize: '96px 96px, 96px 96px, 24px 24px, 24px 24px',
        };
      }
      case 'mesh':
        return {
          backgroundColor: baseColor,
          backgroundImage: `radial-gradient(at 18% 22%, ${settings.accentColor}38 0px, transparent 52%), radial-gradient(at 84% 78%, ${settings.accentColor}26 0px, transparent 55%)`,
        };
      case 'horizon':
        return {
          backgroundColor: baseColor,
          backgroundImage: `linear-gradient(180deg, ${baseColor} 0%, ${settings.accentColor}28 100%)`,
        };
      case 'waves':
      case 'solid':
      default:
        return { backgroundColor: baseColor };
    }
  })();

  const scale = di.sizePct / 100;
  const iconBoxPx = Math.round(38 * scale);
  const showIcons = di.enabled && !settings.zenMode;

  const clockAlignX =
    wc.alignX === 'left'
      ? 'items-start text-left'
      : wc.alignX === 'right'
        ? 'items-end text-right'
        : 'items-center text-center';
  const clockPosY =
    wc.alignY === 'top'
      ? { top: insets.top + 88 }
      : wc.alignY === 'center'
        ? { top: '50%', transform: 'translateY(-50%)' }
        : { bottom: insets.bottom + 20 };

  const clockTimeStr = now.toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
    hour12: !settings.tweaks.clockMetrics.format24h,
  });
  const clockDateStr = now.toLocaleDateString([], {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });

  return (
    <div
      className="velo-desktop-canvas fixed inset-0 overflow-hidden"
      style={wallpaperStyle}
    >
      {/* Crisp Vector Layered Waves Wallpaper (Zero GPU blur overhead) */}
      {settings.wallpaper === 'waves' && (
        <svg
          className="absolute inset-0 w-full h-full pointer-events-none"
          viewBox="0 0 1440 900"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <circle
            cx="1090"
            cy="275"
            r="68"
            fill={settings.accentColor}
            fillOpacity={settings.theme === 'dark' ? 0.22 : 0.16}
          />
          <circle
            cx="1090"
            cy="275"
            r="155"
            fill={settings.accentColor}
            fillOpacity={settings.theme === 'dark' ? 0.08 : 0.06}
          />
          <path
            d="M0 590 C 320 510, 580 650, 920 565 C 1180 500, 1320 530, 1440 560 L 1440 900 L 0 900 Z"
            fill={settings.accentColor}
            fillOpacity={settings.theme === 'dark' ? 0.14 : 0.1}
          />
          <path
            d="M0 680 C 290 740, 620 620, 980 690 C 1220 735, 1340 675, 1440 660 L 1440 900 L 0 900 Z"
            fill={settings.accentColor}
            fillOpacity={settings.theme === 'dark' ? 0.22 : 0.16}
          />
          <path
            d="M0 780 C 380 730, 740 835, 1120 770 C 1290 740, 1380 755, 1440 770 L 1440 900 L 0 900 Z"
            fill={settings.theme === 'dark' ? '#0B0D11' : '#DCE3EC'}
            fillOpacity="0.65"
          />
        </svg>
      )}

      {/* Desktop Wallpaper Clock Widget */}
      {wc.enabled && wc.size !== 'off' && (
        <div
          className={`absolute inset-x-7 pointer-events-none flex flex-col transition-all duration-200 ease-out ${clockAlignX}`}
          style={clockPosY}
        >
          <div
            className={`font-display font-normal tracking-tight tabular-nums leading-none text-slate-800/85 dark:text-white/90 transition-all duration-200 ${
              wc.size === 'large' ? 'text-5xl sm:text-6xl' : 'text-2xl sm:text-3xl'
            }`}
          >
            {clockTimeStr}
          </div>
          {wc.showDate && (
            <div className="mt-1.5 text-xs sm:text-sm text-slate-600 dark:text-slate-300/85">
              {clockDateStr}
            </div>
          )}
        </div>
      )}

      {/* Desktop Icons */}
      <div
        className={`absolute flex ${di.layout === 'row' ? 'flex-row flex-wrap' : 'flex-col'} gap-2 px-4 py-3 transition-all duration-200 ease-out ${
          showIcons ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-2 pointer-events-none'
        }`}
        style={{
          top: insets.top,
          left: insets.left,
        }}
      >
        {APP_REGISTRY.map((app) => (
          <DesktopIconItem
            key={app.id}
            app={app}
            scale={scale}
            iconBoxPx={iconBoxPx}
            accentColor={settings.accentColor}
            windowColor={settings.windowColor}
            showLabels={di.showLabels}
            onActivate={() => openApp(app.id)}
          />
        ))}
      </div>
    </div>
  );
};
