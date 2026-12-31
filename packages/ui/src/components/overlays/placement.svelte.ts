import type { Placement } from '../../contracts';
import { untrack } from 'svelte';
import type { Attachment } from 'svelte/attachments';
import { grownBox } from '../../motion/grow.svelte';

export class PlacementLock {
  locked = $state<Placement | null>(null);
  #base: () => Placement;
  #open: () => boolean;

  constructor(base: () => Placement, open: () => boolean) {
    this.#base = base;
    this.#open = open;
  }

  config = () => ({
    computePosition: { placement: this.locked ?? this.#base() },
    offset: { mainAxis: 8 },
    shift: { padding: 8 },
    flip: this.locked ? { mainAxis: false, crossAxis: false } : {}
  });

  attach: Attachment<HTMLElement> = (el) => {
    if (!this.#open()) {
      this.locked = null;
      return;
    }
    delete el.dataset.side;
    let done = false;
    const read = () => {
      const side = el.dataset.side;
      if (done || !side) return;
      done = true;
      const align = el.dataset.align;
      this.locked = (align && align !== 'center' ? `${side}-${align}` : side) as Placement;
    };
    const observer = new MutationObserver(read);
    observer.observe(el, { attributes: true, attributeFilter: ['data-side'] });
    return () => observer.disconnect();
  };
}

function fits(panel: HTMLElement) {
  if (panel.dataset.growEdge) return true;
  const box = grownBox(panel);
  return box.top >= 0 && box.top + box.height <= window.innerHeight;
}

export function focusInPlace(
  isOpen: () => boolean,
  target: (panel: HTMLElement) => HTMLElement
): Attachment<HTMLElement> {
  return (panel) => {
    let was = untrack(isOpen);
    $effect(() => {
      const open = isOpen();
      if (open === was) return;
      was = open;
      if (!open) return;
      const later = setTimeout(() => target(panel).focus({ preventScroll: fits(panel) }));
      return () => clearTimeout(later);
    });
  };
}
