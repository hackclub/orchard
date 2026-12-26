import { flushSync, mount } from 'svelte';
import type { Side } from '../../contracts';
import HintBubble from './HintBubble.svelte';

const DELAY = 450;
const FOLLOW_ON = 300;

type Text = string | null | undefined;

let bubble: {
  open: (anchor: Element, text: string, side: Side) => void;
  close: () => void;
} | null = null;
let anchor: Element | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
let frame = 0;
let closedAt = -Infinity;
let removals: MutationObserver | undefined;

const hide = () => hideHint();

function cancel() {
  clearTimeout(timer);
  cancelAnimationFrame(frame);
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') hide();
}

function open(target: Element, text: string, side: Side) {
  if (!target.isConnected) return;
  if (!bubble) {
    bubble = mount(HintBubble, { target: document.body });
    flushSync();
  }
  anchor = target;
  bubble.open(target, text, side);
  removals ??= new MutationObserver(() => {
    if (!anchor?.isConnected) hide();
  });
  removals.observe(document.body, { childList: true, subtree: true });
  window.addEventListener('scroll', hide, true);
  window.addEventListener('keydown', onKeydown, true);
}

export function showHint(target: Element, text: Text, side: Side = 'top', delay = DELAY) {
  cancel();
  if (!text) return hide();
  if (anchor === target) return;
  const recent = anchor !== null || performance.now() - closedAt < FOLLOW_ON;
  if (delay === 0) frame = requestAnimationFrame(() => open(target, text, side));
  else if (recent) open(target, text, side);
  else timer = setTimeout(() => open(target, text, side), delay);
}

export function hideHint(target?: Element) {
  cancel();
  if (!anchor || (target && anchor !== target)) return;
  anchor = null;
  closedAt = performance.now();
  bubble?.close();
  removals?.disconnect();
  window.removeEventListener('scroll', hide, true);
  window.removeEventListener('keydown', onKeydown, true);
}

export function isTruncated(node: HTMLElement) {
  return node.scrollWidth > node.clientWidth + 1;
}

export function hint(getText: (target: HTMLElement) => Text, side: Side = 'top') {
  return (target: HTMLElement) => {
    const onEnter = (event: PointerEvent) => {
      if (event.pointerType !== 'touch') showHint(target, getText(target), side);
    };
    const onFocus = () => {
      if (target.matches(':focus-visible')) showHint(target, getText(target), side, 0);
    };
    const onLeave = () => hideHint(target);
    const onPress = (event: KeyboardEvent) => {
      if (event.key === 'Enter' || event.key === ' ') onLeave();
    };
    target.addEventListener('pointerenter', onEnter);
    target.addEventListener('pointerleave', onLeave);
    target.addEventListener('pointerdown', onLeave);
    target.addEventListener('keydown', onPress);
    target.addEventListener('focus', onFocus);
    target.addEventListener('blur', onLeave);
    return () => {
      onLeave();
      target.removeEventListener('pointerenter', onEnter);
      target.removeEventListener('pointerleave', onLeave);
      target.removeEventListener('pointerdown', onLeave);
      target.removeEventListener('keydown', onPress);
      target.removeEventListener('focus', onFocus);
      target.removeEventListener('blur', onLeave);
    };
  };
}
