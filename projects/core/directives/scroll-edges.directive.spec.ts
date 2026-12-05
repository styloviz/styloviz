import { Component, viewChild } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { SvScrollEdgesDirective } from './scroll-edges.directive';

/**
 * svScrollEdges (mobile review 2026-12-01, C-1) reports which sides of a
 * horizontal scroller still hide content, so an edge fade can be drawn outside
 * the scroller and only while it is true. jsdom lays nothing out, so each case
 * gives the scroller its geometry by hand.
 */

@Component({
  standalone: true,
  imports: [SvScrollEdgesDirective],
  template: `<div svScrollEdges #edges="svScrollEdges"><table></table></div>`,
})
class HostComponent {
  readonly edges = viewChild.required(SvScrollEdgesDirective);
}

function geometry(el: HTMLElement, g: { scrollWidth: number; clientWidth: number; scrollLeft: number }): void {
  for (const [key, value] of Object.entries(g)) {
    Object.defineProperty(el, key, { configurable: true, value });
  }
}

describe('SvScrollEdgesDirective', () => {
  const realRO = globalThis.ResizeObserver;
  let resize: (() => void) | null = null;
  let observed: Element[] = [];
  let disconnected = 0;
  let frames: FrameRequestCallback[] = [];

  const flushFrame = (): void => {
    const run = frames;
    frames = [];
    for (const cb of run) cb(0);
  };

  beforeEach(() => {
    observed = [];
    disconnected = 0;
    frames = [];
    resize = null;
    class Fake {
      constructor(cb: () => void) { resize = cb; }
      observe(el: Element): void { observed.push(el); }
      unobserve(): void { /* not used */ }
      disconnect(): void { disconnected++; }
    }
    globalThis.ResizeObserver = Fake as unknown as typeof ResizeObserver;
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => frames.push(cb));
    vi.stubGlobal('cancelAnimationFrame', () => { frames = []; });
  });

  afterEach(() => {
    globalThis.ResizeObserver = realRO;
    vi.unstubAllGlobals();
  });

  function mount() {
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    TestBed.tick();
    const el = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('[svScrollEdges]')!;
    return { fixture, el, edges: fixture.componentInstance.edges() };
  }

  it('reports nothing hidden for content that fits — no fade on a table that does not scroll', () => {
    const { el, edges } = mount();
    geometry(el, { scrollWidth: 300, clientWidth: 300, scrollLeft: 0 });
    edges.measure();
    expect(edges.start()).toBe(false);
    expect(edges.end()).toBe(false);
  });

  it('follows the scroll position from one edge to the other', () => {
    const { el, edges } = mount();

    geometry(el, { scrollWidth: 900, clientWidth: 300, scrollLeft: 0 });
    edges.measure();
    expect([edges.start(), edges.end()]).toEqual([false, true]);

    geometry(el, { scrollWidth: 900, clientWidth: 300, scrollLeft: 250 });
    edges.measure();
    expect([edges.start(), edges.end()]).toEqual([true, true]);

    geometry(el, { scrollWidth: 900, clientWidth: 300, scrollLeft: 600 });
    edges.measure();
    expect([edges.start(), edges.end()]).toEqual([true, false]);
  });

  it('treats a sub-pixel remainder as the edge', () => {
    const { el, edges } = mount();
    geometry(el, { scrollWidth: 900, clientWidth: 300, scrollLeft: 599.5 });
    edges.measure();
    expect(edges.end()).toBe(false);
  });

  // In a right-to-left scroller scrollLeft runs from 0 to a NEGATIVE maximum.
  it('is logical: a right-to-left scroller reports the same edges', () => {
    const { el, edges } = mount();

    geometry(el, { scrollWidth: 900, clientWidth: 300, scrollLeft: 0 });
    edges.measure();
    expect([edges.start(), edges.end()]).toEqual([false, true]);

    geometry(el, { scrollWidth: 900, clientWidth: 300, scrollLeft: -600 });
    edges.measure();
    expect([edges.start(), edges.end()]).toEqual([true, false]);
  });

  it('re-reads once per frame however many scroll events arrive', () => {
    const { el, edges } = mount();
    geometry(el, { scrollWidth: 900, clientWidth: 300, scrollLeft: 400 });

    el.dispatchEvent(new Event('scroll'));
    el.dispatchEvent(new Event('scroll'));
    el.dispatchEvent(new Event('scroll'));
    expect(frames.length).toBe(1);
    expect(edges.start()).toBe(false); // not yet — the read waits for the frame

    flushFrame();
    expect(edges.start()).toBe(true);
  });

  it('watches the scroller and its content, so a column added without a scroll is seen', () => {
    const { el, edges } = mount();
    expect(observed).toContain(el);
    expect(observed).toContain(el.querySelector('table'));

    geometry(el, { scrollWidth: 300, clientWidth: 300, scrollLeft: 0 });
    edges.measure();
    expect(edges.end()).toBe(false);

    geometry(el, { scrollWidth: 520, clientWidth: 300, scrollLeft: 0 });
    resize!();
    flushFrame();
    expect(edges.end()).toBe(true);
  });

  it('lets go of the listener, the observer and a pending frame on destroy', () => {
    const { fixture, el, edges } = mount();
    geometry(el, { scrollWidth: 900, clientWidth: 300, scrollLeft: 400 });
    el.dispatchEvent(new Event('scroll'));
    expect(frames.length).toBe(1);

    fixture.destroy();
    expect(disconnected).toBe(1);
    expect(frames.length).toBe(0);

    el.dispatchEvent(new Event('scroll'));
    expect(frames.length).toBe(0);
    expect(edges.start()).toBe(false);
  });
});
