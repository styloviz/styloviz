/**
 * "Is the primary pointer a finger?"
 *
 * ── The defect this exists for (`FI-03-I1`) ────────────────────────────────
 *
 * ★★★ A HOVER-TRIGGERED PANEL ON A TOUCHSCREEN IS NOT MERELY UNREACHABLE — IT
 *     IS WORSE THAN THAT. Mobile browsers fire a synthetic `mouseenter` on tap,
 *     so hover expansion half-works: the tap that was meant to *choose* a branch
 *     opens it instead, and a drag across the panel opens whatever the finger
 *     passed over. "Unreachable" would at least be obvious.
 *
 * ★★ THE HOST CANNOT DECIDE THIS AT TEMPLATE TIME. `expandTrigger="hover"` is a
 *    reasonable thing to write for a desktop app, and the same build runs on a
 *    tablet. The component is the only party that knows what the pointer is —
 *    and on a hybrid device it can change mid-session, which is why this is a
 *    subscription and not a one-shot read.
 *
 * `(hover: none)` rather than `(pointer: coarse)`: a stylus is coarse and hovers
 * perfectly well, and a laptop with a touchscreen reports `coarse` for its
 * *secondary* pointer while the trackpad hovers fine. The question here is
 * literally whether hovering exists.
 *
 * SSR-safe: `false` without `window`, which is the desktop assumption and the
 * one that renders the same markup the client will.
 */
const QUERY = '(hover: none)';

export function svHoverUnavailable(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia(QUERY).matches;
}

/**
 * "Would focusing a text field raise an on-screen keyboard?"
 *
 * ── The defect this exists for (mobile review 2026-12-01, H-10) ────────────
 *
 * A dropdown with a search box focused that box as it opened. On a phone that
 * raises the keyboard, the keyboard resizes the viewport, half the panel is
 * covered before a single option has been read — and until B-1 the resize also
 * closed the panel. Most people open a list to PICK from it; the ones who want
 * to type tap the field, which is one tap and raises the keyboard on purpose.
 *
 * So on such a device a panel focuses its list, not its search box.
 *
 * `(pointer: coarse)` here, where the hover question above asks `(hover: none)`:
 * this one is about the PRIMARY input being a finger, which is what decides
 * whether a keyboard is on screen or on the desk. A touchscreen laptop reports
 * a fine primary pointer and keeps today's behaviour.
 *
 * SSR-safe: `false` without `window`.
 */
export function svTouchKeyboardLikely(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(pointer: coarse)').matches;
}

/**
 * Subscribe to changes. Returns an unsubscribe function; a no-op without
 * `window`.
 */
export function svOnHoverAvailabilityChange(cb: (unavailable: boolean) => void): () => void {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return () => { /* intentionally empty */ };
  }
  const mql = window.matchMedia(QUERY);
  const handler = (e: MediaQueryListEvent): void => cb(e.matches);
  mql.addEventListener('change', handler);
  return () => mql.removeEventListener('change', handler);
}
