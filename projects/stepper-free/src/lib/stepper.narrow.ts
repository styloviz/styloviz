/**
 * A horizontal stepper on a box too narrow for its labels (mobile review
 * 2026-12-01, C-64).
 *
 * Each step is an equal column, so five steps in a 262 px phone card get 52 px
 * each — and "Verification" does not fit in 52 px. The labels ran into their
 * neighbours. Below 5.5rem per step the per-step text is taken out of sight
 * (it stays in the accessibility tree, and every step keeps its full name) and
 * ONE caption under the rail shows the current step in the whole width.
 *
 * The switch is a container query on the stepper's own width, so it also
 * holds in a narrow dashboard cell on a wide screen. A container query cannot
 * read a variable, and the threshold depends on how many steps there are — so
 * the classes are spelled out per count, in full, where Tailwind's scanner can
 * read them. A computed `@[${n}rem]:…` would name a class nobody generated.
 */
export interface SvStepperNarrowClasses {
  /** On each step's label and description: visible only where a column is wide enough. */
  readonly text: string;
  /** On the single caption under the rail: visible only where the columns are not. */
  readonly caption: string;
  /**
   * On the query container itself. ★ `container-type: inline-size` gives a box
   * NO intrinsic width — its contents stop counting — so a stepper inside a
   * shrink-to-fit parent (a centring flex row, `items-center` in a column) was
   * 0 px wide: gone. This gives it one back: the width at which every label
   * fits, which is the threshold itself. The host's `:where()` guards
   * (`min-w-0`, `max-w-full`) then let it give way in a parent narrower than
   * that. Measured in headless Chrome; in ordinary block flow it changes nothing.
   */
  readonly box: string;
}

/** Index = number of steps. 5.5rem per step; eight or more share the last entry. */
const BY_COUNT: readonly SvStepperNarrowClasses[] = [
  { text: 'sr-only @[11rem]:not-sr-only', caption: '@[11rem]:hidden', box: '[contain-intrinsic-inline-size:11rem]' },
  { text: 'sr-only @[11rem]:not-sr-only', caption: '@[11rem]:hidden', box: '[contain-intrinsic-inline-size:11rem]' },
  { text: 'sr-only @[11rem]:not-sr-only', caption: '@[11rem]:hidden', box: '[contain-intrinsic-inline-size:11rem]' },
  { text: 'sr-only @[16.5rem]:not-sr-only', caption: '@[16.5rem]:hidden', box: '[contain-intrinsic-inline-size:16.5rem]' },
  { text: 'sr-only @[22rem]:not-sr-only', caption: '@[22rem]:hidden', box: '[contain-intrinsic-inline-size:22rem]' },
  { text: 'sr-only @[27.5rem]:not-sr-only', caption: '@[27.5rem]:hidden', box: '[contain-intrinsic-inline-size:27.5rem]' },
  { text: 'sr-only @[33rem]:not-sr-only', caption: '@[33rem]:hidden', box: '[contain-intrinsic-inline-size:33rem]' },
  { text: 'sr-only @[38.5rem]:not-sr-only', caption: '@[38.5rem]:hidden', box: '[contain-intrinsic-inline-size:38.5rem]' },
  { text: 'sr-only @[44rem]:not-sr-only', caption: '@[44rem]:hidden', box: '[contain-intrinsic-inline-size:44rem]' },
];

/** The classes for a horizontal stepper of `count` steps. */
export function svStepperNarrow(count: number): SvStepperNarrowClasses {
  const index = Number.isFinite(count) ? Math.min(Math.max(Math.trunc(count), 0), BY_COUNT.length - 1) : 0;
  return BY_COUNT[index];
}
