import { Component, signal, viewChild } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, FormsModule, NgForm, ReactiveFormsModule } from '@angular/forms';
import { SvToggleSwitchComponent } from './toggle-switch.component';

/**
 * A required sv-toggle-switch is valid only when it is on, as a native required checkbox
 * is. Angular's must-be-ticked validator attaches to native checkboxes only, so
 * without the component's own validator an unticked one passed and the form
 * submitted with `false`.
 */

@Component({
  imports: [SvToggleSwitchComponent, FormsModule],
  template: `<form #form="ngForm"><sv-toggle-switch label="Accept terms" name="terms" [(ngModel)]="terms" required /></form>`,
})
class TemplateHost {
  readonly form = viewChild.required<NgForm>('form');
  terms = false;
}

@Component({
  imports: [SvToggleSwitchComponent, ReactiveFormsModule],
  template: `<sv-toggle-switch label="Accept terms" [formControl]="ctrl" [required]="required()" />`,
})
class ReactiveHost {
  readonly ctrl = new FormControl(false, { nonNullable: true });
  readonly required = signal(true);
}

async function settle<T>(type: new () => T) {
  TestBed.resetTestingModule();
  const fixture = TestBed.createComponent(type);
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
  return fixture;
}

describe('SvToggleSwitchComponent — required means on', () => {
  it('keeps a template-driven form invalid until it is turned on', async () => {
    const fixture = await settle(TemplateHost);
    const terms = () => fixture.componentInstance.form().control.get('terms')!;
    expect(terms().hasError('required')).toBe(true);
    expect(fixture.componentInstance.form().valid).toBe(false);

    (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('[role="switch"]')!.click();
    fixture.detectChanges();
    await fixture.whenStable();
    expect(terms().value).toBe(true);
    expect(terms().valid).toBe(true);
  });

  it('fails a reactive control that is off, and passes it once on', async () => {
    const fixture = await settle(ReactiveHost);
    const { ctrl } = fixture.componentInstance;
    expect(ctrl.errors).toEqual({ required: true });
    ctrl.setValue(true);
    expect(ctrl.valid).toBe(true);
  });

  it('re-validates when required is turned off', async () => {
    const fixture = await settle(ReactiveHost);
    const { ctrl } = fixture.componentInstance;
    expect(ctrl.valid).toBe(false);
    fixture.componentInstance.required.set(false);
    fixture.detectChanges();
    expect(ctrl.valid).toBe(true);
  });

  it('does not require anything when required is not set', async () => {
    const fixture = await settle(ReactiveHost);
    fixture.componentInstance.required.set(false);
    fixture.detectChanges();
    fixture.componentInstance.ctrl.setValue(false);
    expect(fixture.componentInstance.ctrl.valid).toBe(true);
  });
});
