import React, { useEffect, useRef } from 'react';

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export const AnimatedNumber: React.FC<{
  value: number;
  formatter?: (val: number) => string;
  duration?: number;
}> = ({ value, formatter, duration = 0.35 }) => {
  const spanRef = useRef<HTMLSpanElement | null>(null);
  const currentRef = useRef<number>(value);
  const formatterRef = useRef(formatter);
  formatterRef.current = formatter;

  const formatText = (num: number) => {
    const rounded = Math.round(num);
    return formatterRef.current
      ? formatterRef.current(rounded)
      : rounded.toLocaleString('id-ID');
  };

  useEffect(() => {
    const el = spanRef.current;
    if (!el) return;

    if (prefersReducedMotion() || duration <= 0) {
      currentRef.current = value;
      el.textContent = formatText(value);
      return;
    }

    const from = currentRef.current;
    const diff = value - from;
    if (Math.abs(diff) < 0.5) {
      currentRef.current = value;
      el.textContent = formatText(value);
      return;
    }

    let rafId = 0;
    const durationMs = Math.max(120, duration * 1000);
    const startTs = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTs;
      const t = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      const curr = from + diff * eased;
      currentRef.current = curr;
      if (spanRef.current) {
        spanRef.current.textContent = formatText(curr);
      }
      if (t < 1) {
        rafId = window.requestAnimationFrame(step);
      } else {
        currentRef.current = value;
        if (spanRef.current) {
          spanRef.current.textContent = formatText(value);
        }
      }
    };

    rafId = window.requestAnimationFrame(step);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [value, duration]);

  return (
    <span ref={spanRef} className="tabular-nums">
      {formatText(value)}
    </span>
  );
};
