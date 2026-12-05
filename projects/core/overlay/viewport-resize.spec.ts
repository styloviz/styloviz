import { createViewportResizeWatch } from './viewport-resize';

/**
 * The address bar of a phone browser collapsing is a `resize`. So is a soft
 * keyboard opening, where it resizes the layout viewport. Neither moves the
 * trigger a panel hangs from — and treating them as "the layout changed" closed
 * every searchable dropdown on the gesture that was meant to use it.
 */
describe('createViewportResizeWatch', () => {
  const realWidth = window.innerWidth;
  const realHeight = window.innerHeight;

  const resizeTo = (width: number, height: number): void => {
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: height });
  };

  beforeEach(() => resizeTo(360, 800));
  afterAll(() => resizeTo(realWidth, realHeight));

  it('re-anchors when only the height changed — an address bar or a keyboard', () => {
    const watch = createViewportResizeWatch();

    resizeTo(360, 744); // address bar expands
    expect(watch.verdict()).toBe('reposition');

    resizeTo(360, 460); // keyboard opens
    expect(watch.verdict()).toBe('reposition');

    resizeTo(360, 800); // both gone again
    expect(watch.verdict()).toBe('reposition');
  });

  it('closes when the width changed — a rotation or a dragged window', () => {
    const watch = createViewportResizeWatch();

    resizeTo(800, 360);
    expect(watch.verdict()).toBe('close');
  });

  it('compares with the width it saw last, not the one it was created at', () => {
    const watch = createViewportResizeWatch();

    resizeTo(800, 360);
    expect(watch.verdict()).toBe('close');

    // The same landscape viewport losing its address bar is height-only again.
    resizeTo(800, 410);
    expect(watch.verdict()).toBe('reposition');
  });

  it('ignores a width change below the threshold', () => {
    const watch = createViewportResizeWatch();

    resizeTo(361, 800);
    expect(watch.verdict()).toBe('reposition');

    const strict = createViewportResizeWatch({ widthThreshold: 1 });
    resizeTo(362, 800);
    expect(strict.verdict()).toBe('close');
  });

  it('does not drift: a run of sub-threshold changes is measured step by step', () => {
    const watch = createViewportResizeWatch({ widthThreshold: 2 });

    resizeTo(361, 800);
    expect(watch.verdict()).toBe('reposition');
    resizeTo(362, 800);
    expect(watch.verdict()).toBe('reposition');
    resizeTo(364, 800);
    expect(watch.verdict()).toBe('close');
  });
});
