import React, { useEffect, useRef, useState } from 'react';
import { Maximize2, Minimize2, Minus, X } from 'lucide-react';
import { getShellInsets, useVelo } from '../../kernel/VeloContext';
import { SnapState, WindowBounds, WindowInstance } from '../../types/velo';
import { AppIcon } from './AppIcon';

interface WindowFrameProps {
  win: WindowInstance;
  children: React.ReactNode;
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return `rgba(24, 27, 32, ${alpha})`;
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export const WindowFrame: React.FC<WindowFrameProps> = React.memo(({ win, children }) => {
  const {
    settings,
    closingIds,
    activeWindowId,
    focusWindow,
    closeWindow,
    minimizeWindow,
    maximizeWindow,
    snapWindow,
    updateWindowBounds,
  } = useVelo();

  const isActive = activeWindowId === win.id;
  const wc = settings.tweaks.windowChrome;
  const tc = settings.tweaks.translucentChrome;
  const snapEnabled = settings.tweaks.autoTile.snapToEdge && !settings.tweaks.autoTile.enabled;

  const [snapPreview, setSnapPreview] = useState<SnapState>('none');
  const frameRef = useRef<HTMLDivElement | null>(null);
  const liveBoundsRef = useRef<WindowBounds>(win.bounds);
  const snapPreviewRef = useRef<SnapState>('none');

  const dragRef = useRef<{
    mode: 'drag' | 'resize-br' | 'resize-r' | 'resize-b' | 'resize-l';
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    origW: number;
    origH: number;
    tbTop: number;
    tbLeft: number;
    tbRight: number;
    tbBottom: number;
  } | null>(null);
  const rafRef = useRef<number>(0);

  useEffect(() => {
    liveBoundsRef.current = win.bounds;
  }, [win.bounds]);

  const radius = wc.enabled ? wc.cornerRadius : 4;
  const titlebarH = !wc.enabled ? 32 : wc.titlebarDensity === 'slim' ? 28 : wc.titlebarDensity === 'standard' ? 34 : 42;
  const borderW = wc.enabled ? wc.borderWidth : 1;
  const buttonLeft = wc.enabled && wc.buttonSide === 'left';
  const insets = getShellInsets(settings);

  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const drag = dragRef.current;
      const el = frameRef.current;
      if (!drag || !el) return;
      if (rafRef.current) return;

      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = 0;
        const dx = Math.round(e.clientX - drag.startX);
        const dy = Math.round(e.clientY - drag.startY);
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        const availW = vw - drag.tbLeft - drag.tbRight;
        const availH = vh - drag.tbTop - drag.tbBottom;

        if (drag.mode === 'drag') {
          const nextX = Math.max(drag.tbLeft - drag.origW + 90, Math.min(vw - drag.tbRight - 90, drag.origX + dx));
          const nextY = Math.max(drag.tbTop, Math.min(vh - drag.tbBottom - titlebarH, drag.origY + dy));
          liveBoundsRef.current = { x: nextX, y: nextY, w: drag.origW, h: drag.origH };
          el.style.transform = `translate3d(${nextX}px, ${nextY}px, 0)`;

          if (snapEnabled) {
            const edgeThreshold = 18;
            let nextSnap: SnapState = 'none';
            if (e.clientX <= drag.tbLeft + edgeThreshold) nextSnap = 'left';
            else if (e.clientX >= vw - drag.tbRight - edgeThreshold) nextSnap = 'right';
            if (nextSnap !== snapPreviewRef.current) {
              snapPreviewRef.current = nextSnap;
              setSnapPreview(nextSnap);
            }
          }
        } else {
          let nextX = drag.origX;
          let nextW = drag.origW;
          let nextH = drag.origH;

          if (drag.mode === 'resize-br' || drag.mode === 'resize-r') {
            nextW = Math.max(300, Math.min(availW, drag.origW + dx));
          }
          if (drag.mode === 'resize-br' || drag.mode === 'resize-b') {
            nextH = Math.max(200, Math.min(availH, drag.origH + dy));
          }
          if (drag.mode === 'resize-l') {
            const clampedDx = Math.min(dx, drag.origW - 300);
            nextX = Math.max(drag.tbLeft, drag.origX + clampedDx);
            nextW = drag.origW - (nextX - drag.origX);
          }

          liveBoundsRef.current = { x: nextX, y: drag.origY, w: nextW, h: nextH };
          el.style.transform = `translate3d(${nextX}px, ${drag.origY}px, 0)`;
          el.style.width = `${nextW}px`;
          el.style.height = `${nextH}px`;
        }
      });
    };

    const onPointerUp = (e: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag) return;
      dragRef.current = null;
      document.body.classList.remove('velo-interacting');
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = 0;
      }

      const vw = window.innerWidth;
      if (drag.mode === 'drag' && snapEnabled) {
        const edgeThreshold = 18;
        if (e.clientX <= drag.tbLeft + edgeThreshold) {
          snapPreviewRef.current = 'none';
          setSnapPreview('none');
          snapWindow(win.id, 'left');
          return;
        }
        if (e.clientX >= vw - drag.tbRight - edgeThreshold) {
          snapPreviewRef.current = 'none';
          setSnapPreview('none');
          snapWindow(win.id, 'right');
          return;
        }
      }

      snapPreviewRef.current = 'none';
      setSnapPreview('none');
      updateWindowBounds(win.id, liveBoundsRef.current);
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerup', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      document.body.classList.remove('velo-interacting');
    };
  }, [snapEnabled, snapWindow, titlebarH, updateWindowBounds, win.id]);

  if (win.isMinimized) return null;

  const beginInteraction = (mode: NonNullable<typeof dragRef.current>['mode'], e: React.PointerEvent) => {
    if (e.button !== 0 || win.isMaximized || settings.tweaks.autoTile.enabled) return;
    if (mode === 'drag' && (e.target as HTMLElement).closest('button')) return;
    e.stopPropagation();
    focusWindow(win.id);
    document.body.classList.add('velo-interacting');
    dragRef.current = {
      mode,
      startX: e.clientX,
      startY: e.clientY,
      origX: liveBoundsRef.current.x,
      origY: liveBoundsRef.current.y,
      origW: liveBoundsRef.current.w,
      origH: liveBoundsRef.current.h,
      tbTop: insets.top,
      tbLeft: insets.left,
      tbRight: insets.right,
      tbBottom: insets.bottom,
    };
  };

  const borderColor =
    isActive && (!wc.enabled || wc.activeAccentBorder)
      ? settings.accentColor
      : settings.theme === 'dark'
        ? '#2C323E'
        : '#CBD5E1';

  const shadowCss = (() => {
    if (!wc.enabled || wc.shadowLevel === 'none') return 'none';
    if (wc.shadowLevel === 'crisp') return '0 8px 24px rgba(0, 0, 0, 0.22)';
    if (wc.shadowLevel === 'deep') return '0 18px 48px rgba(0, 0, 0, 0.42), 0 2px 8px rgba(0, 0, 0, 0.2)';
    return isActive ? `0 0 0 1px ${settings.accentColor}, 0 14px 36px ${settings.accentColor}38` : '0 8px 24px rgba(0,0,0,0.22)';
  })();

  const winBg = tc.enabled
    ? hexToRgba(settings.windowColor, tc.windowOpacity / 100)
    : settings.windowColor;

  const chromeBg = isActive
    ? tc.enabled
      ? hexToRgba(settings.chromeColor, Math.min(1, (tc.windowOpacity + 6) / 100))
      : settings.chromeColor
    : tc.enabled
      ? hexToRgba(settings.windowColor, Math.max(0.5, (tc.windowOpacity - 4) / 100))
      : settings.windowColor;

  const maximizedInsets: React.CSSProperties = win.isMaximized
    ? {
        top: `${insets.top}px`,
        left: `${insets.left}px`,
        right: `${insets.right}px`,
        bottom: `${insets.bottom}px`,
        transform: 'none',
      }
    : {
        top: '0px',
        left: '0px',
        transform: `translate3d(${win.bounds.x}px, ${win.bounds.y}px, 0)`,
        width: `${win.bounds.w}px`,
        height: `${win.bounds.h}px`,
      };

  const renderControls = () => {
    if (wc.enabled && wc.buttonStyle === 'dots') {
      return (
        <div className={`flex items-center gap-1.5 shrink-0 ${buttonLeft ? 'mr-3' : 'ml-3'}`}>
          {buttonLeft ? (
            <>
              <button type="button" onClick={(e) => { e.stopPropagation(); closeWindow(win.id); }} title="Close" className="w-3 h-3 rounded-full bg-red-500 hover:brightness-110 transition-transform duration-150 hover:scale-110" />
              <button type="button" onClick={(e) => { e.stopPropagation(); minimizeWindow(win.id); }} title="Minimize" className="w-3 h-3 rounded-full bg-amber-400 hover:brightness-110 transition-transform duration-150 hover:scale-110" />
              <button type="button" onClick={(e) => { e.stopPropagation(); maximizeWindow(win.id); }} title="Maximize" className="w-3 h-3 rounded-full bg-emerald-500 hover:brightness-110 transition-transform duration-150 hover:scale-110" />
            </>
          ) : (
            <>
              <button type="button" onClick={(e) => { e.stopPropagation(); minimizeWindow(win.id); }} title="Minimize" className="w-3 h-3 rounded-full bg-amber-400 hover:brightness-110 transition-transform duration-150 hover:scale-110" />
              <button type="button" onClick={(e) => { e.stopPropagation(); maximizeWindow(win.id); }} title="Maximize" className="w-3 h-3 rounded-full bg-emerald-500 hover:brightness-110 transition-transform duration-150 hover:scale-110" />
              <button type="button" onClick={(e) => { e.stopPropagation(); closeWindow(win.id); }} title="Close" className="w-3 h-3 rounded-full bg-red-500 hover:brightness-110 transition-transform duration-150 hover:scale-110" />
            </>
          )}
        </div>
      );
    }

    if (wc.enabled && wc.buttonStyle === 'minimal') {
      return (
        <div className={`flex items-center gap-1 shrink-0 font-mono-velo text-[11px] ${buttonLeft ? 'mr-2' : 'ml-2'}`}>
          <button type="button" onClick={(e) => { e.stopPropagation(); minimizeWindow(win.id); }} className="px-1.5 py-0.5 rounded hover:bg-black/10 dark:hover:bg-white/10">_</button>
          <button type="button" onClick={(e) => { e.stopPropagation(); maximizeWindow(win.id); }} className="px-1.5 py-0.5 rounded hover:bg-black/10 dark:hover:bg-white/10">[]</button>
          <button type="button" onClick={(e) => { e.stopPropagation(); closeWindow(win.id); }} className="px-1.5 py-0.5 rounded hover:bg-red-600 hover:text-white">x</button>
        </div>
      );
    }

    return (
      <div className={`flex items-center gap-0.5 shrink-0 ${buttonLeft ? 'mr-2' : 'ml-2'}`}>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            minimizeWindow(win.id);
          }}
          title="Minimize"
          className="w-7 h-6 flex items-center justify-center rounded hover:bg-black/10 dark:hover:bg-white/10 text-slate-600 dark:text-slate-300"
        >
          <Minus className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            maximizeWindow(win.id);
          }}
          title={win.isMaximized ? 'Restore' : 'Maximize'}
          className="w-7 h-6 flex items-center justify-center rounded hover:bg-black/10 dark:hover:bg-white/10 text-slate-600 dark:text-slate-300"
        >
          {win.isMaximized ? <Minimize2 className="w-3 h-3" /> : <Maximize2 className="w-3 h-3" />}
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            closeWindow(win.id);
          }}
          title="Close"
          className="w-7 h-6 flex items-center justify-center rounded hover:bg-red-600 hover:text-white text-slate-600 dark:text-slate-300"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    );
  };

  return (
    <>
      {snapPreview !== 'none' && (
        <div
          className="velo-fade-in fixed pointer-events-none border-2 border-dashed z-[9990]"
          style={{
            borderColor: settings.accentColor,
            backgroundColor: `${settings.accentColor}1E`,
            top: insets.top + 8,
            bottom: insets.bottom + 8,
            left:
              snapPreview === 'left'
                ? insets.left + 8
                : '50%',
            right:
              snapPreview === 'right'
                ? insets.right + 8
                : '50%',
            borderRadius: `${radius}px`,
          }}
        />
      )}

      <div
        ref={frameRef}
        onPointerDown={() => {
          if (!isActive && !closingIds.includes(win.id)) focusWindow(win.id);
        }}
        className={`velo-window fixed flex flex-col overflow-hidden text-slate-900 dark:text-slate-100 ${
          closingIds.includes(win.id) ? 'velo-window-out pointer-events-none' : 'velo-window-in'
        }`}
        style={{
          ...maximizedInsets,
          zIndex: win.zIndex,
          borderRadius: win.isMaximized ? '0px' : `${radius}px`,
          borderWidth: win.isMaximized ? '0px' : `${borderW}px`,
          borderStyle: 'solid',
          borderColor,
          backgroundColor: winBg,
          boxShadow: win.isMaximized ? 'none' : shadowCss,
          opacity: isActive || !wc.enabled ? 1 : wc.inactiveOpacity / 100,
          backdropFilter: tc.enabled ? `blur(${tc.blurPx}px) saturate(${tc.saturatePct}%)` : undefined,
        }}
      >
        {/* Titlebar */}
        <div
          onPointerDown={(e) => beginInteraction('drag', e)}
          onDoubleClick={() => maximizeWindow(win.id)}
          className={`flex items-center justify-between px-2.5 shrink-0 border-b border-slate-200/80 dark:border-[#2C323E]/80 ${
            win.isMaximized || settings.tweaks.autoTile.enabled ? 'cursor-default' : 'cursor-grab active:cursor-grabbing'
          }`}
          style={{ height: `${titlebarH}px`, backgroundColor: chromeBg }}
        >
          {buttonLeft && renderControls()}
          <div
            className={`flex items-center gap-2 min-w-0 flex-1 ${
              wc.enabled && wc.titleAlign === 'center' ? 'justify-center' : 'justify-start'
            }`}
          >
            <span className="shrink-0" style={{ color: isActive ? settings.accentColor : undefined }}>
              <AppIcon appId={win.appId} className="w-3.5 h-3.5" />
            </span>
            <span className="font-display text-xs font-semibold truncate">{win.title}</span>
          </div>
          {!buttonLeft && renderControls()}
        </div>

        {/* App Viewport */}
        <div className="velo-window-body flex-1 min-h-0 overflow-hidden select-text">{children}</div>

        {/* Multi-edge Resize Handles */}
        {!win.isMaximized && !settings.tweaks.autoTile.enabled && (
          <>
            <div
              onPointerDown={(e) => beginInteraction('resize-r', e)}
              className="absolute top-2 bottom-3 right-0 w-1.5 cursor-ew-resize"
            />
            <div
              onPointerDown={(e) => beginInteraction('resize-b', e)}
              className="absolute left-2 right-3 bottom-0 h-1.5 cursor-ns-resize"
            />
            <div
              onPointerDown={(e) => beginInteraction('resize-l', e)}
              className="absolute top-2 bottom-2 left-0 w-1.5 cursor-ew-resize"
            />
            <div
              onPointerDown={(e) => beginInteraction('resize-br', e)}
              title="Resize window"
              className="absolute right-0 bottom-0 w-3.5 h-3.5 cursor-nwse-resize flex items-end justify-end p-0.5 opacity-55 hover:opacity-100"
            >
              <svg className="w-2.5 h-2.5 text-slate-400" viewBox="0 0 10 10" fill="none">
                <path d="M9 1L1 9M9 5L5 9" stroke="currentColor" strokeWidth="1.25" />
              </svg>
            </div>
          </>
        )}
      </div>
    </>
  );
});
