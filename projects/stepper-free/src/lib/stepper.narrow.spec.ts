import { svStepperNarrow } from './stepper.narrow';

/**
 * C-64: the width below which a horizontal stepper swaps its per-step labels
 * for one caption. 5.5rem per step, as a container query — and the label
 * classes and the caption classes must name the SAME width, or there is a band
 * where both show or neither does.
 */
describe('svStepperNarrow', () => {
  const width = (cls: string): number => Number(/@\[([\d.]+)rem\]/.exec(cls)![1]);

  it('asks for 5.5rem per step', () => {
    for (const count of [2, 3, 4, 5, 6, 7, 8]) {
      expect(width(svStepperNarrow(count).text), `${count} steps`).toBe(count * 5.5);
    }
  });

  it('switches the labels and the caption at the same width', () => {
    for (let count = 0; count <= 12; count++) {
      const { text, caption } = svStepperNarrow(count);
      expect(width(caption), `${count} steps`).toBe(width(text));
    }
  });

  it('hides the labels from sight, not from assistive technology', () => {
    const { text, caption } = svStepperNarrow(5);
    expect(text).toBe('sr-only @[27.5rem]:not-sr-only');
    expect(text).not.toMatch(/(^|\s)hidden(\s|$)/);
    expect(caption).toBe('@[27.5rem]:hidden');
  });

  it('holds the last threshold for a long stepper, and a floor for a short one', () => {
    expect(svStepperNarrow(20)).toEqual(svStepperNarrow(8));
    expect(svStepperNarrow(0)).toEqual(svStepperNarrow(2));
    expect(svStepperNarrow(1)).toEqual(svStepperNarrow(2));
  });

  /**
   * A query container has no intrinsic width, so in a shrink-to-fit parent the
   * stepper was 0 px wide. The box is given the threshold back as its intrinsic
   * width — the same number, or a centred stepper would sit just under its own
   * threshold and never show a label.
   */
  it('gives the container the threshold as its intrinsic width', () => {
    for (let count = 0; count <= 12; count++) {
      const { text, box } = svStepperNarrow(count);
      const intrinsic = /^\[contain-intrinsic-inline-size:([\d.]+)rem\]$/.exec(box);
      expect(intrinsic, `${count} steps`).not.toBeNull();
      expect(Number(intrinsic![1]), `${count} steps`).toBe(width(text));
    }
  });

  it('answers something sane for a count that is not a number', () => {
    expect(svStepperNarrow(Number.NaN)).toBe(svStepperNarrow(0));
    expect(svStepperNarrow(-3)).toBe(svStepperNarrow(0));
    expect(svStepperNarrow(4.9)).toBe(svStepperNarrow(4));
  });
});
