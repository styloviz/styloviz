import { Component, viewChild } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormsModule, NgForm } from '@angular/forms';
import { SvSelectDropdownComponent } from './select-dropdown.component';

/**
 * m-19: `<sv-select-dropdown required>` is how Angular's own docs write a flag. Without
 * `booleanAttribute` the bare attribute is the string `""` — TS2322 under
 * strict templates, and silently false without them.
 */

@Component({
  imports: [SvSelectDropdownComponent],
  template: `<sv-select-dropdown label="Plan" [options]="options" required disabled />`,
})
class BareHost {
  readonly control = viewChild.required(SvSelectDropdownComponent);
  readonly options = [{ value: 'pro', label: 'Pro' }];
}

@Component({
  imports: [SvSelectDropdownComponent],
  template: `<sv-select-dropdown label="Plan" [options]="options" required="false" disabled="false" />`,
})
class OffHost {
  readonly control = viewChild.required(SvSelectDropdownComponent);
  readonly options = [{ value: 'pro', label: 'Pro' }];
}

@Component({
  imports: [SvSelectDropdownComponent, FormsModule],
  template: `<form #form="ngForm"><sv-select-dropdown label="Plan" [options]="options" name="field" [(ngModel)]="value" required /></form>`,
})
class FormHost {
  readonly form = viewChild.required<NgForm>('form');
  readonly control = viewChild.required(SvSelectDropdownComponent);
  value: unknown = null;
  readonly options = [{ value: 'pro', label: 'Pro' }];
}

function host<T>(type: new () => T): T {
  TestBed.resetTestingModule();
  const fixture = TestBed.createComponent(type);
  fixture.detectChanges();
  return fixture.componentInstance;
}

describe('SvSelectDropdownComponent — native boolean attributes (m-19)', () => {
  it('reads a bare attribute as true', () => {
    const c = host(BareHost).control();
    expect(c.required()).toBe(true);
    expect(c.disabled()).toBe(true);
  });

  it('reads ="false" as false', () => {
    const c = host(OffHost).control();
    expect(c.required()).toBe(false);
    expect(c.disabled()).toBe(false);
  });

  it('takes a bare required in a template-driven form', async () => {
    TestBed.resetTestingModule();
    const fixture = TestBed.createComponent(FormHost);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.componentInstance.control().required()).toBe(true);
    expect(fixture.componentInstance.form().control.get('field')?.hasError('required')).toBe(true);
  });
});
