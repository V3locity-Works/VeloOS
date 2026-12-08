import { NoteItem, VeloSettings, VfsNode, WindowInstance } from '../types/velo';
import { DEFAULT_SETTINGS, DEFAULT_TWEAKS } from './defaults';

const DB_NAME = 'velo-os-db';
const DB_VERSION = 1;
const SETTINGS_KEY = 'velo_settings_v1';
const WINDOWS_KEY = 'velo_windows_v1';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('vfs')) {
        const store = db.createObjectStore('vfs', { keyPath: 'id' });
        store.createIndex('parentId', 'parentId', { unique: false });
      }
      if (!db.objectStoreNames.contains('notes')) {
        db.createObjectStore('notes', { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function byteSize(text = ''): number {
  return new TextEncoder().encode(text).length;
}

const SEED_TIME = Date.now();

const RAW_VFS_NODES: VfsNode[] = [
  { id: 'root', parentId: null, name: '', type: 'dir', createdAt: SEED_TIME, updatedAt: SEED_TIME, sizeBytes: 0 },
  { id: 'dir-home', parentId: 'root', name: 'home', type: 'dir', createdAt: SEED_TIME, updatedAt: SEED_TIME, sizeBytes: 0 },
  { id: 'dir-velo', parentId: 'dir-home', name: 'velo', type: 'dir', createdAt: SEED_TIME, updatedAt: SEED_TIME, sizeBytes: 0 },
  { id: 'dir-projects', parentId: 'dir-velo', name: 'projects', type: 'dir', createdAt: SEED_TIME, updatedAt: SEED_TIME, sizeBytes: 0 },
  { id: 'dir-notes', parentId: 'dir-velo', name: 'notes', type: 'dir', createdAt: SEED_TIME, updatedAt: SEED_TIME, sizeBytes: 0 },
  {
    id: 'file-readme',
    parentId: 'dir-velo',
    name: 'README.md',
    type: 'file',
    mimeType: 'text/markdown',
    createdAt: SEED_TIME,
    updatedAt: SEED_TIME,
    content: `# Welcome to VELO

VELO is a lightweight, offline-first browser OS built to run cleanly on **GitHub Pages** and low-spec **Chromebooks**.

## Quick Keyboard Shortcuts
- **Ctrl+K** or **Alt+Space**: Open Quick Search Palette
- **Alt+E**: Open Files & Code/Markdown Editor
- **Alt+T**: Open Lightweight Terminal
- **Alt+N**: Open Notes & Tasks
- **Alt+S**: Open Settings & Shell Mods
- **Alt+Shift+T**: Toggle Auto-Tile Window Mode

## Customization Without Bloat
Open **Settings -> Appearance & Tweaks** to customize the taskbar position (top, bottom, left, right), floating dock mode, window corner radius, clock metrics, scroll-to-volume, and optional translucent chrome.

All edits you make in Files or Terminal are saved locally in IndexedDB so they persist completely offline.`,
    sizeBytes: 0,
  },
  {
    id: 'file-welcome',
    parentId: 'dir-velo',
    name: 'welcome.txt',
    type: 'file',
    mimeType: 'text/plain',
    createdAt: SEED_TIME,
    updatedAt: SEED_TIME,
    content: 'VELO OS local workspace initialized.\nTry running `ls`, `cat README.md`, or `tweak list` in the Terminal.',
    sizeBytes: 0,
  },
  {
    id: 'file-hello-js',
    parentId: 'dir-projects',
    name: 'hello.js',
    type: 'file',
    mimeType: 'application/javascript',
    createdAt: SEED_TIME,
    updatedAt: SEED_TIME,
    content: `// Sample Chromebook-friendly script\nfunction greet(user = 'VELO') {\n  return \`Running offline on \${user}\`;\n}\n\nconsole.log(greet());\n`,
    sizeBytes: 0,
  },
  {
    id: 'file-shortcuts',
    parentId: 'dir-projects',
    name: 'github-pages.md',
    type: 'file',
    mimeType: 'text/markdown',
    createdAt: SEED_TIME,
    updatedAt: SEED_TIME,
    content: `# Hosting VELO on GitHub Pages\n\n1. Push this repository to GitHub.\n2. Run \`npm run build\` (or use GitHub Actions \`actions/upload-pages-artifact\`).\n3. Publish the \`dist/\` folder to \`gh-pages\`.\n4. VELO uses relative \`./\` asset paths and a Workbox Service Worker so it works offline even under \`username.github.io/velo/\`.\n`,
    sizeBytes: 0,
  },
];

export const INITIAL_VFS_NODES: VfsNode[] = RAW_VFS_NODES.map((n): VfsNode =>
  n.type === 'file' ? { ...n, sizeBytes: byteSize(n.content) } : n
);

export const INITIAL_NOTES: NoteItem[] = [
  {
    id: 'note-chromebook',
    title: 'Chromebook Optimization Checklist',
    body: 'Keep Dogshit Zero-Blur mode enabled when running on 2GB-4GB RAM Chromebooks. Use Auto-Tile (Alt+Shift+T) to split Terminal and Editor side-by-side.',
    pinned: true,
    tasks: [
      { id: 't1', text: 'Try Taskbar Styler in Settings -> Appearance & Tweaks', done: false },
      { id: 't2', text: 'Test offline mode or Install VELO PWA to shelf', done: false },
      { id: 't3', text: 'Export a .velo.json backup before clearing browser site data', done: false },
    ],
    updatedAt: SEED_TIME,
  },
  {
    id: 'note-scratch',
    title: 'Scratchpad',
    body: 'Quick offline notes stored directly in IndexedDB. Changes save automatically.',
    pinned: false,
    tasks: [],
    updatedAt: SEED_TIME - 60000,
  },
];

export async function ensureSeededStorage(): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(['vfs', 'notes'], 'readwrite');
    const vfsStore = tx.objectStore('vfs');
    const notesStore = tx.objectStore('notes');

    const countReq = vfsStore.count();
    countReq.onsuccess = () => {
      if (countReq.result === 0) {
        for (const node of INITIAL_VFS_NODES) {
          vfsStore.put(node);
        }
      }
    };

    const noteCountReq = notesStore.count();
    noteCountReq.onsuccess = () => {
      if (noteCountReq.result === 0) {
        for (const note of INITIAL_NOTES) {
          notesStore.put(note);
        }
      }
    };

    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export async function getAllVfsNodes(): Promise<VfsNode[]> {
  const db = await openDb();
  const nodes = await new Promise<VfsNode[]>((resolve, reject) => {
    const tx = db.transaction('vfs', 'readonly');
    const req = tx.objectStore('vfs').getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
  db.close();
  return nodes;
}

export async function putVfsNode(node: VfsNode): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction('vfs', 'readwrite');
    tx.objectStore('vfs').put(node);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export async function deleteVfsNodesByIds(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction('vfs', 'readwrite');
    const store = tx.objectStore('vfs');
    for (const id of ids) {
      store.delete(id);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export async function getAllNotes(): Promise<NoteItem[]> {
  const db = await openDb();
  const notes = await new Promise<NoteItem[]>((resolve, reject) => {
    const tx = db.transaction('notes', 'readonly');
    const req = tx.objectStore('notes').getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
  db.close();
  return notes.sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt - a.updatedAt);
}

export async function putNote(note: NoteItem): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction('notes', 'readwrite');
    tx.objectStore('notes').put(note);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export async function deleteNoteById(id: string): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction('notes', 'readwrite');
    tx.objectStore('notes').delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export async function replaceWorkspaceData(vfs: VfsNode[], notes: NoteItem[]): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(['vfs', 'notes'], 'readwrite');
    const vfsStore = tx.objectStore('vfs');
    const notesStore = tx.objectStore('notes');
    vfsStore.clear();
    notesStore.clear();
    for (const n of vfs) vfsStore.put(n);
    for (const note of notes) notesStore.put(note);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export function loadSettings(): VeloSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<VeloSettings>;
    const desktopIcons = {
      ...DEFAULT_TWEAKS.desktopIcons,
      ...parsed.tweaks?.desktopIcons,
    };
    if (typeof desktopIcons.sizePct !== 'number' || Number.isNaN(desktopIcons.sizePct)) {
      desktopIcons.sizePct = DEFAULT_TWEAKS.desktopIcons.sizePct;
    }
    const taskbarStyler = {
      ...DEFAULT_TWEAKS.taskbarStyler,
      ...parsed.tweaks?.taskbarStyler,
    };
    if (!taskbarStyler.shellLayout) {
      taskbarStyler.shellLayout = DEFAULT_TWEAKS.taskbarStyler.shellLayout;
    }
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      desktopColor: parsed.desktopColor || DEFAULT_SETTINGS.desktopColor,
      windowColor: parsed.windowColor || DEFAULT_SETTINGS.windowColor,
      chromeColor: parsed.chromeColor || DEFAULT_SETTINGS.chromeColor,
      taskbarColor: parsed.taskbarColor || DEFAULT_SETTINGS.taskbarColor,
      uiFont: parsed.uiFont || DEFAULT_SETTINGS.uiFont,
      uiScale: typeof parsed.uiScale === 'number' ? parsed.uiScale : DEFAULT_SETTINGS.uiScale,
      wallpaperPatternOpacity:
        typeof parsed.wallpaperPatternOpacity === 'number'
          ? parsed.wallpaperPatternOpacity
          : DEFAULT_SETTINGS.wallpaperPatternOpacity,
      customCss: typeof parsed.customCss === 'string' ? parsed.customCss : DEFAULT_SETTINGS.customCss,
      zenMode: Boolean(parsed.zenMode),
      disableAnimations: !parsed.uiRev || parsed.uiRev < 2 ? false : Boolean(parsed.disableAnimations),
      uiRev: 2,
      tweaks: {
        taskbarStyler,
        taskbarGrouping: { ...DEFAULT_TWEAKS.taskbarGrouping, ...parsed.tweaks?.taskbarGrouping },
        clockMetrics: { ...DEFAULT_TWEAKS.clockMetrics, ...parsed.tweaks?.clockMetrics },
        wallpaperClock: { ...DEFAULT_TWEAKS.wallpaperClock, ...parsed.tweaks?.wallpaperClock },
        taskbarScrollVolume: { ...DEFAULT_TWEAKS.taskbarScrollVolume, ...parsed.tweaks?.taskbarScrollVolume },
        windowChrome: { ...DEFAULT_TWEAKS.windowChrome, ...parsed.tweaks?.windowChrome },
        autoTile: { ...DEFAULT_TWEAKS.autoTile, ...parsed.tweaks?.autoTile },
        launcherStyler: { ...DEFAULT_TWEAKS.launcherStyler, ...parsed.tweaks?.launcherStyler },
        desktopIcons,
        translucentChrome: { ...DEFAULT_TWEAKS.translucentChrome, ...parsed.tweaks?.translucentChrome },
      },
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: VeloSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota issues gracefully
  }
}

export function loadSavedWindows(): WindowInstance[] | null {
  try {
    const raw = localStorage.getItem(WINDOWS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function saveWindows(windows: WindowInstance[]): void {
  try {
    localStorage.setItem(WINDOWS_KEY, JSON.stringify(windows));
  } catch {
    // Ignore storage errors
  }
}

export function buildPathMap(nodes: VfsNode[]): {
  byId: Map<string, VfsNode>;
  getPath: (id: string) => string;
  resolvePath: (path: string, cwd?: string) => VfsNode | null;
} {
  const byId = new Map<string, VfsNode>();
  for (const n of nodes) byId.set(n.id, n);

  const getPath = (id: string): string => {
    const parts: string[] = [];
    let cur = byId.get(id);
    let guard = 0;
    while (cur && cur.parentId !== null && guard < 64) {
      parts.unshift(cur.name);
      cur = byId.get(cur.parentId);
      guard++;
    }
    return '/' + parts.join('/');
  };

  const resolvePath = (rawPath: string, cwd = '/home/velo'): VfsNode | null => {
    const expanded = rawPath.startsWith('~') ? '/home/velo' + rawPath.slice(1) : rawPath;
    const combined = expanded.startsWith('/') ? expanded : `${cwd === '/' ? '' : cwd}/${expanded}`;
    const segments = combined.split('/').filter(Boolean);
    const stack: string[] = [];
    for (const seg of segments) {
      if (seg === '.') continue;
      if (seg === '..') {
        stack.pop();
      } else {
        stack.push(seg);
      }
    }
    let current = nodes.find((n) => n.parentId === null) || null;
    if (!current) return null;
    for (const seg of stack) {
      const child = nodes.find((n) => n.parentId === current!.id && n.name === seg) || null;
      if (!child) return null;
      current = child;
    }
    return current;
  };

  return { byId, getPath, resolvePath };
}
