import { tick } from 'svelte';
import { motionLevel, springTiming, stagger } from '@orchardlabs/ui/motion';
import { EASE, FADE, STAGGER, tempo } from '@orchardlabs/ui/tokens/springs';
import { ENTRANCE, STATIC } from './still';

const HOLD = 900;

const TOGGLES = [
  '[role="switch"]',
  '[role="checkbox"]',
  'input[type="checkbox"]',
  'button[aria-pressed]',
  'button[aria-expanded]',
  'summary'
].join(', ');

const CHOICES = [
  ['[role="tab"]:not([aria-disabled="true"], a)', 'aria-selected'],
  ['[role="radio"]:not(:disabled, [aria-disabled="true"])', 'aria-checked']
] as const;

const usable = (el: HTMLElement) =>
  el.checkVisibility({ visibilityProperty: true }) &&
  !el.closest('[inert], [aria-hidden="true"]') &&
  !el.matches(':disabled, [aria-disabled="true"]');

const afterClick = () => new Promise((done) => setTimeout(done));

function step(root: HTMLElement): (() => void)[] | null {
  for (const [selector, on] of CHOICES) {
    const all = [...root.querySelectorAll<HTMLElement>(selector)].filter(usable);
    const from = all.find((el) => el.getAttribute(on) === 'true');
    const to = all.find((el) => el !== from);
    if (from && to) return [() => to.click(), () => from.click()];
  }
  const radios = [...root.querySelectorAll<HTMLInputElement>('input[type="radio"]')].filter(usable);
  const chosen = radios.find((el) => el.checked);
  const other = radios.find((el) => el !== chosen);
  if (chosen && other) return [() => other.click(), () => chosen.click()];
  const toggle = [...root.querySelectorAll<HTMLElement>(TOGGLES)].find(usable);
  if (toggle) return [() => toggle.click(), () => toggle.click()];
  return null;
}

const TOUCHES = ['pointerdown', 'keydown', 'click'] as const;

let undo: (() => void) | undefined;
let release: (() => void) | undefined;

const states = (root: HTMLElement) =>
  [...root.querySelectorAll<HTMLElement>(`${TOGGLES}, [role="tab"], [role="radio"], input`)]
    .map((el) =>
      ['aria-expanded', 'aria-checked', 'aria-selected', 'aria-pressed']
        .map((name) => el.getAttribute(name))
        .concat(el instanceof HTMLInputElement ? String(el.checked) : '')
        .join()
    )
    .join(' ');

function hold(root: HTMLElement, back: () => void) {
  const shown = states(root);
  const timer = setTimeout(() => {
    release?.();
    if (states(root) === shown) undo?.();
    undo = undefined;
  }, HOLD);
  const taken = (event: Event) => {
    if (!event.isTrusted) return;
    release?.();
    undo = undefined;
  };
  for (const type of TOUCHES) root.addEventListener(type, taken, true);
  undo = back;
  release = () => {
    clearTimeout(timer);
    for (const type of TOUCHES) root.removeEventListener(type, taken, true);
    release = undefined;
  };
}

function enter(stage: HTMLElement) {
  const level = motionLevel();
  if (level === 'off') return;
  let group: Element = stage;
  while (group.childElementCount === 1 && group.firstElementChild instanceof HTMLElement)
    group = group.firstElementChild;
  const items = group.childElementCount ? [...group.children] : [group];
  items.forEach((item, i) => {
    const delay = Math.min(i, STAGGER.cap) * STAGGER.step * tempo();
    item.animate(
      { opacity: [0, 1] },
      { id: ENTRANCE, duration: FADE.long * tempo(), delay, easing: EASE.out, fill: 'backwards' }
    );
    if (level === 'full')
      item.animate(
        { scale: ['0.94', '1'], translate: ['0 8px', '0 0'] },
        { ...springTiming('glide'), id: ENTRANCE, delay, fill: 'backwards' }
      );
  });
}

const nameOf = (path: string) => path.split('/').slice(-2).join('/');

async function restart(root: HTMLElement, path: string, remount: () => Promise<void>) {
  await remount();
  if (STATIC.includes(nameOf(path))) return enter(root);
  const shown = root.firstElementChild;
  if (shown instanceof HTMLElement) stagger()(shown.childElementCount > 1 ? shown : root);
}

export async function replay(root: HTMLElement, path: string, remount: () => Promise<void>) {
  release?.();
  undo?.();
  undo = undefined;
  await tick();
  const steps = step(root);
  if (!steps) return restart(root, path, remount);
  const before = states(root);
  await afterClick();
  steps[0]();
  await tick();
  if (states(root) === before) return restart(root, path, remount);
  hold(root, steps[1]);
}
