import { motionLevel, springTiming } from '@orchardlabs/ui/motion';
import { EASE, FADE, STAGGER, tempo } from '@orchardlabs/ui/tokens/springs';

const SWITCHES = [
  '[role="tab"][aria-selected="false"]',
  '[role="radio"][aria-checked="false"]',
  '[role="switch"]',
  '[role="checkbox"]',
  'input[type="checkbox"]',
  'input[type="radio"]:not(:checked)',
  'summary',
  '[aria-expanded]',
  '[aria-pressed]'
].join(',');

const ACTS: Record<string, string | null> = {
  'activity/island-pill': null,
  'navigation/nav-item': 'button:not([aria-current])',
  'navigation/page-header': null,
  'overlays/command-palette': 'button',
  'overlays/dialog': 'button',
  'overlays/sheet': 'button',
  'overlays/toast': 'button',
  'pickers/command-menu': null,
  'shell/spotlight-search': null,
  'shell/swap': 'button'
};

function shown(el: HTMLElement) {
  return !el.closest('[inert]') && el.matches(':enabled, :not(button, input)');
}

export function act(stage: HTMLElement, path: string) {
  const own = ACTS[path.split('/').slice(-2).join('/')];
  if (own === null) return false;
  const target = [...stage.querySelectorAll<HTMLElement>(own ?? SWITCHES)].find(shown);
  target?.click();
  return !!target;
}

export function enter(stage: HTMLElement) {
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
      { duration: FADE.long * tempo(), delay, easing: EASE.out, fill: 'backwards' }
    );
    if (level === 'full')
      item.animate(
        { scale: ['0.94', '1'], translate: ['0 8px', '0 0'] },
        { ...springTiming('glide'), delay, fill: 'backwards' }
      );
  });
}
