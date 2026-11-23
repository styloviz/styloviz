// The glyphs this template draws, registered once on its root route. When a
// page starts using an icon that is not listed here, import its export and add
// it to the list:
// `<name>Icon` from `@styloviz/icons/glyph/<name>`.
// An icon that is not registered draws nothing, with a warning in development.
import type { SvIconDef } from '@styloviz/icons/core';
import { alertCircleIcon } from '@styloviz/icons/glyph/alert-circle';
import { alertTriangleIcon } from '@styloviz/icons/glyph/alert-triangle';
import { boltIcon } from '@styloviz/icons/glyph/bolt';
import { bookOpenIcon } from '@styloviz/icons/glyph/book-open';
import { checkIcon } from '@styloviz/icons/glyph/check';
import { checkCircleIcon } from '@styloviz/icons/glyph/check-circle';
import { clockIcon } from '@styloviz/icons/glyph/clock';
import { copyIcon } from '@styloviz/icons/glyph/copy';
import { databaseIcon } from '@styloviz/icons/glyph/database';
import { externalLinkIcon } from '@styloviz/icons/glyph/external-link';
import { gridIcon } from '@styloviz/icons/glyph/grid';
import { homeIcon } from '@styloviz/icons/glyph/home';
import { infoIcon } from '@styloviz/icons/glyph/info';
import { lockIcon } from '@styloviz/icons/glyph/lock';
import { logOutIcon } from '@styloviz/icons/glyph/log-out';
import { mailIcon } from '@styloviz/icons/glyph/mail';
import { moonIcon } from '@styloviz/icons/glyph/moon';
import { pauseIcon } from '@styloviz/icons/glyph/pause';
import { refreshCwIcon } from '@styloviz/icons/glyph/refresh-cw';
import { rocketIcon } from '@styloviz/icons/glyph/rocket';
import { searchIcon } from '@styloviz/icons/glyph/search';
import { settingsIcon } from '@styloviz/icons/glyph/settings';
import { sunIcon } from '@styloviz/icons/glyph/sun';
import { trashIcon } from '@styloviz/icons/glyph/trash';
import { xCircleIcon } from '@styloviz/icons/glyph/x-circle';

/**
 * Every glyph this template names, provided on its root route so the template
 * draws its icons without registering the whole set.
 */
export const ERRORS_ICONS: readonly SvIconDef[] = [alertCircleIcon, alertTriangleIcon, boltIcon, bookOpenIcon, checkIcon, checkCircleIcon, clockIcon, copyIcon, databaseIcon, externalLinkIcon, gridIcon, homeIcon, infoIcon, lockIcon, logOutIcon, mailIcon, moonIcon, pauseIcon, refreshCwIcon, rocketIcon, searchIcon, settingsIcon, sunIcon, trashIcon, xCircleIcon];
