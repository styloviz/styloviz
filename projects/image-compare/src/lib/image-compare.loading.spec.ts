import { TestBed } from '@angular/core/testing';
import { render } from '@testing-library/angular';
import { SvImageCompareComponent } from './image-compare.component';

/**
 * FL-J3-DD-15 — loading and error states: the wipe stays covered until BOTH
 * images have loaded, a failure says which image, and the slider does nothing
 * meanwhile.
 */
async function setup(inputs: Record<string, unknown> = {}) {
  TestBed.resetTestingModule();
  const errors: string[] = [];
  const { fixture } = await render(SvImageCompareComponent, {
    inputs: { beforeSrc: '/a.png', afterSrc: '/b.png', beforeAlt: 'the original', afterAlt: 'the retouch', ...inputs },
    on: { loadError: (w: string) => errors.push(w) },
  });
  fixture.detectChanges();
  const el = fixture.nativeElement as HTMLElement;
  const fire = (sel: string, type: 'load' | 'error') => {
    el.querySelector(sel)!.dispatchEvent(new Event(type));
    fixture.detectChanges();
  };
  return { fixture, el, c: fixture.componentInstance, errors, fire };
}
const box = (el: HTMLElement) => el.querySelector<HTMLElement>('[data-sv-box]')!;
const overlay = (el: HTMLElement) => el.querySelector<HTMLElement>('[data-sv-load-overlay]');
const handle = (el: HTMLElement) => el.querySelector<HTMLElement>('[data-sv-handle]')!;

describe('SvImageCompareComponent — loading (DD-15-I3)', () => {
  it('covers the wipe and says so until both images have loaded', async () => {
    const { el, fire } = await setup();
    expect(box(el).getAttribute('data-sv-media-state')).toBe('loading');
    expect(box(el).getAttribute('aria-busy')).toBe('true');
    expect(overlay(el)?.querySelector('[role="status"]')?.textContent?.trim()).toBe('Loading the images to compare…');
    expect(handle(el).getAttribute('aria-disabled')).toBe('true');

    fire('[data-sv-before]', 'load');
    expect(overlay(el)).not.toBeNull(); // half a pair is still nothing to compare

    fire('[data-sv-after]', 'load');
    expect(overlay(el)).toBeNull();
    expect(box(el).hasAttribute('data-sv-media-state')).toBe(false);
    expect(box(el).hasAttribute('aria-busy')).toBe(false);
    expect(handle(el).hasAttribute('aria-disabled')).toBe(false);
  });

  it('ignores the keyboard and the pointer until it is ready', async () => {
    const { el, c, fixture, fire } = await setup({ position: 0.5 });
    handle(el).dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
    c.onPointerDown({ clientX: 0, pointerId: 1, target: box(el) } as unknown as PointerEvent);
    fixture.detectChanges();
    expect(c.position()).toBe(0.5);
    fire('[data-sv-before]', 'load');
    fire('[data-sv-after]', 'load');
    handle(el).dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
    fixture.detectChanges();
    expect(c.position()).toBe(1);
  });

  it('re-arms when a source changes', async () => {
    const { el, fixture, fire } = await setup();
    fire('[data-sv-before]', 'load');
    fire('[data-sv-after]', 'load');
    expect(overlay(el)).toBeNull();
    fixture.componentRef.setInput('afterSrc', '/c.png');
    fixture.detectChanges();
    expect(overlay(el)).not.toBeNull();
  });
});

describe('SvImageCompareComponent — errors (DD-15-I3)', () => {
  it('names the image that failed and reports it', async () => {
    const { el, errors, fire } = await setup();
    fire('[data-sv-before]', 'load');
    fire('[data-sv-after]', 'error');
    expect(box(el).getAttribute('data-sv-media-state')).toBe('error');
    expect(overlay(el)?.textContent?.trim()).toBe('the retouch could not be loaded, so there is nothing to compare.');
    expect(errors).toEqual(['after']);
  });

});

/**
 * m-12 — with no image supplied the component drew `<img src="">`: a broken-image
 * icon, an `error` event, and a `(loadError)` for an image nobody gave it.
 */
describe('SvImageCompareComponent — images not supplied (m-12)', () => {
  it('renders no image element and says there is nothing to compare yet', async () => {
    const { el, errors } = await setup({ beforeSrc: '', afterSrc: '' });
    expect(el.querySelector('img')).toBeNull();
    expect(box(el).getAttribute('data-sv-media-state')).toBe('empty');
    expect(box(el).getAttribute('aria-busy')).toBeNull();
    expect(overlay(el)?.textContent?.trim()).toBe('No images to compare yet.');
    expect(errors).toEqual([]);
  });

  it('names the one image that is missing, and still loads the other', async () => {
    const { el, errors, fire } = await setup({ afterSrc: '' });
    expect(el.querySelector('[data-sv-after]')).toBeNull();
    fire('[data-sv-before]', 'load');
    expect(box(el).getAttribute('data-sv-media-state')).toBe('empty');
    expect(overlay(el)?.textContent?.trim()).toBe('the retouch has not been added yet, so there is nothing to compare.');
    expect(errors).toEqual([]);
  });

  it('is not styled as an error', async () => {
    const { el } = await setup({ beforeSrc: '', afterSrc: '' });
    expect(overlay(el)?.querySelector('p')?.classList).not.toContain('text-danger-700');
  });

  it('keeps the slider inert until both images arrive, then works', async () => {
    const { fixture, el, c, fire } = await setup({ beforeSrc: '', afterSrc: '' });
    expect(handle(el).getAttribute('aria-disabled')).toBe('true');
    fixture.componentRef.setInput('beforeSrc', '/a.png');
    fixture.componentRef.setInput('afterSrc', '/b.png');
    fixture.detectChanges();
    expect(box(el).getAttribute('data-sv-media-state')).toBe('loading');
    fire('[data-sv-before]', 'load');
    fire('[data-sv-after]', 'load');
    expect(c.ready()).toBe(true);
    expect(overlay(el)).toBeNull();
  });
});

describe('SvImageCompareComponent — touch (DD-15-I5)', () => {
  it('lets a vertical swipe scroll the page: touch-pan-y, never touch-none', async () => {
    const { el } = await setup();
    expect(box(el).classList).toContain('touch-pan-y');
    // …and pinch-zoom still zooms the page: `pan-y` alone would forbid it.
    expect(box(el).classList).toContain('touch-pinch-zoom');
    expect(box(el).classList).not.toContain('touch-none');
  });
});
