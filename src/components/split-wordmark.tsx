'use client';

import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { tx, type Locale } from '@/lib/i18n/shared';
import { cx } from '@/utils/cx';

/*
 * "Split2" wordmark with a rotating ending.
 * English reads the 2 as "to": Split 2 your friends.
 * Spanish uses "entre/en …", and lands on "entre to2", where 2 = "dos" makes "todos".
 */
const PHRASES: Record<Locale, string[]> = {
  en: ['your friends', 'your family', 'your roommates', 'your teammates', 'your partner', 'your travel crew'],
  es: ['entre amigos', 'en familia', 'con tus roomies', 'en equipo', 'en pareja', 'entre to2'],
};

const INTERVAL_MS = 2400;

/** Renders a "2" inside a phrase in the accent color, so "to2" reads as part of the pun. */
function withAccentTwo(text: string) {
  return text.split(/(2)/).map((part, index) =>
    part === '2' ? (
      <span key={index} className="text-accent-500">
        2
      </span>
    ) : (
      part
    ),
  );
}

export function SplitWordmark({ locale, className }: { locale: Locale; className?: string }) {
  const phrases = PHRASES[locale];
  const reduceMotion = useReducedMotion();
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (reduceMotion) return;
    const timer = window.setInterval(() => {
      setIndex((current) => (current + 1) % phrases.length);
    }, INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [phrases.length, reduceMotion]);

  const phrase = phrases[index % phrases.length];

  return (
    <h2 className={cx('text-text-primary', className)}>
      {/* Screen readers get the whole idea once, not a ticker. */}
      <span className="sr-only">
        {tx(
          locale,
          'Split2: split expenses with your friends, family, roommates and teammates.',
          'Split2: divide gastos entre amigos, en familia, con tus roomies y en equipo.',
        )}
      </span>

      <span aria-hidden className="flex flex-wrap items-baseline gap-x-[0.28em]">
        <span className="tracking-tight">
          Split
          <span className="bg-linear-to-b from-accent-400 to-accent-600 bg-clip-text text-transparent">2</span>
        </span>

        <span className="relative inline-flex overflow-hidden pb-[0.12em] -mb-[0.12em]">
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={phrase}
              className="inline-block whitespace-nowrap text-text-secondary"
              initial={{ y: '0.6em', opacity: 0, filter: 'blur(6px)' }}
              animate={{ y: 0, opacity: 1, filter: 'blur(0px)' }}
              exit={{ y: '-0.6em', opacity: 0, filter: 'blur(6px)' }}
              transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
            >
              {withAccentTwo(phrase)}
            </motion.span>
          </AnimatePresence>
        </span>
      </span>
    </h2>
  );
}
