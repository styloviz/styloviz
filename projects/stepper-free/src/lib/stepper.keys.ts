/**
 * The step a hotkey moves to from `from`, clamped at both ends; `null` when the
 * key moves nothing. A horizontal row mirrors under `dir="rtl"` (FL-J3-NV-01),
 * so there the arrow pointing at the NEXT step is ArrowLeft; a vertical list
 * uses Down and Up in either direction.
 */
export function svStepperKeyTarget(
  key: string,
  from: number,
  count: number,
  axis: { readonly vertical: boolean; readonly rtl: boolean },
): number | null {
  if (count <= 0) return null;
  const forward = axis.vertical ? 'ArrowDown' : axis.rtl ? 'ArrowLeft' : 'ArrowRight';
  const back = axis.vertical ? 'ArrowUp' : axis.rtl ? 'ArrowRight' : 'ArrowLeft';
  if (key === forward) return Math.min(count - 1, from + 1);
  if (key === back) return Math.max(0, from - 1);
  if (key === 'Home') return 0;
  if (key === 'End') return count - 1;
  return null;
}
