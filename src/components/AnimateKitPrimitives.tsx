import React from 'react';

/**
 * Lightweight GPU-only architectural text reveal (opacity + transform only).
 */
export function AnimateKitTextReveal({
  children,
  className = '',
  revealKey,
}: {
  children: React.ReactNode;
  className?: string;
  revealKey?: string | number;
}) {
  return (
    <span key={revealKey} className={`ak-text-reveal inline-block ${className}`}>
      {children}
    </span>
  );
}

/**
 * Subtle warm oak highlight underline accent.
 */
export function AnimateKitHighlightText({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span className={`relative inline-block ${className}`}>
      <span aria-hidden="true" className="ak-highlight-bar" />
      <span className="relative z-10">{children}</span>
    </span>
  );
}

/**
 * Clean phrase swapper with zero timer overhead.
 */
export function AnimateKitMorphingText({
  text,
  morphKey,
  className = '',
}: {
  text: string;
  morphKey: string | number;
  className?: string;
}) {
  return (
    <span key={morphKey} className={`ak-text-reveal block ${className}`}>
      {text}
    </span>
  );
}
