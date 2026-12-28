import { untrack } from 'svelte';
import type { TransitionConfig } from 'svelte/transition';
import { motionLevel, springTiming, type MotionLevel } from '../motion';
import { renewed } from './renewed';
import { EASE, MORPH_BLUR, REDUCED, tempo } from '../tokens/springs';

export type MorphOptions = {
  size?: boolean;
  blur?: boolean;
  pace?: number;
  quiet?: () => boolean;
};

type Look = { opacity: number; blur: number };

type Shown = { copy: HTMLElement; width: number; html: string };

const PACE = 240;
const REMEMBERED = 60;
const TIME = 200;

export function morphTime(level: MotionLevel) {
  if (level === 'off') return 0;
  return level === 'reduced' ? REDUCED.spring : TIME * tempo();
}

export function morphLook(t: number, level: MotionLevel, blur = true): Look {
  const at = Math.min(1, Math.max(0, t));
  return { opacity: at, blur: level === 'full' && blur ? (1 - at) * MORPH_BLUR : 0 };
}

function lookOf(node: Element): Look {
  const { opacity, filter } = getComputedStyle(node);
  return { opacity: Number(opacity), blur: Number(/blur\(([\d.]+)px\)/.exec(filter)?.[1] ?? 0) };
}

const filterOf = (blur: number) => (blur ? `blur(${blur.toFixed(2)}px)` : 'none');

export function morphing(
  node: Element,
  params: { blur?: boolean } = {},
  options: { direction?: 'in' | 'out' | 'both' } = {}
): TransitionConfig {
  return renewed(() => {
    const level = motionLevel();
    const leaving = options.direction === 'out';
    const back = 'leaving' in (node as HTMLElement).dataset;
    const away = { opacity: 0, blur: level === 'full' && params.blur !== false ? MORPH_BLUR : 0 };
    const here = leaving ? lookOf(node) : { opacity: 1, blur: 0 };
    const start = leaving || !back ? away : lookOf(node);
    (node as HTMLElement).toggleAttribute('data-leaving', leaving);
    node.ariaHidden = leaving ? 'true' : null;
    return {
      duration: morphTime(level),
      css: (t) => {
        const opacity = start.opacity + (here.opacity - start.opacity) * t;
        const blur = start.blur + (here.blur - start.blur) * t;
        return `opacity: ${opacity.toFixed(4)}${blur > 0.01 ? `; filter: ${filterOf(blur)}` : ''}`;
      }
    };
  });
}

function frames(from: Look, to: Look, level: MotionLevel): PropertyIndexedKeyframes {
  if (level !== 'full') return { opacity: [from.opacity, to.opacity] };
  return {
    opacity: [from.opacity, to.opacity],
    filter: [`blur(${from.blur}px)`, `blur(${to.blur}px)`]
  };
}

function still(el: HTMLElement) {
  const copy = el.cloneNode(true) as HTMLElement;
  const fields = 'input:not([type="file"]), textarea, select';
  const typed = copy.querySelectorAll<HTMLInputElement>(fields);
  el.querySelectorAll<HTMLInputElement>(fields).forEach((field, i) => {
    typed[i].value = field.value;
  });
  for (const node of [copy, ...copy.querySelectorAll('*')]) {
    node.removeAttribute('id');
    node.removeAttribute('name');
    node.removeAttribute('data-shared');
    node.removeAttribute('data-testid');
  }
  return copy;
}

const within = (el: Element) => el.getElementsByTagName('*').length;

export function morph(key: () => unknown, options: MorphOptions = {}) {
  return (el: HTMLElement) => {
    let last = untrack(key);
    let changed = -Infinity;
    let before: (Shown & { look: Look }) | undefined;
    let known: Shown | undefined;
    let old: HTMLElement | undefined;
    let running: Animation[] = [];
    let widening: Animation | undefined;

    const clear = () => {
      for (const animation of running) animation.cancel();
      running = [];
      old?.remove();
      old = undefined;
    };
    const widen = (from: number, level: MotionLevel) => {
      widening?.cancel();
      widening = undefined;
      const to = parseFloat(getComputedStyle(el).width);
      if (level !== 'full' || !(Math.abs(from - to) >= 0.5)) return;
      const mine = el.animate(
        { width: [`${from}px`, `${to}px`], textOverflow: ['clip', 'clip'] },
        springTiming('morph', { level })
      );
      widening = mine;
      mine.onfinish = () => {
        if (widening === mine) widening = undefined;
      };
    };

    const shown = (): Shown => ({
      copy: still(el),
      width: options.size ? parseFloat(getComputedStyle(el).width) : el.offsetWidth,
      html: el.innerHTML
    });
    const remember = () => {
      known = el.childElementCount && within(el) <= REMEMBERED ? shown() : undefined;
    };
    remember();
    const watched = new MutationObserver(remember);
    watched.observe(el, { childList: true, characterData: true, subtree: true });

    $effect.pre(() => {
      const next = key();
      before = undefined;
      if (next === last || motionLevel() === 'off' || options.quiet?.()) return;
      before = {
        ...(known && known.html !== el.innerHTML ? known : shown()),
        look: lookOf(el)
      };
    });
    $effect(() => {
      const next = key();
      if (next === last) return;
      last = next;
      const from = before;
      before = undefined;
      const rapid = performance.now() - changed < (options.pace ?? PACE);
      changed = performance.now();
      if (!from || el.innerHTML === from.html) return;
      const level = motionLevel();
      if (options.size) widen(from.width, level);
      if (rapid) {
        old?.remove();
        old = undefined;
        return;
      }
      clear();
      const blur = level === 'full' && options.blur !== false ? MORPH_BLUR : 0;
      const timing = { duration: morphTime(level), easing: EASE.inOut };
      old = from.copy;
      const gone = old;
      gone.setAttribute('aria-hidden', 'true');
      gone.inert = true;
      gone.dataset.morphOld = '';
      Object.assign(gone.style, {
        position: 'absolute',
        left: `${el.offsetLeft}px`,
        top: `${el.offsetTop}px`,
        width: `${Math.ceil(from.width)}px`,
        margin: '0',
        pointerEvents: 'none'
      });
      el.after(gone);
      const leaving = gone.animate(frames(from.look, { opacity: 0, blur }, level), {
        ...timing,
        fill: 'forwards'
      });
      const entering = el.animate(
        frames({ opacity: 0, blur }, { opacity: 1, blur: 0 }, level),
        timing
      );
      running = [leaving, entering];
      leaving.onfinish = () => {
        gone.remove();
        if (old === gone) old = undefined;
      };
    });
    return () => {
      watched.disconnect();
      clear();
      widening?.cancel();
    };
  };
}
