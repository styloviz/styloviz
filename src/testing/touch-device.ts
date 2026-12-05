/**
 * Pretend the primary pointer is a finger — the device on which focusing a text
 * field raises an on-screen keyboard (`svTouchKeyboardLikely`, H-10).
 *
 * jsdom has no `matchMedia`, so every other test in the kit runs as a desktop
 * with a mouse; a test that needs the phone asks for it here and MUST restore
 * it, or the next test in the file inherits a touchscreen.
 *
 * ```ts
 * const restore = asTouchDevice();
 * try { … } finally { restore(); }
 * ```
 */
export function asTouchDevice(): () => void {
  const had = Object.getOwnPropertyDescriptor(window, 'matchMedia');
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: (query: string) => ({
      matches: query.includes('pointer: coarse') || query.includes('hover: none'),
      media: query,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      addListener: () => undefined,
      removeListener: () => undefined,
      onchange: null,
      dispatchEvent: () => false,
    }),
  });
  return () => {
    if (had) Object.defineProperty(window, 'matchMedia', had);
    else delete (window as unknown as Record<string, unknown>)['matchMedia'];
  };
}
