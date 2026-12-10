'use client';

import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Disclosure, DisclosurePanel } from '@animate-ui/react/primitives/react-aria';
import { cx } from '@/utils/cx';

/**
 * Animate UI animates the panel's margin-top between these two variables and
 * rewrites them inline on every open and close; `!important` keeps ours.
 */
const GAP_FIT = '[--animate-ui-panel-margin:0px]! [--animate-ui-panel-shut-margin:calc(var(--collapsible-gap,0px)*-1)]!';

/** The nearest ancestor that actually lays this element out (skips `display: contents`). */
function layoutParent(element: HTMLElement) {
  let parent = element.parentElement;
  while (parent && getComputedStyle(parent).display === 'contents') parent = parent.parentElement;
  return parent;
}

/**
 * A section that unfolds when `open` turns true and folds away when it turns
 * false (Animate UI's DisclosurePanel: height, fade and blur, with a spring).
 *
 * For forms: the content stays mounted while closed, so it sits in a disabled
 * fieldset; closed fields are neither submitted nor validated, exactly as if
 * they were not rendered. A closed panel also gives back the gap its flex or
 * grid column leaves for it, so the layout matches the old conditional render.
 */
export function Collapsible({
  open,
  children,
  className,
}: {
  open: boolean;
  children: ReactNode;
  /** Classes for the content wrapper (e.g. `flex flex-col gap-5`). */
  className?: string;
}) {
  const panelRef = useRef<HTMLDivElement>(null);

  // Animate UI always starts a panel collapsed, even on the server. A section
  // that is open from the start must not render hidden and then grow on load:
  // until it is first toggled, it is pinned open and settles instantly.
  const [initialOpen] = useState(open);
  const [touched, setTouched] = useState(false);
  if (!touched && open !== initialOpen) setTouched(true);
  const pinned = initialOpen && !touched;

  useLayoutEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;
    const parent = layoutParent(panel);
    if (!parent) return;
    const style = getComputedStyle(parent);
    const stacks = style.display.endsWith('grid') || (style.display.endsWith('flex') && style.flexDirection.startsWith('column'));
    // Animate UI's own gap fitting reads the direct parent, which here is the
    // Disclosure wrapper (display: contents), so it finds no gap. Measure the
    // real column instead; GAP_FIT below turns it into the closed margin.
    panel.style.setProperty('--collapsible-gap', `${stacks ? parseFloat(style.rowGap) || 0 : 0}px`);
  }, []);

  return (
    <Disclosure isExpanded={open} className="contents">
      <DisclosurePanel
        ref={panelRef}
        transition={pinned ? { duration: 0 } : undefined}
        className={cx(GAP_FIT, pinned && 'h-auto! opacity-100! filter-none! mt-0!')}
      >
        <fieldset disabled={!open} className={cx('m-0 min-w-0 border-0 p-0', className)}>
          {children}
        </fieldset>
      </DisclosurePanel>
    </Disclosure>
  );
}
