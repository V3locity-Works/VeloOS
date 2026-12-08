export type AppId = 'files' | 'terminal' | 'notes' | 'settings' | 'guide';

export interface VfsNode {
  id: string;
  parentId: string | null;
  name: string;
  type: 'dir' | 'file';
  content?: string;
  mimeType?: string;
  createdAt: number;
  updatedAt: number;
  sizeBytes: number;
}

export interface NoteTask {
  id: string;
  text: string;
  done: boolean;
}

export interface NoteItem {
  id: string;
  title: string;
  body: string;
  pinned: boolean;
  tasks: NoteTask[];
  updatedAt: number;
}

export interface WindowBounds {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type SnapState = 'none' | 'left' | 'right' | 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';

export interface WindowInstance {
  id: string;
  appId: AppId;
  title: string;
  bounds: WindowBounds;
  isMinimized: boolean;
  isMaximized: boolean;
  snapState: SnapState;
  zIndex: number;
  launchArgs?: Record<string, string>;
}

export type PerformanceProfile = 'ultra-light' | 'balanced' | 'beefy' | 'custom';

export type UiFontChoice = 'sans' | 'display' | 'system' | 'mono';

export interface TweakConfig {
  taskbarStyler: {
    enabled: boolean;
    shellLayout: 'top-bar-dock' | 'single-bar' | 'islands';
    position: 'bottom' | 'top' | 'left' | 'right';
    layout: 'bar' | 'dock' | 'islands';
    density: 'compact' | 'standard' | 'roomy';
    cornerRadius: number;
    dockMargin: number;
    dockMagnify: boolean;
    showDivider: boolean;
  };
  taskbarGrouping: {
    enabled: boolean;
    mode: 'never-combine' | 'combine-icons';
    showWindowTitle: boolean;
    maxButtonWidth: number;
    activeIndicator: 'underline' | 'topline' | 'pill' | 'accent-fill';
  };
  clockMetrics: {
    enabled: boolean;
    format24h: boolean;
    showSeconds: boolean;
    showDate: boolean;
    showWeekday: boolean;
    inlineMemory: boolean;
    inlineBattery: boolean;
    inlineWindowCount: boolean;
    inlineFps: boolean;
  };
  wallpaperClock: {
    enabled: boolean;
    size: 'off' | 'small' | 'large';
    alignX: 'left' | 'center' | 'right';
    alignY: 'top' | 'center' | 'bottom';
    showDate: boolean;
  };
  taskbarScrollVolume: {
    enabled: boolean;
    step: number;
    target: 'volume' | 'brightness';
  };
  windowChrome: {
    enabled: boolean;
    cornerRadius: number;
    titlebarDensity: 'slim' | 'standard' | 'tall';
    titleAlign: 'left' | 'center';
    buttonSide: 'right' | 'left';
    buttonStyle: 'icons' | 'dots' | 'minimal';
    borderWidth: 0 | 1 | 2;
    activeAccentBorder: boolean;
    shadowLevel: 'none' | 'crisp' | 'deep' | 'glow';
    inactiveOpacity: number;
  };
  autoTile: {
    enabled: boolean;
    algorithm: 'master-stack' | 'grid' | 'columns';
    gap: number;
    snapToEdge: boolean;
  };
  launcherStyler: {
    enabled: boolean;
    layout: 'grid' | 'list';
    showRecentFiles: boolean;
    showShortcuts: boolean;
    compactDensity: boolean;
    width: number;
  };
  desktopIcons: {
    enabled: boolean;
    layout: 'row' | 'column';
    sizePct: number;
    showLabels: boolean;
  };
  translucentChrome: {
    enabled: boolean;
    windowOpacity: number;
    taskbarOpacity: number;
    blurPx: number;
    saturatePct: number;
  };
}

export interface VeloSettings {
  theme: 'dark' | 'light';
  presetId: string;
  zenMode: boolean;
  accentColor: string;
  desktopColor: string;
  windowColor: string;
  chromeColor: string;
  taskbarColor: string;
  uiFont: UiFontChoice;
  uiScale: number;
  wallpaper: 'solid' | 'waves' | 'grid' | 'dots' | 'horizon' | 'mesh' | 'blueprint' | 'custom-image';
  wallpaperImageData: string;
  wallpaperPatternOpacity: number;
  customCss: string;
  performanceProfile: PerformanceProfile;
  disableAnimations: boolean;
  uiRev?: number;
  monitorPollMs: number;
  volume: number;
  brightness: number;
  tweaks: TweakConfig;
}

export interface AppDefinition {
  id: AppId;
  name: string;
  shortName: string;
  description: string;
  shortcut: string;
  defaultSize: { w: number; h: number };
}
