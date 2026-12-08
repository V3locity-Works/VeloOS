import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AppWindow, FileText, Search, Sliders, StickyNote } from 'lucide-react';
import { APP_REGISTRY } from '../../kernel/defaults';
import { useVelo } from '../../kernel/VeloContext';
import { TweakConfig } from '../../types/velo';
import { AppIcon } from './AppIcon';

interface SearchResult {
  id: string;
  category: 'App' | 'Window' | 'File' | 'Note' | 'Tweak';
  title: string;
  subtitle: string;
  action: () => void;
}

const TWEAK_ENTRIES: { key: keyof TweakConfig; label: string; desc: string }[] = [
  { key: 'taskbarStyler', label: 'Taskbar Styler', desc: 'Top/Bottom/Left/Right position & floating dock' },
  { key: 'taskbarGrouping', label: 'Taskbar Grouping (Never Combine)', desc: 'Separate per-window buttons & titles' },
  { key: 'clockMetrics', label: 'Clock & Inline Metrics', desc: 'Date, seconds, battery %, and RAM readout' },
  { key: 'wallpaperClock', label: 'Wallpaper Clock Widget', desc: 'Large or small clock painted on the desktop wallpaper' },
  { key: 'taskbarScrollVolume', label: 'Taskbar Scroll-to-Volume', desc: 'Adjust volume or dimmer with mouse wheel' },
  { key: 'windowChrome', label: 'Window Chrome Styler', desc: 'Corner radius, slim titlebar, left/right controls' },
  { key: 'autoTile', label: 'Auto-Tile Engine', desc: 'Automatic non-overlapping window tiling' },
  { key: 'launcherStyler', label: 'Launcher Styler', desc: 'Grid vs list layout and recent files toggle' },
  { key: 'desktopIcons', label: 'Desktop Icons Grid', desc: 'Show/hide desktop shortcuts and icon sizes' },
  { key: 'translucentChrome', label: 'Translucent Chrome (Opt-in)', desc: 'Glass blur effect (disabled on low-spec default)' },
];

export const QuickSearchPalette: React.FC = () => {
  const {
    settings,
    searchOpen,
    setSearchOpen,
    openApp,
    windows,
    focusWindow,
    vfsNodes,
    getPath,
    notes,
    updateTweak,
    notify,
  } = useVelo();

  const [query, setQuery] = useState('');
  const [selectedIdx, setSelectedIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (searchOpen) {
      setQuery('');
      setSelectedIdx(0);
      setTimeout(() => inputRef.current?.focus(), 10);
    }
  }, [searchOpen]);

  const results = useMemo<SearchResult[]>(() => {
    const q = query.trim().toLowerCase();
    const list: SearchResult[] = [];

    for (const w of windows) {
      if (!q || w.title.toLowerCase().includes(q)) {
        list.push({
          id: `win-${w.id}`,
          category: 'Window',
          title: w.title,
          subtitle: w.isMinimized ? 'Minimized · Focus window' : 'Open window · Bring to front',
          action: () => {
            focusWindow(w.id);
            setSearchOpen(false);
          },
        });
      }
    }

    for (const app of APP_REGISTRY) {
      if (!q || app.name.toLowerCase().includes(q) || app.description.toLowerCase().includes(q)) {
        list.push({
          id: `app-${app.id}`,
          category: 'App',
          title: app.name,
          subtitle: `${app.shortcut} · ${app.description}`,
          action: () => openApp(app.id),
        });
      }
    }

    for (const node of vfsNodes) {
      if (node.type !== 'file') continue;
      const fullPath = getPath(node.id);
      if (
        !q ||
        node.name.toLowerCase().includes(q) ||
        fullPath.toLowerCase().includes(q) ||
        (node.content && node.content.toLowerCase().includes(q))
      ) {
        list.push({
          id: `file-${node.id}`,
          category: 'File',
          title: node.name,
          subtitle: `${fullPath} · ${node.sizeBytes} B`,
          action: () => openApp('files', { fileId: node.id }),
        });
      }
    }

    for (const note of notes) {
      if (!q || note.title.toLowerCase().includes(q) || note.body.toLowerCase().includes(q)) {
        list.push({
          id: `note-${note.id}`,
          category: 'Note',
          title: note.title || 'Untitled Note',
          subtitle: note.body.slice(0, 72) || 'Checklist note',
          action: () => openApp('notes', { noteId: note.id }),
        });
      }
    }

    for (const tw of TWEAK_ENTRIES) {
      if (!q || tw.label.toLowerCase().includes(q) || tw.desc.toLowerCase().includes(q) || q.includes('tweak')) {
        const enabled = settings.tweaks[tw.key].enabled;
        list.push({
          id: `tweak-${tw.key}`,
          category: 'Tweak',
          title: `${tw.label} (${enabled ? 'Enabled' : 'Disabled'})`,
          subtitle: `Click to toggle · ${tw.desc}`,
          action: () => {
            updateTweak(tw.key, { enabled: !enabled } as never);
            notify(`${tw.label} ${!enabled ? 'enabled' : 'disabled'}`);
            setSearchOpen(false);
          },
        });
      }
    }

    return list.slice(0, 14);
  }, [focusWindow, getPath, notes, notify, openApp, query, setSearchOpen, settings.tweaks, updateTweak, vfsNodes, windows]);

  useEffect(() => {
    setSelectedIdx(0);
  }, [query]);

  if (!searchOpen) return null;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIdx((i) => (results.length ? (i + 1) % results.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIdx((i) => (results.length ? (i - 1 + results.length) % results.length : 0));
    } else if (e.key === 'Enter' && results[selectedIdx]) {
      e.preventDefault();
      results[selectedIdx].action();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setSearchOpen(false);
    }
  };

  return (
    <div
      onClick={() => setSearchOpen(false)}
      className="velo-fade-in fixed inset-0 z-[9998] bg-black/45 flex items-start justify-center pt-[12vh] px-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="velo-palette-in w-full max-w-xl rounded border border-slate-300 dark:border-[#2C323E] bg-white dark:bg-[#181B20] text-slate-900 dark:text-slate-100 overflow-hidden"
      >
        <div className="flex items-center gap-2.5 px-3.5 py-2.5 border-b border-slate-200 dark:border-[#2C323E]">
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Search apps, files, notes, open windows, or system tweaks..."
            className="w-full bg-transparent text-sm outline-none placeholder:text-slate-400"
          />
          <span className="text-[11px] font-mono-velo text-slate-400 shrink-0">ESC</span>
        </div>

        <div className="max-h-[360px] overflow-y-auto divide-y divide-slate-100 dark:divide-[#232833]">
          {results.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500">
              No matching apps, offline files, notes, or tweaks.
            </div>
          ) : (
            results.map((item, idx) => {
              const selected = idx === selectedIdx;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setSelectedIdx(idx)}
                  onClick={item.action}
                  className={`w-full px-3.5 py-2.5 flex items-center justify-between gap-3 text-left transition-colors ${
                    selected
                      ? 'bg-slate-100 dark:bg-[#232833]'
                      : 'hover:bg-slate-50 dark:hover:bg-[#1E222A]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-6 h-6 rounded flex items-center justify-center shrink-0 bg-slate-200 dark:bg-[#2A303C] text-slate-700 dark:text-slate-200"
                      style={selected ? { backgroundColor: settings.accentColor, color: '#fff' } : undefined}
                    >
                      {item.category === 'App' && <AppIcon appId={item.id.replace('app-', '') as never} className="w-3.5 h-3.5" />}
                      {item.category === 'Window' && <AppWindow className="w-3.5 h-3.5" />}
                      {item.category === 'File' && <FileText className="w-3.5 h-3.5" />}
                      {item.category === 'Note' && <StickyNote className="w-3.5 h-3.5" />}
                      {item.category === 'Tweak' && <Sliders className="w-3.5 h-3.5" />}
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-medium truncate">{item.title}</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {item.subtitle}
                      </div>
                    </div>
                  </div>
                  <span className="text-[11px] text-slate-400 shrink-0">{item.category}</span>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
