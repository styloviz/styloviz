/**
 * The classes an element paints, with the tone form read back as its family
 * (M-1 phase B). A toned component writes `sv-tone-danger bg-tone-600` where it
 * used to write `bg-danger-600`; a spec that asks which colour a state paints
 * asks this, so it keeps asserting the colour rather than the spelling.
 *
 *   expect(paintClasses(badge)).toContain('bg-danger-600');
 *
 * Mirrors `scripts/lib/tone-classes.mjs`, which the static gates use.
 */
export const TONE_FAMILIES = ['primary', 'accent', 'warning', 'danger', 'info'] as const;

const FAMILY = /^sv-tone-(primary|accent|warning|danger|info)$/;
const TONE_STEP = /^(.*?)-tone-(\d{2,3})(\/\d+)?$/;

export function paintClasses(target: Element | DOMTokenList | string | readonly string[]): string[] {
  const list = typeof target === 'string'
    ? target.split(/\s+/).filter(Boolean)
    : Array.isArray(target)
      ? [...target]
      : [...((target as Element).classList ?? (target as DOMTokenList))];
  const families = list.map((c) => FAMILY.exec(c)?.[1]).filter((f): f is string => !!f);
  if (new Set(families).size !== 1) return list;
  const family = families[0];
  return list.filter((c) => !FAMILY.test(c)).map((c) => {
    const m = TONE_STEP.exec(c);
    return m ? `${m[1]}-${family}-${m[2]}${m[3] ?? ''}` : c;
  });
}

/** `paintClasses` as one space-separated string, for `toContain` on a class string. */
export const paintString = (target: Parameters<typeof paintClasses>[0]): string => paintClasses(target).join(' ');
