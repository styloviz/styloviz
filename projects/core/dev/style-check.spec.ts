import { Component, PLATFORM_ID, type Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { svCheckStyles, svResetStyleCheck } from './style-check';
import { svSetDiagnostics, type SvDiagnosticLevel } from './warn-once';

/**
 * M-1 A5. jsdom carries custom properties from a <style> element into
 * getComputedStyle, so each test writes the rules Tailwind would have written:
 * the kit's `--sv-kit` sentinel, and the marker rule of every scanned file.
 */
const KIT = ':root { --sv-kit: 1; }';
const rule = (entry: string): string => `.\\[--sv-scan\\:${entry.replace(/[@/]/g, (c) => `\\${c}`)}\\] { --sv-scan: ${entry}; }`;

@Component({ selector: 'sv-probe-button', template: '' })
class ButtonLike {
  constructor() { svCheckStyles('[--sv-scan:@styloviz/button]'); }
}

@Component({ selector: 'sv-probe-checkbox', template: '' })
class CheckboxLike {
  constructor() { svCheckStyles('[--sv-scan:@styloviz/forms/checkbox]'); }
}

@Component({ selector: 'sv-probe-gantt', template: '' })
class GanttLike {
  constructor() { svCheckStyles('[--sv-scan:@styloviz-pro/gantt]'); }
}

@Component({ selector: 'sv-probe-broken', template: '' })
class BrokenMarker {
  constructor() { svCheckStyles('sv-scan-button'); }
}

@Component({
  selector: 'sv-probe-page',
  imports: [ButtonLike, CheckboxLike, GanttLike],
  template: '<sv-probe-button /><sv-probe-button /><sv-probe-checkbox /><sv-probe-gantt />',
})
class Page {}

let diagnostics: { level: SvDiagnosticLevel; message: string }[] = [];
let style: HTMLStyleElement | null = null;

function css(text: string): void {
  style = document.createElement('style');
  style.textContent = text;
  document.head.appendChild(style);
}

async function render(component: Type<unknown>): Promise<void> {
  const fixture = TestBed.createComponent(component);
  fixture.detectChanges();
  await fixture.whenStable();
}

beforeEach(() => {
  // The checked markers are per page, and spec files can share one.
  svResetStyleCheck();
  diagnostics = [];
  svSetDiagnostics({ handler: (level, message) => diagnostics.push({ level, message }) });
});

afterEach(() => {
  style?.remove();
  style = null;
  svSetDiagnostics({});
  svResetStyleCheck();
  TestBed.resetTestingModule();
});

describe('svCheckStyles', () => {
  it('names the entry point Tailwind did not scan, and the command that fixes it', async () => {
    css(`${KIT} ${rule('@styloviz/button')}`);
    await render(CheckboxLike);
    expect(diagnostics).toHaveLength(1);
    expect(diagnostics[0].level).toBe('warn');
    expect(diagnostics[0].message).toContain('[styloviz] @styloviz/forms/checkbox is not scanned by Tailwind');
    expect(diagnostics[0].message).toContain('ng g @styloviz/core:sources');
  });

  it('is quiet when the file was scanned', async () => {
    css(`${KIT} ${rule('@styloviz/button')}`);
    await render(ButtonLike);
    expect(diagnostics).toEqual([]);
  });

  it('reports a page in one warning, each entry once however many instances render', async () => {
    // A Pro buyer who added only the free @source line: the free file is scanned, Pro is not.
    css(`${KIT} ${rule('@styloviz/button')}`);
    await render(Page);
    expect(diagnostics).toHaveLength(1);
    expect(diagnostics[0].message).toContain('2 kit entry points are not scanned by Tailwind');
    expect(diagnostics[0].message).toContain('@styloviz/forms/checkbox, @styloviz-pro/gantt');
    expect(diagnostics[0].message).not.toContain('@styloviz/button');
    await render(Page);
    expect(diagnostics).toHaveLength(1);
  });

  it('stays quiet without the kit stylesheet — a unit test has no styles to check', async () => {
    await render(Page);
    expect(diagnostics).toEqual([]);
  });

  it('waits for the page to load before it reads a style', async () => {
    css(`${KIT} ${rule('@styloviz/button')}`);
    const readyState = vi.spyOn(document, 'readyState', 'get').mockReturnValue('loading');
    await render(CheckboxLike);
    expect(diagnostics).toEqual([]);
    readyState.mockRestore();
    window.dispatchEvent(new Event('load'));
    expect(diagnostics).toHaveLength(1);
  });

  it('can be turned off on its own, or with the rest of the kit\'s diagnostics', async () => {
    css(KIT);
    svSetDiagnostics({ styleCheck: false, handler: (level, message) => diagnostics.push({ level, message }) });
    await render(CheckboxLike);
    svResetStyleCheck();
    svSetDiagnostics({ silent: true, handler: (level, message) => diagnostics.push({ level, message }) });
    await render(CheckboxLike);
    expect(diagnostics).toEqual([]);
  });

  it('flags a marker that names no entry point', async () => {
    css(KIT);
    await render(BrokenMarker);
    expect(diagnostics).toHaveLength(1);
    expect(diagnostics[0].message).toContain('"sv-scan-button" is not a style marker');
  });

  it('does nothing on a server', async () => {
    css(KIT);
    TestBed.configureTestingModule({ providers: [{ provide: PLATFORM_ID, useValue: 'server' }] });
    await render(CheckboxLike);
    expect(diagnostics).toEqual([]);
    // Nothing was recorded either, so a browser render afterwards still checks.
    TestBed.resetTestingModule();
    await render(CheckboxLike);
    expect(diagnostics).toHaveLength(1);
  });

  /**
   * ★ REGRESSION. An application destroyed before its first render never runs
   * the render hook. One page-wide "scheduled" flag then stayed set, so no
   * later application was checked — which is how this file's first test
   * failed whenever an earlier spec file had left such an application behind.
   */
  it('still checks after an application was destroyed before it rendered', async () => {
    css(KIT);
    TestBed.createComponent(CheckboxLike);
    TestBed.resetTestingModule();
    expect(diagnostics).toEqual([]);

    await render(CheckboxLike);
    expect(diagnostics).toHaveLength(1);
    expect(diagnostics[0].message).toContain('@styloviz/forms/checkbox is not scanned by Tailwind');
  });

  it('does nothing in a production build', async () => {
    css(KIT);
    const g = globalThis as { ngDevMode?: unknown };
    const before = g.ngDevMode;
    g.ngDevMode = false;
    try {
      await render(CheckboxLike);
    } finally {
      g.ngDevMode = before;
    }
    expect(diagnostics).toEqual([]);
  });

  it('leaves no probe behind', async () => {
    css(KIT);
    await render(Page);
    expect(document.body.querySelector('[class^="[--sv-scan"]')).toBeNull();
  });
});
