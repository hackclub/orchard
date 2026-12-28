import { mount } from 'svelte';
import type { Placement } from '../../contracts';
import TipBubble from './TipBubble.svelte';
import { nextDelay, TIP_DELAY } from './tips';

export type TipText = string | null | undefined | false;
export type TipOptions = { placement?: Placement; delay?: number };

type Source = {
  el: HTMLElement;
  text: () => TipText;
  options: TipOptions;
};

const NAMED = 'a[href], button, input, select, textarea, [role="button"], [role="img"]';

const shown = $state<{ source: Source | null; text: string }>({ source: null, text: '' });
let hovered: Source[] = [];
let timer: ReturnType<typeof setTimeout> | undefined;
let mounted = false;

const plain = (value: string) => value.replace(/\s+/g, ' ').trim();

const isClipped = (el: HTMLElement) =>
  [el, ...el.querySelectorAll('*')].some(
    (node) =>
      node.scrollWidth > node.clientWidth + 1 && getComputedStyle(node).overflowX !== 'visible'
  ) ||
  (el.scrollHeight > el.clientHeight + 1 && getComputedStyle(el).overflowY !== 'visible');

function useful({ el, text }: Source) {
  const value = text();
  if (!value || !el.isConnected) return null;
  if (plain(value) === plain(el.textContent ?? '') && !isClipped(el)) return null;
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
          shown.source && {
            anchor: shown.source.el,
            text: shown.text,
            placement: shown.source.options.placement ?? 'top'
          }
      }
    });
  }
  shown.text = text;
  shown.source = source;
}

function hide() {
  clearTimeout(timer);
  shown.source = null;
}

function aim() {
  clearTimeout(timer);
  const source = hovered.findLast((one) => useful(one));
  if (!source) return hide();
  if (shown.source === source) return;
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
      if (hovered.includes(source)) {
        hovered = hovered.filter((one) => one !== source);
        aim();
      }
      if (shown.source === source) hide();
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
      if (shown.source === source) hide();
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
      if (shown.source !== source) return;
      const next = read();
      if (next) shown.text = next;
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
