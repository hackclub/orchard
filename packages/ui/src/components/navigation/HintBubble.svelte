<script lang="ts">
  import { motionLevel, springTiming } from '../../motion/index';
  import type { Side } from '../../contracts';
  import { themeScope } from '../overlays/scope';
  import { tipClosed, tipOpened } from '../overlays/tips';
  import { place } from './float';

  let el: HTMLElement;
  let glide: Animation | undefined;

  export function open(anchor: Element, text: string, side: Side) {
    const live = el.matches(':popover-open') || Number(getComputedStyle(el).opacity) > 0.01;
    const own = live ? el.getBoundingClientRect() : null;
    const from = own ?? tipOpened(el).from;
    glide?.cancel();
    const home = themeScope(anchor) ?? document.body;
    if (el.parentElement !== home) {
      if (el.matches(':popover-open')) el.hidePopover();
      home.append(el);
    }
    el.textContent = text;
    if (!el.matches(':popover-open')) el.showPopover();
    place(el, anchor, { side });
    const at = anchor.getBoundingClientRect();
    const x = Math.min(el.offsetWidth, Math.max(0, at.left + at.width / 2 - el.offsetLeft));
    const y = Math.min(el.offsetHeight, Math.max(0, at.top + at.height / 2 - el.offsetTop));
    el.style.transformOrigin = `${x}px ${y}px`;
    if (!from || motionLevel() !== 'full') return;
    const dx = from.left + from.width / 2 - el.offsetLeft - el.offsetWidth / 2;
    const dy = from.top + from.height / 2 - el.offsetTop - el.offsetHeight / 2;
    glide = el.animate(
      { translate: [`${dx}px ${dy}px`, '0px 0px'] },
      springTiming('glide', { distance: Math.hypot(dx, dy) })
    );
  }

  export function close() {
    if (!el.matches(':popover-open')) return;
    tipClosed(el, el.getBoundingClientRect());
    el.hidePopover();
  }
</script>

<div bind:this={el} class="hint" popover="manual" role="tooltip"></div>

<style>
  .hint {
    position: fixed;
    inset: auto;
    width: max-content;
    max-width: min(20rem, calc(100vw - 1rem));
    margin: 0;
    padding: 0.3125rem var(--space-2);
    border: none;
    border-radius: var(--radius-control-sm);
    corner-shape: var(--corner-capsule);
    background: var(--neutral-10);
    color: var(--neutral-app);
    font-family: var(--font-sans);
    font-size: var(--text-caption);
    font-weight: var(--weight-medium);
    line-height: var(--lh-caption);
    text-align: start;
    overflow-wrap: anywhere;
    box-shadow: var(--shadow-floating);
    pointer-events: none;
    opacity: 0;
    scale: calc(1 - 0.1 * var(--motion-move));
    transition:
      opacity var(--fade-out) var(--curve-in),
      scale calc(var(--spring-snap-exit-duration) * var(--motion-move)) var(--spring-snap-exit),
      display var(--spring-snap-exit-duration) allow-discrete,
      overlay var(--spring-snap-exit-duration) allow-discrete;
  }
  .hint:popover-open {
    opacity: 1;
    scale: 1;
    transition:
      opacity var(--fade-in) var(--curve-out),
      scale calc(var(--spring-snap-duration) * var(--motion-move)) var(--spring-snap);
  }
  @starting-style {
    .hint:popover-open {
      opacity: 0;
      scale: calc(1 - 0.1 * var(--motion-move));
    }
  }
</style>
