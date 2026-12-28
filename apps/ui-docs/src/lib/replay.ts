import { motionLevel, springTiming } from '@orchardlabs/ui/motion';
import { EASE, FADE, tempo } from '@orchardlabs/ui/tokens/springs';

const BEAT = 900;
const PRESS = 160;

const CHOICES =
  '[role="tab"]:not([aria-selected="true"]), [role="radio"]:not([aria-checked="true"]), input[type="radio"]:not(:checked)';
const CHOSEN =
  '[role="tab"][aria-selected="true"], [role="radio"][aria-checked="true"], input[type="radio"]:checked';
const TOGGLES = '[role="switch"], [role="checkbox"], input[type="checkbox"], [aria-pressed]';
const OPENERS = '[aria-haspopup], [aria-expanded]';
const PRESSED = 'button, a[href], [role="button"], [data-lift]';
const FIELDS = 'input, textarea';

export const beat = (ms = BEAT) => new Promise<void>((done) => setTimeout(done, ms));

export function play(steps: (() => void)[], every = BEAT) {
  let index = 0;
  let timer: ReturnType<typeof setTimeout>;
  const next = () => {
    steps[index++]();
    if (index < steps.length) timer = setTimeout(next, every);
  };
  next();
  return () => clearTimeout(timer);
}

const usable = (el: HTMLElement) =>
  !el.matches(':disabled, [aria-disabled="true"]') && el.getClientRects().length > 0;

function first(stage: HTMLElement, selector: string) {
  return [...stage.querySelectorAll<HTMLElement>(selector)].find(usable);
}

function press(el: HTMLElement) {
  const box = el.getBoundingClientRect();
  const init: PointerEventInit = {
    bubbles: true,
    pointerId: 1,
    pointerType: 'mouse',
    isPrimary: true,
    clientX: box.left + box.width / 2,
    clientY: box.top + box.height / 2
  };
  const fire = (type: string, buttons = 0) =>
    el.dispatchEvent(new PointerEvent(type, { ...init, buttons }));
  fire('pointerover');
  el.dispatchEvent(new PointerEvent('pointerenter', { ...init, bubbles: false }));
  fire('pointerdown', 1);
  return beat(PRESS).then(() => {
    fire('pointerup');
    fire('pointerout');
    el.dispatchEvent(new PointerEvent('pointerleave', { ...init, bubbles: false }));
  });
}

export function enter(stage: HTMLElement) {
  const level = motionLevel();
  if (level === 'off') return;
  for (const el of stage.children) {
    el.animate(
      level === 'full'
        ? { opacity: [0, 1], transform: ['scale(0.96)', 'none'] }
        : { opacity: [0, 1] },
      level === 'full' ? springTiming('pop') : { duration: FADE.in * tempo(), easing: EASE.out }
    );
  }
}

export async function replay(stage: HTMLElement) {
  const own = stage.querySelector('[data-replay-self]');
  if (own) {
    own.dispatchEvent(new CustomEvent('replay'));
    return;
  }
  const choice = first(stage, CHOICES);
  const chosen = first(stage, CHOSEN);
  if (choice && chosen) {
    choice.click();
    await beat();
    chosen.click();
    return;
  }
  const opener = first(stage, OPENERS);
  if (opener) {
    const before = opener.getAttribute('aria-expanded');
    const field = opener.matches(FIELDS);
    if (field) opener.focus({ preventScroll: true });
    else opener.click();
    await beat(PRESS);
    if (!opener.isConnected || opener.getAttribute('aria-expanded') !== before) {
      await beat(BEAT * 1.4);
      if (!opener.isConnected || opener.getAttribute('aria-expanded') === before) return;
      if (field) opener.blur();
      else opener.click();
      return;
    }
    if (field) opener.blur();
  }
  const toggle = first(stage, TOGGLES);
  if (toggle) {
    enter(stage);
    toggle.click();
    await beat();
    if (toggle.isConnected) toggle.click();
    return;
  }
  enter(stage);
  const target = first(stage, PRESSED) ?? first(stage, FIELDS);
  if (!target) return;
  await beat(320);
  if (target.isConnected) await press(target);
}
