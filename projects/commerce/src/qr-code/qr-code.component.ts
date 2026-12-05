import {
  Component,
  input,
  computed,
  ElementRef,
  viewChild,
  effect,
  AfterViewInit,
  ChangeDetectionStrategy,
} from '@angular/core';
import { encodeQR, svQrCapacityBytes, svQrPayloadBytes } from './qr-encoder.util';
import {
  SV_QR_MIN_QUIET_ZONE,
  svQrScannability,
  type SvQrWarning,
} from './qr-scannability';
import { svCheckStyles } from '@styloviz/core/dev';
import { injectSvLabels, SvLabelPipe, svFormatLabel } from '@styloviz/core/i18n';
import { SV_COMMERCE_LABELS } from '@styloviz/commerce/labels';

// ─── Types ────────────────────────────────────────────────────────────────────

export type QrErrorCorrection = 'L' | 'M' | 'Q' | 'H';

// ─── Component ───────────────────────────────────────────────────────────────

/**
 * SvQrCodeComponent — Generates a QR code from a string value.
 *
 * Features:
 * - Pure-canvas rendering, no external dependencies
 * - Supports L / M / Q / H error correction levels
 * - Optional center logo overlay
 * - Configurable foreground / background colors
 * - `download()` method exports PNG
 * - Accessible: role="img" with aria-label
 */
/**
 * Where the modules go on a canvas `size` CSS px wide at `devicePixelRatio`:
 * the module edge in WHOLE device pixels, and the offset that centres the
 * symbol in the leftover. Both are integers.
 *
 * ★★ `size / totalModules` IS ALMOST NEVER A WHOLE NUMBER — 200 px over 29
 *    modules is 6.9 px — so `fillRect` antialiased every module edge and
 *    neighbouring dark modules met along a pale seam. On a phone camera that
 *    grid of seams is noise in the very pattern being decoded. Snapping the
 *    module to whole device pixels (as `svSnapModuleWidth` does for 1-D bars)
 *    removes the seams; the cost is up to `totalModules - 1` device pixels of
 *    extra quiet margin, split evenly on both sides.
 */
export function svQrModuleLayout(
  size: number,
  totalModules: number,
  devicePixelRatio = 1,
): { readonly module: number; readonly offset: number } {
  const dpr = Number.isFinite(devicePixelRatio) && devicePixelRatio > 0 ? devicePixelRatio : 1;
  const canvasPx = Math.round(size * dpr);
  const module = Math.max(1, Math.floor(canvasPx / Math.max(1, totalModules)));
  const offset = Math.max(0, Math.floor((canvasPx - module * totalModules) / 2));
  return { module, offset };
}

@Component({
  selector: 'sv-qr-code',
  standalone: true,
  imports: [SvLabelPipe],
  templateUrl: './qr-code.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SvQrCodeComponent implements AfterViewInit {
  // ── Inputs ────────────────────────────────────────────────────────────────

  /** The text or URL to encode. */
  value = input<string>('');

  /** Canvas pixel size (width & height). @default 200 */
  size = input<number>(200);

  /** Error correction level. @default 'M' */
  errorCorrection = input<QrErrorCorrection>('M');

  /** Foreground (dark module) color. @default '#000000' */
  foreground = input<string>('#000000');

  /** Background (light module) color. Use 'transparent' for no background. @default '#ffffff' */
  background = input<string>('#ffffff');

  /** Optional center logo URL. */
  logo = input<string>('');

  /** Logo size in pixels. @default 40 */
  logoSize = input<number>(40);

  /**
   * Quiet zone around the code, in modules.
   *
   * ★★ ISO/IEC 18004 REQUIRES FOUR. The default was 2, which is not a smaller
   *    margin but a code a scanner may be unable to find the edges of against
   *    whatever surrounds it. Raised to the specified value; anything lower is
   *    still accepted and warned about, because a host may be placing the code
   *    on a known blank field.
   * @default 4
   */
  quietZone = input<number>(SV_QR_MIN_QUIET_ZONE);

  /**
   * Accessible label override for the rendered code. When empty, falls back to
   * `QR code for: <value>`. Provide a human label (e.g. "Scan to pay") when the
   * encoded value is a long or opaque string. @default ''
   */
  ariaLabel = input<string>('');

  /**
   * Show a payload meter beneath the code — a native `<meter>` of the encoded
   * bytes against the capacity of the chosen correction level, labelled with
   * `payloadLabel()` (e.g. "180 / 250 bytes"). @default false
   */
  showPayloadMeter = input<boolean>(false);

  // ── View refs ─────────────────────────────────────────────────────────────

  private readonly canvasRef = viewChild<ElementRef<HTMLCanvasElement>>('canvas');

  // ── Computed ──────────────────────────────────────────────────────────────

  /**
   * Everything that would stop this code scanning.
   *
   * ★★★ THE COMPONENT WILL HAPPILY RENDER SOMETHING UNSCANNABLE AND SAY NOTHING,
   *     which is the same class of failure as a chart clamping a negative into a
   *     plausible bar: valid-looking output that does not work. A human glancing
   *     at pale grey on white with a big logo sees a QR code; a scanner sees
   *     nothing.
   */
  readonly warnings = computed<readonly SvQrWarning[]>(() =>
    svQrScannability({
      foreground: this.foreground(),
      background: this.background(),
      quietZone: this.quietZone(),
      ecLevel: this.errorCorrection(),
      logoSize: this.logo() ? this.logoSize() : 0,
      size: this.size(),
      payloadBytes: svQrPayloadBytes(this.value()),
      capacityBytes: svQrCapacityBytes(this.errorCorrection()),
    }, this.labels),
  );

  /**
   * True when the payload cannot be encoded without being cut.
   *
   * ★★★ THIS IS THE ONE THAT REFUSES TO DRAW. The others lower the odds of a
   *     scan; this one guarantees the wrong data — the encoder slices the byte
   *     array to capacity, so an over-long payload yields a code that scans
   *     perfectly and returns a truncated URL, which is still a URL.
   */
  readonly overCapacity = computed(
    () => svQrPayloadBytes(this.value()) > svQrCapacityBytes(this.errorCorrection()),
  );

  /** How full the payload is, `0`–`1`, for a capacity meter. */
  readonly payloadFill = computed(() => {
    const cap = svQrCapacityBytes(this.errorCorrection());
    return cap > 0 ? Math.min(1, svQrPayloadBytes(this.value()) / cap) : 0;
  });

  /** Encoded payload size in bytes, for the meter's value. */
  readonly payloadBytes = computed(() => svQrPayloadBytes(this.value()));

  /** Capacity of the chosen correction level in bytes, for the meter's max. */
  readonly capacityBytes = computed(() => svQrCapacityBytes(this.errorCorrection()));

  protected readonly labels = injectSvLabels('commerce', SV_COMMERCE_LABELS);

  /** `"180 / 250 bytes"`, for the meter's label. */
  readonly payloadLabel = computed(
    () =>
      svFormatLabel(this.labels.payloadBytes, {
        bytes: String(svQrPayloadBytes(this.value())),
        capacity: String(svQrCapacityBytes(this.errorCorrection())),
      }),
  );

  /** Explicit override, else a description derived from the encoded value. */
  readonly resolvedAriaLabel = computed(() =>
    this.ariaLabel() ||
    (this.value()
      ? svFormatLabel(this.labels.qrCodeFor, { value: this.value() })
      : this.labels.qrCodeEmpty),
  );

  // ── Lifecycle ─────────────────────────────────────────────────────────────

  constructor() {
    svCheckStyles('[--sv-scan:@styloviz/commerce/qr-code]');
    // Re-render whenever any input changes
    effect(() => {
      // Read all relevant signals to subscribe
      const v  = this.value();
      const sz = this.size();
      const ec = this.errorCorrection();
      const fg = this.foreground();
      const bg = this.background();
      const lg = this.logo();
      const ls = this.logoSize();
      const qz = this.quietZone();

      void [v, sz, ec, fg, bg, lg, ls, qz]; // ensure reactivity
      this.render();
    });
  }

  ngAfterViewInit(): void {
    this.render();
  }

  // ── Public methods ────────────────────────────────────────────────────────

  /** Download the QR code as a PNG file. */
  download(filename = 'qr-code.png'): void {
    const canvas = this.canvasRef()?.nativeElement;
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = filename;
    link.href = canvas.toDataURL('image/png');
    link.click();
  }

  // ── Private ───────────────────────────────────────────────────────────────

  private render(): void {
    // ★ SSR: reached from a lifecycle hook (or a constructor `effect`), both of
    // which run during a prerender. Guarding at the top of the helper keeps the
    // hook readable and covers every other caller too.
    // There is no canvas rasteriser on a server; the QR redraws on hydration.
    if (typeof window === 'undefined') return;
    // ★ Nothing is drawn for a payload that would be truncated, so there is no
    //   canvas to draw on — and encoding it would produce the very matrix the
    //   component just refused to show.
    if (this.overCapacity()) return;
    const canvas = this.canvasRef()?.nativeElement;
    if (!canvas) return;

    const sz  = this.size();
    const dpr = window.devicePixelRatio || 1;
    // Assigning width/height also resets the context transform, so the scale
    // below has to come after it.
    canvas.width  = Math.round(sz * dpr);
    canvas.height = Math.round(sz * dpr);
    // Width only: the height follows through `aspect-square`, so the code
    // stays square when `max-w-full` makes it narrower than `size` (C-35).
    canvas.style.width  = `${sz}px`;
    canvas.style.height = '';

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    // ★ Drawn in DEVICE pixels, not CSS pixels: the modules are snapped to
    //   whole device pixels below, which a CSS-pixel scale would undo.
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Nothing to encode. Returning BEFORE the clear, which is what this used
    // to do, left the previous code on the canvas — so clearing a bound field
    // left a scannable code on screen for a value that no longer existed.
    if (!this.value()) return;

    const matrix = encodeQR(this.value(), this.errorCorrection());
    const qz     = this.quietZone();
    const totalModules = matrix.length + qz * 2;
    const { module, offset } = svQrModuleLayout(sz, totalModules, dpr);

    // Background
    if (this.background() !== 'transparent') {
      ctx.fillStyle = this.background();
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    // Modules — every edge on a whole device pixel, so no two neighbours share
    // an antialiased seam.
    ctx.fillStyle = this.foreground();
    for (let r = 0; r < matrix.length; r++) {
      for (let c = 0; c < matrix[r].length; c++) {
        if (matrix[r][c]) {
          const x = offset + (c + qz) * module;
          const y = offset + (r + qz) * module;
          ctx.fillRect(x, y, module, module);
        }
      }
    }

    // Optional logo
    const logoUrl = this.logo();
    if (logoUrl) {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        // In device pixels, like the modules.
        const ls  = this.logoSize() * dpr;
        const lx  = (sz * dpr - ls) / 2;
        const ly  = (sz * dpr - ls) / 2;
        const pad = 4 * dpr;
        // White background behind logo
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(lx - pad, ly - pad, ls + pad * 2, ls + pad * 2);
        ctx.drawImage(img, lx, ly, ls, ls);
      };
      img.src = logoUrl;
    }
  }
}
