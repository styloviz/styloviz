import {
  Component,
  ElementRef,
  afterEveryRender,
  input,
  output,
  computed,
  effect,
  inject,
  signal,
  ChangeDetectionStrategy,
} from '@angular/core';
import { NgClass } from '@angular/common';
import { SvIconComponent } from '@styloviz/icons/core';
import { svCheckStyles, svWarnOnce } from '@styloviz/core/dev';
import { SvLabelPipe, injectSvLabels } from '@styloviz/core/i18n';
import { SV_BADGE_LABELS } from './badge.labels';

import { registerBadgeIcons } from './badge.component.icons';
// ─── Types ───────────────────────────────────────────────────────────────────

/**
 * ★★ EVERY VARIANT FOLLOWS THE THEME. This note used to say `brand` was the one
 *    that did, because the rest were painted with literal palettes so a badge
 *    would look the same wherever it was dropped. That was the defect, not the
 *    feature: a themed template remaps its tokens and every token-driven
 *    component follows, so the badges stayed blue on a rose page and the only
 *    escape was asking the caller to pass `variant="brand"`.
 *
 * ★ `brand` survives as its own family rather than folding into `primary`,
 *   because a kit can legitimately have a highlight colour and a brand colour
 *   that differ — dropping it would also silently recolour every call site that
 *   passes it today.
 */
export type BadgeVariant =
  | 'primary'
  | 'secondary'
  | 'success'
  | 'warning'
  | 'danger'
  | 'info'
  | 'neutral'
  | 'brand';
export type BadgeSize    = 'sm' | 'md' | 'lg';
export type BadgeStyle   = 'filled' | 'soft' | 'outline';
export type BadgeShape   = 'rounded' | 'pill' | 'square';

/**
 * What `announceTone` says for each toned variant. Variants without a tone
 * (`primary`, `secondary`, `neutral`, `brand`) are decorative colour, not status.
 */
export const SV_BADGE_TONE_WORDS: Readonly<Partial<Record<BadgeVariant, string>>> = {
  success: 'success',
  warning: 'warning',
  danger: 'error',
  info: 'information',
};

// ─── Component ───────────────────────────────────────────────────────────────

/**
 * SvBadgeComponent — Compact, accessible label for statuses, counts, and tags.
 *
 * Install: npm install @styloviz/badge
 * Import:  import { SvBadgeComponent } from '@styloviz/badge';
 *
 * Features:
 * - 8 variants × 3 styles × 3 shapes × 3 sizes
 * - Optional status dot with pulse animation (stilled under prefers-reduced-motion)
 * - Optional spoken tone word (`announceTone`) so status is not colour-only
 * - Count mode (notification badge)
 * - Leading icon slot
 * - Dismiss button
 * - Full dark mode + OnPush
 */
@Component({
  selector: 'sv-badge',
  standalone: true,
  imports: [NgClass, SvIconComponent, SvLabelPipe],
  templateUrl: './badge.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SvBadgeComponent {
  /** The glyphs this template draws by name (FL-B4). */
  protected readonly svIcons = registerBadgeIcons();

  protected readonly labels = injectSvLabels('badge', SV_BADGE_LABELS);

  // ── Inputs ────────────────────────────────────────────────────────────────

  /** Semantic color/intent (primary, success, warning, danger…). @default 'primary' */
  variant      = input<BadgeVariant>('primary');
  /** Visual treatment: filled, soft or outline. @default 'soft' */
  badgeStyle   = input<BadgeStyle>('soft');
  /** Corner style: pill, rounded or square. @default 'pill' */
  shape        = input<BadgeShape>('pill');
  /** Badge size: sm, md or lg. @default 'md' */
  size         = input<BadgeSize>('md');
  /**
   * Badge text. Omit it in count mode, or to project your own text —
   * `<sv-badge>New</sv-badge>`. When both are given, the label is shown.
   */
  label        = input<string>('');
  /** Show status dot. @default false */
  dot          = input<boolean>(false);
  /** Animate dot with ping. @default false */
  pulseDot     = input<boolean>(false);
  /**
   * When > 0, renders count mode (overrides label).
   * @default 0
   */
  count        = input<number>(0);
  /** Cap for count display (shows "N+"). @default 99 */
  maxCount     = input<number>(99);
  /** Icon-library NAME for the leading icon — e.g. `'star'`. Was a raw `d`. */
  icon     = input<string>('');
  /** Show dismiss button. @default false */
  dismissible  = input<boolean>(false);
  /** Extra CSS classes merged on root. */
  customClass  = input<string>('');
  /**
   * aria-label override — replaces the visible text as the accessible name.
   * **Required for an icon-only or dot-only badge** (no `label`, no `count`):
   * the icon is decorative, so without this the badge says nothing at all to
   * a screen reader. Dev mode warns when it is missing.
   */
  ariaLabel    = input<string>('');
  /**
   * Announce the badge as a polite ARIA live region (`role="status"`).
   * Enable for dynamic notification counts/statuses that update in place so
   * assistive tech is notified of changes. Leave `false` for static labels
   * and tags to avoid noisy announcements. @default false
   */
  live         = input<boolean>(false);
  /**
   * Append the tone as a visually hidden word — "Paid, success",
   * "Overdue, error" — for the `success`, `warning`, `danger` and `info`
   * variants, so the status is not carried by colour alone (WCAG 1.4.1).
   * Other variants have no tone and add nothing. @default false
   */
  announceTone = input<boolean>(false);

  // ── Outputs ───────────────────────────────────────────────────────────────

  /** Emitted when the dismiss button is clicked. */
  dismissed = output<void>();

  // ── Computed ──────────────────────────────────────────────────────────────

  resolvedAriaLabel = computed(() => this.ariaLabel() || this.label());

  /** The spoken tone word, or `''` when `announceTone` is off or the variant has no tone. */
  readonly toneWord = computed<string>(() => {
    if (!this.announceTone()) return '';
    return SV_BADGE_TONE_WORDS[this.variant()] ?? '';
  });

  /** The host `aria-label`: the override, with the tone word appended when announced. */
  readonly hostAriaLabel = computed<string | null>(() => {
    const label = this.ariaLabel();
    if (!label) return null;
    const tone = this.toneWord();
    return tone ? `${label}, ${tone}` : label;
  });
  /**
   * Host ARIA role. A live badge is a polite status region; an aria-label
   * override exposes the badge as a single labelled image; otherwise the
   * visible text is the accessible name and no role is needed.
   */
  hostRole = computed<'status' | 'img' | null>(() => {
    if (this.live()) return 'status';
    if (this.ariaLabel()) return 'img';
    return null;
  });
  isCountMode       = computed(() => this.count() > 0);

  /**
   * True for a badge with nothing to say: an icon or a dot, and no `label`,
   * `count` or `ariaLabel`. Its glyph is `aria-hidden`, so it is silent.
   */
  readonly unnamed = computed(
    () =>
      !this.ariaLabel() && !this.label() && !this.isCountMode() && this.projected() === '' && (!!this.icon() || this.dot()),
  );

  /**
   * The text projected into the badge, once it has rendered — `null` before.
   *
   * ★ The docs said a badge could take projected text, and it had no slot for
   *   it, so `<sv-badge>New</sv-badge>` drew an empty pill — the same fault as
   *   `sv-button`'s (m-67). It has one now; its text names the remove button
   *   and silences the unnamed-badge warning, as a label does.
   */
  protected readonly projected = signal<string | null>(null);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  /** The name the remove button says: the label, the `ariaLabel`, or the projected text. */
  protected readonly removeName = computed(() => this.label() || this.ariaLabel() || this.projected() || '');

  constructor() {
    svCheckStyles('[--sv-scan:@styloviz/badge]');
    afterEveryRender(() => {
      const text = this.host.nativeElement.querySelector('[data-sv-badge-content]')?.textContent?.trim() ?? '';
      if (text !== this.projected()) this.projected.set(text);
    });
    // ★ DD-03-V1: an icon-only badge cannot be given a name the component does
    //   not know — "star" is a glyph, not a meaning ("Featured"? "Favourite"?).
    //   So it is not guessed; it is reported, once per glyph.
    effect(() => {
      if (!this.unnamed()) return;
      const glyph = this.icon() || 'dot';
      svWarnOnce(
        `sv-badge:unnamed:${glyph}`,
        `sv-badge: an icon-only badge ("${glyph}") has no accessible name, so a screen reader announces nothing. ` +
          `Set ariaLabel — e.g. <sv-badge icon="${glyph}" ariaLabel="Featured" />.`,
      );
    });
  }
  displayCount      = computed(() => {
    const n = this.count(), max = this.maxCount();
    return n > max ? `${max}+` : `${n}`;
  });

  rootClasses = computed(() => [
    'inline-flex items-center font-medium select-none transition-colors duration-150',
    this._sizeClasses(),
    this._shapeClasses(),
    this._colorClasses(),
    this.customClass(),
  ].filter(Boolean).join(' '));

  private _sizeClasses = computed<string>(() => {
    const cm = this.isCountMode();
    switch (this.size()) {
      case 'sm': return cm ? 'h-5 min-w-5 px-1 text-[10px] justify-center gap-1'  : 'px-2.5 py-1 text-[11px] gap-1';
      case 'lg': return cm ? 'h-7 min-w-7 px-2 text-sm justify-center gap-2'      : 'px-4 py-1.5 text-sm gap-2';
      default:   return cm ? 'h-6 min-w-6 px-1.5 text-xs justify-center gap-1.5'  : 'px-3 py-1 text-xs gap-1.5';
    }
  });

  private _shapeClasses = computed<string>(() => {
    switch (this.shape()) {
      case 'square':  return 'rounded-none';
      case 'rounded': return 'rounded-md';
      default:        return 'rounded-full';
    }
  });

  private _colorClasses = computed<string>(() => {
    const map: Record<BadgeVariant, Record<BadgeStyle, string>> = {
      primary: {
        filled:  'sv-tone-primary bg-tone-600 text-white dark:bg-tone-600',
        soft:    'sv-tone-primary bg-tone-50 text-tone-700 ring-1 ring-tone-100 dark:bg-tone-950/60 dark:text-tone-300 dark:ring-tone-900/50',
        outline: 'sv-tone-primary bg-transparent text-tone-700 ring-1 ring-inset ring-tone-400 dark:text-tone-400 dark:ring-tone-700',
      },
      secondary: {
        filled:  'bg-gray-700 text-white dark:bg-gray-500',
        soft:    'bg-gray-100 text-gray-700 ring-1 ring-gray-200 dark:bg-gray-800/70 dark:text-gray-300 dark:ring-gray-700/60',
        outline: 'bg-transparent text-gray-600 ring-1 ring-inset ring-gray-300 dark:text-gray-400 dark:ring-gray-600',
      },
      success: {
        filled:  'sv-tone-accent bg-tone-700 text-white',
        soft:    'sv-tone-accent bg-tone-50 text-tone-700 ring-1 ring-tone-100 dark:bg-tone-950/60 dark:text-tone-300 dark:ring-tone-900/50',
        outline: 'sv-tone-accent bg-transparent text-tone-700 ring-1 ring-inset ring-tone-400 dark:text-tone-400 dark:ring-tone-700',
      },
      warning: {
        filled:  'sv-tone-warning bg-tone-500 text-gray-900',
        soft:    'sv-tone-warning bg-tone-50 text-tone-700 ring-1 ring-tone-100 dark:bg-tone-950/60 dark:text-tone-300 dark:ring-tone-900/50',
        outline: 'sv-tone-warning bg-transparent text-tone-700 ring-1 ring-inset ring-tone-400 dark:text-tone-400 dark:ring-tone-700',
      },
      danger: {
        filled:  'sv-tone-danger bg-tone-600 text-white dark:bg-tone-600',
        soft:    'sv-tone-danger bg-tone-50 text-tone-700 ring-1 ring-tone-100 dark:bg-tone-950/60 dark:text-tone-300 dark:ring-tone-900/50',
        outline: 'sv-tone-danger bg-transparent text-tone-700 ring-1 ring-inset ring-tone-400 dark:text-tone-400 dark:ring-tone-700',
      },
      info: {
        filled:  'sv-tone-info bg-tone-700 text-white',
        soft:    'sv-tone-info bg-tone-50 text-tone-700 ring-1 ring-tone-100 dark:bg-tone-950/60 dark:text-tone-300 dark:ring-tone-900/50',
        outline: 'sv-tone-info bg-transparent text-tone-700 ring-1 ring-inset ring-tone-400 dark:text-tone-400 dark:ring-tone-700',
      },
      neutral: {
        filled:  'bg-gray-900 text-white dark:bg-gray-200 dark:text-gray-900',
        soft:    'bg-gray-100 text-gray-600 ring-1 ring-gray-200 dark:bg-gray-800/80 dark:text-gray-400 dark:ring-gray-700/60',
        outline: 'bg-transparent text-gray-600 ring-1 ring-inset ring-gray-300 dark:text-gray-400 dark:ring-gray-600',
      },
      brand: {
        filled:  'bg-brand-600 text-white',
        soft:    'bg-brand-50 text-brand-800 ring-1 ring-brand-100 dark:bg-brand-500/15 dark:text-brand-200 dark:ring-brand-500/25',
        outline: 'bg-transparent text-brand-700 ring-1 ring-inset ring-brand-400 dark:text-brand-300 dark:ring-brand-600',
      },
    };
    return map[this.variant()][this.badgeStyle()];
  });

  dotColorClass = computed<string>(() => {
    const map: Record<BadgeVariant, string> = {
      primary:   'sv-tone-primary bg-tone-500 dark:bg-tone-400',
      secondary: 'bg-gray-500 dark:bg-gray-400',
      success:   'sv-tone-accent bg-tone-500 dark:bg-tone-400',
      warning:   'sv-tone-warning bg-tone-500 dark:bg-tone-400',
      danger:    'sv-tone-danger bg-tone-500 dark:bg-tone-400',
      info:      'sv-tone-info bg-tone-500 dark:bg-tone-400',
      neutral:   'bg-gray-500 dark:bg-gray-400',
      brand:     'bg-brand-500 dark:bg-brand-400',
    };
    return map[this.variant()];
  });

  dismissColorClass = computed<string>(() => {
    if (this.badgeStyle() === 'filled') {
      // The glyph needs 3:1 on its own fill. White/80 clears the dark fills
      // (worst danger-600, 3.32:1); amber and neutral's dark-mode gray-200 are
      // light fills and take dark ink instead (white was 1.69:1 on amber).
      if (this.variant() === 'warning') return 'text-gray-900/70 hover:text-gray-900 hover:bg-black/10';
      if (this.variant() === 'neutral') {
        return 'text-white/80 hover:text-white hover:bg-white/20 dark:text-gray-900/70 dark:hover:text-gray-900 dark:hover:bg-black/10';
      }
      return 'text-white/80 hover:text-white hover:bg-white/20';
    }
    const map: Record<BadgeVariant, string> = {
      primary:   'sv-tone-primary text-tone-500 hover:text-tone-700 hover:bg-tone-100 dark:text-tone-400 dark:hover:text-tone-200 dark:hover:bg-tone-800/40',
      secondary: 'text-gray-500 hover:text-gray-600 hover:bg-gray-200 dark:text-gray-400 dark:hover:text-gray-200 dark:hover:bg-gray-700',
      success:   'sv-tone-accent text-tone-500 hover:text-tone-700 hover:bg-tone-100 dark:text-tone-400 dark:hover:text-tone-200 dark:hover:bg-tone-800/40',
      warning:   'sv-tone-warning text-tone-500 hover:text-tone-700 hover:bg-tone-100 dark:text-tone-400 dark:hover:text-tone-200 dark:hover:bg-tone-800/40',
      danger:    'sv-tone-danger text-tone-500 hover:text-tone-700 hover:bg-tone-100 dark:text-tone-400 dark:hover:text-tone-200 dark:hover:bg-tone-800/40',
      info:      'sv-tone-info text-tone-500 hover:text-tone-700 hover:bg-tone-100 dark:text-tone-400 dark:hover:text-tone-200 dark:hover:bg-tone-800/40',
      neutral:   'text-gray-500 hover:text-gray-700 hover:bg-gray-200 dark:text-gray-400 dark:hover:text-gray-200 dark:hover:bg-gray-700',
      brand:     'text-brand-500 hover:text-brand-700 hover:bg-brand-100 dark:text-brand-400 dark:hover:text-brand-200 dark:hover:bg-brand-800/40',
    };
    return map[this.variant()];
  });

  onDismiss(event: MouseEvent): void {
    event.stopPropagation();
    this.dismissed.emit();
  }
}
