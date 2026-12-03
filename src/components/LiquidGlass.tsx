import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

const GLASS_FX_STORAGE_KEY = 'ruangrupa_surface_fx_v2';
const GLASS_FX_EVENT = 'ruangrupa-surface-fx-change';

export type GlinSurfaceMode = 'liquid' | 'glass' | 'matte' | 'glow';

export interface LiquidGlassFxConfig {
  refractionEnabled: boolean;
  blurPx: number;
  refractionStrength: number;
  chroma: number;
  surfaceMode: GlinSurfaceMode;
}

export const DEFAULT_GLASS_FX: LiquidGlassFxConfig = {
  refractionEnabled: true,
  blurPx: 18,
  refractionStrength: 28,
  chroma: 0.35,
  surfaceMode: 'liquid',
};

export function loadLiquidGlassFx(): LiquidGlassFxConfig {
  if (typeof window === 'undefined') return DEFAULT_GLASS_FX;
  try {
    const raw = window.localStorage.getItem(GLASS_FX_STORAGE_KEY);
    if (!raw) return DEFAULT_GLASS_FX;
    const parsed = JSON.parse(raw) as Partial<LiquidGlassFxConfig>;
    const validModes: GlinSurfaceMode[] = ['liquid', 'glass', 'matte', 'glow'];
    return {
      refractionEnabled:
        typeof parsed.refractionEnabled === 'boolean'
          ? parsed.refractionEnabled
          : DEFAULT_GLASS_FX.refractionEnabled,
      blurPx:
        typeof parsed.blurPx === 'number'
          ? Math.min(28, Math.max(4, parsed.blurPx))
          : DEFAULT_GLASS_FX.blurPx,
      refractionStrength:
        typeof parsed.refractionStrength === 'number'
          ? Math.min(80, Math.max(0, parsed.refractionStrength))
          : DEFAULT_GLASS_FX.refractionStrength,
      chroma:
        typeof parsed.chroma === 'number'
          ? Math.min(1, Math.max(0, parsed.chroma))
          : DEFAULT_GLASS_FX.chroma,
      surfaceMode:
        parsed.surfaceMode && validModes.includes(parsed.surfaceMode)
          ? parsed.surfaceMode
          : DEFAULT_GLASS_FX.surfaceMode,
    };
  } catch {
    return DEFAULT_GLASS_FX;
  }
}

export function applyLiquidGlassFxToRoot(cfg: LiquidGlassFxConfig) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.dataset.glassRefract = cfg.refractionEnabled ? 'on' : 'off';
  root.dataset.glinSurface = cfg.surfaceMode || 'liquid';
  root.style.setProperty(
    '--glass-blur-fallback',
    `${cfg.surfaceMode === 'matte' ? 0 : cfg.blurPx}px`
  );
  root.style.setProperty('--glass-blur', `${cfg.blurPx}px`);
  root.style.setProperty('--glass-refraction', String(cfg.refractionStrength));
  root.style.setProperty('--glass-chroma', String(cfg.chroma));
  root.style.setProperty(
    '--glass-saturation',
    `${120 + Math.round((cfg.refractionStrength / 80) * 65)}%`
  );
}

export function useLiquidGlassConfig() {
  const [config, setConfig] = useState<LiquidGlassFxConfig>(() => {
    const loaded = loadLiquidGlassFx();
    applyLiquidGlassFxToRoot(loaded);
    return loaded;
  });

  useEffect(() => {
    applyLiquidGlassFxToRoot(config);
    try {
      window.localStorage.setItem(GLASS_FX_STORAGE_KEY, JSON.stringify(config));
    } catch {
      // ignore storage quota errors
    }
    window.dispatchEvent(new CustomEvent(GLASS_FX_EVENT, { detail: config }));
  }, [config]);

  const updateConfig = useCallback((patch: Partial<LiquidGlassFxConfig>) => {
    setConfig((prev) => ({ ...prev, ...patch }));
  }, []);

  const resetConfig = useCallback(() => {
    setConfig(DEFAULT_GLASS_FX);
  }, []);

  return { config, updateConfig, resetConfig };
}

export function useLiquidGlassPointerSheen() {
  useEffect(() => {
    if (typeof window === 'undefined') return;
    let rafId = 0;
    const handleMove = (e: PointerEvent) => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        const target = (e.target as HTMLElement | null)?.closest?.('.glin-spotlight') as HTMLElement | null;
        if (!target) return;
        const rect = target.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return;
        target.style.setProperty('--pointer-x', `${Math.round(e.clientX - rect.left)}px`);
        target.style.setProperty('--pointer-y', `${Math.round(e.clientY - rect.top)}px`);
      });
    };
    window.addEventListener('pointermove', handleMove, { passive: true });
    return () => {
      window.removeEventListener('pointermove', handleMove);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);
}

export function useShaderTapRipple() {
  // Lightweight tactile feedback preserved via CSS scale & rim highlight
}

export const RuangrupaBackdrop = React.memo(function RuangrupaBackdrop({
  darkTheme = false,
  className = '',
}: {
  darkTheme?: boolean;
  className?: string;
}) {
  return (
    <div
      aria-hidden="true"
      className={`ruangrupa-backdrop ${
        darkTheme ? 'ruangrupa-backdrop--dark' : 'ruangrupa-backdrop--light'
      } ${className}`}
    >
      <div className="ruangrupa-orb ruangrupa-orb--1" />
      <div className="ruangrupa-orb ruangrupa-orb--2" />
      <div className="ruangrupa-orb ruangrupa-orb--3" />
      <div className="ruangrupa-grid-overlay" />
    </div>
  );
});

export function useLiquidRefractRef<T extends HTMLElement>(_options?: {
  enabled?: boolean;
  strength?: number;
  bezel?: number;
  blur?: number;
  chroma?: number;
  saturate?: number;
}) {
  return useRef<T | null>(null);
}

interface GlassIndicatorContainerProps {
  activeKey: string;
  onSelectKey?: (key: string) => void;
  orderSignature?: string;
  swapMode?: boolean;
  onSwapIndices?: (fromIndex: number, toIndex: number) => void;
  className?: string;
  role?: 'tablist' | 'radiogroup';
  ariaLabel?: string;
  refract?: boolean;
  children: React.ReactNode;
}

export function GlassIndicatorContainer({
  activeKey,
  onSelectKey,
  orderSignature = '',
  className = '',
  role = 'tablist',
  ariaLabel,
  children,
}: GlassIndicatorContainerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const indicatorRef = useRef<HTMLSpanElement | null>(null);
  const prevKeyRef = useRef<string>(activeKey);

  useLayoutEffect(() => {
    const container = containerRef.current;
    const indicator = indicatorRef.current;
    if (!container || !indicator) return;

    const placeIndicator = (instant: boolean) => {
      const activeEl =
        (activeKey
          ? (container.querySelector(
              `[data-glass-key="${CSS.escape(activeKey)}"]`
            ) as HTMLElement | null)
          : null) ||
        (container.querySelector(
          '[aria-selected="true"], [aria-checked="true"]'
        ) as HTMLElement | null);

      if (!activeEl) {
        indicator.style.setProperty('--glass-ind-w', '0px');
        indicator.style.setProperty('--glass-ind-h', '0px');
        return;
      }

      if (instant) {
        indicator.classList.add('is-instant');
      }

      indicator.style.setProperty('--glass-ind-x', `${activeEl.offsetLeft}px`);
      indicator.style.setProperty('--glass-ind-y', `${activeEl.offsetTop}px`);
      indicator.style.setProperty('--glass-ind-w', `${activeEl.offsetWidth}px`);
      indicator.style.setProperty('--glass-ind-h', `${activeEl.offsetHeight}px`);

      if (instant) {
        void indicator.offsetWidth;
        indicator.classList.remove('is-instant');
      }
    };

    const changed = prevKeyRef.current !== activeKey;
    prevKeyRef.current = activeKey;
    placeIndicator(!changed);

    const ro =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => placeIndicator(true))
        : null;
    ro?.observe(container);

    return () => {
      ro?.disconnect();
    };
  }, [activeKey, orderSignature]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (!onSelectKey) return;
    const container = containerRef.current;
    if (!container) return;
    const items = Array.from(container.querySelectorAll<HTMLElement>('[data-glass-key]'));
    if (items.length === 0) return;
    const idx = Math.max(
      0,
      items.findIndex((el) => el.dataset.glassKey === activeKey)
    );
    let nextIdx = -1;
    if (e.key === 'ArrowRight') nextIdx = (idx + 1) % items.length;
    else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + items.length) % items.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = items.length - 1;
    if (nextIdx >= 0) {
      e.preventDefault();
      const target = items[nextIdx];
      const key = target.dataset.glassKey;
      if (key) {
        onSelectKey(key);
        target.focus();
      }
    }
  };

  return (
    <div
      ref={containerRef}
      role={role}
      aria-label={ariaLabel}
      onKeyDown={handleKeyDown}
      className={`is-enhanced ${className}`}
    >
      <span ref={indicatorRef} className="glass-indicator" aria-hidden="true" />
      {children}
    </div>
  );
}

export function GlassToggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className="glass-toggle"
    >
      <span className="glass-toggle__thumb" />
    </button>
  );
}

export function GlassSlider({
  id,
  label,
  value,
  min,
  max,
  step = 1,
  suffix = '',
  onChange,
}: {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  suffix?: string;
  onChange: (next: number) => void;
}) {
  const pct = ((value - min) / (max - min || 1)) * 100;
  return (
    <div className="glass-slider-wrap--panel space-y-1">
      <div className="flex items-center justify-between text-[11px] font-semibold">
        <label htmlFor={id}>{label}</label>
        <output htmlFor={id} className="font-mono text-[10px] opacity-80">
          {value}
          {suffix}
        </output>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        style={{ '--glass-slider-pct': `${pct}%` } as React.CSSProperties}
        className="glass-slider"
      />
    </div>
  );
}
