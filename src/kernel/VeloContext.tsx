import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  AppId,
  NoteItem,
  PerformanceProfile,
  SnapState,
  TweakConfig,
  VeloSettings,
  VfsNode,
  WindowBounds,
  WindowInstance,
} from '../types/velo';
import { APP_REGISTRY, DEFAULT_SETTINGS, DEFAULT_TWEAKS, THEME_PRESETS } from './defaults';
import {
  buildPathMap,
  deleteNoteById,
  deleteVfsNodesByIds,
  ensureSeededStorage,
  getAllNotes,
  getAllVfsNodes,
  INITIAL_NOTES,
  INITIAL_VFS_NODES,
  loadSavedWindows,
  loadSettings,
  putNote,
  putVfsNode,
  replaceWorkspaceData,
  saveSettings,
  saveWindows,
} from './storage';

export interface WorkArea {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface ShellInsets {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

interface VeloContextValue {
  ready: boolean;
  settings: VeloSettings;
  updateSettings: (patch: Partial<VeloSettings>) => void;
  updateTweak: <K extends keyof TweakConfig>(key: K, patch: Partial<TweakConfig[K]>) => void;
  resetTweak: <K extends keyof TweakConfig>(key: K) => void;
  resetAllTweaks: () => void;
  applyThemePreset: (presetId: string) => void;
  applyPerformanceProfile: (profile: PerformanceProfile) => void;
  workArea: WorkArea;
  windows: WindowInstance[];
  closingIds: string[];
  activeWindowId: string | null;
  openApp: (appId: AppId, launchArgs?: Record<string, string>, forceNew?: boolean) => void;
  closeWindow: (id: string) => void;
  focusWindow: (id: string) => void;
  minimizeWindow: (id: string) => void;
  toggleMinimizeOrFocus: (id: string) => void;
  maximizeWindow: (id: string) => void;
  snapWindow: (id: string, snap: SnapState) => void;
  updateWindowBounds: (id: string, bounds: WindowBounds) => void;
  tileAllWindows: () => void;
  cascadeWindows: () => void;
  minimizeAllWindows: () => void;
  vfsNodes: VfsNode[];
  refreshVfs: () => Promise<void>;
  getPath: (id: string) => string;
  resolvePath: (path: string, cwd?: string) => VfsNode | null;
  createFile: (parentId: string, name: string, content?: string, mimeType?: string) => Promise<VfsNode>;
  createDir: (parentId: string, name: string) => Promise<VfsNode>;
  saveFileContent: (id: string, content: string) => Promise<void>;
  renameVfsNode: (id: string, name: string) => Promise<void>;
  deleteVfsNode: (id: string) => Promise<void>;
  notes: NoteItem[];
  saveNote: (note: NoteItem) => Promise<void>;
  deleteNote: (id: string) => Promise<void>;
  exportWorkspaceJson: () => string;
  importWorkspaceJson: (raw: string) => Promise<void>;
  resetWorkspaceData: () => Promise<void>;
  launcherOpen: boolean;
  setLauncherOpen: React.Dispatch<React.SetStateAction<boolean>>;
  searchOpen: boolean;
  setSearchOpen: React.Dispatch<React.SetStateAction<boolean>>;
  toast: string | null;
  notify: (msg: string) => void;
}

const VeloContext = createContext<VeloContextValue | null>(null);

export function getShellInsets(settings: VeloSettings): ShellInsets {
  if (settings.zenMode) return { top: 0, bottom: 0, left: 0, right: 0 };
  const tb = settings.tweaks.taskbarStyler;
  if (!tb.enabled) return { top: 0, bottom: 0, left: 0, right: 0 };

  if (tb.shellLayout === 'top-bar-dock') {
    const dockH = tb.density === 'compact' ? 54 : tb.density === 'standard' ? 60 : 66;
    return { top: 28, bottom: dockH, left: 0, right: 0 };
  }

  const baseSize = tb.density === 'compact' ? 38 : tb.density === 'standard' ? 46 : 54;
  const dockMargin = tb.layout === 'bar' && tb.shellLayout === 'single-bar' ? 0 : tb.dockMargin + 4;
  const thick = baseSize + dockMargin;

  return {
    top: tb.position === 'top' ? thick : 0,
    bottom: tb.position === 'bottom' ? thick : 0,
    left: tb.position === 'left' ? thick : 0,
    right: tb.position === 'right' ? thick : 0,
  };
}

function computeWorkArea(vw: number, vh: number, settings: VeloSettings): WorkArea {
  const ins = getShellInsets(settings);
  return {
    x: ins.left,
    y: ins.top,
    w: Math.max(320, vw - ins.left - ins.right),
    h: Math.max(240, vh - ins.top - ins.bottom),
  };
}

function computeTiledBounds(
  count: number,
  area: WorkArea,
  gap: number,
  algorithm: TweakConfig['autoTile']['algorithm']
): WindowBounds[] {
  if (count === 0) return [];
  const innerX = area.x + gap;
  const innerY = area.y + gap;
  const innerW = Math.max(320, area.w - gap * 2);
  const innerH = Math.max(220, area.h - gap * 2);

  if (count === 1) {
    return [{ x: innerX, y: innerY, w: innerW, h: innerH }];
  }

  if (algorithm === 'columns') {
    const colW = Math.floor((innerW - gap * (count - 1)) / count);
    return Array.from({ length: count }, (_, i) => ({
      x: innerX + i * (colW + gap),
      y: innerY,
      w: i === count - 1 ? innerW - i * (colW + gap) : colW,
      h: innerH,
    }));
  }

  if (algorithm === 'master-stack') {
    const leftW = Math.floor((innerW - gap) / 2);
    const rightW = innerW - leftW - gap;
    const stackCount = count - 1;
    const stackH = Math.floor((innerH - gap * (stackCount - 1)) / stackCount);
    const res: WindowBounds[] = [{ x: innerX, y: innerY, w: leftW, h: innerH }];
    for (let i = 0; i < stackCount; i++) {
      res.push({
        x: innerX + leftW + gap,
        y: innerY + i * (stackH + gap),
        w: rightW,
        h: i === stackCount - 1 ? innerH - i * (stackH + gap) : stackH,
      });
    }
    return res;
  }

  const cols = Math.ceil(Math.sqrt(count));
  const rows = Math.ceil(count / cols);
  const cellW = Math.floor((innerW - gap * (cols - 1)) / cols);
  const cellH = Math.floor((innerH - gap * (rows - 1)) / rows);
  const result: WindowBounds[] = [];
  for (let i = 0; i < count; i++) {
    const r = Math.floor(i / cols);
    const c = i % cols;
    result.push({
      x: innerX + c * (cellW + gap),
      y: innerY + r * (cellH + gap),
      w: cellW,
      h: cellH,
    });
  }
  return result;
}

export const VeloProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [ready, setReady] = useState(false);
  const [settings, setSettings] = useState<VeloSettings>(() => loadSettings());
  const [viewport, setViewport] = useState<{ w: number; h: number }>(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1366,
    h: typeof window !== 'undefined' ? window.innerHeight : 768,
  }));
  const [vfsNodes, setVfsNodes] = useState<VfsNode[]>([]);
  const [notes, setNotes] = useState<NoteItem[]>([]);
  const [launcherOpen, setLauncherOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const workArea = useMemo(() => computeWorkArea(viewport.w, viewport.h, settings), [viewport, settings]);

  const [windows, setWindows] = useState<WindowInstance[]>(() => {
    const saved = loadSavedWindows();
    if (saved && saved.length > 0) return saved;
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1366;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 768;
    const w = Math.min(780, Math.max(340, vw - 140));
    const h = Math.min(500, Math.max(300, vh - 160));
    return [
      {
        id: 'win-welcome',
        appId: 'files',
        title: 'Files & Editor — README.md',
        bounds: { x: Math.max(24, Math.floor((vw - w) / 2)), y: Math.max(40, Math.floor((vh - h) / 2) - 10), w, h },
        isMinimized: false,
        isMaximized: false,
        snapState: 'none',
        zIndex: 10,
        launchArgs: { fileId: 'file-readme' },
      },
    ];
  });

  const [closingIds, setClosingIds] = useState<string[]>([]);

  const [activeWindowId, setActiveWindowId] = useState<string | null>(() => {
    const visible = windows.filter((w) => !w.isMinimized);
    if (visible.length === 0) return null;
    return visible.reduce((a, b) => (a.zIndex >= b.zIndex ? a : b)).id;
  });

  const notify = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2200);
  }, []);

  useEffect(() => {
    let timer = 0;
    const onResize = () => {
      if (timer) window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        setViewport({ w: window.innerWidth, h: window.innerHeight });
      }, 140);
    };
    window.addEventListener('resize', onResize, { passive: true });
    return () => {
      window.removeEventListener('resize', onResize);
      if (timer) window.clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    if (settings.disableAnimations) {
      root.classList.add('velo-no-motion');
    } else {
      root.classList.remove('velo-no-motion');
    }

    const wc = settings.tweaks.windowChrome;
    const tb = settings.tweaks.taskbarStyler;
    const tbSize = tb.density === 'compact' ? 38 : tb.density === 'standard' ? 46 : 54;
    const titleH = !wc.enabled ? 32 : wc.titlebarDensity === 'slim' ? 28 : wc.titlebarDensity === 'standard' ? 34 : 42;

    const fontStack =
      settings.uiFont === 'mono'
        ? 'var(--velo-font-mono)'
        : settings.uiFont === 'display'
          ? 'var(--velo-font-display)'
          : settings.uiFont === 'system'
            ? 'system-ui, -apple-system, sans-serif'
            : 'var(--velo-font-sans)';

    root.style.fontSize = `${Math.round((16 * settings.uiScale) / 100)}px`;
    root.style.setProperty('--velo-active-font', fontStack);
    root.style.setProperty('--velo-accent', settings.accentColor);
    root.style.setProperty('--velo-desktop-bg', settings.desktopColor);
    root.style.setProperty('--velo-window-bg', settings.windowColor);
    root.style.setProperty('--velo-chrome-bg', settings.chromeColor);
    root.style.setProperty('--velo-taskbar-bg', settings.taskbarColor);
    root.style.setProperty('--velo-window-radius', `${wc.enabled ? wc.cornerRadius : 4}px`);
    root.style.setProperty('--velo-titlebar-h', `${titleH}px`);
    root.style.setProperty('--velo-border-w', `${wc.enabled ? wc.borderWidth : 1}px`);
    root.style.setProperty('--velo-taskbar-h', `${tbSize}px`);
    root.style.setProperty('--velo-taskbar-radius', `${tb.enabled && tb.layout !== 'bar' ? Math.max(8, tb.cornerRadius || 10) : tb.cornerRadius}px`);

    const t = window.setTimeout(() => saveSettings(settings), 200);
    return () => window.clearTimeout(t);
  }, [settings]);

  useEffect(() => {
    const t = window.setTimeout(() => saveWindows(windows), 400);
    return () => window.clearTimeout(t);
  }, [windows]);

  const refreshVfs = useCallback(async () => {
    const all = await getAllVfsNodes();
    setVfsNodes(all);
  }, []);

  const refreshNotes = useCallback(async () => {
    const all = await getAllNotes();
    setNotes(all);
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        await ensureSeededStorage();
        const [v, n] = await Promise.all([getAllVfsNodes(), getAllNotes()]);
        if (active) {
          setVfsNodes(v);
          setNotes(n);
          setReady(true);
        }
      } catch {
        if (active) {
          setVfsNodes(INITIAL_VFS_NODES);
          setNotes(INITIAL_NOTES);
          setReady(true);
        }
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const updateSettings = useCallback((patch: Partial<VeloSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const updateTweak = useCallback(<K extends keyof TweakConfig>(key: K, patch: Partial<TweakConfig[K]>) => {
    setSettings((prev) => ({
      ...prev,
      tweaks: {
        ...prev.tweaks,
        [key]: { ...prev.tweaks[key], ...patch },
      },
    }));
  }, []);

  const resetTweak = useCallback(<K extends keyof TweakConfig>(key: K) => {
    setSettings((prev) => ({
      ...prev,
      tweaks: {
        ...prev.tweaks,
        [key]: DEFAULT_TWEAKS[key],
      },
    }));
    notify('Tweak reset to default');
  }, [notify]);

  const resetAllTweaks = useCallback(() => {
    setSettings((prev) => ({ ...prev, customCss: '', tweaks: DEFAULT_TWEAKS }));
    notify('All shell mods reset to default');
  }, [notify]);

  const applyThemePreset = useCallback(
    (presetId: string) => {
      const preset = THEME_PRESETS.find((p) => p.id === presetId);
      if (!preset) return;
      setSettings((prev) => ({
        ...prev,
        presetId: preset.id,
        theme: preset.theme,
        accentColor: preset.accentColor,
        desktopColor: preset.desktopColor,
        windowColor: preset.windowColor,
        chromeColor: preset.chromeColor,
        taskbarColor: preset.taskbarColor,
        wallpaper: prev.wallpaper === 'custom-image' ? 'custom-image' : preset.wallpaper,
        uiFont: preset.uiFont || 'sans',
        tweaks: {
          ...prev.tweaks,
          windowChrome: {
            ...prev.tweaks.windowChrome,
            cornerRadius: preset.windowRadius ?? prev.tweaks.windowChrome.cornerRadius,
            buttonStyle: preset.buttonStyle ?? prev.tweaks.windowChrome.buttonStyle,
            buttonSide: preset.buttonSide ?? prev.tweaks.windowChrome.buttonSide,
            titleAlign: preset.titleAlign ?? prev.tweaks.windowChrome.titleAlign,
          },
          taskbarStyler: {
            ...prev.tweaks.taskbarStyler,
            shellLayout: preset.shellLayout ?? prev.tweaks.taskbarStyler.shellLayout,
          },
        },
      }));
      notify(`Applied ${preset.name} theme`);
    },
    [notify]
  );

  const applyPerformanceProfile = useCallback(
    (profile: PerformanceProfile) => {
      if (profile === 'ultra-light') {
        setSettings((prev) => ({
          ...prev,
          performanceProfile: 'ultra-light',
          disableAnimations: false,
          monitorPollMs: 5000,
          wallpaper: prev.wallpaper === 'mesh' ? 'solid' : prev.wallpaper,
          tweaks: {
            ...prev.tweaks,
            translucentChrome: { ...prev.tweaks.translucentChrome, enabled: false },
            windowChrome: { ...prev.tweaks.windowChrome, shadowLevel: 'none', cornerRadius: 0 },
            taskbarStyler: { ...prev.tweaks.taskbarStyler, dockMagnify: false },
          },
        }));
        notify('Dogshit profile active (0 blur, 0 shadows, GPU motion)');
      } else if (profile === 'balanced') {
        setSettings((prev) => ({
          ...prev,
          performanceProfile: 'balanced',
          disableAnimations: false,
          monitorPollMs: 1000,
          tweaks: {
            ...prev.tweaks,
            translucentChrome: { ...prev.tweaks.translucentChrome, enabled: false },
            windowChrome: { ...prev.tweaks.windowChrome, shadowLevel: 'crisp', cornerRadius: 8 },
            taskbarStyler: { ...prev.tweaks.taskbarStyler, dockMagnify: false },
          },
        }));
        notify('Low End profile active (crisp shadows + GPU motion)');
      } else if (profile === 'beefy') {
        setSettings((prev) => ({
          ...prev,
          performanceProfile: 'beefy',
          disableAnimations: false,
          monitorPollMs: 350,
          wallpaper: prev.wallpaper === 'solid' || prev.wallpaper === 'grid' ? 'waves' : prev.wallpaper,
          tweaks: {
            ...prev.tweaks,
            translucentChrome: {
              ...prev.tweaks.translucentChrome,
              enabled: true,
              windowOpacity: 84,
              taskbarOpacity: 80,
              blurPx: 16,
              saturatePct: 135,
            },
            windowChrome: { ...prev.tweaks.windowChrome, shadowLevel: 'deep', cornerRadius: 10 },
            taskbarStyler: { ...prev.tweaks.taskbarStyler, dockMagnify: true },
          },
        }));
        notify('Mid Ranged + profile active (frosted glass, deep shadows, dock magnify)');
      } else {
        setSettings((prev) => ({ ...prev, performanceProfile: 'custom' }));
      }
    },
    [notify]
  );

  const applyAutoTileIfNeeded = useCallback(
    (list: WindowInstance[], forceTile = false): WindowInstance[] => {
      if (!forceTile && !settings.tweaks.autoTile.enabled) return list;
      const visible = list.filter((w) => !w.isMinimized);
      if (visible.length === 0) return list;
      const { gap, algorithm } = settings.tweaks.autoTile;
      const tiled = computeTiledBounds(visible.length, workArea, gap, algorithm);
      let idx = 0;
      return list.map((w) => {
        if (w.isMinimized) return w;
        const bounds = tiled[idx++];
        return { ...w, bounds, isMaximized: false, snapState: 'none' };
      });
    },
    [settings.tweaks.autoTile, workArea]
  );

  useEffect(() => {
    if (!settings.tweaks.autoTile.enabled) return;
    setWindows((prev) => applyAutoTileIfNeeded(prev, true));
  }, [
    settings.tweaks.autoTile.enabled,
    settings.tweaks.autoTile.gap,
    settings.tweaks.autoTile.algorithm,
    workArea,
    applyAutoTileIfNeeded,
  ]);

  const tileAllWindows = useCallback(() => {
    setWindows((prev) => applyAutoTileIfNeeded(prev, true));
    notify('Windows tiled across work area');
  }, [applyAutoTileIfNeeded, notify]);

  const cascadeWindows = useCallback(() => {
    setWindows((prev) =>
      prev.map((w, i) => ({
        ...w,
        isMinimized: false,
        isMaximized: false,
        snapState: 'none',
        bounds: {
          x: workArea.x + 28 + (i % 6) * 28,
          y: workArea.y + 24 + (i % 6) * 28,
          w: Math.min(720, Math.max(360, workArea.w - 140)),
          h: Math.min(480, Math.max(280, workArea.h - 100)),
        },
        zIndex: 10 + i,
      }))
    );
    notify('Cascaded windows');
  }, [notify, workArea]);

  const minimizeAllWindows = useCallback(() => {
    setWindows((prev) => prev.map((w) => ({ ...w, isMinimized: true })));
    setActiveWindowId(null);
  }, []);

  const nextZ = useCallback((list: WindowInstance[]) => {
    return list.reduce((max, w) => Math.max(max, w.zIndex), 10) + 1;
  }, []);

  const focusWindow = useCallback((id: string) => {
    setWindows((prev) => {
      const z = nextZ(prev);
      return prev.map((w) => (w.id === id ? { ...w, isMinimized: false, zIndex: z } : w));
    });
    setActiveWindowId(id);
  }, [nextZ]);

  const openApp = useCallback(
    (appId: AppId, launchArgs?: Record<string, string>, forceNew = false) => {
      setLauncherOpen(false);
      setSearchOpen(false);
      const def = APP_REGISTRY.find((a) => a.id === appId);
      if (!def) return;

      setWindows((prev) => {
        const existing = !forceNew && !launchArgs ? prev.find((w) => w.appId === appId) : undefined;
        const z = nextZ(prev);
        if (existing) {
          setActiveWindowId(existing.id);
          return prev.map((w) => (w.id === existing.id ? { ...w, isMinimized: false, zIndex: z } : w));
        }

        const existingSingle = !forceNew ? prev.find((w) => w.appId === appId) : undefined;
        if (existingSingle && (appId === 'settings' || appId === 'files' || appId === 'guide')) {
          setActiveWindowId(existingSingle.id);
          const updated = prev.map((w) =>
            w.id === existingSingle.id
              ? { ...w, isMinimized: false, zIndex: z, launchArgs: { ...w.launchArgs, ...launchArgs } }
              : w
          );
          return settings.tweaks.autoTile.enabled ? applyAutoTileIfNeeded(updated, true) : updated;
        }

        const offset = (prev.length % 5) * 24;
        const w = Math.min(def.defaultSize.w, Math.max(320, workArea.w - 32));
        const h = Math.min(def.defaultSize.h, Math.max(240, workArea.h - 32));
        const x = Math.min(workArea.x + workArea.w - w - 12, Math.max(workArea.x + 16, workArea.x + Math.floor((workArea.w - w) / 2) + offset));
        const y = Math.min(workArea.y + workArea.h - h - 12, Math.max(workArea.y + 12, workArea.y + Math.floor((workArea.h - h) / 2) + offset));

        const newWin: WindowInstance = {
          id: `win-${appId}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
          appId,
          title: def.name,
          bounds: { x, y, w, h },
          isMinimized: false,
          isMaximized: false,
          snapState: 'none',
          zIndex: z,
          launchArgs,
        };
        setActiveWindowId(newWin.id);
        const nextList = [...prev, newWin];
        return settings.tweaks.autoTile.enabled ? applyAutoTileIfNeeded(nextList, true) : nextList;
      });
    },
    [applyAutoTileIfNeeded, nextZ, settings.tweaks.autoTile.enabled, workArea]
  );

  const removeWindowImmediate = useCallback(
    (id: string) => {
      setClosingIds((prev) => prev.filter((cid) => cid !== id));
      setWindows((prev) => {
        const filtered = prev.filter((w) => w.id !== id);
        const nextList = settings.tweaks.autoTile.enabled ? applyAutoTileIfNeeded(filtered, true) : filtered;
        const visible = nextList.filter((w) => !w.isMinimized);
        setActiveWindowId(visible.length > 0 ? visible.reduce((a, b) => (a.zIndex >= b.zIndex ? a : b)).id : null);
        return nextList;
      });
    },
    [applyAutoTileIfNeeded, settings.tweaks.autoTile.enabled]
  );

  const closeWindow = useCallback(
    (id: string) => {
      if (settings.performanceProfile === 'beefy' && !settings.disableAnimations) {
        setClosingIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
        window.setTimeout(() => removeWindowImmediate(id), 180);
        return;
      }
      removeWindowImmediate(id);
    },
    [removeWindowImmediate, settings.disableAnimations, settings.performanceProfile]
  );

  const minimizeWindow = useCallback(
    (id: string) => {
      setWindows((prev) => {
        const updated = prev.map((w) => (w.id === id ? { ...w, isMinimized: true } : w));
        const nextList = settings.tweaks.autoTile.enabled ? applyAutoTileIfNeeded(updated, true) : updated;
        const visible = nextList.filter((w) => !w.isMinimized);
        setActiveWindowId(visible.length > 0 ? visible.reduce((a, b) => (a.zIndex >= b.zIndex ? a : b)).id : null);
        return nextList;
      });
    },
    [applyAutoTileIfNeeded, settings.tweaks.autoTile.enabled]
  );

  const toggleMinimizeOrFocus = useCallback(
    (id: string) => {
      const target = windows.find((w) => w.id === id);
      if (!target) return;
      if (target.isMinimized || activeWindowId !== id) {
        focusWindow(id);
      } else {
        minimizeWindow(id);
      }
    },
    [activeWindowId, focusWindow, minimizeWindow, windows]
  );

  const maximizeWindow = useCallback(
    (id: string) => {
      setWindows((prev) => {
        const z = nextZ(prev);
        return prev.map((w) =>
          w.id === id ? { ...w, isMaximized: !w.isMaximized, isMinimized: false, snapState: 'none', zIndex: z } : w
        );
      });
      setActiveWindowId(id);
    },
    [nextZ]
  );

  const snapWindow = useCallback(
    (id: string, snap: SnapState) => {
      const gap = settings.tweaks.autoTile.gap;
      const area = computeWorkArea(window.innerWidth, window.innerHeight, settings);
      const halfW = Math.floor((area.w - gap * 3) / 2);
      const halfH = Math.floor((area.h - gap * 3) / 2);
      let bounds: WindowBounds | null = null;
      if (snap === 'left') bounds = { x: area.x + gap, y: area.y + gap, w: halfW, h: area.h - gap * 2 };
      if (snap === 'right') bounds = { x: area.x + gap * 2 + halfW, y: area.y + gap, w: halfW, h: area.h - gap * 2 };
      if (snap === 'top-left') bounds = { x: area.x + gap, y: area.y + gap, w: halfW, h: halfH };
      if (snap === 'top-right') bounds = { x: area.x + gap * 2 + halfW, y: area.y + gap, w: halfW, h: halfH };
      if (snap === 'bottom-left') bounds = { x: area.x + gap, y: area.y + gap * 2 + halfH, w: halfW, h: halfH };
      if (snap === 'bottom-right') bounds = { x: area.x + gap * 2 + halfW, y: area.y + gap * 2 + halfH, w: halfW, h: halfH };

      if (!bounds) return;
      setWindows((prev) =>
        prev.map((w) => (w.id === id ? { ...w, bounds: bounds!, isMaximized: false, snapState: snap } : w))
      );
      setActiveWindowId(id);
    },
    [settings]
  );

  const updateWindowBounds = useCallback((id: string, bounds: WindowBounds) => {
    setWindows((prev) => prev.map((w) => (w.id === id ? { ...w, bounds, isMaximized: false, snapState: 'none' } : w)));
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && key === 'k') {
        e.preventDefault();
        setLauncherOpen(false);
        setSearchOpen((prev) => !prev);
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && key === 'z') {
        e.preventDefault();
        updateSettings({ zenMode: !settings.zenMode });
        notify(!settings.zenMode ? 'Zen Mode ON (hover edges to reveal shell)' : 'Zen Mode OFF');
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && key === 'd') {
        e.preventDefault();
        const next = !settings.tweaks.desktopIcons.enabled;
        updateTweak('desktopIcons', { enabled: next });
        notify(next ? 'Desktop icons visible' : 'Desktop icons hidden');
        return;
      }
      if (e.altKey && e.code === 'Space') {
        e.preventDefault();
        setLauncherOpen(false);
        setSearchOpen((prev) => !prev);
        return;
      }
      if (e.altKey && e.shiftKey && key === 't') {
        e.preventDefault();
        updateTweak('autoTile', { enabled: !settings.tweaks.autoTile.enabled });
        notify(!settings.tweaks.autoTile.enabled ? 'Auto-Tile Mode enabled' : 'Floating Window Mode enabled');
        return;
      }
      if (e.altKey && !e.shiftKey && !e.ctrlKey) {
        if (key === 't') {
          e.preventDefault();
          openApp('terminal', undefined, true);
        } else if (key === 'e') {
          e.preventDefault();
          openApp('files');
        } else if (key === 'n') {
          e.preventDefault();
          openApp('notes');
        } else if (key === 's') {
          e.preventDefault();
          openApp('settings');
        } else if (key === 'h') {
          e.preventDefault();
          openApp('guide');
        }
      }
      if (e.key === 'Escape') {
        setSearchOpen(false);
        setLauncherOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [notify, openApp, settings.tweaks.autoTile.enabled, settings.tweaks.desktopIcons.enabled, settings.zenMode, updateSettings, updateTweak]);

  const { getPath, resolvePath } = useMemo(() => buildPathMap(vfsNodes), [vfsNodes]);

  const createFile = useCallback(
    async (parentId: string, name: string, content = '', mimeType = 'text/plain') => {
      const now = Date.now();
      const node: VfsNode = {
        id: `file-${now.toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        parentId,
        name,
        type: 'file',
        content,
        mimeType,
        createdAt: now,
        updatedAt: now,
        sizeBytes: new TextEncoder().encode(content).length,
      };
      await putVfsNode(node);
      await refreshVfs();
      return node;
    },
    [refreshVfs]
  );

  const createDir = useCallback(
    async (parentId: string, name: string) => {
      const now = Date.now();
      const node: VfsNode = {
        id: `dir-${now.toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        parentId,
        name,
        type: 'dir',
        createdAt: now,
        updatedAt: now,
        sizeBytes: 0,
      };
      await putVfsNode(node);
      await refreshVfs();
      return node;
    },
    [refreshVfs]
  );

  const saveFileContent = useCallback(
    async (id: string, content: string) => {
      const existing = vfsNodes.find((n) => n.id === id);
      if (!existing || existing.type !== 'file') return;
      const updated: VfsNode = {
        ...existing,
        content,
        updatedAt: Date.now(),
        sizeBytes: new TextEncoder().encode(content).length,
      };
      await putVfsNode(updated);
      await refreshVfs();
    },
    [refreshVfs, vfsNodes]
  );

  const renameVfsNode = useCallback(
    async (id: string, name: string) => {
      const existing = vfsNodes.find((n) => n.id === id);
      if (!existing || existing.parentId === null) return;
      await putVfsNode({ ...existing, name, updatedAt: Date.now() });
      await refreshVfs();
    },
    [refreshVfs, vfsNodes]
  );

  const deleteVfsNode = useCallback(
    async (id: string) => {
      const target = vfsNodes.find((n) => n.id === id);
      if (!target || target.parentId === null) return;
      const toDelete = new Set<string>([id]);
      let added = true;
      while (added) {
        added = false;
        for (const n of vfsNodes) {
          if (n.parentId && toDelete.has(n.parentId) && !toDelete.has(n.id)) {
            toDelete.add(n.id);
            added = true;
          }
        }
      }
      await deleteVfsNodesByIds(Array.from(toDelete));
      await refreshVfs();
    },
    [refreshVfs, vfsNodes]
  );

  const saveNote = useCallback(
    async (note: NoteItem) => {
      await putNote({ ...note, updatedAt: Date.now() });
      await refreshNotes();
    },
    [refreshNotes]
  );

  const deleteNote = useCallback(
    async (id: string) => {
      await deleteNoteById(id);
      await refreshNotes();
    },
    [refreshNotes]
  );

  const exportWorkspaceJson = useCallback(() => {
    return JSON.stringify(
      {
        version: 1,
        exportedAt: new Date().toISOString(),
        settings,
        vfsNodes,
        notes,
      },
      null,
      2
    );
  }, [notes, settings, vfsNodes]);

  const importWorkspaceJson = useCallback(
    async (raw: string) => {
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed.vfsNodes) || !Array.isArray(parsed.notes)) {
        throw new Error('Invalid VELO backup file');
      }
      await replaceWorkspaceData(parsed.vfsNodes, parsed.notes);
      if (parsed.settings) {
        setSettings({ ...DEFAULT_SETTINGS, ...parsed.settings });
      }
      await Promise.all([refreshVfs(), refreshNotes()]);
      notify('Workspace restored from backup');
    },
    [notify, refreshNotes, refreshVfs]
  );

  const resetWorkspaceData = useCallback(async () => {
    await replaceWorkspaceData(INITIAL_VFS_NODES, INITIAL_NOTES);
    setSettings(DEFAULT_SETTINGS);
    await Promise.all([refreshVfs(), refreshNotes()]);
    notify('VELO workspace reset to defaults');
  }, [notify, refreshNotes, refreshVfs]);

  const value: VeloContextValue = {
    ready,
    settings,
    updateSettings,
    updateTweak,
    resetTweak,
    resetAllTweaks,
    applyThemePreset,
    applyPerformanceProfile,
    workArea,
    windows,
    closingIds,
    activeWindowId,
    openApp,
    closeWindow,
    focusWindow,
    minimizeWindow,
    toggleMinimizeOrFocus,
    maximizeWindow,
    snapWindow,
    updateWindowBounds,
    tileAllWindows,
    cascadeWindows,
    minimizeAllWindows,
    vfsNodes,
    refreshVfs,
    getPath,
    resolvePath,
    createFile,
    createDir,
    saveFileContent,
    renameVfsNode,
    deleteVfsNode,
    notes,
    saveNote,
    deleteNote,
    exportWorkspaceJson,
    importWorkspaceJson,
    resetWorkspaceData,
    launcherOpen,
    setLauncherOpen,
    searchOpen,
    setSearchOpen,
    toast,
    notify,
  };

  return <VeloContext.Provider value={value}>{children}</VeloContext.Provider>;
};

export function useVelo(): VeloContextValue {
  const ctx = useContext(VeloContext);
  if (!ctx) throw new Error('useVelo must be used inside VeloProvider');
  return ctx;
}
