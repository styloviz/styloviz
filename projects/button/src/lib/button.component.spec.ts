import { TestBed } from '@angular/core/testing';
import { Component } from '@angular/core';
import { render, screen } from '@testing-library/angular';
import { labelInNameViolations } from '@testing/label-in-name';
import userEvent from '@testing-library/user-event';
import { provideSvIcons } from '@styloviz/icons/core';
import { SvButtonComponent } from './button.component';

describe('SvButtonComponent', () => {
  it('renders a native button with the projected label', async () => {
    await render(SvButtonComponent, { inputs: { label: 'Save' } });
    expect(screen.getByRole('button', { name: 'Save' })).toBeTruthy();
  });

  it('emits (clicked) on activation', async () => {
    const spy = vi.fn();
    const { fixture } = await render(SvButtonComponent, { inputs: { label: 'Go' } });
    fixture.componentInstance.clicked.subscribe(spy);

    await userEvent.click(screen.getByRole('button', { name: 'Go' }));
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('does not emit (clicked) while disabled', async () => {
    const spy = vi.fn();
    const { fixture } = await render(SvButtonComponent, {
      inputs: { label: 'Go', disabled: true },
    });
    fixture.componentInstance.clicked.subscribe(spy);

    await userEvent.click(screen.getByRole('button', { name: 'Go' }));
    expect(spy).not.toHaveBeenCalled();
  });

  it('treats loading as disabled and blocks activation', async () => {
    const spy = vi.fn();
    const { fixture } = await render(SvButtonComponent, {
      inputs: { label: 'Save', loading: true },
    });
    fixture.componentInstance.clicked.subscribe(spy);

    expect(fixture.componentInstance.isDisabled()).toBe(true);
    expect(spy).not.toHaveBeenCalled();
  });

  it('renders an <a> anchor in link mode with a safe rel for _blank', async () => {
    const { fixture } = await render(SvButtonComponent, {
      inputs: { label: 'Docs', href: 'https://example.com', target: '_blank' },
    });
    const link = screen.getByRole('link', { name: 'Docs' });
    expect(link.tagName).toBe('A');
    expect(fixture.componentInstance.computedRel()).toContain('noopener');
    expect(fixture.componentInstance.computedRel()).toContain('noreferrer');
  });

  it('exposes an accessible name for icon-only buttons via ariaLabel', async () => {
    await render(SvButtonComponent, {
      inputs: { iconPosition: 'only', ariaLabel: 'Delete', icon: 'close' },
    });
    expect(screen.getByRole('button', { name: 'Delete' })).toBeTruthy();
  });

  it('caps the counter text at counterMax', async () => {
    const { fixture } = await render(SvButtonComponent, {
      inputs: { label: 'Inbox', counter: 250, counterMax: 99 },
    });
    expect(fixture.componentInstance.counterText()).toBe('99+');
    expect(fixture.componentInstance.hasCounter()).toBe(true);
    // The name says the number the badge shows, not the one behind it (m-76).
    expect(fixture.componentInstance.accessibleLabel()).toBe('Inbox, 99+');
  });

  it('keeps the label and the badge two words, as axe reads them (m-76)', async () => {
    const { container } = await render(SvButtonComponent, {
      inputs: { label: 'Messages', counter: 12, counterLabel: 'new messages' },
    });
    expect(labelInNameViolations(container as HTMLElement)).toEqual([]);
    TestBed.resetTestingModule();
    const { container: capped } = await render(SvButtonComponent, {
      inputs: { iconPosition: 'only', icon: 'bell', ariaLabel: 'Updates', counter: 120, counterMax: 9, counterLabel: 'updates' },
    });
    expect(labelInNameViolations(capped as HTMLElement)).toEqual([]);
  });

  it('folds the counter into the accessible name', async () => {
    const { fixture } = await render(SvButtonComponent, {
      inputs: { label: 'Inbox', counter: 5, counterLabel: 'unread' },
    });
    expect(fixture.componentInstance.accessibleLabel()).toBe('Inbox, 5 unread');
  });

  it('publishes aria-pressed only when it is actually a toggle', async () => {
    /**
     * ★★ A BUTTON THAT STAYS ON IS A TOGGLE AND HAS TO SAY SO. Filter chips,
     *    "pin", "mute", "bold" — the variant changes to show the state, and to
     *    a screen reader that change is invisible: the name is identical in
     *    both states, so the control reads as an ordinary button that does
     *    nothing.
     *
     * ★ And `aria-pressed="false"` on an ORDINARY button is its own bug — it
     *   tells the reader there is a state to toggle when there is not. Which is
     *   why the default omits the attribute rather than defaulting to false.
     */
    const { fixture, rerender } = await render(SvButtonComponent, {
      inputs: { label: 'Save' },
    });
    const button = () => (fixture.nativeElement as HTMLElement).querySelector('button');
    expect(button()?.hasAttribute('aria-pressed')).toBe(false);

    await rerender({ inputs: { label: 'Filter', pressed: true } });
    expect(button()?.getAttribute('aria-pressed')).toBe('true');

    await rerender({ inputs: { label: 'Filter', pressed: false } });
    expect(button()?.getAttribute('aria-pressed')).toBe('false');
  });
});

/*
 * A Pro app writes `<sv-button icon="folder-plus" />`. The button is a free
 * component and draws `icon` with the free `<sv-icon>`, which once read the
 * free set only: the glyph was registered and the button still drew none. Five
 * Pro templates shipped about twenty such buttons.
 */
describe('SvButtonComponent — a Pro glyph as the icon', () => {
  // What `folderPlusProIcon` from `@styloviz-pro/icons` is, without importing a Pro package here.
  const folderPlusPro = { name: 'folder-plus', nodes: [{ tag: 'circle' as const, cx: 12, cy: 12, r: 4 }], pro: true };
  const glyphs = (root: Element) => [...root.querySelectorAll('button svg circle, button svg path, button svg line')];

  it('draws a Pro glyph the app registered, as the leading icon', async () => {
    const { container } = await render(SvButtonComponent, {
      inputs: { label: 'New folder', icon: 'folder-plus' },
      providers: [provideSvIcons([folderPlusPro])],
    });
    expect(glyphs(container).map((n) => n.tagName.toLowerCase())).toEqual(['circle']);
    expect(screen.getByRole('button', { name: 'New folder' })).toBeTruthy();
  });

  it('draws it as the trailing icon too', async () => {
    const { container } = await render(SvButtonComponent, {
      inputs: { label: 'Move', trailingIcon: 'folder-plus' },
      providers: [provideSvIcons([folderPlusPro])],
    });
    expect(glyphs(container).map((n) => n.tagName.toLowerCase())).toEqual(['circle']);
  });

  it('draws no icon while the glyph is not registered', async () => {
    const { container } = await render(SvButtonComponent, { inputs: { label: 'New folder', icon: 'folder-plus' } });
    expect(container.querySelector('button svg')).toBeNull();
  });
});

/**
 * Live-user test m-67: the API said "omit `label` when projecting custom
 * content", but the button had no content slot, so `<sv-button>Save</sv-button>`
 * rendered an empty button with no name (VoiceOver: "button").
 */
describe('SvButtonComponent — projected content (m-67)', () => {
  @Component({
    standalone: true,
    imports: [SvButtonComponent],
    template: `
      <sv-button data-t="text">Save changes</sv-button>
      <sv-button data-t="both" label="Save">Ignored</sv-button>
      <sv-button data-t="counter" [counter]="3" counterLabel="unread">Inbox</sv-button>
      <sv-button data-t="link" href="/docs">Read the docs</sv-button>
      <sv-button data-t="busy" [loading]="true" loadingLabel="Saving…">Save</sv-button>
      <sv-button data-t="icon" icon="plus" label="Add" />
    `,
  })
  class ProjectingHost {}

  const button = (el: HTMLElement, t: string) => el.querySelector(`[data-t="${t}"] button, [data-t="${t}"] a`) as HTMLElement;

  it('shows projected text and is named by it, with no aria-label to replace it', async () => {
    const { fixture } = await render(ProjectingHost);
    const el = fixture.nativeElement as HTMLElement;
    for (const [t, text] of [['text', 'Save changes'], ['link', 'Read the docs']] as const) {
      const b = button(el, t);
      expect(b.textContent?.trim()).toBe(text);
      expect(b.hasAttribute('aria-label')).toBe(false);
    }
  });

  it('shows the label, not the content, when both are given', async () => {
    const { fixture } = await render(ProjectingHost);
    const b = button(fixture.nativeElement as HTMLElement, 'both');
    expect(b.textContent?.trim()).toBe('Save');
    expect(b.getAttribute('aria-label')).toBe('Save');
  });

  it('says the counter after the content instead of naming the button with the count alone', async () => {
    const { fixture } = await render(ProjectingHost);
    const b = button(fixture.nativeElement as HTMLElement, 'counter');
    expect(b.hasAttribute('aria-label')).toBe(false);
    expect(b.querySelector('.sr-only')?.textContent).toBe(', 3 unread');
    // The visible "3" badge is aria-hidden; the name is "Inbox, 3 unread".
    expect(b.querySelector('[data-sv-button-content]')?.textContent?.trim()).toBe('Inbox');
  });

  it('swaps the content for loadingLabel while busy, as it swaps a label', async () => {
    const { fixture } = await render(ProjectingHost);
    const b = button(fixture.nativeElement as HTMLElement, 'busy');
    expect(b.getAttribute('aria-label')).toBe('Saving…');
    expect(b.querySelector('[data-sv-button-content]')).toBeNull();
  });

  it('adds no empty slot beside an icon when a label is set', async () => {
    const { fixture } = await render(ProjectingHost);
    expect(button(fixture.nativeElement as HTMLElement, 'icon').querySelector('[data-sv-button-content]')).toBeNull();
  });
});
