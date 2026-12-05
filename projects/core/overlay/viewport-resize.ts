/**
 * What a `window` `resize` event means for an open, anchored panel.
 *
 * ★★ A RESIZE EVENT IS NOT THE LAYOUT HAVING CHANGED. Every anchored panel in
 *    the kit used to close on `window:resize`, on the reasoning that a resized
 *    viewport invalidates the panel's coordinates. On a desktop that is true
 *    often enough. On a phone it is false almost every time the event fires:
 *
 *    - the browser's address bar collapses and expands as the page scrolls —
 *      including the scroll the browser performs itself to bring a focused
 *      search box into view — and each change of height is a `resize`;
 *    - where the soft keyboard resizes the layout viewport (in-app browsers,
 *      Firefox, Chrome with `interactive-widget=resizes-content`), opening it
 *      is a `resize`.
 *
 *    So a select with a search box opened, focused the box, and closed itself
 *    — on the very gesture that was meant to use it.
 *
 * The distinction that holds on every device is the AXIS. A change of WIDTH is
 * a rotation or a dragged window: the trigger has moved and reflowed, and
 * closing is the honest answer. A change of HEIGHT alone leaves the trigger
 * where it was in the document; the panel only needs re-anchoring.
 *
 * ```ts
 * private readonly _viewport = createViewportResizeWatch();
 *
 * @HostListener('window:resize')
 * onWindowResize(): void {
 *   // ★ Read the verdict BEFORE the open check — see `verdict()`.
 *   const verdict = this._viewport.verdict();
 *   if (!this.isOpen()) return;
 *   if (verdict === 'close') { this.close(); return; }
 *   this.reposition();
 * }
 * ```
 */
export type SvViewportResizeVerdict = 'reposition' | 'close';

export interface SvViewportResizeWatchOptions {
  /**
   * How many CSS pixels the width must change by to count as a real resize.
   * A classic (non-overlay) scrollbar appearing or disappearing changes
   * `innerWidth` by nothing, but sub-pixel zoom levels can jitter by one.
   * @default 2
   */
  readonly widthThreshold?: number;
}

export interface SvViewportResizeWatch {
  /**
   * Classify the `resize` event being handled, and remember the width for the
   * next one.
   *
   * ★ Call it on EVERY resize event, open or closed. It compares against the
   *   width it saw last; a host that only asks while its panel is open would
   *   compare against a width from before the window was last resized, and
   *   close once, wrongly, on the first height-only resize after reopening.
   */
  verdict(): SvViewportResizeVerdict;
}

/** The default for `widthThreshold`, shared with `createAnchorScrollGuard`. */
export const SV_VIEWPORT_WIDTH_THRESHOLD = 2;

/** The viewport's width in CSS pixels, or `null` where there is no window. */
export function svViewportWidth(): number | null {
  return typeof window === 'undefined' ? null : window.innerWidth;
}

/**
 * Whether the viewport is a different WIDTH from `previous`.
 *
 * An unmeasured side is not evidence of a rotation: a lingering panel is
 * recoverable, one that vanishes mid-interaction is not.
 */
export function svViewportWidthChanged(
  previous: number | null,
  threshold: number = SV_VIEWPORT_WIDTH_THRESHOLD,
): boolean {
  const width = svViewportWidth();
  return width !== null && previous !== null && Math.abs(width - previous) >= threshold;
}

/** Tell a width change (close) from a height-only change (re-anchor). */
export function createViewportResizeWatch(
  options: SvViewportResizeWatchOptions = {},
): SvViewportResizeWatch {
  const threshold = options.widthThreshold ?? SV_VIEWPORT_WIDTH_THRESHOLD;
  let lastWidth = svViewportWidth();

  return {
    verdict(): SvViewportResizeVerdict {
      const previous = lastWidth;
      lastWidth = svViewportWidth();
      return svViewportWidthChanged(previous, threshold) ? 'close' : 'reposition';
    },
  };
}
