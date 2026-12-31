import { motionLevel } from '../../motion';
import { EASE, FADE, tempo } from '../../tokens/springs';
import { wearTheme } from '../overlays/scope';
import { keepPhase } from './shimmer';
import { typing } from './typing';

const BONE = '[data-bone]';

const since = new WeakMap<Element, number>();
let bones = 0;
let observer: MutationObserver | undefined;

const holds = (node: Node): node is HTMLElement =>
  node instanceof HTMLElement && (node.matches(BONE) || !!node.querySelector(BONE));

function windowOf(el: Element) {
  let box = { left: 0, top: 0, right: innerWidth, bottom: innerHeight };
  for (let up: Element | null = el; up && up !== document.body; up = up.parentElement) {
    if (!/auto|scroll|hidden|clip/.test(getComputedStyle(up).overflow)) continue;
    const rect = up.getBoundingClientRect();
    box = {
      left: Math.max(box.left, rect.left),
      top: Math.max(box.top, rect.top),
      right: Math.min(box.right, rect.right),
      bottom: Math.min(box.bottom, rect.bottom)
    };
  }
  return box;
}

function freeze(skeleton: HTMLElement) {
  const now = Number(document.timeline.currentTime);
  for (const bone of [skeleton, ...skeleton.querySelectorAll<HTMLElement>(BONE)])
    if (bone.matches(BONE))
      bone.style.setProperty('--bone-age', `${now - (since.get(bone) ?? now)}ms`);
}

function shell(from: Element, inner: Node[]) {
  const copy = from.cloneNode(false) as HTMLElement;
  copy.removeAttribute('id');
  copy.append(...inner);
  return copy;
}

function rowsOf(gone: HTMLElement[], body: Element) {
  const table = body.closest('table');
  const frame = table?.parentElement;
  if (!table || !frame) return;
  const copy = shell(table, [shell(body, gone)]);
  copy.style.gridTemplateColumns = getComputedStyle(table).gridTemplateColumns;
  return shell(frame, [copy]);
}

function spanOf(came: HTMLElement[]) {
  const rects = came.map((node) => node.getBoundingClientRect()).filter(({ width }) => width);
  if (!rects.length) return;
  const left = Math.min(...rects.map((rect) => rect.left));
  const top = Math.min(...rects.map((rect) => rect.top));
  return new DOMRect(
    left,
    top,
    Math.max(...rects.map((rect) => rect.right)) - left,
    Math.max(...rects.map((rect) => rect.bottom)) - top
  );
}

function leaveBehind(gone: HTMLElement[], came: HTMLElement[]) {
  const [content] = came;
  const rows = gone.every((node) => node.tagName === 'TR');
  if (!rows && (gone.length > 1 || /^(TR|TD|TBODY|LI)$/.test(gone[0].tagName))) return;
  const rect = spanOf(came);
  const skeleton = rows ? rowsOf(gone, content.parentElement!) : gone[0];
  if (!rect || !skeleton) return;
  const { left, top, right, bottom } = windowOf(content.parentElement ?? content);
  const layer = document.createElement('div');
  layer.setAttribute('aria-hidden', 'true');
  layer.dataset.handoff = '';
  layer.inert = true;
  Object.assign(layer.style, {
    position: 'fixed',
    left: `${rect.left}px`,
    top: `${rect.top}px`,
    width: `${rect.width}px`,
    height: `${rect.height}px`,
    clipPath: `inset(${top - rect.top}px ${rect.right - right}px ${rect.bottom - bottom}px ${left - rect.left}px)`,
    pointerEvents: 'none',
    containerType: rows ? 'inline-size' : ''
  });
  wearTheme(content, layer);
  freeze(skeleton);
  layer.append(skeleton);
  document.body.append(layer);
  keepPhase(layer);
  const done = () => layer.remove();
  layer
    .animate(
      { opacity: [1, 0] },
      { duration: FADE.out * tempo(), easing: EASE.in, fill: 'forwards' }
    )
    .finished.then(done, done);
}

function replaced(records: MutationRecord[]) {
  const places = new Map<Node, { gone: HTMLElement[]; came: HTMLElement[] }>();
  for (const { target, addedNodes, removedNodes } of records) {
    const place = places.get(target) ?? { gone: [], came: [] };
    places.set(target, place);
    place.gone.push(...[...removedNodes].filter(holds).filter((node) => !node.isConnected));
    for (const node of addedNodes)
      if (node instanceof HTMLElement && node.parentNode === target && !holds(node))
        place.came.push(node);
  }
  if (typing() || motionLevel() === 'off') return;
  for (const { gone, came } of places.values()) {
    if (!gone.length || !came.length) continue;
    leaveBehind(gone, came);
    for (const node of came)
      node.animate({ opacity: [0, 1] }, { duration: FADE.in * tempo(), easing: EASE.out });
  }
}

export function handoff(bone: HTMLElement) {
  bones += 1;
  bone.dataset.bone = '';
  const frame = requestAnimationFrame((now) => {
    const started = bone.getAnimations()[0]?.startTime;
    since.set(bone, typeof started === 'number' ? started : now);
  });
  if (!observer) {
    observer = new MutationObserver(replaced);
    observer.observe(document.body, { childList: true, subtree: true });
  }
  return () => {
    bones -= 1;
    cancelAnimationFrame(frame);
    setTimeout(() => {
      if (bones || !observer) return;
      observer.disconnect();
      observer = undefined;
    });
  };
}
