// The glyphs this template draws, registered once on its root route. When a
// page starts using an icon that is not listed here, import its export and add
// it to the list:
// `<name>Icon` from `@styloviz/icons/glyph/<name>`.
// An icon that is not registered draws nothing, with a warning in development.
import type { SvIconDef } from '@styloviz/icons/core';
import { arrowRightIcon } from '@styloviz/icons/glyph/arrow-right';
import { bellIcon } from '@styloviz/icons/glyph/bell';
import { checkIcon } from '@styloviz/icons/glyph/check';
import { chromeIcon } from '@styloviz/icons/glyph/chrome';
import { clockIcon } from '@styloviz/icons/glyph/clock';
import { creditCardIcon } from '@styloviz/icons/glyph/credit-card';
import { downloadIcon } from '@styloviz/icons/glyph/download';
import { externalLinkIcon } from '@styloviz/icons/glyph/external-link';
import { fileIcon } from '@styloviz/icons/glyph/file';
import { infoIcon } from '@styloviz/icons/glyph/info';
import { listIcon } from '@styloviz/icons/glyph/list';
import { lockIcon } from '@styloviz/icons/glyph/lock';
import { logOutIcon } from '@styloviz/icons/glyph/log-out';
import { mailIcon } from '@styloviz/icons/glyph/mail';
import { moonIcon } from '@styloviz/icons/glyph/moon';
import { phoneIcon } from '@styloviz/icons/glyph/phone';
import { plusIcon } from '@styloviz/icons/glyph/plus';
import { refreshCwIcon } from '@styloviz/icons/glyph/refresh-cw';
import { searchIcon } from '@styloviz/icons/glyph/search';
import { sendIcon } from '@styloviz/icons/glyph/send';
import { shieldCheckIcon } from '@styloviz/icons/glyph/shield-check';
import { starIcon } from '@styloviz/icons/glyph/star';
import { sunIcon } from '@styloviz/icons/glyph/sun';
import { tableIcon } from '@styloviz/icons/glyph/table';
import { uploadIcon } from '@styloviz/icons/glyph/upload';
import { userIcon } from '@styloviz/icons/glyph/user';
import { userPlusIcon } from '@styloviz/icons/glyph/user-plus';
import { usersIcon } from '@styloviz/icons/glyph/users';

/**
 * Every glyph this template names, provided on its root route so the template
 * draws its icons without registering the whole set.
 */
export const ACCOUNT_ICONS: readonly SvIconDef[] = [arrowRightIcon, bellIcon, checkIcon, chromeIcon, clockIcon, creditCardIcon, downloadIcon, externalLinkIcon, fileIcon, infoIcon, listIcon, lockIcon, logOutIcon, mailIcon, moonIcon, phoneIcon, plusIcon, refreshCwIcon, searchIcon, sendIcon, shieldCheckIcon, starIcon, sunIcon, tableIcon, uploadIcon, userIcon, userPlusIcon, usersIcon];
