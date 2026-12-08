import { svLocalStorage } from './persisted-store';

/**
 * `svLocalStorage()` with site data blocked — the case `local-storage.spec.ts`
 * cannot run (see the note at the top of that file).
 *
 * ⚠️ A `.node.spec.ts` because the global has to be a real one. Here the getter
 *    below throws when `localStorage` is read, exactly as a browser with site
 *    data blocked throws a `SecurityError`. Node 26 also defines a
 *    `localStorage` accessor of its own on the global, so the original
 *    descriptor is put back afterwards rather than deleted.
 */
describe('svLocalStorage — site data blocked', () => {
  it('returns null instead of throwing when reading the global throws', () => {
    const desc = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      get() {
        throw new DOMException('The operation is insecure.', 'SecurityError');
      },
    });
    try {
      // The naive guard really does throw here — this is the bug, not a strawman.
      expect(() => typeof localStorage === 'undefined').toThrow();
      expect(svLocalStorage()).toBeNull();
    } finally {
      if (desc) Object.defineProperty(globalThis, 'localStorage', desc);
      else delete (globalThis as { localStorage?: unknown }).localStorage;
    }
  });
});
