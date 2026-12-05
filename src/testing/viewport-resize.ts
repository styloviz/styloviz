/**
 * Fire the two kinds of `window` `resize` an anchored panel has to tell apart.
 *
 * `window.dispatchEvent(new Event('resize'))` on its own changes neither
 * dimension, and since `createViewportResizeWatch` a panel only CLOSES on a
 * change of width — so a bare event now reads as "height-only", which is the
 * address bar of a phone browser, or its keyboard. A test that means "the
 * window was really resized" has to say so:
 *
 * - `rotateViewport()` — the WIDTH changes (a rotation, a dragged window).
 *   The panel should close.
 * - `resizeViewportHeight()` — only the HEIGHT changes (address bar, keyboard).
 *   The panel should stay open and re-anchor.
 *
 * Both restore the original size when the test finishes, so a component built
 * by the next test measures the real viewport again.
 */
import { onTestFinished } from 'vitest';

let original: { width: number; height: number } | null = null;

function set(width: number, height: number): void {
  Object.defineProperty(window, 'innerWidth', { configurable: true, writable: true, value: width });
  Object.defineProperty(window, 'innerHeight', { configurable: true, writable: true, value: height });
}

function remember(): { width: number; height: number } {
  if (original === null) {
    const size = { width: window.innerWidth, height: window.innerHeight };
    original = size;
    onTestFinished(() => {
      set(size.width, size.height);
      original = null;
    });
  }
  return original;
}

/** Change the viewport WIDTH and fire `resize`. Alternates, so every call is a change. */
export function rotateViewport(): void {
  const size = remember();
  const rotated = window.innerWidth === size.width;
  set(rotated ? size.width + 400 : size.width, window.innerHeight);
  window.dispatchEvent(new Event('resize'));
}

/** Change only the viewport HEIGHT and fire `resize`. Alternates, so every call is a change. */
export function resizeViewportHeight(): void {
  const size = remember();
  const shrunk = window.innerHeight === size.height;
  set(window.innerWidth, shrunk ? Math.max(200, size.height - 280) : size.height);
  window.dispatchEvent(new Event('resize'));
}
