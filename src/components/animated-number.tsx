'use client';

import { useEffect, useRef } from 'react';
import { animate, useReducedMotion } from 'motion/react';

function wholeNumber(value: number) {
  return String(Math.round(value));
}

/**
 * Counts up to `value` on first paint, then from the old value to the new one.
 * The ticking text is written straight to the DOM (no re-render per frame);
 * screen readers get the final value. Reduced motion shows it right away.
 */
export function AnimatedNumber({
  value,
  format = wholeNumber,
  duration = 0.7,
  className,
}: {
  value: number;
  /** Defaults to a whole number. Leave it out when rendering from a server component. */
  format?: (value: number) => string;
  duration?: number;
  className?: string;
}) {
  const reduceMotion = useReducedMotion();
  const nodeRef = useRef<HTMLSpanElement>(null);
  const formatRef = useRef(format);
  const previous = useRef<number | null>(null);

  useEffect(() => {
    formatRef.current = format;
  });

  useEffect(() => {
    const node = nodeRef.current;
    if (!node) return;
    const from = previous.current ?? 0;
    previous.current = value;

    if (reduceMotion || from === value) {
      node.textContent = formatRef.current(value);
      return;
    }

    const controls = animate(from, value, {
      duration,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (latest) => {
        node.textContent = formatRef.current(latest);
      },
    });
    return () => controls.stop();
  }, [value, duration, reduceMotion]);

  const finalText = format(value);
  return (
    <span className={className}>
      <span ref={nodeRef} aria-hidden>
        {finalText}
      </span>
      <span className="sr-only">{finalText}</span>
    </span>
  );
}
