import React, { useEffect, useRef, useState } from 'react';

interface UseHoverDelayResult {
  hovered: boolean;
  showTip: boolean;
  handlers: {
    onMouseEnter: () => void;
    onMouseLeave: () => void;
    onMouseDown: () => void;
    onFocus: () => void;
    onBlur: () => void;
  };
}

export function useHoverDelay(delayMs = 250): UseHoverDelayResult {
  const [hovered, setHovered] = useState(false);
  const [showTip, setShowTip] = useState(false);
  const timerRef = useRef<number | null>(null);

  const clearTimer = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  useEffect(() => () => clearTimer(), []);

  const start = () => {
    setHovered(true);
    clearTimer();
    timerRef.current = window.setTimeout(() => {
      setShowTip(true);
    }, delayMs);
  };

  const stop = () => {
    clearTimer();
    setHovered(false);
    setShowTip(false);
  };

  return {
    hovered,
    showTip,
    handlers: {
      onMouseEnter: start,
      onMouseLeave: stop,
      onMouseDown: () => {
        clearTimer();
        setShowTip(false);
      },
      onFocus: start,
      onBlur: stop,
    },
  };
}

interface HoverTipProps {
  visible: boolean;
  label: string;
  shortcut?: string;
  placement?: 'top' | 'bottom' | 'right' | 'left';
  bgColor?: string;
}

export const HoverTip: React.FC<HoverTipProps> = ({
  visible,
  label,
  shortcut,
  placement = 'top',
  bgColor,
}) => {
  const posClasses =
    placement === 'bottom'
      ? 'top-full mt-2.5 left-1/2 -translate-x-1/2'
      : placement === 'right'
        ? 'left-full ml-2.5 top-1/2 -translate-y-1/2'
        : placement === 'left'
          ? 'right-full mr-2.5 top-1/2 -translate-y-1/2'
          : 'bottom-full mb-3 left-1/2 -translate-x-1/2';

  const hiddenShift =
    placement === 'bottom'
      ? '-translate-y-1'
      : placement === 'right'
        ? '-translate-x-1'
        : placement === 'left'
          ? 'translate-x-1'
          : 'translate-y-1';

  return (
    <div
      role="tooltip"
      aria-hidden={!visible}
      style={bgColor ? { backgroundColor: bgColor } : undefined}
      className={`velo-dock-tooltip pointer-events-none absolute ${posClasses} z-[9999] whitespace-nowrap px-2.5 py-1 rounded-md border border-slate-300 dark:border-[#2C323E] bg-white dark:bg-[#181B20] text-slate-900 dark:text-slate-100 shadow-lg flex items-center gap-1.5 text-[11px] font-medium ${
        visible ? 'opacity-100 translate-y-0 translate-x-0' : `opacity-0 ${hiddenShift}`
      }`}
    >
      <span>{label}</span>
      {shortcut && (
        <span className="text-[10px] font-mono-velo text-slate-400 dark:text-slate-400">
          {shortcut}
        </span>
      )}
    </div>
  );
};
