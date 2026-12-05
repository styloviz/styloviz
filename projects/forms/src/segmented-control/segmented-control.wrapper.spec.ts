import { TestBed } from '@angular/core/testing';
import { render, type ComponentInput } from '@testing-library/angular';
import { SvSegmentedControlComponent } from './segmented-control.component';
import type { SegmentOption } from './segmented-control.component';

/**
 * Paths the component's own spec does not reach — each one a state a user can
 * produce: a disabled control pressed anyway, a keyboard shortcut used before
 * the panel is open, a section that starts collapsed.
 */

// ── sv-segmented-control ─────────────────────────────────────────────────────

describe('SvSegmentedControlComponent — the swatch and underline variants', () => {
  const OPTIONS: SegmentOption[] = [
    { value: 'a', label: 'A' },
    { value: 'b', label: 'B' },
  ];

  async function setup(inputs: Partial<ComponentInput<SvSegmentedControlComponent>> = {}) {
    TestBed.resetTestingModule();
    return render(SvSegmentedControlComponent, {
      inputs: { options: OPTIONS, ...inputs } as ComponentInput<SvSegmentedControlComponent>,
    });
  }

  it('drops the shared pill chrome for the swatch variant', async () => {
    // Swatches are free-standing colour chips, so the wrapper must not carry
    // the grey track every other variant sits in.
    const { fixture } = await setup({ value: 'a', variant: 'swatch' });
    const w = fixture.componentInstance.wrapperClass();
    expect(w).toBe('flex flex-wrap items-center gap-2');
    expect(w).not.toContain('bg-gray-100');
  });

  it('gives the underline variant a baseline on the wrapper and a bottom border on the buttons', async () => {
    const { fixture } = await setup({ value: 'a', variant: 'underline' });
    const c = fixture.componentInstance;
    // An inset shadow, not a border the tabs hang over: the wrapper scrolls (C-55).
    expect(c.wrapperClass()).toContain('shadow-[inset_0_-1px_0_var(--color-gray-200)]');
    expect(c.wrapperClass()).toContain('dark:shadow-[inset_0_-1px_0_var(--color-gray-700)]');
    expect(c.buttonClass(OPTIONS[0])).toContain('border-primary-600'); // selected
    expect(c.buttonClass(OPTIONS[1])).toContain('border-transparent'); // not selected
  });

  it('falls back to the shared chrome for a variant it does not know', async () => {
    // Variants often arrive from configuration rather than from a literal in a
    // template, so an unknown string is reachable. It must render as a plain
    // row, not as nothing.
    const { fixture } = await setup({ value: 'a', variant: 'wat' as never });
    const c = fixture.componentInstance;
    expect(c.wrapperClass()).toContain('inline-flex');
    expect(c.wrapperClass()).toContain('max-w-full');
    expect(c.wrapperClass()).not.toMatch(/rounded-xl|gap-1|shadow-/);
    expect(c.buttonClass(OPTIONS[0])).toContain('inline-flex');
  });

  it('gives every variant its own wrapper', async () => {
    const seen = new Set<string>();
    for (const variant of ['default', 'pills', 'underline', 'bordered', 'swatch'] as const) {
      const { fixture } = await setup({ value: 'a', variant });
      seen.add(fixture.componentInstance.wrapperClass());
    }
    expect(seen.size).toBe(5);
  });
});

/**
 * Mobile review 2026-12-01, C-55. Five segments in a phone-width form ran 16 px
 * out of it with the last one cut off. The control is one line by design, so it
 * scrolls sideways inside itself. Rendered in headless Chrome at 230 px.
 */
describe('SvSegmentedControlComponent — a track wider than its box', () => {
  const OPTIONS: SegmentOption[] = [
    { value: 'a', label: 'A' },
    { value: 'b', label: 'B' },
  ];

  async function setup(inputs: Partial<ComponentInput<SvSegmentedControlComponent>> = {}) {
    TestBed.resetTestingModule();
    return render(SvSegmentedControlComponent, {
      inputs: { options: OPTIONS, ...inputs } as ComponentInput<SvSegmentedControlComponent>,
    });
  }

  for (const variant of ['default', 'pills', 'underline', 'bordered'] as const) {
    it(`${variant}: scrolls inside itself, one way only, and no segment gives up its label`, async () => {
      const { fixture } = await setup({ value: 'a', variant });
      const c = fixture.componentInstance;
      for (const cls of ['max-w-full', 'overflow-x-auto', 'overflow-y-hidden']) expect(c.wrapperClass()).toContain(cls);
      expect(c.buttonClass(OPTIONS[0])).toContain('shrink-0');
      expect(c.buttonClass(OPTIONS[0])).toContain('whitespace-nowrap');
      // Nothing may hang out of a scroller: the underline's tabs no longer do.
      expect(c.buttonClass(OPTIONS[0])).not.toContain('-mb-px');
    });
  }

  it('draws the focus ring inside a segment where the track has no padding for it', async () => {
    for (const [variant, inset] of [['default', false], ['bordered', false], ['pills', true], ['underline', true]] as const) {
      const { fixture } = await setup({ value: 'a', variant });
      expect(fixture.componentInstance.buttonClass(OPTIONS[0]).includes('focus-visible:ring-inset'), variant).toBe(inset);
    }
  });

  it('leaves the swatch variant wrapping, as it always has', async () => {
    const { fixture } = await setup({ value: 'a', variant: 'swatch' });
    expect(fixture.componentInstance.wrapperClass()).toBe('flex flex-wrap items-center gap-2');
  });
});
