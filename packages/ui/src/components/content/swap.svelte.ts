import { untrack } from 'svelte';
import { motionLevel } from '../../motion';
import { EASE, FADE, tempo } from '../../tokens/springs';
import { typing } from './typing';

const PACE = 1000;

export function swap(key: () => unknown) {
  return (el: HTMLElement) => {
    let last = untrack(key);
    let faded = -PACE;
    let pending: HTMLElement | undefined;
    let old: HTMLElement | undefined;
    let running: Animation[] = [];
    const stop = () => {
      for (const animation of running) animation.cancel();
      running = [];
      old?.remove();
      old = undefined;
    };
    $effect.pre(() => {
      pending = undefined;
      if (key() === last || typing() || motionLevel() === 'off') return;
      if (performance.now() - faded < PACE) return;
      pending = el.cloneNode(true) as HTMLElement;
    });
    $effect(() => {
      const next = key();
      if (next === last) return;
      last = next;
      const before = pending;
      pending = undefined;
      stop();
      if (!before) return;
      faded = performance.now();
      old = before;
      before.removeAttribute('id');
      before.setAttribute('aria-hidden', 'true');
      Object.assign(before.style, {
        position: 'absolute',
        left: `${el.offsetLeft}px`,
        top: `${el.offsetTop}px`,
        margin: '0',
        pointerEvents: 'none'
      });
      el.after(before);
      const leaving = before.animate(
        { opacity: [1, 0] },
        { duration: FADE.out * tempo(), easing: EASE.in, fill: 'forwards' }
      );
      const entering = el.animate(
        { opacity: [0, 1] },
        { duration: FADE.in * tempo(), easing: EASE.out }
      );
      running = [leaving, entering];
      leaving.onfinish = () => {
        before.remove();
        if (old === before) old = undefined;
      };
    });
    return stop;
  };
}
