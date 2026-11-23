// The glyphs this template draws, registered once on its root route. When a
// page starts using an icon that is not listed here, import its export and add
// it to the list:
// `<name>Icon` from `@styloviz/icons/glyph/<name>`.
// An icon that is not registered draws nothing, with a warning in development.
import type { SvIconDef } from '@styloviz/icons/core';
import { alertTriangleIcon } from '@styloviz/icons/glyph/alert-triangle';
import { arrowLeftIcon } from '@styloviz/icons/glyph/arrow-left';
import { arrowRightIcon } from '@styloviz/icons/glyph/arrow-right';
import { checkIcon } from '@styloviz/icons/glyph/check';
import { checkCircleIcon } from '@styloviz/icons/glyph/check-circle';
import { clockIcon } from '@styloviz/icons/glyph/clock';
import { externalLinkIcon } from '@styloviz/icons/glyph/external-link';
import { githubIcon } from '@styloviz/icons/glyph/github';
import { googleIcon } from '@styloviz/icons/glyph/google';
import { inboxIcon } from '@styloviz/icons/glyph/inbox';
import { infoIcon } from '@styloviz/icons/glyph/info';
import { landmarkIcon } from '@styloviz/icons/glyph/landmark';
import { linkIcon } from '@styloviz/icons/glyph/link';
import { lockIcon } from '@styloviz/icons/glyph/lock';
import { mailIcon } from '@styloviz/icons/glyph/mail';
import { minusIcon } from '@styloviz/icons/glyph/minus';
import { moonIcon } from '@styloviz/icons/glyph/moon';
import { refreshCwIcon } from '@styloviz/icons/glyph/refresh-cw';
import { shieldCheckIcon } from '@styloviz/icons/glyph/shield-check';
import { sunIcon } from '@styloviz/icons/glyph/sun';
import { userIcon } from '@styloviz/icons/glyph/user';

/**
 * Every glyph this template names, provided on its root route so the template
 * draws its icons without registering the whole set.
 */
export const AUTH_ICONS: readonly SvIconDef[] = [alertTriangleIcon, arrowLeftIcon, arrowRightIcon, checkIcon, checkCircleIcon, clockIcon, externalLinkIcon, githubIcon, googleIcon, inboxIcon, infoIcon, landmarkIcon, linkIcon, lockIcon, mailIcon, minusIcon, moonIcon, refreshCwIcon, shieldCheckIcon, sunIcon, userIcon];
