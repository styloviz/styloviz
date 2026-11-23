import { svStepperKeyTarget } from './stepper.keys';

const ROW = { vertical: false, rtl: false };

describe('svStepperKeyTarget', () => {
  it('steps forward and back along a row, clamped at both ends', () => {
    expect(svStepperKeyTarget('ArrowRight', 0, 3, ROW)).toBe(1);
    expect(svStepperKeyTarget('ArrowRight', 2, 3, ROW)).toBe(2);
    expect(svStepperKeyTarget('ArrowLeft', 1, 3, ROW)).toBe(0);
    expect(svStepperKeyTarget('ArrowLeft', 0, 3, ROW)).toBe(0);
  });

  it('mirrors the arrows in a right-to-left row', () => {
    const rtl = { vertical: false, rtl: true };
    expect(svStepperKeyTarget('ArrowLeft', 0, 3, rtl)).toBe(1);
    expect(svStepperKeyTarget('ArrowRight', 1, 3, rtl)).toBe(0);
  });

  it('uses Down and Up in a vertical list, whatever the direction', () => {
    const column = { vertical: true, rtl: true };
    expect(svStepperKeyTarget('ArrowDown', 0, 3, column)).toBe(1);
    expect(svStepperKeyTarget('ArrowUp', 1, 3, column)).toBe(0);
    expect(svStepperKeyTarget('ArrowRight', 0, 3, column)).toBeNull();
  });

  it('jumps to the ends with Home and End', () => {
    expect(svStepperKeyTarget('Home', 2, 3, ROW)).toBe(0);
    expect(svStepperKeyTarget('End', 0, 3, ROW)).toBe(2);
  });

  it('moves nothing for other keys or an empty flow', () => {
    expect(svStepperKeyTarget('Tab', 0, 3, ROW)).toBeNull();
    expect(svStepperKeyTarget('End', 0, 0, ROW)).toBeNull();
  });
});
