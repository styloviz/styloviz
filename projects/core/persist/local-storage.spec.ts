import { svLocalStorage } from './persisted-store';

/**
 * `svLocalStorage()` — the one guarded way to reach `localStorage` (1.0 audit, M4).
 *
 * With site data blocked, evaluating the global throws — `typeof localStorage`
 * included — so a guard written as `typeof localStorage === 'undefined'` is
 * itself the crash.
 *
 * ★ The blocked case lives in `local-storage.node.spec.ts`, not here. It needs a
 *   global whose getter throws, and this project runs every file inside a `vm`
 *   context, where Node 26 swallows an exception thrown by a getter on the
 *   context's global and reads `undefined` instead (Node 22 and 24 rethrow it;
 *   measured 2026-12-07 with a plain `vm.runInContext`, no Vitest involved). The
 *   test then failed on Node 26 for a reason that has nothing to do with the
 *   guard. The node project runs each file in a real process, where the global
 *   behaves the way it does in a browser on every Node version.
 */
describe('svLocalStorage', () => {
  it('returns the storage when it is available', () => {
    expect(svLocalStorage()).toBe(window.localStorage);
  });
});
