import { AppDefinition, PerformanceProfile, TweakConfig, VeloSettings } from '../types/velo';

export function getProfileLabel(profile: PerformanceProfile): string {
  switch (profile) {
    case 'ultra-light':
      return 'Dogshit';
    case 'balanced':
      return 'Low End';
    case 'beefy':
      return 'Mid Ranged +';
    default:
      return 'Custom';
  }
}

export const APP_REGISTRY: AppDefinition[] = [
  {
    id: 'files',
    name: 'Files & Editor',
    shortName: 'Files',
    description: 'Browse offline files, edit code & Markdown with live preview.',
    shortcut: 'Alt+E',
    defaultSize: { w: 760, h: 500 },
  },
  {
    id: 'terminal',
    name: 'Terminal',
    shortName: 'Terminal',
    description: 'POSIX-style offline shell with pipes, VFS, and OS controls.',
    shortcut: 'Alt+T',
    defaultSize: { w: 680, h: 430 },
  },
  {
    id: 'notes',
    name: 'Notes & Tasks',
    shortName: 'Notes',
    description: 'Fast offline scratchpad and checklist manager.',
    shortcut: 'Alt+N',
    defaultSize: { w: 640, h: 460 },
  },
  {
    id: 'settings',
    name: 'Settings & Tweaks',
    shortName: 'Settings',
    description: 'Desktop, themes, wallpaper clock, performance tiers, and shell mods.',
    shortcut: 'Alt+S',
    defaultSize: { w: 840, h: 550 },
  },
  {
    id: 'guide',
    name: 'About VeloOS',
    shortName: 'About VeloOS',
    description: 'System overview, all keybinds, build stack, and version update log.',
    shortcut: 'Alt+H',
    defaultSize: { w: 680, h: 520 },
  },
];

export const DEFAULT_TWEAKS: TweakConfig = {
  taskbarStyler: {
    enabled: true,
    shellLayout: 'top-bar-dock',
    position: 'bottom',
    layout: 'dock',
    density: 'compact',
    cornerRadius: 12,
    dockMargin: 10,
    dockMagnify: false,
    showDivider: true,
  },
  taskbarGrouping: {
    enabled: true,
    mode: 'never-combine',
    showWindowTitle: true,
    maxButtonWidth: 150,
    activeIndicator: 'underline',
  },
  clockMetrics: {
    enabled: true,
    format24h: false,
    showSeconds: false,
    showDate: true,
    showWeekday: true,
    inlineMemory: false,
    inlineBattery: true,
    inlineWindowCount: false,
    inlineFps: false,
  },
  wallpaperClock: {
    enabled: true,
    size: 'large',
    alignX: 'left',
    alignY: 'bottom',
    showDate: true,
  },
  taskbarScrollVolume: {
    enabled: true,
    step: 5,
    target: 'volume',
  },
  windowChrome: {
    enabled: true,
    cornerRadius: 8,
    titlebarDensity: 'standard',
    titleAlign: 'left',
    buttonSide: 'right',
    buttonStyle: 'dots',
    borderWidth: 1,
    activeAccentBorder: false,
    shadowLevel: 'none',
    inactiveOpacity: 100,
  },
  autoTile: {
    enabled: false,
    algorithm: 'master-stack',
    gap: 10,
    snapToEdge: true,
  },
  launcherStyler: {
    enabled: true,
    layout: 'grid',
    showRecentFiles: true,
    showShortcuts: true,
    compactDensity: true,
    width: 340,
  },
  desktopIcons: {
    enabled: true,
    layout: 'row',
    sizePct: 100,
    showLabels: true,
  },
  translucentChrome: {
    enabled: false,
    windowOpacity: 86,
    taskbarOpacity: 84,
    blurPx: 14,
    saturatePct: 125,
  },
};

export const DEFAULT_SETTINGS: VeloSettings = {
  theme: 'dark',
  presetId: 'carbon-flat',
  zenMode: false,
  accentColor: '#3B82F6',
  desktopColor: '#111317',
  windowColor: '#181B20',
  chromeColor: '#20242C',
  taskbarColor: '#16191E',
  uiFont: 'sans',
  uiScale: 100,
  wallpaper: 'waves',
  wallpaperImageData: '',
  wallpaperPatternOpacity: 100,
  customCss: '',
  performanceProfile: 'ultra-light',
  disableAnimations: false,
  uiRev: 2,
  monitorPollMs: 5000,
  volume: 70,
  brightness: 100,
  tweaks: DEFAULT_TWEAKS,
};

export interface ThemePreset {
  id: string;
  name: string;
  desc: string;
  theme: 'dark' | 'light';
  accentColor: string;
  desktopColor: string;
  windowColor: string;
  chromeColor: string;
  taskbarColor: string;
  wallpaper: VeloSettings['wallpaper'];
  uiFont?: VeloSettings['uiFont'];
  windowRadius?: number;
  buttonStyle?: TweakConfig['windowChrome']['buttonStyle'];
  buttonSide?: TweakConfig['windowChrome']['buttonSide'];
  titleAlign?: TweakConfig['windowChrome']['titleAlign'];
  shellLayout?: TweakConfig['taskbarStyler']['shellLayout'];
}

export const THEME_PRESETS: ThemePreset[] = [
  {
    id: 'carbon-flat',
    name: 'Carbon Flat',
    desc: 'Crisp matte slate, flat Chromebook-fast UI',
    theme: 'dark',
    accentColor: '#3B82F6',
    desktopColor: '#111317',
    windowColor: '#181B20',
    chromeColor: '#20242C',
    taskbarColor: '#16191E',
    wallpaper: 'waves',
    windowRadius: 8,
    buttonStyle: 'dots',
    buttonSide: 'right',
    titleAlign: 'left',
    shellLayout: 'top-bar-dock',
  },
  {
    id: 'horizon-dusk',
    name: 'Horizon Dusk',
    desc: 'Deep indigo twilight with warm coral accent',
    theme: 'dark',
    accentColor: '#FB7185',
    desktopColor: '#160F29',
    windowColor: '#1F1B26',
    chromeColor: '#272230',
    taskbarColor: '#191522',
    wallpaper: 'waves',
    windowRadius: 10,
    buttonStyle: 'dots',
    buttonSide: 'right',
    titleAlign: 'left',
    shellLayout: 'top-bar-dock',
  },
  {
    id: 'daylight-paper',
    name: 'Daylight Paper',
    desc: 'High-clarity light workstation',
    theme: 'light',
    accentColor: '#2563EB',
    desktopColor: '#EEF2F6',
    windowColor: '#FFFFFF',
    chromeColor: '#F1F5F9',
    taskbarColor: '#F8FAFC',
    wallpaper: 'dots',
    windowRadius: 8,
    buttonStyle: 'icons',
    buttonSide: 'right',
    titleAlign: 'left',
    shellLayout: 'top-bar-dock',
  },
  {
    id: 'nordic-frost',
    name: 'Nordic Frost',
    desc: 'Arctic slate with icy sky accents',
    theme: 'dark',
    accentColor: '#38BDF8',
    desktopColor: '#131922',
    windowColor: '#1B2330',
    chromeColor: '#232D3D',
    taskbarColor: '#18202B',
    wallpaper: 'mesh',
    windowRadius: 10,
    buttonStyle: 'dots',
    buttonSide: 'left',
    titleAlign: 'center',
    shellLayout: 'top-bar-dock',
  },
  {
    id: 'tokyo-terminal',
    name: 'Tokyo Terminal',
    desc: 'Midnight monochrome + emerald monospace',
    theme: 'dark',
    accentColor: '#10B981',
    desktopColor: '#0A0D12',
    windowColor: '#10141B',
    chromeColor: '#161C26',
    taskbarColor: '#0D1117',
    wallpaper: 'blueprint',
    uiFont: 'mono',
    windowRadius: 0,
    buttonStyle: 'minimal',
    buttonSide: 'right',
    titleAlign: 'left',
    shellLayout: 'islands',
  },
  {
    id: 'solar-amber',
    name: 'Solar Obsidian',
    desc: 'Warm obsidian + amber ink',
    theme: 'dark',
    accentColor: '#F59E0B',
    desktopColor: '#141210',
    windowColor: '#1C1916',
    chromeColor: '#26211D',
    taskbarColor: '#181512',
    wallpaper: 'horizon',
    windowRadius: 6,
    buttonStyle: 'icons',
    buttonSide: 'right',
    titleAlign: 'left',
    shellLayout: 'single-bar',
  },
];

export const ACCENT_SWATCHES = [
  { name: 'Cobalt', hex: '#3B82F6' },
  { name: 'Coral', hex: '#FB7185' },
  { name: 'Amber', hex: '#F59E0B' },
  { name: 'Emerald', hex: '#10B981' },
  { name: 'Teal', hex: '#14B8A6' },
  { name: 'Sky', hex: '#38BDF8' },
  { name: 'Indigo', hex: '#818CF8' },
  { name: 'Rose', hex: '#F472B6' },
  { name: 'Slate', hex: '#94A3B8' },
];

export const CUSTOM_CSS_SNIPPETS = [
  {
    name: 'Sharp Brutalist Borders',
    css: `/* Thick architectural frames */\n.velo-window {\n  box-shadow: 4px 4px 0px rgba(0, 0, 0, 0.45) !important;\n}`,
  },
  {
    name: 'Pill Dock Buttons',
    css: `/* Pill-shaped dock buttons */\n.velo-taskbar-btn {\n  border-radius: 999px !important;\n}`,
  },
  {
    name: 'CRT Scanlines',
    css: `/* Subtle desktop scanlines */\n.velo-desktop-canvas::after {\n  content: "";\n  position: absolute;\n  inset: 0;\n  pointer-events: none;\n  background: repeating-linear-gradient(to bottom, transparent 0px, transparent 2px, rgba(0,0,0,0.08) 3px);\n}`,
  },
];
