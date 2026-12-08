import React from 'react';
import { Check, Terminal } from 'lucide-react';
import { ALL_KEYBINDS, UPDATE_LOG, VELO_BUILT_WITH, VELO_VERSION } from '../../kernel/aboutData';
import { useVelo } from '../../kernel/VeloContext';

export const GuideApp: React.FC = () => {
  const { settings, openApp } = useVelo();

  return (
    <div className="h-full overflow-y-auto p-5 bg-transparent text-slate-900 dark:text-slate-100 space-y-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-display text-lg font-bold">About VeloOS</h1>
            <span
              className="px-2 py-0.5 rounded text-[11px] font-mono-velo font-medium text-white"
              style={{ backgroundColor: settings.accentColor }}
            >
              v{VELO_VERSION}
            </span>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            VeloOS is a lightweight, offline-first browser operating system engineered for low-spec Chromebooks and static GitHub Pages hosting.
            All virtual files, notes, shell mods, and window states persist locally with zero servers required.
          </p>
        </div>
      </div>

      {/* Built With */}
      <div className="border-t border-slate-200 dark:border-[#2C323E] pt-4">
        <h2 className="font-display text-sm font-semibold mb-2">How VeloOS Is Built</h2>
        <div className="border border-slate-200 dark:border-[#2C323E] rounded-lg overflow-hidden bg-black/[0.02] dark:bg-black/20">
          {VELO_BUILT_WITH.map((item) => (
            <div
              key={item.name}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 sm:gap-4 px-3 py-2 text-xs border-b last:border-b-0 border-slate-200 dark:border-[#2C323E]"
            >
              <span className="font-medium text-slate-900 dark:text-slate-100 shrink-0">{item.name}</span>
              <span className="text-slate-600 dark:text-slate-400 sm:text-right">{item.role}</span>
            </div>
          ))}
        </div>
      </div>

      {/* All Keybinds */}
      <div className="border-t border-slate-200 dark:border-[#2C323E] pt-4">
        <h2 className="font-display text-sm font-semibold mb-2">All Keybinds</h2>
        <div className="border border-slate-200 dark:border-[#2C323E] rounded-lg overflow-hidden bg-black/[0.02] dark:bg-black/20">
          {ALL_KEYBINDS.map((kb) => (
            <div
              key={kb.keys}
              className="flex items-center justify-between gap-4 px-3 py-2 text-xs border-b last:border-b-0 border-slate-200 dark:border-[#2C323E]"
            >
              <div className="flex items-center gap-2 shrink-0">
                <span className="font-mono-velo font-medium text-slate-900 dark:text-slate-100">{kb.keys}</span>
                {kb.scope === 'Terminal' && (
                  <span className="text-[10px] font-mono-velo text-slate-400">(Terminal)</span>
                )}
              </div>
              <span className="text-slate-600 dark:text-slate-300 text-right">{kb.action}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Update Log */}
      <div className="border-t border-slate-200 dark:border-[#2C323E] pt-4 space-y-3">
        <h2 className="font-display text-sm font-semibold">Update Log</h2>
        {UPDATE_LOG.map((rel) => (
          <div
            key={rel.version}
            className="rounded-lg border border-slate-200 dark:border-[#2C323E] p-3.5 bg-black/[0.02] dark:bg-black/20 space-y-2"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-display text-xs font-semibold">
                Version {rel.version}
              </span>
              <span className="text-[11px] font-mono-velo text-slate-500 dark:text-slate-400">
                {rel.status === 'Released' ? 'Current Release' : 'Tracking Next Update'}
              </span>
            </div>
            <p className="text-[11px] text-slate-600 dark:text-slate-300">{rel.summary}</p>
            <ul className="space-y-1 text-xs text-slate-700 dark:text-slate-300 list-disc ml-4">
              {rel.changes.map((c, idx) => (
                <li key={idx} className="leading-relaxed">{c}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      {/* Hosting on GitHub Pages */}
      <div className="border-t border-slate-200 dark:border-[#2C323E] pt-4">
        <h2 className="font-display text-sm font-semibold mb-2">Hosting on GitHub Pages</h2>
        <ol className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300 list-decimal ml-4">
          <li>Push the VeloOS repository to GitHub.</li>
          <li>
            Run <span className="font-mono-velo px-1 py-0.5 rounded bg-slate-100 dark:bg-[#232833]">npm run build</span> (configured with relative <span className="font-mono-velo">./</span> paths for root or <span className="font-mono-velo">/repo-name/</span> hosting).
          </li>
          <li>Deploy the generated <span className="font-mono-velo">dist/</span> directory to GitHub Pages.</li>
          <li>Click <strong>Install</strong> in the top bar on any device to run VeloOS standalone offline.</li>
        </ol>
      </div>

      <div className="border-t border-slate-200 dark:border-[#2C323E] pt-4 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => openApp('settings', { tab: 'tweaks' })}
          className="px-3 py-1.5 rounded text-xs font-medium text-white flex items-center gap-1.5"
          style={{ backgroundColor: settings.accentColor }}
        >
          <Check className="w-3.5 h-3.5" />
          <span>Customize Shell Mods</span>
        </button>
        <button
          type="button"
          onClick={() => openApp('terminal')}
          className="px-3 py-1.5 rounded text-xs font-medium border border-slate-300 dark:border-[#2C323E] hover:bg-slate-100 dark:hover:bg-[#232833] flex items-center gap-1.5"
        >
          <Terminal className="w-3.5 h-3.5" />
          <span>Open Terminal</span>
        </button>
      </div>
    </div>
  );
};
