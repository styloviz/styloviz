import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { render } from '@testing-library/angular';
import { SvIconComponent, svResetIconWarnings } from './sv-icon.component';
import { provideSvIcons, registerSvIcons } from './provide-icons';
import { SvArrowRightIcon, arrowRightIcon } from '../generated/icons/arrow-right.icon';
import { SvCalendarIcon } from '../generated/icons/calendar.icon';
import { ICON_NAMES, ICON_REGISTRY, ICON_METADATA, ICON_SOLID_REGISTRY, svAllIcons } from '../generated/registry';
import { checkIcon } from '../generated/icons/check.icon';
import type { IconNode } from './icon.types';

/** Every primitive the renderer drew, in order — walks descendants, not `svg.children` (always `[g]`). */
const drawn = (root: Element) => [...root.querySelectorAll('svg path, svg line, svg circle, svg polyline, svg polygon, svg rect')];
/** A brand mark is already a filled shape — every primitive `fill: true` — so it needs no silhouette. */
/** Built-in names resolve once registered (FL-B4) — these specs opt into the whole set. */
const ALL = [provideSvIcons(svAllIcons)];

const isBrandMark = (nodes: readonly IconNode[]) => nodes.every((n) => n.fill);

describe('SvIconComponent', () => {
  it('renders an <svg> on a 24 grid for a known name', async () => {
    const { container } = await render(SvIconComponent, { inputs: { name: 'arrow-right' }, providers: ALL });
    const svg = container.querySelector('svg');
    expect(svg).toBeTruthy();
    expect(svg?.getAttribute('viewBox')).toBe('0 0 24 24');
  });

  it('renders nothing for an unknown name', async () => {
    const { container } = await render(SvIconComponent, { inputs: { name: 'not-a-real-icon' } });
    expect(container.querySelector('svg')).toBeNull();
  });

  it('is decorative (aria-hidden) by default', async () => {
    const { container } = await render(SvIconComponent, { inputs: { name: 'check' }, providers: ALL });
    const svg = container.querySelector('svg');
    expect(svg?.getAttribute('aria-hidden')).toBe('true');
    expect(svg?.getAttribute('role')).toBeNull();
  });

  it('exposes role="img" with an accessible label when titled', async () => {
    const { container } = await render(SvIconComponent, {
      inputs: { name: 'check', title: 'Done' },
      providers: ALL,
    });
    const svg = container.querySelector('svg');
    expect(svg?.getAttribute('role')).toBe('img');
    expect(svg?.getAttribute('aria-label')).toBe('Done');
    expect(container.querySelector('title')?.textContent).toBe('Done');
  });

  it('maps size tokens to pixels', async () => {
    const { container } = await render(SvIconComponent, { inputs: { name: 'check', size: 'lg' }, providers: ALL });
    const svg = container.querySelector('svg');
    expect(svg?.getAttribute('width')).toBe('24');
    expect(svg?.getAttribute('height')).toBe('24');
  });

  it('resolves custom icons registered via provideSvIcons', async () => {
    const { container } = await render(SvIconComponent, {
      inputs: { name: 'brand-mark' },
      providers: [provideSvIcons({ 'brand-mark': [{ tag: 'circle', cx: 12, cy: 12, r: 6 }] })],
    });
    expect(container.querySelector('svg circle')).toBeTruthy();
  });
});

describe('per-icon components', () => {
  it('SvArrowRightIcon renders a standalone svg', async () => {
    const { container } = await render(SvArrowRightIcon);
    expect(container.querySelector('svg')).toBeTruthy();
    expect(container.querySelector('svg line')).toBeTruthy();
  });
});

describe('icon registry', () => {
  it('exposes every icon with matching names and metadata', () => {
    expect(ICON_NAMES.length).toBe(Object.keys(ICON_REGISTRY).length);
    expect(ICON_METADATA.length).toBe(ICON_NAMES.length);
    for (const name of ICON_NAMES) {
      expect(ICON_REGISTRY[name].length).toBeGreaterThan(0);
    }
  });
});

describe('solid weight', () => {
  it('ships a silhouette for every glyph that is not already a filled brand mark', () => {
    // ★ Mirrors `check:icons-solid`. Without a silhouette `solid` fills the line
    // geometry, and an outline glyph becomes a blob — silently.
    const missing = ICON_NAMES.filter((n) => !isBrandMark(ICON_REGISTRY[n]) && !ICON_SOLID_REGISTRY[n]);
    expect(missing).toEqual([]);
  });

  it('every silhouette is filled geometry, never a stroke-only primitive', () => {
    for (const [name, nodes] of Object.entries(ICON_SOLID_REGISTRY)) {
      const strokeOnly = nodes.filter((n) => n.tag === 'line' || (n.tag === 'polyline' && !n.fill));
      expect(strokeOnly, name).toEqual([]);
    }
  });

  it('<sv-icon weight="solid"> draws the silhouette, not the filled outline', async () => {
    const { container } = await render(SvIconComponent, { inputs: { name: 'calendar', weight: 'solid' }, providers: ALL });
    expect(drawn(container).map((n) => n.getAttribute('d'))).toEqual(ICON_SOLID_REGISTRY['calendar'].map((n) => n.d));
  });

  it('<sv-icon> line weight still draws the line glyph', async () => {
    const { container } = await render(SvIconComponent, { inputs: { name: 'calendar' }, providers: ALL });
    expect(drawn(container).length).toBe(ICON_REGISTRY.calendar.length);
  });

  it('a per-icon component draws its silhouette too', async () => {
    const { container } = await render(SvCalendarIcon, { inputs: { weight: 'solid' } });
    expect(drawn(container).map((n) => n.getAttribute('d'))).toEqual(ICON_SOLID_REGISTRY['calendar'].map((n) => n.d));
  });

  it('a custom glyph that shadows a built-in name does not borrow its silhouette', async () => {
    const custom: IconNode[] = [{ tag: 'circle', cx: 12, cy: 12, r: 6 }];
    const { container } = await render(SvIconComponent, {
      inputs: { name: 'calendar', weight: 'solid' },
      providers: [provideSvIcons({ calendar: custom })],
    });
    expect(drawn(container).map((n) => n.tagName.toLowerCase())).toEqual(['circle']);
  });
});

describe('per-icon registration (FL-B4)', () => {
  // One warning per name per page: an earlier spec file in this worker may have used it up.
  beforeEach(() => svResetIconWarnings());
  afterEach(() => vi.restoreAllMocks());

  it('renders nothing for a built-in name nobody registered, and warns once', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { container, fixture } = await render(SvIconComponent, { inputs: { name: 'bell' } });
    fixture.detectChanges();
    expect(container.querySelector('svg')).toBeNull();
    expect(warn.mock.calls.filter(([m]) => String(m).includes('<sv-icon name="bell">'))).toHaveLength(1);
  });

  it('renders a glyph a component registered for itself', async () => {
    @Component({ selector: 'sv-test-host', standalone: true, imports: [SvIconComponent], template: '<sv-icon name="check" />' })
    class Host {
      protected readonly icons = registerSvIcons([checkIcon]);
    }
    TestBed.resetTestingModule();
    const { container } = await render(Host);
    expect(container.querySelector('svg')).toBeTruthy();
  });

  it("lets an app's own glyph override a built-in one, without the built-in silhouette", async () => {
    const own = [{ tag: 'circle' as const, cx: 12, cy: 12, r: 3 }];
    const { container } = await render(SvIconComponent, {
      inputs: { name: 'arrow-right', weight: 'solid' },
      providers: [provideSvIcons([arrowRightIcon], { 'arrow-right': own })],
    });
    expect(drawn(container).map((n) => n.tagName)).toEqual(['circle']);
  });

});

/*
 * A Pro glyph on the free renderer.
 *
 * `<sv-icon>` read the free set only, so `<sv-button icon="folder-plus">` in a
 * Pro app drew nothing although the app had registered the glyph: every free
 * component draws its `icon` input with `<sv-icon>`. It now draws a registered
 * Pro glyph where the free set has none of that name. What must NOT change is
 * pinned beside it: a free glyph always wins, and a Pro silhouette never
 * alters a free icon.
 */
describe('a Pro glyph on the free renderer', () => {
  const proLine: IconNode[] = [{ tag: 'circle', cx: 12, cy: 12, r: 4 }];
  const proSolid: IconNode[] = [{ tag: 'rect', x: 4, y: 4, width: 16, height: 16 }];
  const tags = (root: Element) => drawn(root).map((n) => n.tagName.toLowerCase());

  it('draws a registered Pro glyph when the free set has none of that name', async () => {
    const { container } = await render(SvIconComponent, {
      inputs: { name: 'folder-plus' },
      providers: [provideSvIcons([{ name: 'folder-plus', nodes: proLine, pro: true }])],
    });
    expect(tags(container)).toEqual(['circle']);
  });

  it('still draws nothing for a Pro glyph nobody registered', async () => {
    const { container } = await render(SvIconComponent, { inputs: { name: 'folder-plus' }, providers: ALL });
    expect(container.querySelector('svg')).toBeNull();
  });

  it('keeps the free glyph when a Pro definition has the same name, in either order', async () => {
    for (const providers of [
      [provideSvIcons([arrowRightIcon], [{ name: 'arrow-right', nodes: proLine, pro: true }])],
      [provideSvIcons([{ name: 'arrow-right', nodes: proLine, pro: true }], [arrowRightIcon])],
    ]) {
      TestBed.resetTestingModule();
      const { container } = await render(SvIconComponent, { inputs: { name: 'arrow-right' }, providers });
      expect(tags(container)).not.toContain('circle');
      expect(drawn(container).length).toBe(ICON_REGISTRY['arrow-right'].length);
    }
  });

  it("does not take a Pro silhouette for a free glyph's solid weight", async () => {
    const { container } = await render(SvIconComponent, {
      inputs: { name: 'calendar', weight: 'solid' },
      providers: [...ALL, provideSvIcons([{ name: 'calendar', solid: proSolid, pro: true }])],
    });
    expect(tags(container)).not.toContain('rect');
    expect(drawn(container).map((n) => n.getAttribute('d'))).toEqual(ICON_SOLID_REGISTRY['calendar'].map((n) => n.d));
  });

  it("draws a Pro glyph's own silhouette at solid weight", async () => {
    const { container } = await render(SvIconComponent, {
      inputs: { name: 'folder-plus', weight: 'solid' },
      providers: [provideSvIcons([{ name: 'folder-plus', nodes: proLine, solid: proSolid, pro: true }])],
    });
    expect(tags(container)).toEqual(['rect']);
  });

  it('draws nothing for a Pro definition that is a silhouette only', async () => {
    const { container } = await render(SvIconComponent, {
      inputs: { name: 'folder-plus' },
      providers: [provideSvIcons([{ name: 'folder-plus', solid: proSolid, pro: true }])],
    });
    expect(container.querySelector('svg')).toBeNull();
  });

  it("lets the app's own glyph win over a Pro one", async () => {
    const own: IconNode[] = [{ tag: 'line', x1: 4, y1: 12, x2: 20, y2: 12 }];
    const { container } = await render(SvIconComponent, {
      inputs: { name: 'folder-plus' },
      providers: [provideSvIcons([{ name: 'folder-plus', nodes: proLine, pro: true }], { 'folder-plus': own })],
    });
    expect(tags(container)).toEqual(['line']);
  });
});

describe('the unregistered-glyph hint (m-4)', () => {
  beforeEach(() => svResetIconWarnings());
  afterEach(() => vi.restoreAllMocks());

  // The name alone does not say which set a glyph is in, and a Pro app can
  // name a Pro glyph here — so the hint gives both exports.
  it('names the free export, and the Pro one for a Pro glyph', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { fixture } = await render(SvIconComponent, { inputs: { name: 'alert-circle' } });
    fixture.detectChanges();
    const [message] = warn.mock.calls.map(([m]) => String(m)).filter((m) => m.includes('<sv-icon name="alert-circle">'));
    expect(message).toContain('provideSvIcons([alertCircleIcon])');
    expect(message).toContain('[alertCircleProIcon] from @styloviz-pro/icons');
    expect(message).toContain('provideSvIcons(svAllIcons)');
  });
});
