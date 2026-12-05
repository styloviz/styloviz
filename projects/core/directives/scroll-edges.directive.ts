import { afterNextRender, DestroyRef, Directive, ElementRef, inject, signal } from '@angular/core';

/** A scroll offset this close to an edge counts as being at it — sub-pixel layouts never land on 0. */
const EDGE_TOLERANCE_PX = 1;

/**
 * ============================================================
 *  svScrollEdges — which sides of a horizontal scroller still hide content
 * ============================================================
 *  A fade at the edge of a wide table says "there is more this way". It is
 *  only true while there IS more that way, so it has to follow the scroll
 *  position — and it has to be drawn OUTSIDE the scroller. An absolutely
 *  positioned child of an `overflow-x-auto` box is laid out against the
 *  content, not the viewport: it scrolls away with the columns and comes to
 *  rest in the middle of the table as a dark band over the text (mobile
 *  review 2026-12-01, C-1).
 *
 *  This reports the two facts the fade needs, as signals:
 *
 *    start()  content is hidden before the inline-start edge
 *    end()    content is hidden past the inline-end edge
 *
 *  ★ LOGICAL, not left/right. In a right-to-left scroller `scrollLeft` runs
 *    from 0 down to a negative maximum, so the distance from the start edge
 *    is its absolute value in both directions.
 *  ★ One passive scroll listener, coalesced to one read per animation frame;
 *    a ResizeObserver on the scroller and its content, because a column
 *    added or a window narrowed changes the answer without a scroll event.
 *  ★ Both stay `false` on the server and until the first measurement: a
 *    table that fits draws no fade, not one frame of one.
 *
 *  Usage — the fades are siblings of the scroller, inside a `relative` frame:
 *
 *    <div class="relative">
 *      <div class="overflow-x-auto" svScrollEdges #edges="svScrollEdges">…</div>
 *      @if (edges.end()) { <div class="pointer-events-none absolute inset-y-0 end-0 w-10 …"></div> }
 *    </div>
 * ============================================================
 */
@Directive({
  selector: '[svScrollEdges]',
  standalone: true,
  exportAs: 'svScrollEdges',
})
export class SvScrollEdgesDirective {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly destroyRef = inject(DestroyRef);

  private readonly startHidden = signal(false);
  private readonly endHidden = signal(false);
  /** Content is hidden before the inline-start edge. */
  readonly start = this.startHidden.asReadonly();
  /** Content is hidden past the inline-end edge. */
  readonly end = this.endHidden.asReadonly();

  private frame = 0;
  private readonly schedule = (): void => {
    if (this.frame) return;
    this.frame = requestAnimationFrame(() => {
      this.frame = 0;
      this.measure();
    });
  };

  constructor() {
    // `afterNextRender`: there is nothing to measure in a server render.
    afterNextRender(() => this.arm());
  }

  /** Read the scroller now. Public for a host that changes its content and cannot wait a frame. */
  measure(): void {
    const el = this.host.nativeElement;
    const hidden = el.scrollWidth - el.clientWidth;
    const fromStart = Math.abs(el.scrollLeft);
    this.startHidden.set(fromStart > EDGE_TOLERANCE_PX);
    this.endHidden.set(hidden - fromStart > EDGE_TOLERANCE_PX);
  }

  private arm(): void {
    const el = this.host.nativeElement;
    el.addEventListener('scroll', this.schedule, { passive: true });

    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(this.schedule);
    observer?.observe(el);
    // The content's own box: a column added widens it without resizing the scroller.
    for (const child of Array.from(el.children)) observer?.observe(child);

    this.measure();
    this.destroyRef.onDestroy(() => {
      el.removeEventListener('scroll', this.schedule);
      observer?.disconnect();
      if (this.frame) cancelAnimationFrame(this.frame);
    });
  }
}
