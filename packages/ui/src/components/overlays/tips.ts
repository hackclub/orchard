export const TIP_DELAY = 500;
export const TIP_WARM = 300;

type Box = { left: number; top: number; width: number; height: number };

let shown: HTMLElement | null = null;
let lastBox: Box | null = null;
let lastClosed = Number.NEGATIVE_INFINITY;

export function tipDelay(delay: number, now: number, closedAt: number, open: boolean) {
  return open || now - closedAt <= TIP_WARM ? 0 : delay;
}

export function nextDelay(delay: number) {
  return tipDelay(delay, performance.now(), lastClosed, shown !== null);
}

export function tipOpened(el: HTMLElement) {
  const warm = nextDelay(1) === 0;
  const previous = shown && shown !== el ? shown : null;
  const live = previous?.getBoundingClientRect();
  const from = warm ? (live && live.width > 0 ? live : lastBox) : null;
  previous?.setAttribute('data-handoff', '');
  shown = el;
  el.removeAttribute('data-handoff');
  return { warm, from };
}

export function tipClosed(el: HTMLElement, box: Box | null) {
  if (box && box.width > 0) lastBox = box;
  lastClosed = performance.now();
  if (shown === el) shown = null;
}
