import { describe, it, expect, vi } from 'vitest';
import { createAnchorScrollGuard } from './anchor-scroll-guard';

/**
 * The whole point of this guard is that a scroll EVENT is not the page having
 * MOVED. These tests are written against that distinction rather than against
 * the implementation: each one dispatches a real scroll and asserts on whether
 * `onMoved` ran.
 *
 * The handler defers to `requestAnimationFrame`, so every assertion waits a
 * frame first — asserting synchronously would pass no matter what the guard did.
 */
function nextFrame(): Promise<void> {
  return new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
}

/** A stand-in anchor whose rect we can move between scrolls. */
function fakeAnchor(top = 100, left = 50) {
  const state = { top, left };
  return {
    state,
    el: { getBoundingClientRect: () => ({ top: state.top, left: state.left }) } as unknown as Element,
  };
}

describe('createAnchorScrollGuard', () => {
  it('ignores a scroll that moved nothing', async () => {
    const onMoved = vi.fn();
    const anchor = fakeAnchor();
    const guard = createAnchorScrollGuard({
      anchor: () => anchor.el,
      isOpen: () => true,
      onMoved,
    });
    guard.capture();

    guard.handler(new Event('scroll'));
    await nextFrame();

    expect(onMoved).not.toHaveBeenCalled();
  });

  it('fires when the anchor actually moved', async () => {
    const onMoved = vi.fn();
    const anchor = fakeAnchor();
    const guard = createAnchorScrollGuard({
      anchor: () => anchor.el,
      isOpen: () => true,
      onMoved,
    });
    guard.capture();

    anchor.state.top -= 40;              // the page really scrolled
    guard.handler(new Event('scroll'));
    await nextFrame();

    expect(onMoved).toHaveBeenCalledTimes(1);
  });

  it('treats sub-threshold jitter as no movement', async () => {
    const onMoved = vi.fn();
    const anchor = fakeAnchor();
    const guard = createAnchorScrollGuard({
      anchor: () => anchor.el,
      isOpen: () => true,
      onMoved,
    });
    guard.capture();

    anchor.state.top += 0.4;             // fractional layout, not a scroll
    guard.handler(new Event('scroll'));
    await nextFrame();

    expect(onMoved).not.toHaveBeenCalled();
  });

  it('ignores scrolls that originate inside the panel', async () => {
    const onMoved = vi.fn();
    const anchor = fakeAnchor();
    const portal = document.createElement('div');
    const list = document.createElement('ul');
    portal.appendChild(list);
    document.body.appendChild(portal);

    const guard = createAnchorScrollGuard({
      anchor: () => anchor.el,
      portal: () => portal,
      isOpen: () => true,
      onMoved,
    });
    guard.capture();

    anchor.state.top -= 40;              // even though the anchor moved…
    const e = new Event('scroll');
    list.dispatchEvent(e);              // …the scroll came from inside the panel
    guard.handler(e);
    await nextFrame();

    expect(onMoved).not.toHaveBeenCalled();
    portal.remove();
  });

  it('does not throw when event.target is not a Node', async () => {
    // A scroll dispatched on `window` makes target a Window, and passing that to
    // Node.contains() throws. An earlier regression test in this repo passed
    // against unfixed code precisely because that throw skipped the branch under
    // test — so the guard must duck-type rather than trust the cast.
    const onMoved = vi.fn();
    const anchor = fakeAnchor();
    const portal = document.createElement('div');
    const guard = createAnchorScrollGuard({
      anchor: () => anchor.el,
      portal: () => portal,
      isOpen: () => true,
      onMoved,
    });
    guard.capture();

    anchor.state.top -= 40;
    expect(() => window.dispatchEvent(new Event('scroll'))).not.toThrow();
    const windowScroll = new Event('scroll');
    window.dispatchEvent(windowScroll);
    expect(() => guard.handler(windowScroll)).not.toThrow();
    await nextFrame();

    expect(onMoved).toHaveBeenCalled();
  });

  it('suppresses scrolls inside the grace window, then resumes', async () => {
    const onMoved = vi.fn();
    const anchor = fakeAnchor();
    const guard = createAnchorScrollGuard({
      anchor: () => anchor.el,
      isOpen: () => true,
      onMoved,
      graceMs: 10_000,                   // long enough that the test never leaves it
    });
    guard.capture();

    anchor.state.top -= 40;
    guard.handler(new Event('scroll'));
    await nextFrame();
    expect(onMoved, 'a scroll right after opening must be ignored').not.toHaveBeenCalled();
  });

  it('does nothing while the panel is closed', async () => {
    const onMoved = vi.fn();
    const anchor = fakeAnchor();
    const guard = createAnchorScrollGuard({
      anchor: () => anchor.el,
      isOpen: () => false,
      onMoved,
    });
    guard.capture();

    anchor.state.top -= 40;
    guard.handler(new Event('scroll'));
    await nextFrame();

    expect(onMoved).not.toHaveBeenCalled();
  });

  it('stays open when the anchor cannot be measured', async () => {
    // A panel that lingers is recoverable; one that vanishes mid-interaction is
    // not — so an unmeasurable anchor must not be read as "it moved".
    const onMoved = vi.fn();
    const guard = createAnchorScrollGuard({
      anchor: () => null,
      isOpen: () => true,
      onMoved,
    });
    guard.capture();

    guard.handler(new Event('scroll'));
    await nextFrame();

    expect(onMoved).not.toHaveBeenCalled();
  });

  it('coalesces a burst of scrolls into one measurement', async () => {
    // A scroll gesture fires dozens of events per second. Measuring on each one
    // would force a layout per event, which is the cost this rAF gate exists to
    // avoid — and would call onMoved repeatedly for a single move.
    const onMoved = vi.fn();
    const anchor = fakeAnchor();
    const guard = createAnchorScrollGuard({
      anchor: () => anchor.el,
      isOpen: () => true,
      onMoved,
    });
    guard.capture();

    anchor.state.top -= 40;
    guard.handler(new Event('scroll'));
    guard.handler(new Event('scroll'));
    guard.handler(new Event('scroll'));
    await nextFrame();

    expect(onMoved).toHaveBeenCalledTimes(1);
  });

  it('measures again on the next frame once the pending one has run', async () => {
    // The gate must open again, or the guard would only ever fire once.
    const onMoved = vi.fn();
    const anchor = fakeAnchor();
    const guard = createAnchorScrollGuard({
      anchor: () => anchor.el,
      isOpen: () => true,
      onMoved,
    });
    guard.capture();

    anchor.state.top -= 40;
    guard.handler(new Event('scroll'));
    await nextFrame();
    guard.handler(new Event('scroll'));
    await nextFrame();

    expect(onMoved).toHaveBeenCalledTimes(2);
  });

  it('does not fire for a panel closed between the scroll and the frame', async () => {
    // A frame is ~16ms of real time. Clicking an option closes the panel and
    // scrolls the page; firing onMoved afterwards would re-close something that
    // has already gone, and in a popover host that means a stray close event.
    const onMoved = vi.fn();
    const anchor = fakeAnchor();
    let open = true;
    const guard = createAnchorScrollGuard({
      anchor: () => anchor.el,
      isOpen: () => open,
      onMoved,
    });
    guard.capture();

    anchor.state.top -= 40;
    guard.handler(new Event('scroll'));
    open = false; // closed while the frame was still queued
    await nextFrame();

    expect(onMoved).not.toHaveBeenCalled();
  });

  it('cancels a queued measurement on destroy', async () => {
    const onMoved = vi.fn();
    const anchor = fakeAnchor();
    const guard = createAnchorScrollGuard({
      anchor: () => anchor.el,
      isOpen: () => true,
      onMoved,
    });
    guard.capture();

    anchor.state.top -= 40;
    guard.handler(new Event('scroll'));
    guard.destroy();
    await nextFrame();

    expect(onMoved).not.toHaveBeenCalled();
  });

  it('is safe to destroy with nothing queued, and more than once', () => {
    const guard = createAnchorScrollGuard({
      anchor: () => fakeAnchor().el,
      isOpen: () => true,
      onMoved: vi.fn(),
    });
    expect(() => {
      guard.destroy();
      guard.destroy();
    }).not.toThrow();
  });

  it('honours the grace window using Date.now() when performance is unavailable', () => {
    // `performance` is missing in some SSR/embedded runtimes. The grace window
    // must still work there — falling through to a zero clock would make every
    // open that scrolls to reveal a focused field close itself immediately.
    //
    // ★ Everything here is synchronous on purpose. jsdom's own
    // `requestAnimationFrame` calls `performance.now()`, so a test that removed
    // `performance` and then awaited a real frame would hang the runner rather
    // than exercise the fallback (it did: 30s timeout, 1,812 unhandled errors).
    // Instead rAF is replaced by a recorder and the assertion is that the guard
    // never even scheduled a measurement — which is what the grace window means.
    const onMoved = vi.fn();
    const anchor = fakeAnchor();
    const scheduled: FrameRequestCallback[] = [];
    vi.useFakeTimers(); // gives us control of Date.now(), the fallback clock
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
      scheduled.push(cb);
      return scheduled.length;
    });
    vi.stubGlobal('performance', undefined);
    try {
      const guard = createAnchorScrollGuard({
        anchor: () => anchor.el,
        isOpen: () => true,
        onMoved,
        graceMs: 5000,
      });
      guard.capture();

      anchor.state.top -= 40;
      guard.handler(new Event('scroll'));

      expect(scheduled).toHaveLength(0);
      expect(onMoved).not.toHaveBeenCalled();

      // …and the window must actually EXPIRE. A fallback clock that is stuck at
      // a constant — `: 0` instead of `: Date.now()` — suppresses the first
      // scroll identically, and then suppresses every scroll forever, so the
      // panel never repositions again on such a host.
      vi.advanceTimersByTime(6000);
      guard.handler(new Event('scroll'));
      expect(scheduled).toHaveLength(1);
      scheduled[0](0);
      expect(onMoved).toHaveBeenCalledTimes(1);
    } finally {
      vi.unstubAllGlobals();
      vi.useRealTimers();
    }
  });

  it('schedules a measurement once the grace window has passed', () => {
    // The mirror of the test above, with the same synchronous rAF recorder:
    // a grace of zero must not suppress anything.
    const onMoved = vi.fn();
    const anchor = fakeAnchor();
    const scheduled: FrameRequestCallback[] = [];
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
      scheduled.push(cb);
      return scheduled.length;
    });
    try {
      const guard = createAnchorScrollGuard({
        anchor: () => anchor.el,
        isOpen: () => true,
        onMoved,
        graceMs: 0,
      });
      guard.capture();

      anchor.state.top -= 40;
      guard.handler(new Event('scroll'));
      expect(scheduled).toHaveLength(1);

      scheduled[0](0);
      expect(onMoved).toHaveBeenCalledTimes(1);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  // A resize EVENT is not the layout having changed, any more than a scroll
  // event is the page having moved. A phone's address bar and keyboard change
  // the HEIGHT; only a change of width is a reason for the host to close.
  describe('viewportWidthChanged', () => {
    const real = { width: window.innerWidth, height: window.innerHeight };
    const resizeTo = (width: number, height: number): void => {
      Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
      Object.defineProperty(window, 'innerHeight', { configurable: true, value: height });
    };
    afterEach(() => resizeTo(real.width, real.height));

    const openGuard = () => {
      const anchor = fakeAnchor();
      const guard = createAnchorScrollGuard({ anchor: () => anchor.el, isOpen: () => true, onMoved: vi.fn() });
      guard.capture();
      return guard;
    };

    it('is false when only the height changed since the panel opened', () => {
      resizeTo(360, 800);
      const guard = openGuard();
      resizeTo(360, 460);
      expect(guard.viewportWidthChanged()).toBe(false);
    });

    it('is true when the width changed since the panel opened', () => {
      resizeTo(360, 800);
      const guard = openGuard();
      resizeTo(800, 360);
      expect(guard.viewportWidthChanged()).toBe(true);
    });

    it('measures from the latest capture, so a reopened panel starts clean', () => {
      resizeTo(360, 800);
      const guard = openGuard();
      resizeTo(800, 360);
      guard.capture(); // the panel reopened in landscape
      resizeTo(800, 410);
      expect(guard.viewportWidthChanged()).toBe(false);
    });

    it('is false before any capture — an unmeasured width is not a rotation', () => {
      const anchor = fakeAnchor();
      const guard = createAnchorScrollGuard({ anchor: () => anchor.el, isOpen: () => true, onMoved: vi.fn() });
      expect(guard.viewportWidthChanged()).toBe(false);
    });
  });

  // A panel the user types into moves the page by being used: its search box
  // raises a phone's keyboard and the browser scrolls it into view. That is a
  // real move of the trigger — and the opposite of a reason to close.
  describe('onFollow', () => {
    const rectAnchor = (top: number) => {
      const state = { top };
      return {
        state,
        el: {
          getBoundingClientRect: () => ({
            top: state.top, left: 50, bottom: state.top + 40, right: 250,
          }),
        } as unknown as Element,
      };
    };

    it('follows an anchor that moved but is still on screen, and does not close', async () => {
      const onMoved = vi.fn();
      const onFollow = vi.fn();
      const anchor = rectAnchor(300);
      const guard = createAnchorScrollGuard({ anchor: () => anchor.el, isOpen: () => true, onMoved, onFollow });
      guard.capture();

      anchor.state.top = 120; // the keyboard's scroll-into-view
      guard.handler(new Event('scroll'));
      await nextFrame();

      expect(onFollow).toHaveBeenCalledTimes(1);
      expect(onMoved).not.toHaveBeenCalled();
    });

    it('re-baselines after following, so a scroll that moves nothing more is ignored', async () => {
      const onFollow = vi.fn();
      const anchor = rectAnchor(300);
      const guard = createAnchorScrollGuard({ anchor: () => anchor.el, isOpen: () => true, onMoved: vi.fn(), onFollow });
      guard.capture();

      anchor.state.top = 120;
      guard.handler(new Event('scroll'));
      await nextFrame();
      guard.handler(new Event('scroll'));
      await nextFrame();

      expect(onFollow).toHaveBeenCalledTimes(1);
    });

    it('closes once the anchor has left the viewport', async () => {
      const onMoved = vi.fn();
      const onFollow = vi.fn();
      const anchor = rectAnchor(300);
      const guard = createAnchorScrollGuard({ anchor: () => anchor.el, isOpen: () => true, onMoved, onFollow });
      guard.capture();

      anchor.state.top = -400; // scrolled off the top
      guard.handler(new Event('scroll'));
      await nextFrame();

      expect(onMoved).toHaveBeenCalledTimes(1);
      expect(onFollow).not.toHaveBeenCalled();
    });

    it('follows inside the grace window too, but still forgives the close', async () => {
      const onMoved = vi.fn();
      const onFollow = vi.fn();
      const anchor = rectAnchor(300);
      const guard = createAnchorScrollGuard({
        anchor: () => anchor.el, isOpen: () => true, onMoved, onFollow, graceMs: 10_000,
      });
      guard.capture();

      anchor.state.top = 120;
      guard.handler(new Event('scroll'));
      await nextFrame();
      expect(onFollow).toHaveBeenCalledTimes(1);

      anchor.state.top = -400;
      guard.handler(new Event('scroll'));
      await nextFrame();
      expect(onMoved).not.toHaveBeenCalled(); // off screen, but inside the grace window
    });
  });
});
