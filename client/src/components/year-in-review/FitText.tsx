/**
 * Shrink-to-fit text for the Red Book quote cards.
 *
 * A long journal excerpt or song verse must never push the card's footer off
 * the page. `FitText` measures its rendered inner block against the height of
 * the flex box it lives in and binary-searches a font size between `min` and
 * `max`. The design size is the starting point, so short copy keeps the
 * approved typography and only long copy shrinks.
 *
 * The fitted size is written inline on the inner block; the share poster clone
 * copies that inline style, so the raster inherits exactly the size the reader
 * saw. When even the minimum size cannot fit, the outer box becomes the
 * scroll container (`data-overflow="true"`) instead of letting the text escape
 * the card.
 */
import type { ComponentChildren } from 'preact';
import { useEffect, useRef } from 'preact/hooks';

const FIT_TEXT_MIN = 14;
/** Half-pixel granularity is enough to avoid visible rounding jumps. */
const SIZE_STEP = 0.5;
const SEARCH_STEPS = 12;

export interface FitTextProps {
  children?: ComponentChildren;
  /** Sanitized HTML body (the Song verse renders markdown through this path). */
  html?: string;
  /** Classes that carry the quote's typography; applied to the measured box. */
  className?: string;
  /** Design size: short text never grows past this. */
  max?: number;
  min?: number;
}

function roundedSize(value: number): number {
  return Math.max(0, Math.floor(value / SIZE_STEP) * SIZE_STEP);
}

/**
 * Stable identity for the rendered copy. `children` is a fresh VNode tree on
 * every parent render, so depending on it directly re-fit on unrelated renders;
 * the text itself only changes when the measured content does.
 */
function textKey(children: ComponentChildren, html?: string): string {
  if (html !== undefined) return html;
  if (typeof children === 'string' || typeof children === 'number') return String(children);
  if (Array.isArray(children)) {
    return children
      .filter((child): child is string | number => typeof child === 'string' || typeof child === 'number')
      .join('');
  }
  return '';
}

/**
 * Fit `inner` into `outer` by reducing its font size. Returns the applied size.
 *
 * Exported so the measurement contract can be unit-tested with mocked box
 * dimensions; the component is the only production caller.
 */
export function fitTextWithin(
  outer: HTMLElement,
  inner: HTMLElement,
  max = 32,
  min = FIT_TEXT_MIN,
): number {
  const available = outer.clientHeight;
  const ceiling = Math.max(min, max);
  if (available <= 0) return ceiling;

  const overflows = () => inner.scrollHeight > available + 0.5;

  // Short copy stays at the design size without spending a search.
  inner.style.fontSize = `${ceiling}px`;
  if (!overflows()) {
    outer.dataset.overflow = 'false';
    return ceiling;
  }

  let low = min;
  let high = ceiling;
  let best = min;
  for (let step = 0; step < SEARCH_STEPS; step += 1) {
    const middle = (low + high) / 2;
    inner.style.fontSize = `${middle}px`;
    if (overflows()) {
      high = middle;
    } else {
      best = middle;
      low = middle;
    }
  }

  const size = Math.max(min, roundedSize(best));
  inner.style.fontSize = `${size}px`;
  outer.dataset.overflow = overflows() ? 'true' : 'false';
  return size;
}

export function FitText({
  children,
  html,
  className,
  max = 32,
  min = FIT_TEXT_MIN,
}: FitTextProps) {
  const outerRef = useRef<HTMLDivElement | null>(null);
  const innerRef = useRef<HTMLDivElement | null>(null);
  const copyKey = textKey(children, html);

  useEffect(() => {
    const outer = outerRef.current;
    const inner = innerRef.current;
    if (!outer || !inner) return;

    const fit = () => {
      fitTextWithin(outer, inner, max, min);
    };

    fit();

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(fit);
      observer.observe(outer);
    }

    // Web fonts change the line box; re-fit once they have loaded.
    const fonts = typeof document !== 'undefined' ? document.fonts : undefined;
    if (fonts && typeof fonts.ready?.then === 'function') {
      fonts.ready.then(fit).catch(() => undefined);
    }

    // The card's height can change (viewport resize, desktop stage rules)
    // without the outer box's content box being re-observed in every engine.
    window.addEventListener('resize', fit);

    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', fit);
    };
  }, [copyKey, max, min]);

  return (
    <div
      ref={outerRef}
      class={`yir-fit${className ? ` ${className}` : ''}`}
    >
      {html !== undefined
        ? <div ref={innerRef} class="yir-fit-inner" dangerouslySetInnerHTML={{ __html: html }} />
        : <div ref={innerRef} class="yir-fit-inner">{children}</div>}
    </div>
  );
}
