import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { SvInputFieldComponent } from './input-field.component';

/**
 * live-user test m-44: as a flex item beside a button (`class="flex-1"` in the
 * "promo code + Apply" row) the field could not shrink below its input's
 * intrinsic width, and the row pushed a 320 px page sideways by 42 px. The
 * host is `min-w-0`, so a flex or grid parent can size it; the app's own
 * classes still apply.
 */
@Component({
  imports: [SvInputFieldComponent],
  template: `<form class="flex gap-2"><sv-input-field class="flex-1" label="Promo code" /><button type="submit">Apply</button></form>`,
})
class RowHost {}

describe('sv-input-field — shrinks as a flex item (m-44)', () => {
  it('carries min-w-0 on its host, beside the classes the app gives it', () => {
    TestBed.configureTestingModule({ imports: [RowHost] });
    const fixture = TestBed.createComponent(RowHost);
    fixture.detectChanges();
    const host = (fixture.nativeElement as HTMLElement).querySelector('sv-input-field')!;
    expect(host.classList).toContain('min-w-0');
    expect(host.classList).toContain('flex-1');
  });
});
