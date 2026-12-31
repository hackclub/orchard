import { NEIGHBOR } from '../tokens/springs';
import { layoutSize, localBox, type Box } from './geometry';

const FINE = '(hover: hover) and (pointer: fine)';

export type GroupMode = 'dim' | 'plate' | 'part';

export type GroupOptions = { media?: boolean; rows?: string };

const SKIP =
  '[data-group-plate], [aria-hidden="true"], [aria-disabled="true"], :disabled, hr, [role="separator"], [role="presentation"], [role="none"]';

const PICKED =
  '[aria-current]:not([aria-current="false"]), [aria-pressed="true"], :is([role="tab"], [role="row"], [role="treeitem"])[aria-selected="true"], [role="radio"][aria-checked="true"]';

function picked(item: HTMLElement, el: HTMLElement) {
  if (item.matches(PICKED)) return true;
  const parent = item.parentElement;
  if (parent && parent !== el && parent.matches(PICKED)) return true;
  return [...item.children].some((child) => child.matches(PICKED));
}

export function dims(siblings: number) {
  return siblings >= NEIGHBOR.min && siblings <= NEIGHBOR.max;
}

function plate(el: HTMLElement, options: GroupOptions) {
  const list = el.tagName === 'UL' || el.tagName === 'OL';
  const mark = document.createElement(list ? 'li' : 'span');
  mark.dataset.groupPlate = '';
  mark.setAttribute('aria-hidden', 'true');
  if (list) mark.setAttribute('role', 'presentation');
  el.prepend(mark);

  let row: HTMLElement | null = null;
  let target: Box | null = null;
  let hovered: HTMLElement | null = null;
  let focused: HTMLElement | null = null;
  let clicked: HTMLElement | null = null;

  const marks = () => !!el.querySelector('[data-indicator], [data-selection]');

  const place = (to: Box) => {
    target = to;
    mark.style.width = `${to.width}px`;
    mark.style.height = `${to.height}px`;
    mark.style.transform = `translate(${to.left.toFixed(2)}px, ${to.top.toFixed(2)}px)`;
  };

  const rowOf = (node: EventTarget | null) => {
    if (!(node instanceof Element) || !el.contains(node)) return null;
    let found: Element | null;
    if (options.rows) found = node.closest(options.rows);
    else {
      found = node;
      while (found && found.parentElement !== el) found = found.parentElement;
    }
    if (!(found instanceof HTMLElement) || found === el || !el.contains(found)) return null;
    return found.matches(SKIP) ? null : found;
  };

  const boxOf = (item: HTMLElement): Box => {
    const box = localBox(el.getBoundingClientRect(), item.getBoundingClientRect(), layoutSize(el), {
      x: el.clientLeft - el.scrollLeft,
      y: el.clientTop - el.scrollTop
    });
    const { translate } = getComputedStyle(item);
    if (translate === 'none') return box;
    const [x, y = 0] = translate.split(' ').map((part) => parseFloat(part) || 0);
    return { ...box, left: box.left - x, top: box.top - y };
  };

  const show = (item: HTMLElement) => {
    if (item === row && 'on' in mark.dataset) return;
    row = item;
    const style = getComputedStyle(item);
    mark.style.borderRadius = style.borderRadius;
    mark.style.setProperty('corner-shape', style.getPropertyValue('corner-shape'));
    place(boxOf(item));
    mark.dataset.on = '';
  };

  const settle = () => {
    const nav = marks();
    mark.toggleAttribute('data-quiet', nav);
    const next = hovered ?? focused;
    if (next?.isConnected && next !== clicked && !picked(next, el)) return show(next);
    row = null;
    delete mark.dataset.on;
  };

  const over = (event: PointerEvent) => {
    if (event.pointerType === 'touch' || !matchMedia(FINE).matches) return;
    hovered = rowOf(event.target);
    if (hovered !== clicked) clicked = null;
    settle();
  };
  const click = () => {
    if (!hovered || !marks()) return;
    clicked = hovered;
    settle();
  };
  const out = () => {
    hovered = null;
    clicked = null;
    settle();
  };
  const focusin = (event: FocusEvent) => {
    const item = rowOf(event.target);
    focused = item && (event.target as Element).matches(':focus-visible') ? item : null;
    settle();
  };
  const focusout = () => {
    focused = null;
    settle();
  };
  const replace = () => {
    if (row?.isConnected && 'on' in mark.dataset) place(boxOf(row));
  };
  const placed = new ResizeObserver(() => {
    if ('on' in mark.dataset) return replace();
    row = null;
    place({ left: 0, top: 0, width: 0, height: 0 });
  });
  placed.observe(el);
  const changed = new MutationObserver((records) => {
    if (records.every((record) => record.target === el && record.addedNodes[0] === mark)) return;
    if (hovered && !hovered.isConnected) hovered = null;
    if (focused && !focused.isConnected) focused = null;
    if (records.some((record) => record.type === 'attributes')) settle();
    if (row?.isConnected) {
      const to = boxOf(row);
      const still =
        target &&
        to.left === target.left &&
        to.top === target.top &&
        to.width === target.width &&
        to.height === target.height;
      return still ? undefined : replace();
    }
    if (!row) return;
    row = null;
    delete mark.dataset.on;
    settle();
  });
  changed.observe(el, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['aria-current', 'aria-selected', 'aria-checked', 'aria-pressed']
  });

  el.addEventListener('pointerover', over);
  el.addEventListener('pointerleave', out);
  el.addEventListener('click', click);
  el.addEventListener('focusin', focusin);
  el.addEventListener('focusout', focusout);
  return () => {
    el.removeEventListener('pointerover', over);
    el.removeEventListener('pointerleave', out);
    el.removeEventListener('click', click);
    el.removeEventListener('focusin', focusin);
    el.removeEventListener('focusout', focusout);
    placed.disconnect();
    changed.disconnect();
    mark.remove();
  };
}

export function group(mode: GroupMode, options: GroupOptions = {}) {
  return (el: HTMLElement) => {
    el.dataset.group = mode;
    if (options.media) el.dataset.groupMedia = '';
    const stop = mode === 'plate' ? plate(el, options) : undefined;
    return () => {
      stop?.();
      delete el.dataset.group;
      delete el.dataset.groupMedia;
    };
  };
}
