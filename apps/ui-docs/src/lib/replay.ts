import { motionLevel, springTiming } from '@orchardlabs/ui/motion';
import { EASE, FADE, STAGGER, tempo } from '@orchardlabs/ui/tokens/springs';
import { ENTRANCE, STATIC } from './still';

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

const ACTS: Record<string, string> = {
  'forms/button': 'button:last-of-type',
  'navigation/nav-item': 'button:not([aria-current])',
  'navigation/table': 'button',
  'overlays/command-palette': 'button',
  'overlays/dialog': 'button',
  'overlays/sheet': 'button',
  'overlays/toast': 'button',
  'settings/secret-input': 'button',
  'shell/project-spotlight': 'button:last-of-type',
  'shell/swap': 'button'
};

const nameOf = (path: string) => path.split('/').slice(-2).join('/');

function shown(el: HTMLElement) {
  return !el.closest('[inert]') && el.matches(':enabled, :not(button, input)');
}

export function act(stage: HTMLElement, path: string) {
  const own = ACTS[nameOf(path)];
  const target = [...stage.querySelectorAll<HTMLElement>(own ?? SWITCHES)].find(shown);
  target?.click();
  return !!target;
}

export function enter(stage: HTMLElement, path: string) {
  if (!STATIC.includes(nameOf(path))) return;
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
