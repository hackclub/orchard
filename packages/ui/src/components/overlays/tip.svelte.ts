import { mount } from 'svelte';
import type { Placement } from '../../contracts';
import TipBubble from './TipBubble.svelte';
import { nextDelay, TIP_DELAY } from './tips';

export type TipText = string | null | undefined | false;
export type TipOptions = {
  placement?: Placement;
  delay?: number;
  visible?: () => HTMLElement | null | undefined;
};

type Source = {
  el: HTMLElement;
  text: () => TipText;
  options: TipOptions;
};

const NAMED = 'a[href], button, input, select, textarea, [role="button"], [role="img"]';

let shownSource = $state.raw<Source | null>(null);
let shownText = $state('');
let hovered: Source[] = [];
let timer: ReturnType<typeof setTimeout> | undefined;
let mounted = false;

const plain = (value: string) => value.replace(/\s+/g, ' ').trim();

function isCutByParent(el: HTMLElement) {
  const { left, right } = el.getBoundingClientRect();
  for (let parent = el.parentElement; parent; parent = parent.parentElement) {
    const { overflowX } = getComputedStyle(parent);
    if (overflowX === 'auto' || overflowX === 'scroll') return false;
    if (overflowX === 'visible') continue;
    const box = parent.getBoundingClientRect();
    if (left < box.left - 1 || right > box.right + 1) return true;
  }
  return false;
}

const isClipped = (el: HTMLElement) =>
  [el, ...el.querySelectorAll('*')].some(
    (node) =>
      node.scrollWidth > node.clientWidth + 1 && getComputedStyle(node).overflowX !== 'visible'
  ) ||
  (el.scrollHeight > el.clientHeight + 1 && getComputedStyle(el).overflowY !== 'visible') ||
  isCutByParent(el);

function useful({ el, text, options }: Source) {
  const value = text();
  const seen = options.visible?.() ?? el;
  if (!value || !el.isConnected) return null;
  if (plain(value) === plain(seen.textContent ?? '') && !isClipped(seen)) return null;
  return value;
}

function show(source: Source) {
  const text = useful(source);
  if (!text) return hide();
  if (!mounted) {
    mounted = true;
    mount(TipBubble, {
      target: document.body,
      props: {
        shown: () =>
          shownSource && {
            anchor: shownSource.options.visible?.() ?? shownSource.el,
            text: shownText,
            placement: shownSource.options.placement ?? 'top'
          }
      }
    });
  }
  shownText = text;
  shownSource = source;
}

function hide() {
  clearTimeout(timer);
  shownSource = null;
}

function aim() {
  clearTimeout(timer);
  const source = hovered.findLast((one) => useful(one));
  if (!source) return hide();
  if (shownSource === source) return;
  timer = setTimeout(() => show(source), nextDelay(source.options.delay ?? TIP_DELAY));
}

function dismiss(event: KeyboardEvent) {
  if (event.key !== 'Escape') return;
  hovered = [];
  hide();
}

export function tip(text: TipText | ((el: HTMLElement) => TipText), options: TipOptions = {}) {
  return (el: HTMLElement) => {
    const read = () => (typeof text === 'function' ? text(el) : text);
    const source: Source = { el, text: read, options };

    const leave = () => {
      if (shownSource === source) hide();
      if (!hovered.includes(source)) return;
      hovered = hovered.filter((one) => one !== source);
      aim();
    };
    const enter = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return;
      hovered = [...hovered.filter((one) => one !== source && one.el.isConnected), source];
      aim();
    };
    const press = () => {
      hovered = [];
      hide();
    };
    const focus = () => {
      if (el.matches(':focus-visible')) show(source);
    };
    const blur = () => {
      if (shownSource === source) hide();
    };

    el.dataset.tip = '';
    el.addEventListener('pointerenter', enter);
    el.addEventListener('pointerleave', leave);
    el.addEventListener('pointercancel', leave);
    el.addEventListener('pointerdown', press);
    el.addEventListener('focus', focus);
    el.addEventListener('blur', blur);
    document.addEventListener('keydown', dismiss, true);

    $effect(() => {
      const value = read();
      if (!value) return;
      const name = el.getAttribute('aria-label');
      const own = plain(el.textContent ?? '');
      const said = plain(value);
      const attribute =
        el.matches(NAMED) && !name && !own && !el.hasAttribute('aria-labelledby')
          ? 'aria-label'
          : 'aria-description';
      if (said === own || said === name || el.hasAttribute(attribute)) return;
      el.setAttribute(attribute, said);
      return () => el.removeAttribute(attribute);
    });

    $effect(() => {
      if (shownSource !== source) return;
      const next = read();
      if (next) shownText = next;
      else hide();
    });

    return () => {
      el.removeEventListener('pointerenter', enter);
      el.removeEventListener('pointerleave', leave);
      el.removeEventListener('pointercancel', leave);
      el.removeEventListener('pointerdown', press);
      el.removeEventListener('focus', focus);
      el.removeEventListener('blur', blur);
      delete el.dataset.tip;
      leave();
    };
  };
}
