import { TestBed } from '@angular/core/testing';
import { render, screen } from '@testing-library/angular';
import { provideSvLabels } from '@styloviz/core/i18n';
import { labelInNameViolations } from '@testing/label-in-name';
import { SvNotificationCenterComponent } from './notification-center.component';
import type { NotificationCenterVariant, NotificationItem } from './notification-center.types';

/**
 * m-15 — the bell's name says what the bell shows.
 *
 * With unread items the bell shows a count ("4", "99+"). A name of just "Open
 * notifications" drops it twice over: a screen-reader user never hears that
 * anything is unread, and someone using voice control who says "click 4"
 * matches nothing (WCAG 2.5.3 Label in Name).
 */
const note = (id: number, read = false): NotificationItem => ({
  id: String(id),
  type: 'comment',
  title: `Notification ${id}`,
  timestamp: new Date(2026, 2, 15, 9, 0).toISOString(),
  read,
});

async function setup(variant: NotificationCenterVariant, notifications: NotificationItem[], providers: unknown[] = []) {
  TestBed.resetTestingModule();
  return render(SvNotificationCenterComponent, { inputs: { variant, notifications }, providers: providers as never[] });
}

describe('SvNotificationCenterComponent — the bell is named by what it shows (m-15)', () => {
  it.each(['dropdown'] as const)('%s: names the unread count it shows', async (variant) => {
    const { container } = await setup(variant, [note(1), note(2), note(3), note(4), note(5, true)]);
    expect(screen.getByRole('button', { name: 'Open notifications, 4 unread' })).toBeTruthy();
    expect(labelInNameViolations(container)).toEqual([]);
  });

  it('names the capped badge as it is shown', async () => {
    await setup('dropdown', Array.from({ length: 120 }, (_, i) => note(i)));
    expect(screen.getByRole('button', { name: 'Open notifications, 99+ unread' })).toBeTruthy();
  });

  it('keeps the plain name when nothing is unread, and there is no badge', async () => {
    await setup('dropdown', [note(1, true)]);
    expect(screen.getByRole('button', { name: 'Open notifications' })).toBeTruthy();
  });

  it('says the count in the configured language', async () => {
    await setup('dropdown', [note(1), note(2)], [
      provideSvLabels({ notificationCenter: { openNotificationsUnread: 'Benachrichtigungen öffnen, {count} ungelesen' } }),
    ]);
    expect(screen.getByRole('button', { name: 'Benachrichtigungen öffnen, 2 ungelesen' })).toBeTruthy();
  });
});
