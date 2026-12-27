<script lang="ts">
  import type { Side } from '../../contracts';
  import { place } from './float';

  let el: HTMLElement;

  export function open(anchor: Element, text: string, side: Side) {
    el.textContent = text;
    if (!el.matches(':popover-open')) el.showPopover();
    place(el, anchor, { side });
  }

  export function close() {
    if (el.matches(':popover-open')) el.hidePopover();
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
    padding: 0.3125rem 0.5rem;
    border: none;
    border-radius: calc(var(--radius-mark) * var(--corner-scale));
    corner-shape: var(--corner);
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
    transition:
      opacity var(--fade-out) var(--curve-in),
      display var(--fade-out) allow-discrete,
      overlay var(--fade-out) allow-discrete;
  }
  .hint:popover-open {
    opacity: 1;
    transition: opacity var(--fade-in) var(--curve-out);
  }
  @starting-style {
    .hint:popover-open {
      opacity: 0;
    }
  }
</style>
