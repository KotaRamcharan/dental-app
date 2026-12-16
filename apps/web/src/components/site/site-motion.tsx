'use client';

import type { CSSProperties, ReactNode } from 'react';
import { useEffect, useRef } from 'react';

type RevealVariant = 'up' | 'scale' | 'left' | 'right';

/**
 * Scroll-triggered entrance wrapper for below-the-fold marketing sections.
 *
 * Elements render visible on the server (`data-reveal="idle"`) and are only
 * staged as `pending` on mount when positioned below the initial viewport with
 * reduced motion off. Scrolling into view (or past it) transitions to `shown`.
 */
export function Reveal({
  children,
  variant = 'up',
  delay = 0,
  as = 'div',
  className = '',
}: {
  children: ReactNode;
  variant?: RevealVariant;
  /** Stagger step index (65ms per step). */
  delay?: number;
  as?: 'div' | 'li';
  className?: string;
}) {
  const divRef = useRef<HTMLDivElement>(null);
  const liRef = useRef<HTMLLIElement>(null);

  useEffect(() => {
    const el: HTMLElement | null = as === 'li' ? liRef.current : divRef.current;
    if (!el) return;

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }

    const rect = el.getBoundingClientRect();
    if (rect.top < window.innerHeight * 0.95) {
      return;
    }

    el.dataset.reveal = 'pending';

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting || entry.boundingClientRect.top <= 0) {
            el.dataset.reveal = 'shown';
            observer.disconnect();
            break;
          }
        }
      },
      { rootMargin: '0px 0px -36px 0px', threshold: 0.05 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [as]);

  const style = delay > 0 ? ({ '--i': delay } as CSSProperties) : undefined;
  const classes = `reveal reveal-${variant} ${className}`.trim();

  if (as === 'li') {
    return (
      <li ref={liRef} data-reveal="idle" style={style} className={classes}>
        {children}
      </li>
    );
  }

  return (
    <div ref={divRef} data-reveal="idle" style={style} className={classes}>
      {children}
    </div>
  );
}
