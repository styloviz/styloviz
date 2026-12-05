import { TestBed } from '@angular/core/testing';
import { render } from '@testing-library/angular';
import { SvTagInputComponent, type TagOption } from './tag-input.component';

const OPTIONS: TagOption[] = [
  { value: 'ng', label: 'Angular' },
  { value: 'react', label: 'React' },
  { value: 'vue', label: 'Vue' },
  { value: 'svelte', label: 'Svelte', disabled: true },
];

async function setup(extra: Record<string, unknown> = {}) {
  const { fixture } = await render(SvTagInputComponent, {
    inputs: { options: OPTIONS, ...extra },
  });
  return fixture.componentInstance;
}

describe('SvTagInputComponent — selecting', () => {
  it('adds a tag and emits tagsChange with values + resolved tags', async () => {
    const spy = vi.fn();
    const c = await setup();
    c.tagsChange.subscribe(spy);

    c.selectOption(OPTIONS[0]);
    expect(c.values()).toEqual(['ng']);
    expect(spy).toHaveBeenCalledWith({
      values: ['ng'],
      tags: [{ value: 'ng', label: 'Angular' }],
    });
  });

  it('ignores disabled options', async () => {
    const c = await setup();
    c.selectOption(OPTIONS[3]); // Svelte, disabled
    expect(c.values()).toEqual([]);
  });
});

describe('SvTagInputComponent — filtering', () => {
  it('excludes already-selected options from the list', async () => {
    const c = await setup({ values: ['ng'] });
    expect(c.filteredOptions().map((o) => o.value)).not.toContain('ng');
  });

  it('filters by a case-insensitive query', async () => {
    const c = await setup();
    c.query.set('re');
    expect(c.filteredOptions().map((o) => o.value)).toEqual(['react']);
  });

  it('reports no results for a non-matching query', async () => {
    const c = await setup();
    c.query.set('zzz');
    expect(c.noResults()).toBe(true);
  });
});

describe('SvTagInputComponent — removing', () => {
  it('removes a specific tag', async () => {
    const c = await setup({ values: ['ng', 'react'] });
    c.removeTag('ng');
    expect(c.values()).toEqual(['react']);
  });

  it('clears all tags', async () => {
    const c = await setup({ values: ['ng', 'react'] });
    c.clearAll();
    expect(c.values()).toEqual([]);
  });

  it('Backspace on an empty query removes the last tag', async () => {
    const c = await setup({ values: ['ng', 'react'] });
    c.onKeydown(new KeyboardEvent('keydown', { key: 'Backspace' }));
    expect(c.values()).toEqual(['ng']);
  });
});

/**
 * Mobile review 2026-12-01, C-48. With one chip in a phone-width field the
 * clear button and the chevron dropped onto a line of their own. Measured in
 * headless Chrome at 262 px: one chip → one line; three chips → the entry on
 * the second line with the controls at its end.
 */
describe('SvTagInputComponent — the field in a narrow box', () => {
  it('holds the placeholder-sized floor only while there is a placeholder to show', async () => {
    // Phone check 2026-12-02: two chips with ~120 px free beside them, and the
    // entry still dropped to a line of its own, because it kept the 9rem floor
    // that exists for the placeholder — which is not rendered once there are tags.
    const empty = await render(SvTagInputComponent, { inputs: { options: OPTIONS, values: [] } });
    const emptyEntry = (empty.fixture.nativeElement as HTMLElement).querySelector('[data-sv-tag-entry]')!;
    expect(emptyEntry.classList.contains('min-w-[min(9rem,100%)]')).toBe(true);

    TestBed.resetTestingModule();
    const filled = await render(SvTagInputComponent, { inputs: { options: OPTIONS, values: [OPTIONS[0].value] } });
    const filledEntry = (filled.fixture.nativeElement as HTMLElement).querySelector('[data-sv-tag-entry]')!;
    expect(filledEntry.classList.contains('min-w-[min(5rem,100%)]')).toBe(true);
    expect(filledEntry.classList.contains('min-w-[min(9rem,100%)]')).toBe(false);
    expect(filledEntry.querySelector('input')!.getAttribute('placeholder')).toBe('');
  });

  it('wraps the input and the field controls as one item, with the floor on the pair', async () => {
    const { fixture } = await render(SvTagInputComponent, { inputs: { options: OPTIONS, values: [OPTIONS[0].value] } });
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;
    const entry = host.querySelector<HTMLElement>('[data-sv-tag-entry]')!;
    const input = entry.querySelector('input[role="combobox"]')!;
    expect(entry.parentElement).toBe(host.querySelector('[data-trigger]'));
    // With a tag there is no placeholder to show: the smaller floor (see the next spec).
    expect(entry.classList.contains('min-w-[min(5rem,100%)]')).toBe(true);
    expect(entry.classList.contains('flex-1')).toBe(true);
    // The input gives way; it no longer holds a floor of its own.
    expect(input.classList.contains('min-w-0')).toBe(true);
    expect(input.className).not.toContain('min-w-[120px]');
    // The controls are in the same item as the input, after it.
    const controls = entry.lastElementChild as HTMLElement;
    expect(controls.classList.contains('shrink-0')).toBe(true);
    expect(controls.querySelector('button')).not.toBeNull();
  });
});
