import { Component, destroyPlatform, getPlatform, provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { bootstrapApplication } from '@angular/platform-browser';
import { renderApplication } from '@angular/platform-server';
import { provideServerRendering } from '@angular/ssr';
import { SvSignaturePadComponent } from './signature-pad.component';

/**
 * Found in the live-user test: every `ng build -c ssr` logged
 * `ERROR Error: NotYetImplemented` from this component. Its pen-input effect
 * redraws the canvas, effects run during a prerender, and the server's
 * `<canvas>` has no drawing surface. This renders it the way a prerender does.
 */

@Component({
  selector: 'sv-ssr-signature-host',
  imports: [SvSignaturePadComponent],
  template: `<sv-signature-pad label="Sign here" penColor="#1d4ed8" />`,
})
class SsrHost {}

describe('SvSignaturePadComponent — server render', () => {
  it('renders without logging an error', async () => {
    TestBed.resetTestingModule();
    getPlatform()?.destroy();
    const errors: unknown[][] = [];
    const spy = vi.spyOn(console, 'error').mockImplementation((...args: unknown[]) => { errors.push(args); });
    try {
      const html = await renderApplication(
        (context) =>
          bootstrapApplication(SsrHost, { providers: [provideZonelessChangeDetection(), provideServerRendering()] }, context),
        { document: '<html><head></head><body><sv-ssr-signature-host></sv-ssr-signature-host></body></html>', url: '/' },
      );
      expect(html).toContain('<canvas');
    } finally {
      spy.mockRestore();
      destroyPlatform();
    }
    expect(errors.map((e) => e.map(String).join(' '))).toEqual([]);
  });
});
