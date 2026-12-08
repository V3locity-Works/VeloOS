export interface KeybindEntry {
  keys: string;
  action: string;
  scope: 'Global' | 'Terminal';
}

export interface ChangelogRelease {
  version: string;
  status: 'Released' | 'Tracking';
  summary: string;
  changes: string[];
}

export const VELO_VERSION = '1.0';
export const VELO_NEXT_VERSION = '2.0';

export const VELO_BUILT_WITH = [
  { name: 'React 19 + TypeScript', role: 'Modular window manager, shell UI, and built-in apps' },
  { name: 'Vite + Tailwind CSS v4', role: 'Static ./ relative build ready for GitHub Pages hosting' },
  { name: 'IndexedDB (velo-os-db)', role: 'Persistent offline virtual filesystem and Notes & Tasks storage' },
  { name: 'localStorage', role: 'Instant state persistence for themes, shell mods, and window bounds' },
  { name: 'Workbox PWA Service Worker', role: 'Offline asset caching and standalone browser/shelf installation' },
  { name: 'Pure SVG + CSS GPU Motion', role: 'Zero-blur crisp vector wallpapers and lag-free transform animations' },
];

export const ALL_KEYBINDS: KeybindEntry[] = [
  { keys: 'Ctrl+K / Alt+Space', action: 'Open Quick Search Palette (apps, windows, files, notes, mods)', scope: 'Global' },
  { keys: 'Ctrl+Shift+D', action: 'Show or hide Desktop Icons', scope: 'Global' },
  { keys: 'Ctrl+Shift+Z', action: 'Toggle Zen Mode (hover top/bottom edges to reveal shell)', scope: 'Global' },
  { keys: 'Alt+Shift+T', action: 'Toggle Auto-Tile Window Mode', scope: 'Global' },
  { keys: 'Alt+E', action: 'Open Files & Code/Markdown Editor', scope: 'Global' },
  { keys: 'Alt+T', action: 'Open New Terminal Window', scope: 'Global' },
  { keys: 'Alt+N', action: 'Open Notes & Task Checklists', scope: 'Global' },
  { keys: 'Alt+S', action: 'Open Settings & Shell Mods', scope: 'Global' },
  { keys: 'Alt+H', action: 'Open About VeloOS', scope: 'Global' },
  { keys: 'Esc', action: 'Close App Launcher or Quick Search Palette', scope: 'Global' },
  { keys: 'Tab', action: 'Autocomplete Terminal command or file path', scope: 'Terminal' },
  { keys: 'Up / Down', action: 'Cycle through Terminal command history', scope: 'Terminal' },
  { keys: 'Ctrl+L', action: 'Clear Terminal screen output', scope: 'Terminal' },
];

export const UPDATE_LOG: ChangelogRelease[] = [
  {
    version: '1.0',
    status: 'Released',
    summary: 'Initial VeloOS offline browser OS release built for GitHub Pages and Chromebooks.',
    changes: [
      'Desktop Shell: Slim top menu bar (File, View, Window, Mods, Help), centered floating dock with hover float-up + 0.25s tooltips, top-row desktop icons, wallpaper clock widget, and Zen Mode.',
      'Window Manager: Direct-DOM rAF drag & multi-edge resize, edge snap previews, Auto-Tile (Master, Grid, Columns), cascade, minimize/maximize, and animated window closing on Mid Ranged +.',
      'Built-in Apps: Files & Code/Markdown Editor with live preview, 50+ command Terminal with pipes & redirects, Notes & Tasks checklists, Settings & Shell Mods, and About VeloOS.',
      'Performance & Customization: Dogshit, Low End, and Mid Ranged + tiers, 6 theme presets, custom palette/font/CSS injection, custom & vector wallpapers, and configurable Shell Mods.',
      'Offline Storage & PWA: IndexedDB virtual filesystem & notes, .velo.json workspace export/import, and offline Service Worker caching.',
    ],
  },
  {
    version: '2.0',
    status: 'Tracking',
    summary: 'Tracking changes made after Version 1.0.',
    changes: [
      'Waiting for new updates — changes from this point forward will be recorded here.',
    ],
  },
];
