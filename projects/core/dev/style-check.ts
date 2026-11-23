import { isPlatformBrowser } from '@angular/common';
import { afterNextRender, ApplicationRef, DOCUMENT, inject, PLATFORM_ID } from '@angular/core';
import { svStyleCheckEnabled, svWarn } from './warn-once';

declare const ngDevMode: boolean | undefined;

/**
 * `[--sv-scan:@styloviz/forms/checkbox]` → `@styloviz/forms/checkbox`.
 * `check:style-markers` keeps every component's marker equal to its entry point.
 */
const MARKER = /^\[--sv-scan:(@styloviz(?:-pro)?\/[a-z0-9-]+(?:\/[a-z0-9-]+)?)\]$/;

/** The kit stylesheet's always-on base part sets this on `:root`. */
const KIT_SENTINEL = '--sv-kit';

interface Pending {
  readonly marker: string;
  readonly entry: string;
}

/** Each marker is checked once per page, however many instances render. */
const seen = new Set<string>();

/**
 * The checks waiting for each application's next render.
 *
 * ★ Per application, not one list for the page. The render hook belongs to an
 *   application; one that is destroyed before it renders never runs it. A
 *   single "already scheduled" flag then stayed set for good, and no later
 *   application on the page — a second bootstrap, the next unit test — was
 *   ever checked. A destroyed application drops its batch, and its markers
 *   become checkable again.
 */
let batches = new WeakMap<ApplicationRef, Pending[]>();

/**
 * Warn, in development, when Tailwind did not scan the kit file a component
 * ships in — the component would render with none of its classes (M-1 A5).
 *
 * Every public kit component calls this from its constructor with a marker
 * class naming its entry point. The marker is an arbitrary-property utility,
 * so Tailwind writes its one-line rule only when it scans that file:
 *
 * ```ts
 * constructor() { svCheckStyles('[--sv-scan:@styloviz/button]'); }
 * ```
 *
 * After the first render (and after `load`, so a late stylesheet is not
 * blamed) one hidden probe per new marker reads the property back. Checks
 * that come due together are read in one pass and reported in one warning.
 *
 * Silent when:
 * - the build is a production build, or the code runs on a server;
 * - the kit stylesheet itself is not on the page — a unit test, for
 *   instance. Then every kit component looks unstyled and there is no one
 *   file to point at;
 * - the app turned the check off: `provideSvDiagnostics({ styleCheck: false })`.
 */
export function svCheckStyles(marker: string): void {
  if (typeof ngDevMode === 'undefined' || !ngDevMode) return;
  if (seen.has(marker) || !isPlatformBrowser(inject(PLATFORM_ID))) return;
  seen.add(marker);
  const entry = MARKER.exec(marker)?.[1];
  if (!entry) {
    svWarn(`svCheckStyles: "${marker}" is not a style marker; expected "[--sv-scan:<entry point>]".`);
    return;
  }
  const app = inject(ApplicationRef);
  const waiting = batches.get(app);
  if (waiting) {
    waiting.push({ marker, entry });
    return;
  }
  const batch: Pending[] = [{ marker, entry }];
  batches.set(app, batch);
  const doc = inject(DOCUMENT);
  app.onDestroy(() => {
    if (batches.get(app) !== batch) return;
    batches.delete(app);
    for (const unchecked of batch) seen.delete(unchecked.marker);
  });
  // The application's injector, not the component's: a component destroyed
  // before the first render must not cancel the check for the others.
  afterNextRender(() => whenLoaded(doc, () => flush(doc, app)), { injector: app.injector });
}

function whenLoaded(doc: Document, run: () => void): void {
  if (doc.readyState === 'complete' || !doc.defaultView) run();
  else doc.defaultView.addEventListener('load', run, { once: true });
}

function flush(doc: Document, app: ApplicationRef): void {
  const batch = batches.get(app);
  batches.delete(app);
  const view = doc.defaultView;
  if (!batch?.length || !view || !doc.body || !svStyleCheckEnabled()) return;
  if (view.getComputedStyle(doc.documentElement).getPropertyValue(KIT_SENTINEL).trim() !== '1') return;

  const probes = batch.map(({ marker }) => {
    const probe = doc.createElement('span');
    probe.className = marker;
    probe.hidden = true;
    doc.body.appendChild(probe);
    return probe;
  });
  const missing = batch.filter(({ entry }, i) => view.getComputedStyle(probes[i]).getPropertyValue('--sv-scan').trim() !== entry);
  for (const probe of probes) probe.remove();
  if (!missing.length) return;
  const entries = missing.map((p) => p.entry);
  const one = entries.length === 1;
  svWarn(
    `${one ? `${entries[0]} is` : `${entries.length} kit entry points are`} not scanned by Tailwind, so ` +
      `${one ? 'its' : 'their'} components render without their styles${one ? '' : `: ${entries.join(', ')}`}. ` +
      'Run `ng g @styloviz/core:sources` to rewrite the @source lines in your global stylesheet from the kit ' +
      'imports your app has now (add --check in CI). Writing the @source lines by hand? They must cover every ' +
      'kit package you use, @styloviz-pro ones included.',
  );
}

/** Test-only: forget which markers were checked and drop any pending check. */
export function svResetStyleCheck(): void {
  seen.clear();
  batches = new WeakMap();
}
