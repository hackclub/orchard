import { tabbables } from './focus';
import { motionLevel } from './motion.svelte';

const OWN_KEYS =
  'input:not([type="checkbox"]), textarea, select, audio, video, [contenteditable=""], [contenteditable="true"]';
const PRESSABLE = 'a[href], button, summary, input, [role="button"]';
const LINE = 40;

function scrolls(el: Element) {
  return (
    el.scrollHeight > el.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(el).overflowY)
  );
}

function innerScroller(target: Element, body: Element) {
  if (!body.contains(target)) return false;
  for (let el: Element | null = target; el && el !== body; el = el.parentElement) {
    if (scrolls(el)) return true;
  }
  return false;
}

export function scrollStop(node: Element) {
  const el = node as HTMLElement;
  const update = () => {
    if (scrolls(el) && tabbables(el).length === 0) el.tabIndex = 0;
    else if (document.activeElement !== el) el.removeAttribute('tabindex');
  };
  const overflow = new IntersectionObserver(update, { root: el, threshold: 1 });
  const watch = () => {
    overflow.disconnect();
    for (const child of el.children) overflow.observe(child);
  };
  watch();
  const mutation = new MutationObserver((records) => {
    if (records.some(({ target }) => target === el)) watch();
    update();
  });
  mutation.observe(el, { childList: true, subtree: true });
  return () => {
    overflow.disconnect();
    mutation.disconnect();
  };
}

export function scrollKeys(event: KeyboardEvent, body: HTMLElement | null | undefined) {
  if (!body || event.defaultPrevented) return;
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  const target = event.target as Element;
  if (target.closest(OWN_KEYS) || innerScroller(target, body)) return;
  if (event.key === ' ' && target.closest(PRESSABLE)) return;
  const page = body.clientHeight * 0.875;
  const steps: Record<string, number> = {
    ArrowDown: LINE,
    ArrowUp: -LINE,
    PageDown: page,
    PageUp: -page,
    ' ': event.shiftKey ? -page : page,
    Home: -body.scrollHeight,
    End: body.scrollHeight
  };
  const top = steps[event.key];
  if (top === undefined) return;
  event.preventDefault();
  const jump = event.repeat || motionLevel() === 'reduced';
  body.scrollBy({ top, behavior: jump ? 'instant' : 'smooth' });
}
