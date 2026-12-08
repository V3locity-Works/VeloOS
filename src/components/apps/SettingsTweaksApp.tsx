import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  Code2,
  Cpu,
  Download,
  HardDrive,
  Image as ImageIcon,
  Info,
  Monitor,
  Palette,
  RotateCcw,
  Search,
  Sliders,
  Upload,
  Zap,
} from 'lucide-react';
import { ALL_KEYBINDS, UPDATE_LOG, VELO_BUILT_WITH, VELO_VERSION } from '../../kernel/aboutData';
import { ACCENT_SWATCHES, CUSTOM_CSS_SNIPPETS, THEME_PRESETS } from '../../kernel/defaults';
import { useOnlineStatus, usePWAInstall } from '../../kernel/pwa';
import { useVelo } from '../../kernel/VeloContext';
import { TweakConfig, UiFontChoice } from '../../types/velo';

type SettingsSection =
  | 'desktop'
  | 'themes'
  | 'wallpaper'
  | 'tweaks'
  | 'performance'
  | 'monitor'
  | 'storage'
  | 'about';

const Toggle: React.FC<{ checked: boolean; onChange: (v: boolean) => void; accent: string; label?: string }> = ({
  checked,
  onChange,
  accent,
  label,
}) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={label}
    onClick={() => onChange(!checked)}
    className={`w-9 h-5 rounded-full p-0.5 transition-colors flex items-center shrink-0 ${
      checked ? '' : 'bg-slate-300 dark:bg-[#2C323E]'
    }`}
    style={checked ? { backgroundColor: accent } : undefined}
  >
    <span
      className={`w-4 h-4 rounded-full bg-white transition-transform ${
        checked ? 'translate-x-4' : 'translate-x-0'
      }`}
    />
  </button>
);

const Segmented: React.FC<{
  options: { id: string; label: string }[];
  value: string;
  accent: string;
  onChange: (val: string) => void;
}> = ({ options, value, accent, onChange }) => (
  <div className="inline-flex items-center p-0.5 rounded-md bg-black/[0.06] dark:bg-black/35 border border-slate-200 dark:border-[#2C323E] shrink-0">
    {options.map((opt) => {
      const active = opt.id === value;
      return (
        <button
          key={opt.id}
          type="button"
          onClick={() => onChange(opt.id)}
          className={`px-2.5 py-1 rounded text-xs transition-colors whitespace-nowrap ${
            active ? 'text-white font-medium' : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
          }`}
          style={active ? { backgroundColor: accent } : undefined}
        >
          {opt.label}
        </button>
      );
    })}
  </div>
);

const SettingRow: React.FC<{
  title: string;
  desc?: string;
  children: React.ReactNode;
}> = ({ title, desc, children }) => (
  <div className="py-3 px-3.5 flex items-center justify-between gap-4 border-b last:border-b-0 border-slate-200/80 dark:border-[#2C323E]/80">
    <div className="min-w-0">
      <div className="text-xs font-medium text-slate-900 dark:text-slate-100">{title}</div>
      {desc && <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{desc}</div>}
    </div>
    <div className="shrink-0">{children}</div>
  </div>
);

export const SettingsTweaksApp: React.FC<{ launchArgs?: Record<string, string> }> = ({ launchArgs }) => {
  const {
    settings,
    updateSettings,
    updateTweak,
    resetTweak,
    resetAllTweaks,
    applyThemePreset,
    applyPerformanceProfile,
    windows,
    focusWindow,
    closeWindow,
    vfsNodes,
    notes,
    exportWorkspaceJson,
    importWorkspaceJson,
    resetWorkspaceData,
    notify,
  } = useVelo();

  const isOnline = useOnlineStatus();
  const { isInstallable, isInstalled, install } = usePWAInstall();

  const mapTab = (raw?: string): SettingsSection => {
    if (raw === 'backup' || raw === 'storage') return 'storage';
    if (raw === 'monitor') return 'monitor';
    if (raw === 'performance') return 'performance';
    if (raw === 'tweaks') return 'tweaks';
    if (raw === 'themes') return 'themes';
    if (raw === 'wallpaper') return 'wallpaper';
    if (raw === 'about') return 'about';
    return 'desktop';
  };

  const [section, setSection] = useState<SettingsSection>(() => mapTab(launchArgs?.tab));
  const [sidebarSearch, setSidebarSearch] = useState('');
  const [cssDraft, setCssDraft] = useState(settings.customCss);
  const [confirmFactoryReset, setConfirmFactoryReset] = useState(false);
  const restoreInputRef = useRef<HTMLInputElement | null>(null);
  const wallpaperInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setCssDraft(settings.customCss);
  }, [settings.customCss]);

  useEffect(() => {
    if (launchArgs?.tab) {
      setSection(mapTab(launchArgs.tab));
    }
  }, [launchArgs?.tab]);

  const [fps, setFps] = useState<number>(60);
  const [domNodes, setDomNodes] = useState<number>(0);
  const [storageInfo, setStorageInfo] = useState<{ usedMb: string; quotaMb: string } | null>(null);
  const [heapInfo, setHeapInfo] = useState<{ usedMb: number; limitMb: number } | null>(null);
  const [batteryInfo, setBatteryInfo] = useState<{ level: number; charging: boolean } | null>(null);

  useEffect(() => {
    if (section !== 'monitor') return;
    let raf = 0;
    let frames = 0;
    let lastSample = performance.now();

    const loop = (now: number) => {
      frames++;
      if (now - lastSample >= 500) {
        setFps(Math.round((frames * 1000) / (now - lastSample)));
        frames = 0;
        lastSample = now;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    const sampleMetrics = () => {
      setDomNodes(document.getElementsByTagName('*').length);
      const perfMem = (performance as unknown as {
        memory?: { usedJSHeapSize: number; jsHeapSizeLimit: number };
      }).memory;
      if (perfMem) {
        setHeapInfo({
          usedMb: Math.round(perfMem.usedJSHeapSize / (1024 * 1024)),
          limitMb: Math.round(perfMem.jsHeapSizeLimit / (1024 * 1024)),
        });
      }
      if (navigator.storage?.estimate) {
        navigator.storage.estimate().then((est) => {
          setStorageInfo({
            usedMb: ((est.usage || 0) / (1024 * 1024)).toFixed(2),
            quotaMb: ((est.quota || 0) / (1024 * 1024)).toFixed(0),
          });
        }).catch(() => {});
      }
    };

    sampleMetrics();
    const timer = window.setInterval(sampleMetrics, settings.monitorPollMs);

    const nav = navigator as unknown as {
      getBattery?: () => Promise<{ level: number; charging: boolean }>;
    };
    if (nav.getBattery) {
      nav.getBattery().then((b) => setBatteryInfo({ level: Math.round(b.level * 100), charging: b.charging })).catch(() => {});
    }

    return () => {
      cancelAnimationFrame(raf);
      window.clearInterval(timer);
    };
  }, [section, settings.monitorPollMs]);

  const handleExportWorkspace = () => {
    const json = exportWorkspaceJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `velo-backup-${new Date().toISOString().slice(0, 10)}.velo.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Exported .velo.json backup');
  };

  const handleImportWorkspace = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      await importWorkspaceJson(text);
    } catch {
      notify('Invalid workspace backup file');
    }
    e.target.value = '';
  };

  const handleWallpaperUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        updateSettings({ wallpaper: 'custom-image', wallpaperImageData: reader.result });
        notify('Custom wallpaper applied');
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const navItems: { id: SettingsSection; label: string; keywords: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'desktop', label: 'Desktop', keywords: 'accent icons zen clock size position', icon: Monitor },
    { id: 'themes', label: 'Themes & Colors', keywords: 'preset dark light color font css scale', icon: Palette },
    { id: 'wallpaper', label: 'Wallpaper', keywords: 'waves grid dots mesh image background', icon: ImageIcon },
    { id: 'tweaks', label: 'Shell Mods', keywords: 'taskbar dock window border shadow blur tile launcher', icon: Sliders },
    { id: 'performance', label: 'Performance', keywords: 'dogshit low end mid ranged ultra light balanced beefy pc chromebook animation dimmer', icon: Zap },
    { id: 'monitor', label: 'System Monitor', keywords: 'cpu memory fps processes tasks battery', icon: Activity },
    { id: 'storage', label: 'Storage & Offline', keywords: 'pwa install backup export import reset', icon: HardDrive },
    { id: 'about', label: 'About', keywords: 'github pages shortcuts help version', icon: Info },
  ];

  const q = sidebarSearch.trim().toLowerCase();
  const visibleNav = q
    ? navItems.filter((n) => n.label.toLowerCase().includes(q) || n.keywords.includes(q))
    : navItems;

  const navDeviceMemory = (navigator as unknown as { deviceMemory?: number }).deviceMemory;

  const renderTweakHeader = (key: keyof TweakConfig, title: string) => (
    <div className="flex items-center justify-between mb-1.5">
      <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
        {title}
      </span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => resetTweak(key)}
          title="Reset tweak"
          className="text-[11px] text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 flex items-center gap-1"
        >
          <RotateCcw className="w-3 h-3" />
          <span>Reset</span>
        </button>
        <Toggle
          checked={settings.tweaks[key].enabled}
          accent={settings.accentColor}
          onChange={(v) => updateTweak(key, { enabled: v } as never)}
        />
      </div>
    </div>
  );

  return (
    <div className="flex h-full bg-transparent text-slate-900 dark:text-slate-100">
      {/* Left Navigation Sidebar (Lumen-inspired) */}
      <aside className="w-48 sm:w-52 shrink-0 border-r border-slate-200/80 dark:border-[#2C323E] bg-black/[0.03] dark:bg-black/25 flex flex-col p-2.5 gap-2">
        <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-md border border-slate-300/80 dark:border-[#2C323E] bg-white/70 dark:bg-black/25">
          <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <input
            type="text"
            value={sidebarSearch}
            onChange={(e) => setSidebarSearch(e.target.value)}
            placeholder="Search settings"
            className="w-full text-xs bg-transparent outline-none placeholder:text-slate-400"
          />
        </div>

        <nav className="flex-1 overflow-y-auto space-y-0.5">
          {visibleNav.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`w-full px-2.5 py-2 rounded-md flex items-center gap-2.5 text-xs transition-colors text-left ${
                  active
                    ? 'font-medium text-slate-900 dark:text-white'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-black/5 dark:hover:bg-white/5 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
                style={active ? { backgroundColor: `${settings.accentColor}26` } : undefined}
              >
                <span style={active ? { color: settings.accentColor } : undefined}>
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                </span>
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </aside>

      {/* Main Settings Content */}
      <main className="flex-1 min-w-0 overflow-y-auto p-5">
        <div key={section} className="velo-section-in space-y-5">
        {section === 'desktop' && (
          <>
            <h1 className="font-display text-lg font-bold">Desktop</h1>

            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                Appearance
              </div>
              <div className="rounded-lg border border-slate-200/80 dark:border-[#2C323E] bg-black/[0.02] dark:bg-black/20">
                <SettingRow title="Accent colour" desc="Highlights, switches, active indicators and selections.">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {ACCENT_SWATCHES.map((sw) => (
                      <button
                        key={sw.hex}
                        type="button"
                        onClick={() => updateSettings({ accentColor: sw.hex, presetId: 'custom' })}
                        title={sw.name}
                        className={`w-5 h-5 rounded-full transition-transform ${
                          settings.accentColor.toLowerCase() === sw.hex.toLowerCase()
                            ? 'ring-2 ring-offset-2 ring-slate-900 dark:ring-white ring-offset-transparent scale-110'
                            : 'hover:scale-105'
                        }`}
                        style={{ backgroundColor: sw.hex }}
                      />
                    ))}
                    <input
                      type="color"
                      value={settings.accentColor}
                      onChange={(e) => updateSettings({ accentColor: e.target.value, presetId: 'custom' })}
                      title="Custom accent color"
                      className="w-5 h-5 p-0 border-0 bg-transparent cursor-pointer ml-1"
                    />
                  </div>
                </SettingRow>

                <SettingRow title="Show desktop icons" desc="Off gives the wallpaper the whole screen. Ctrl+Shift+D toggles it anywhere.">
                  <Toggle
                    checked={settings.tweaks.desktopIcons.enabled}
                    accent={settings.accentColor}
                    onChange={(v) => updateTweak('desktopIcons', { enabled: v })}
                  />
                </SettingRow>

                <SettingRow title="Icon size" desc="Adjust desktop shortcut tile scale.">
                  <div className="flex items-center gap-2.5">
                    <input
                      type="range"
                      min={70}
                      max={140}
                      step={5}
                      value={settings.tweaks.desktopIcons.sizePct}
                      onChange={(e) => updateTweak('desktopIcons', { sizePct: Number(e.target.value) })}
                      className="w-28"
                    />
                    <span className="font-mono-velo text-xs w-10 text-right">{settings.tweaks.desktopIcons.sizePct}%</span>
                  </div>
                </SettingRow>

                <SettingRow title="Icon arrangement" desc="Top horizontal strip or classic left column.">
                  <Segmented
                    value={settings.tweaks.desktopIcons.layout}
                    accent={settings.accentColor}
                    options={[
                      { id: 'row', label: 'Top Row' },
                      { id: 'column', label: 'Column' },
                    ]}
                    onChange={(v) => updateTweak('desktopIcons', { layout: v as 'row' | 'column' })}
                  />
                </SettingRow>

                <SettingRow title="Zen mode" desc="Icons, dock and menu bar step aside; hover screen edge to reveal. Ctrl+Shift+Z.">
                  <Toggle
                    checked={settings.zenMode}
                    accent={settings.accentColor}
                    onChange={(v) => updateSettings({ zenMode: v })}
                  />
                </SettingRow>
              </div>
            </div>

            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                Wallpaper Clock
              </div>
              <div className="rounded-lg border border-slate-200/80 dark:border-[#2C323E] bg-black/[0.02] dark:bg-black/20">
                <SettingRow title="Clock" desc="A crisp clock painted straight onto the desktop wallpaper.">
                  <Segmented
                    value={settings.tweaks.wallpaperClock.size}
                    accent={settings.accentColor}
                    options={[
                      { id: 'off', label: 'Off' },
                      { id: 'small', label: 'Small' },
                      { id: 'large', label: 'Large' },
                    ]}
                    onChange={(v) => updateTweak('wallpaperClock', { size: v as 'off' | 'small' | 'large', enabled: v !== 'off' })}
                  />
                </SettingRow>

                <SettingRow title="Horizontal position" desc="Horizontal placement on the desktop.">
                  <Segmented
                    value={settings.tweaks.wallpaperClock.alignX}
                    accent={settings.accentColor}
                    options={[
                      { id: 'left', label: 'Left' },
                      { id: 'center', label: 'Centre' },
                      { id: 'right', label: 'Right' },
                    ]}
                    onChange={(v) => updateTweak('wallpaperClock', { alignX: v as 'left' | 'center' | 'right' })}
                  />
                </SettingRow>

                <SettingRow title="Vertical height" desc="Where down the screen it sits.">
                  <Segmented
                    value={settings.tweaks.wallpaperClock.alignY}
                    accent={settings.accentColor}
                    options={[
                      { id: 'top', label: 'Top' },
                      { id: 'center', label: 'Centre' },
                      { id: 'bottom', label: 'Bottom' },
                    ]}
                    onChange={(v) => updateTweak('wallpaperClock', { alignY: v as 'top' | 'center' | 'bottom' })}
                  />
                </SettingRow>

                <SettingRow title="Show date below clock" desc="Displays full weekday, month, and day.">
                  <Toggle
                    checked={settings.tweaks.wallpaperClock.showDate}
                    accent={settings.accentColor}
                    onChange={(v) => updateTweak('wallpaperClock', { showDate: v })}
                  />
                </SettingRow>
              </div>
            </div>
          </>
        )}

        {section === 'themes' && (
          <>
            <h1 className="font-display text-lg font-bold">Themes & Colors</h1>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {THEME_PRESETS.map((preset) => {
                const active = settings.presetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => applyThemePreset(preset.id)}
                    className={`p-3 rounded-lg border text-left transition-colors ${
                      active
                        ? 'border-2 bg-black/[0.04] dark:bg-white/[0.05]'
                        : 'border-slate-200 dark:border-[#2C323E] hover:bg-black/[0.03] dark:hover:bg-white/[0.03]'
                    }`}
                    style={active ? { borderColor: settings.accentColor } : undefined}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold truncate">{preset.name}</span>
                      <span className="flex items-center gap-1 shrink-0">
                        <span className="w-2.5 h-2.5 rounded-full border border-black/20" style={{ backgroundColor: preset.desktopColor }} />
                        <span className="w-2.5 h-2.5 rounded-full border border-black/20" style={{ backgroundColor: preset.accentColor }} />
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">{preset.desc}</div>
                  </button>
                );
              })}
            </div>

            <div className="rounded-lg border border-slate-200/80 dark:border-[#2C323E] bg-black/[0.02] dark:bg-black/20">
              <SettingRow title="Color posture" desc="Dark or light system surfaces and typography.">
                <Segmented
                  value={settings.theme}
                  accent={settings.accentColor}
                  options={[
                    { id: 'dark', label: 'Dark' },
                    { id: 'light', label: 'Light' },
                  ]}
                  onChange={(v) => updateSettings({ theme: v as 'dark' | 'light' })}
                />
              </SettingRow>

              <SettingRow title="UI Font family" desc="Switch between geometric sans, system, or full monospace.">
                <Segmented
                  value={settings.uiFont}
                  accent={settings.accentColor}
                  options={[
                    { id: 'sans', label: 'DM Sans' },
                    { id: 'display', label: 'Jakarta' },
                    { id: 'system', label: 'System' },
                    { id: 'mono', label: 'Mono' },
                  ]}
                  onChange={(v) => updateSettings({ uiFont: v as UiFontChoice })}
                />
              </SettingRow>

              <SettingRow title="UI Scale" desc="Scale typography and spacing for 11-inch Chromebooks or 4K panels.">
                <div className="flex items-center gap-2">
                  <input
                    type="range"
                    min={85}
                    max={115}
                    step={5}
                    value={settings.uiScale}
                    onChange={(e) => updateSettings({ uiScale: Number(e.target.value) })}
                    className="w-28"
                  />
                  <span className="font-mono-velo text-xs w-10 text-right">{settings.uiScale}%</span>
                </div>
              </SettingRow>
            </div>

            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                5-Channel Surface Studio
              </div>
              <div className="p-3.5 rounded-lg border border-slate-200/80 dark:border-[#2C323E] bg-black/[0.02] dark:bg-black/20 grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                {(
                  [
                    ['accentColor', 'Accent'],
                    ['desktopColor', 'Desktop'],
                    ['windowColor', 'Window'],
                    ['chromeColor', 'Titlebar'],
                    ['taskbarColor', 'Dock / Bar'],
                  ] as const
                ).map(([field, label]) => (
                  <label key={field} className="flex flex-col gap-1 cursor-pointer">
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">{label}</span>
                    <div className="flex items-center gap-1.5 px-2 py-1.5 rounded border border-slate-300 dark:border-[#2C323E] bg-white/60 dark:bg-black/30">
                      <input
                        type="color"
                        value={settings[field]}
                        onChange={(e) => updateSettings({ [field]: e.target.value, presetId: 'custom' })}
                        className="w-4 h-4 p-0 border-0 bg-transparent cursor-pointer shrink-0"
                      />
                      <span className="font-mono-velo text-[11px] uppercase truncate">{settings[field]}</span>
                    </div>
                  </label>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-1.5">
                  <Code2 className="w-3.5 h-3.5" style={{ color: settings.accentColor }} />
                  <span className="text-xs font-semibold">Custom Shell CSS</span>
                </div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {CUSTOM_CSS_SNIPPETS.map((sn) => (
                    <button
                      key={sn.name}
                      type="button"
                      onClick={() => {
                        const next = cssDraft ? `${cssDraft}\n\n${sn.css}` : sn.css;
                        setCssDraft(next);
                        updateSettings({ customCss: next });
                        notify(`Inserted ${sn.name}`);
                      }}
                      className="px-2 py-0.5 rounded border border-slate-300 dark:border-[#2C323E] hover:bg-black/5 dark:hover:bg-white/10 text-[11px]"
                    >
                      + {sn.name}
                    </button>
                  ))}
                </div>
              </div>
              <textarea
                value={cssDraft}
                onChange={(e) => setCssDraft(e.target.value)}
                rows={4}
                spellCheck={false}
                placeholder="/* Target .velo-window, .velo-taskbar-btn, .velo-desktop-canvas */"
                className="w-full p-2.5 rounded-lg border border-slate-300 dark:border-[#2C323E] bg-black/[0.03] dark:bg-black/30 font-mono-velo text-xs outline-none resize-y"
              />
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    updateSettings({ customCss: cssDraft });
                    notify('Applied Custom CSS');
                  }}
                  className="px-3 py-1.5 rounded text-xs font-medium text-white"
                  style={{ backgroundColor: settings.accentColor }}
                >
                  Apply CSS
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCssDraft('');
                    updateSettings({ customCss: '' });
                    notify('Cleared Custom CSS');
                  }}
                  className="px-3 py-1.5 rounded border border-slate-300 dark:border-[#2C323E] text-xs"
                >
                  Clear
                </button>
              </div>
            </div>
          </>
        )}

        {section === 'wallpaper' && (
          <>
            <h1 className="font-display text-lg font-bold">Wallpaper</h1>

            <div className="rounded-lg border border-slate-200/80 dark:border-[#2C323E] bg-black/[0.02] dark:bg-black/20">
              <SettingRow title="Pattern & Style" desc="Vector Waves and CSS patterns run with zero GPU blur overhead.">
                <div className="flex items-center gap-1.5 flex-wrap justify-end max-w-xs">
                  {(['waves', 'mesh', 'grid', 'dots', 'blueprint', 'horizon', 'solid'] as const).map((wp) => (
                    <button
                      key={wp}
                      type="button"
                      onClick={() => updateSettings({ wallpaper: wp })}
                      className={`px-2.5 py-1 rounded text-xs capitalize border ${
                        settings.wallpaper === wp
                          ? 'text-white border-transparent font-medium'
                          : 'border-slate-300 dark:border-[#2C323E]'
                      }`}
                      style={settings.wallpaper === wp ? { backgroundColor: settings.accentColor } : undefined}
                    >
                      {wp}
                    </button>
                  ))}
                  {settings.wallpaperImageData && (
                    <button
                      type="button"
                      onClick={() => updateSettings({ wallpaper: 'custom-image' })}
                      className={`px-2.5 py-1 rounded text-xs border ${
                        settings.wallpaper === 'custom-image'
                          ? 'text-white border-transparent font-medium'
                          : 'border-slate-300 dark:border-[#2C323E]'
                      }`}
                      style={settings.wallpaper === 'custom-image' ? { backgroundColor: settings.accentColor } : undefined}
                    >
                      Custom Photo
                    </button>
                  )}
                </div>
              </SettingRow>

              <SettingRow title="Upload custom photo" desc="Stored offline locally in your browser.">
                <>
                  <button
                    type="button"
                    onClick={() => wallpaperInputRef.current?.click()}
                    className="px-3 py-1.5 rounded border border-slate-300 dark:border-[#2C323E] hover:bg-black/5 dark:hover:bg-white/10 text-xs flex items-center gap-1.5"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Choose Image</span>
                  </button>
                  <input
                    ref={wallpaperInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleWallpaperUpload}
                    className="hidden"
                  />
                </>
              </SettingRow>

              <SettingRow title="Pattern intensity" desc="Controls grid & dot pattern contrast.">
                <div className="flex items-center gap-2">
                  <input
                    type="range"
                    min={20}
                    max={200}
                    value={settings.wallpaperPatternOpacity}
                    onChange={(e) => updateSettings({ wallpaperPatternOpacity: Number(e.target.value) })}
                    className="w-28"
                  />
                  <span className="font-mono-velo text-xs w-10 text-right">{settings.wallpaperPatternOpacity}%</span>
                </div>
              </SettingRow>
            </div>
          </>
        )}

        {section === 'tweaks' && (
          <>
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div>
                <h1 className="font-display text-lg font-bold">Shell Mods</h1>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Built-in shell mods for desktop layout, window chrome, dock, and tiling.
                </p>
              </div>
              <button
                type="button"
                onClick={resetAllTweaks}
                className="px-2.5 py-1.5 rounded border border-slate-300 dark:border-[#2C323E] hover:bg-black/5 dark:hover:bg-white/10 text-xs flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset All Tweaks</span>
              </button>
            </div>

            {/* Shell & Dock Styler */}
            <div>
              {renderTweakHeader('taskbarStyler', 'Shell Layout & Dock Styler')}
              <div className="rounded-lg border border-slate-200/80 dark:border-[#2C323E] bg-black/[0.02] dark:bg-black/20">
                <SettingRow title="Shell architecture" desc="Menu Bar + Floating Dock, classic Single Bar, or Split Islands.">
                  <Segmented
                    value={settings.tweaks.taskbarStyler.shellLayout}
                    accent={settings.accentColor}
                    options={[
                      { id: 'top-bar-dock', label: 'Bar + Dock' },
                      { id: 'single-bar', label: 'Single Bar' },
                      { id: 'islands', label: 'Islands' },
                    ]}
                    onChange={(v) =>
                      updateTweak('taskbarStyler', {
                        shellLayout: v as 'top-bar-dock' | 'single-bar' | 'islands',
                        layout: v === 'islands' ? 'islands' : v === 'top-bar-dock' ? 'dock' : 'bar',
                      })
                    }
                  />
                </SettingRow>

                {settings.tweaks.taskbarStyler.shellLayout !== 'top-bar-dock' && (
                  <SettingRow title="Bar edge position" desc="Dock or pin taskbar to any screen edge.">
                    <Segmented
                      value={settings.tweaks.taskbarStyler.position}
                      accent={settings.accentColor}
                      options={[
                        { id: 'bottom', label: 'Bottom' },
                        { id: 'top', label: 'Top' },
                        { id: 'left', label: 'Left' },
                        { id: 'right', label: 'Right' },
                      ]}
                      onChange={(v) => updateTweak('taskbarStyler', { position: v as 'bottom' | 'top' | 'left' | 'right' })}
                    />
                  </SettingRow>
                )}

                <SettingRow title="Density" desc="Controls dock / taskbar icon and height sizing.">
                  <Segmented
                    value={settings.tweaks.taskbarStyler.density}
                    accent={settings.accentColor}
                    options={[
                      { id: 'compact', label: 'Compact' },
                      { id: 'standard', label: 'Standard' },
                      { id: 'roomy', label: 'Roomy' },
                    ]}
                    onChange={(v) => updateTweak('taskbarStyler', { density: v as 'compact' | 'standard' | 'roomy' })}
                  />
                </SettingRow>

                <SettingRow title="Dock hover magnification" desc="Scales dock icons smoothly on hover.">
                  <Toggle
                    checked={settings.tweaks.taskbarStyler.dockMagnify}
                    accent={settings.accentColor}
                    onChange={(v) => updateTweak('taskbarStyler', { dockMagnify: v })}
                  />
                </SettingRow>

                <SettingRow title="Corner radius" desc="Adjust dock or taskbar roundness.">
                  <div className="flex items-center gap-2">
                    <input
                      type="range"
                      min={0}
                      max={20}
                      value={settings.tweaks.taskbarStyler.cornerRadius}
                      onChange={(e) => updateTweak('taskbarStyler', { cornerRadius: Number(e.target.value) })}
                      className="w-28"
                    />
                    <span className="font-mono-velo text-xs w-8 text-right">{settings.tweaks.taskbarStyler.cornerRadius}px</span>
                  </div>
                </SettingRow>
              </div>
            </div>

            {/* Window Chrome */}
            <div>
              {renderTweakHeader('windowChrome', 'Window Chrome, Shadows & Controls')}
              <div className="rounded-lg border border-slate-200/80 dark:border-[#2C323E] bg-black/[0.02] dark:bg-black/20">
                <SettingRow title="Control buttons style" desc="Traffic-light dots, standard icons, or minimal ASCII.">
                  <Segmented
                    value={settings.tweaks.windowChrome.buttonStyle}
                    accent={settings.accentColor}
                    options={[
                      { id: 'dots', label: 'Dots' },
                      { id: 'icons', label: 'Icons' },
                      { id: 'minimal', label: 'Minimal' },
                    ]}
                    onChange={(v) => updateTweak('windowChrome', { buttonStyle: v as 'dots' | 'icons' | 'minimal' })}
                  />
                </SettingRow>

                <SettingRow title="Titlebar alignment & controls side" desc="Position title and window controls.">
                  <div className="flex items-center gap-2 flex-wrap justify-end">
                    <Segmented
                      value={settings.tweaks.windowChrome.titleAlign}
                      accent={settings.accentColor}
                      options={[
                        { id: 'left', label: 'Title Left' },
                        { id: 'center', label: 'Center' },
                      ]}
                      onChange={(v) => updateTweak('windowChrome', { titleAlign: v as 'left' | 'center' })}
                    />
                    <Segmented
                      value={settings.tweaks.windowChrome.buttonSide}
                      accent={settings.accentColor}
                      options={[
                        { id: 'right', label: 'Btns Right' },
                        { id: 'left', label: 'Left' },
                      ]}
                      onChange={(v) => updateTweak('windowChrome', { buttonSide: v as 'right' | 'left' })}
                    />
                  </div>
                </SettingRow>

                <SettingRow title="Window corner radius" desc="0px for sharp tiling or up to 20px rounded.">
                  <div className="flex items-center gap-2">
                    <input
                      type="range"
                      min={0}
                      max={20}
                      value={settings.tweaks.windowChrome.cornerRadius}
                      onChange={(e) => updateTweak('windowChrome', { cornerRadius: Number(e.target.value) })}
                      className="w-28"
                    />
                    <span className="font-mono-velo text-xs w-8 text-right">{settings.tweaks.windowChrome.cornerRadius}px</span>
                  </div>
                </SettingRow>

                <SettingRow title="Shadow elevation" desc="None for Chromebook speed, or Crisp/Deep/Glow.">
                  <Segmented
                    value={settings.tweaks.windowChrome.shadowLevel}
                    accent={settings.accentColor}
                    options={[
                      { id: 'none', label: 'None' },
                      { id: 'crisp', label: 'Crisp' },
                      { id: 'deep', label: 'Deep' },
                      { id: 'glow', label: 'Glow' },
                    ]}
                    onChange={(v) => updateTweak('windowChrome', { shadowLevel: v as 'none' | 'crisp' | 'deep' | 'glow' })}
                  />
                </SettingRow>

                <SettingRow title="Active accent border" desc="Highlight the focused window border with your accent color.">
                  <Toggle
                    checked={settings.tweaks.windowChrome.activeAccentBorder}
                    accent={settings.accentColor}
                    onChange={(v) => updateTweak('windowChrome', { activeAccentBorder: v })}
                  />
                </SettingRow>
              </div>
            </div>

            {/* Translucent Glass */}
            <div>
              {renderTweakHeader('translucentChrome', 'Translucent Glass & Blur Engine')}
              <div className="rounded-lg border border-slate-200/80 dark:border-[#2C323E] bg-black/[0.02] dark:bg-black/20">
                <SettingRow title="Window opacity" desc="Transparency level when translucent glass is active.">
                  <div className="flex items-center gap-2">
                    <input
                      type="range"
                      min={55}
                      max={100}
                      value={settings.tweaks.translucentChrome.windowOpacity}
                      onChange={(e) => updateTweak('translucentChrome', { windowOpacity: Number(e.target.value) })}
                      className="w-28"
                    />
                    <span className="font-mono-velo text-xs w-10 text-right">{settings.tweaks.translucentChrome.windowOpacity}%</span>
                  </div>
                </SettingRow>

                <SettingRow title="Backdrop blur radius" desc="Keep disabled on Dogshit tier; great on Mid Ranged +.">
                  <div className="flex items-center gap-2">
                    <input
                      type="range"
                      min={0}
                      max={24}
                      value={settings.tweaks.translucentChrome.blurPx}
                      onChange={(e) => updateTweak('translucentChrome', { blurPx: Number(e.target.value) })}
                      className="w-28"
                    />
                    <span className="font-mono-velo text-xs w-8 text-right">{settings.tweaks.translucentChrome.blurPx}px</span>
                  </div>
                </SettingRow>
              </div>
            </div>

            {/* Auto-Tile & Clock */}
            <div>
              {renderTweakHeader('autoTile', 'Auto-Tile & Edge-Snap Engine')}
              <div className="rounded-lg border border-slate-200/80 dark:border-[#2C323E] bg-black/[0.02] dark:bg-black/20">
                <SettingRow title="Tiling algorithm" desc="How open windows split the work area when Auto-Tile is ON.">
                  <Segmented
                    value={settings.tweaks.autoTile.algorithm}
                    accent={settings.accentColor}
                    options={[
                      { id: 'master-stack', label: 'Master' },
                      { id: 'grid', label: 'Grid' },
                      { id: 'columns', label: 'Columns' },
                    ]}
                    onChange={(v) => updateTweak('autoTile', { algorithm: v as 'master-stack' | 'grid' | 'columns' })}
                  />
                </SettingRow>
                <SettingRow title="Tile gap" desc="Spacing between tiled windows.">
                  <div className="flex items-center gap-2">
                    <input
                      type="range"
                      min={0}
                      max={24}
                      value={settings.tweaks.autoTile.gap}
                      onChange={(e) => updateTweak('autoTile', { gap: Number(e.target.value) })}
                      className="w-28"
                    />
                    <span className="font-mono-velo text-xs w-8 text-right">{settings.tweaks.autoTile.gap}px</span>
                  </div>
                </SettingRow>
              </div>
            </div>

            <div>
              {renderTweakHeader('clockMetrics', 'Clock & Inline Telemetry')}
              <div className="rounded-lg border border-slate-200/80 dark:border-[#2C323E] bg-black/[0.02] dark:bg-black/20 p-3 grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
                {(
                  [
                    ['format24h', '24-Hour Clock'],
                    ['showSeconds', 'Show Seconds'],
                    ['showDate', 'Show Date'],
                    ['showWeekday', 'Show Weekday'],
                    ['inlineFps', 'Inline Live FPS'],
                    ['inlineBattery', 'Inline Battery %'],
                    ['inlineMemory', 'Inline JS Heap MB'],
                    ['inlineWindowCount', 'Window Count'],
                  ] as const
                ).map(([field, label]) => (
                  <label key={field} className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings.tweaks.clockMetrics[field]}
                      onChange={(e) => updateTweak('clockMetrics', { [field]: e.target.checked })}
                    />
                    <span>{label}</span>
                  </label>
                ))}
              </div>
            </div>
          </>
        )}

        {section === 'performance' && (
          <>
            <h1 className="font-display text-lg font-bold">Performance Tiers</h1>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <button
                type="button"
                onClick={() => applyPerformanceProfile('ultra-light')}
                className={`p-3.5 rounded-lg border text-left transition-colors ${
                  settings.performanceProfile === 'ultra-light'
                    ? 'border-2 bg-black/[0.04] dark:bg-white/[0.04]'
                    : 'border-slate-200 dark:border-[#2C323E] hover:bg-black/[0.02] dark:hover:bg-white/[0.02]'
                }`}
                style={settings.performanceProfile === 'ultra-light' ? { borderColor: settings.accentColor } : undefined}
              >
                <div className="text-xs font-semibold">Dogshit</div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5 space-y-1">
                  <div>· Zero backdrop blur & zero shadows</div>
                  <div>· Sharp 0px corners + GPU motion</div>
                  <div>· 5s low-wakeup telemetry polling</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => applyPerformanceProfile('balanced')}
                className={`p-3.5 rounded-lg border text-left transition-colors ${
                  settings.performanceProfile === 'balanced'
                    ? 'border-2 bg-black/[0.04] dark:bg-white/[0.04]'
                    : 'border-slate-200 dark:border-[#2C323E] hover:bg-black/[0.02] dark:hover:bg-white/[0.02]'
                }`}
                style={settings.performanceProfile === 'balanced' ? { borderColor: settings.accentColor } : undefined}
              >
                <div className="text-xs font-semibold">Low End</div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5 space-y-1">
                  <div>· Crisp window elevation shadows</div>
                  <div>· 8px rounded corners + 150ms motion</div>
                  <div>· Zero blur · 1s telemetry polling</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => applyPerformanceProfile('beefy')}
                className={`p-3.5 rounded-lg border text-left transition-colors ${
                  settings.performanceProfile === 'beefy'
                    ? 'border-2 bg-black/[0.04] dark:bg-white/[0.04]'
                    : 'border-slate-200 dark:border-[#2C323E] hover:bg-black/[0.02] dark:hover:bg-white/[0.02]'
                }`}
                style={settings.performanceProfile === 'beefy' ? { borderColor: settings.accentColor } : undefined}
              >
                <div className="text-xs font-semibold">Mid Ranged +</div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5 space-y-1">
                  <div>· Frosted 16px glass blur + saturation</div>
                  <div>· Deep shadows, dock magnify & close anim</div>
                  <div>· 10px radii · 350ms live telemetry</div>
                </div>
              </button>
            </div>

            <div className="rounded-lg border border-slate-200/80 dark:border-[#2C323E] bg-black/[0.02] dark:bg-black/20">
              <SettingRow title="Disable UI animations" desc="Instant state transitions with zero motion overhead.">
                <Toggle
                  checked={settings.disableAnimations}
                  accent={settings.accentColor}
                  onChange={(v) => updateSettings({ disableAnimations: v, performanceProfile: 'custom' })}
                />
              </SettingRow>
              <SettingRow title="Telemetry poll interval" desc="How frequently System Monitor samples stats.">
                <Segmented
                  value={String(settings.monitorPollMs)}
                  accent={settings.accentColor}
                  options={[
                    { id: '350', label: '350ms' },
                    { id: '1000', label: '1s' },
                    { id: '2500', label: '2.5s' },
                    { id: '5000', label: '5s' },
                  ]}
                  onChange={(v) => updateSettings({ monitorPollMs: Number(v), performanceProfile: 'custom' })}
                />
              </SettingRow>
              <SettingRow title="Software screen dimmer" desc="Lower screen brightness overlay for night reading.">
                <div className="flex items-center gap-2">
                  <input
                    type="range"
                    min={35}
                    max={100}
                    value={settings.brightness}
                    onChange={(e) => updateSettings({ brightness: Number(e.target.value) })}
                    className="w-28"
                  />
                  <span className="font-mono-velo text-xs w-10 text-right">{settings.brightness}%</span>
                </div>
              </SettingRow>
            </div>
          </>
        )}

        {section === 'monitor' && (
          <>
            <h1 className="font-display text-lg font-bold">System Monitor</h1>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div className="p-3 rounded-lg border border-slate-200 dark:border-[#2C323E] bg-black/[0.02] dark:bg-black/20">
                <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
                  <Cpu className="w-3.5 h-3.5" />
                  <span>CPU Threads</span>
                </div>
                <div className="mt-1 font-mono-velo text-base font-semibold">{navigator.hardwareConcurrency || 'N/A'}</div>
              </div>
              <div className="p-3 rounded-lg border border-slate-200 dark:border-[#2C323E] bg-black/[0.02] dark:bg-black/20">
                <div className="text-[11px] text-slate-500">Device Memory</div>
                <div className="mt-1 font-mono-velo text-base font-semibold">{navDeviceMemory ? `${navDeviceMemory} GB` : 'Restricted'}</div>
              </div>
              <div className="p-3 rounded-lg border border-slate-200 dark:border-[#2C323E] bg-black/[0.02] dark:bg-black/20">
                <div className="text-[11px] text-slate-500">Render Frame Rate</div>
                <div className="mt-1 font-mono-velo text-base font-semibold">{fps} FPS</div>
              </div>
              <div className="p-3 rounded-lg border border-slate-200 dark:border-[#2C323E] bg-black/[0.02] dark:bg-black/20">
                <div className="text-[11px] text-slate-500">JS Heap (Chromium)</div>
                <div className="mt-1 font-mono-velo text-sm font-semibold">
                  {heapInfo ? `${heapInfo.usedMb} / ${heapInfo.limitMb} MB` : 'Unavailable'}
                </div>
              </div>
              <div className="p-3 rounded-lg border border-slate-200 dark:border-[#2C323E] bg-black/[0.02] dark:bg-black/20">
                <div className="text-[11px] text-slate-500">IndexedDB Quota</div>
                <div className="mt-1 font-mono-velo text-sm font-semibold">
                  {storageInfo ? `${storageInfo.usedMb} / ${storageInfo.quotaMb} MB` : 'Calculating...'}
                </div>
              </div>
              <div className="p-3 rounded-lg border border-slate-200 dark:border-[#2C323E] bg-black/[0.02] dark:bg-black/20">
                <div className="text-[11px] text-slate-500">DOM Nodes · Battery</div>
                <div className="mt-1 font-mono-velo text-sm font-semibold">
                  {domNodes} · {batteryInfo ? `${batteryInfo.level}%` : 'AC/N/A'}
                </div>
              </div>
            </div>

            <div className="border border-slate-200 dark:border-[#2C323E] rounded-lg overflow-hidden">
              <div className="px-3.5 py-2 bg-black/[0.03] dark:bg-black/25 border-b border-slate-200 dark:border-[#2C323E] flex items-center justify-between">
                <span className="text-xs font-semibold">Active Windows ({windows.length})</span>
                <span className="text-[11px] text-slate-500 font-mono-velo">
                  {vfsNodes.length} VFS nodes · {notes.length} notes
                </span>
              </div>
              {windows.length === 0 ? (
                <div className="p-4 text-center text-xs text-slate-500">No open windows</div>
              ) : (
                <div className="divide-y divide-slate-200/80 dark:divide-[#232833]">
                  {windows.map((w) => (
                    <div key={w.id} className="px-3.5 py-2 flex items-center justify-between gap-3 text-xs">
                      <div className="min-w-0">
                        <div className="font-medium truncate">{w.title}</div>
                        <div className="text-[11px] text-slate-500 font-mono-velo">
                          {w.appId} · {w.isMinimized ? 'Minimized' : w.isMaximized ? 'Maximized' : `${w.bounds.w}x${w.bounds.h}`}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => focusWindow(w.id)}
                          className="px-2 py-1 rounded border border-slate-300 dark:border-[#2C323E] hover:bg-black/5 dark:hover:bg-white/10 text-[11px]"
                        >
                          Focus
                        </button>
                        <button
                          type="button"
                          onClick={() => closeWindow(w.id)}
                          className="px-2 py-1 rounded border border-red-300 dark:border-red-900/50 text-red-600 dark:text-red-400 hover:bg-red-600 hover:text-white text-[11px]"
                        >
                          End Task
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}

        {section === 'storage' && (
          <>
            <h1 className="font-display text-lg font-bold">Storage & Offline</h1>
            <div className="rounded-lg border border-slate-200/80 dark:border-[#2C323E] bg-black/[0.02] dark:bg-black/20">
              <SettingRow
                title="Offline & PWA Status"
                desc={`Network: ${isOnline ? 'Online' : 'Offline (Cached)'} · Mode: ${isInstalled ? 'Installed Standalone PWA' : 'Browser Tab'}`}
              >
                {!isInstalled && isInstallable ? (
                  <button
                    type="button"
                    onClick={install}
                    className="px-3 py-1.5 rounded text-xs font-medium text-white flex items-center gap-1.5"
                    style={{ backgroundColor: settings.accentColor }}
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Install VELO PWA</span>
                  </button>
                ) : (
                  <span className="text-xs text-slate-500 font-mono-velo">{isInstalled ? 'Installed' : 'Ready'}</span>
                )}
              </SettingRow>

              <SettingRow title="Export workspace snapshot" desc="Download all offline files, notes, and shell mods as .velo.json.">
                <button
                  type="button"
                  onClick={handleExportWorkspace}
                  className="px-3 py-1.5 rounded text-xs font-medium text-white flex items-center gap-1.5"
                  style={{ backgroundColor: settings.accentColor }}
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export</span>
                </button>
              </SettingRow>

              <SettingRow title="Import workspace backup" desc="Restore from a previously exported .velo.json snapshot.">
                <>
                  <button
                    type="button"
                    onClick={() => restoreInputRef.current?.click()}
                    className="px-3 py-1.5 rounded border border-slate-300 dark:border-[#2C323E] hover:bg-black/5 dark:hover:bg-white/10 text-xs font-medium flex items-center gap-1.5"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Import</span>
                  </button>
                  <input
                    ref={restoreInputRef}
                    type="file"
                    accept=".json,.velo.json"
                    onChange={handleImportWorkspace}
                    className="hidden"
                  />
                </>
              </SettingRow>

              <SettingRow title="Factory reset local storage" desc="Restores default files, starter notes, and default tweaks.">
                {confirmFactoryReset ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        await resetWorkspaceData();
                        setConfirmFactoryReset(false);
                      }}
                      className="px-2.5 py-1 rounded bg-red-600 text-white text-xs font-medium"
                    >
                      Confirm
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmFactoryReset(false)}
                      className="px-2.5 py-1 rounded border border-slate-300 dark:border-[#2C323E] text-xs"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmFactoryReset(true)}
                    className="px-3 py-1.5 rounded border border-red-400 text-red-600 dark:text-red-400 hover:bg-red-600 hover:text-white text-xs font-medium"
                  >
                    Reset VELO
                  </button>
                )}
              </SettingRow>
            </div>
          </>
        )}

        {section === 'about' && (
          <>
            <div className="flex items-center gap-2">
              <h1 className="font-display text-lg font-bold">About VeloOS</h1>
              <span
                className="px-2 py-0.5 rounded text-[11px] font-mono-velo font-medium text-white"
                style={{ backgroundColor: settings.accentColor }}
              >
                v{VELO_VERSION}
              </span>
            </div>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              VeloOS is an offline-first browser OS engineered for low-spec Chromebooks and static GitHub Pages deployment.
              All virtual files, notes, and shell mods persist locally via IndexedDB and localStorage.
            </p>

            <div>
              <div className="text-xs font-semibold mb-2">How VeloOS Is Built</div>
              <div className="rounded-lg border border-slate-200 dark:border-[#2C323E] overflow-hidden bg-black/[0.02] dark:bg-black/20">
                {VELO_BUILT_WITH.map((item) => (
                  <div
                    key={item.name}
                    className="px-3.5 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs border-b last:border-b-0 border-slate-200/80 dark:border-[#2C323E]"
                  >
                    <span className="font-medium">{item.name}</span>
                    <span className="text-slate-500 dark:text-slate-400 sm:text-right">{item.role}</span>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <div className="text-xs font-semibold mb-2">All Keybinds</div>
              <div className="rounded-lg border border-slate-200 dark:border-[#2C323E] overflow-hidden bg-black/[0.02] dark:bg-black/20">
                {ALL_KEYBINDS.map((kb) => (
                  <div
                    key={kb.keys}
                    className="px-3.5 py-2 flex items-center justify-between gap-4 text-xs border-b last:border-b-0 border-slate-200/80 dark:border-[#2C323E]"
                  >
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono-velo font-medium">{kb.keys}</span>
                      {kb.scope === 'Terminal' && (
                        <span className="text-[10px] font-mono-velo text-slate-400">(Terminal)</span>
                      )}
                    </div>
                    <span className="text-slate-500 dark:text-slate-400 text-right">{kb.action}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="text-xs font-semibold">Update Log</div>
              {UPDATE_LOG.map((rel) => (
                <div
                  key={rel.version}
                  className="rounded-lg border border-slate-200 dark:border-[#2C323E] p-3 bg-black/[0.02] dark:bg-black/20 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-xs font-semibold">Version {rel.version}</span>
                    <span className="text-[11px] font-mono-velo text-slate-500 dark:text-slate-400">
                      {rel.status === 'Released' ? 'Current Release' : 'Tracking Next Update'}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300">{rel.summary}</p>
                  <ul className="space-y-1 text-[11px] text-slate-600 dark:text-slate-300 list-disc ml-4">
                    {rel.changes.map((c, idx) => (
                      <li key={idx} className="leading-relaxed">{c}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </>
        )}
        </div>
      </main>
    </div>
  );
};
