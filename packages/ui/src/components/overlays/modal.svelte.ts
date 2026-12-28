import { untrack } from 'svelte';
import type { GrowEdge, GrowKind } from '../../motion/grow.svelte';
import { hasOpenFloat, openerOf, restoreFocus, trapTab } from './focus';
import { layerMotion, openedFrom } from './motion.svelte';
import { scrollKeys } from './scroll';

const CRAMPED = 96;

function fitScreen(el: HTMLElement) {
  const screen = window.visualViewport;
  if (!screen) return () => {};
  const fit = () => {
    const below = window.innerHeight - screen.offsetTop - screen.height;
    el.style.setProperty('--vv-height', `${screen.height}px`);
    el.style.setProperty('--vv-top', `${Math.max(0, screen.offsetTop)}px`);
    el.style.setProperty('--vv-bottom', `${Math.max(0, below)}px`);
  };
  fit();
  screen.addEventListener('resize', fit);
  screen.addEventListener('scroll', fit);
  return () => {
    screen.removeEventListener('resize', fit);
    screen.removeEventListener('scroll', fit);
  };
}

function reachButtons(el: HTMLElement) {
  const body = bodyOf(el);
  if (!body) return () => {};
  const parts = () => [...(body.parentElement?.children ?? [])] as HTMLElement[];
  let frame = 0;
  const measure = () => {
    const limit = parseFloat(getComputedStyle(el).maxHeight);
    if (!Number.isFinite(limit)) return;
    let fixed = 0;
    for (const part of parts()) if (part !== body) fixed += part.offsetHeight;
    el.toggleAttribute('data-cramped', limit - fixed < CRAMPED);
  };
  const check = () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(measure);
  };
  const sized = new ResizeObserver(check);
  sized.observe(el);
  for (const part of parts()) if (part !== body) sized.observe(part);
  window.addEventListener('resize', check);
  measure();
  return () => {
    cancelAnimationFrame(frame);
    sized.disconnect();
    window.removeEventListener('resize', check);
  };
}

const REPEAT_CLICK = 500;

function dropRepeatClicks() {
  const drop = (event: MouseEvent) => {
    if (event.detail < 2) return;
    event.preventDefault();
    event.stopPropagation();
  };
  window.addEventListener('click', drop, true);
  setTimeout(() => window.removeEventListener('click', drop, true), REPEAT_CLICK);
}

export function modalLayer(opts: {
  open: () => boolean;
  onClosed: () => void;
  land: (el: HTMLDialogElement) => void;
  kind?: GrowKind;
  edge?: () => GrowEdge | undefined;
  opener?: () => Element | null | undefined;
  origin?: () => Element | null | undefined;
}) {
  return (node: Element) => {
    const el = node as HTMLDialogElement;
    let opener: HTMLElement | null = null;
    let from: Element | null = null;

    const show = () => {
      opener = openerOf(document.activeElement) ?? openerOf(opts.opener?.() ?? null);
      from = opts.origin?.() ?? openedFrom();
      el.toggleAttribute('data-over', document.querySelector('dialog:modal') !== null);
      el.inert = false;
      el.removeAttribute('aria-hidden');
      if (!el.open) el.showModal();
      opts.land(el);
    };

    let shown = true;

    const stop = layerMotion({
      open: opts.open,
      kind: opts.kind ?? 'dialog',
      edge: opts.edge,
      trigger: () => from,
      onClosed: opts.onClosed
    })(el);

    untrack(show);
    const unfit = fitScreen(el);
    const unreach = reachButtons(el);

    $effect(() => {
      const open = opts.open();
      if (open === shown) return;
      shown = open;
      untrack(() => {
        if (open) {
          show();
          return;
        }
        el.inert = true;
        el.setAttribute('aria-hidden', 'true');
        if (el.open) el.close();
        dropRepeatClicks();
        restoreFocus(opener);
      });
    });

    return () => {
      stop();
      unfit();
      unreach();
      const last = opener;
      queueMicrotask(() => restoreFocus(last));
    };
  };
}

function bodyOf(root: HTMLElement) {
  const bodies = root.querySelectorAll<HTMLElement>('.ui-scroll-body');
  return [...bodies].find((el) => el.closest('[popover], dialog') === root);
}

export function modalKeys(event: KeyboardEvent, root: HTMLElement | null, escape: () => void) {
  if (!root || event.defaultPrevented || event.isComposing) return;
  if ((event.target as Element).closest('dialog') !== root) return;
  trapTab(event, root);
  if ((event.target as Element).closest('[popover], dialog') === root)
    scrollKeys(event, bodyOf(root));
  if (event.key !== 'Escape' || hasOpenFloat(root)) return;
  event.preventDefault();
  escape();
}
