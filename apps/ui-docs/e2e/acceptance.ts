import type { CDPSession, Page } from '@playwright/test';

export type Focus = { stops: number; bare: string[]; flat: string[]; moved: string[] };

const link = new WeakMap<Page, CDPSession>();

export async function media(page: Page, wanted: Record<string, string>) {
  const session = link.get(page) ?? (await page.context().newCDPSession(page));
  link.set(page, session);
  await session.send('Emulation.setEmulatedMedia', {
    features: Object.entries(wanted).map(([name, value]) => ({ name, value }))
  });
}

export const install = (page: Page) =>
  page.addInitScript(() => {
    const MOVES = /^(all|transform|scale|translate|rotate)$/;
    const WORKING =
      '[role=progressbar], [role=status], [aria-busy=true], [data-motion=progress]:not(.beat, .mark--live)';
    const name = (el: Element) => {
      const label = el.getAttribute('aria-label') || el.textContent?.trim().slice(0, 32) || '';
      const kind = [...el.classList].filter((one) => !one.startsWith('s-')).slice(0, 2);
      return `${[el.localName, ...kind].join('.')} "${label.replace(/\s+/g, ' ')}"`;
    };
    const parts = ['', '::before', '::after'];
    const styles = (el: Element) =>
      parts
        .map((part) => getComputedStyle(el, part || undefined))
        .filter((style, i) => !i || style.content !== 'none');
    const shown = (el: Element) =>
      el.checkVisibility({ opacityProperty: true, visibilityProperty: true });

    const pen = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true })!;
    const known = new Map<string, number[]>();
    const read = (color: string) => {
      let found = known.get(color);
      if (!found) {
        pen.clearRect(0, 0, 1, 1);
        pen.fillStyle = color;
        pen.fillRect(0, 0, 1, 1);
        const [r, g, b, a] = pen.getImageData(0, 0, 1, 1).data;
        found = [r, g, b, a / 255];
        known.set(color, found);
      }
      return found;
    };

    const flat = (transform: string) => {
      try {
        return new DOMMatrix(transform).isIdentity;
      } catch {
        return false;
      }
    };
    const pose = (frame: ComputedKeyframe) =>
      [
        !frame.transform || frame.transform === 'none' || flat(String(frame.transform))
          ? ''
          : frame.transform,
        /^(none|1( 1)*)$/.test(String(frame.scale ?? 1)) ? '' : `scale ${frame.scale}`,
        /^(none|0(px|%)?( 0(px|%)?)*)$/.test(String(frame.translate ?? 'none'))
          ? ''
          : `translate ${frame.translate}`,
        /^(none|0deg)$/.test(String(frame.rotate ?? 'none')) ? '' : `rotate ${frame.rotate}`
      ]
        .join(' ')
        .trim() || 'rest';
    const moving = new Set<string>();
    const watch = () => {
      for (const one of document.getAnimations()) {
        const effect = one.effect as KeyframeEffect | null;
        const el = effect?.target;
        if (!el || effect.getComputedTiming().duration === 0 || el.closest(WORKING)) continue;
        const frames = effect.getKeyframes();
        const poses = new Set(frames.map(pose));
        if (poses.size > 1) moving.add(`${name(el)} goes from ${[...poses].join(' to ')}`);
      }
    };
    const early = (event: TransitionEvent) => {
      if (MOVES.test(event.propertyName)) watch();
    };
    document.addEventListener('transitionrun', early, true);
    document.addEventListener('animationstart', watch, true);

    const around = (el: Element) => {
      if (el.matches('[role=log], [role=region]')) return [el];
      const own = el.matches('input') ? (el.closest('label') ?? el) : el;
      const near: Element[] = [el, ...own.querySelectorAll('*')];
      for (let up = el.parentElement, far = 0; up && far < 3; up = up.parentElement, far++) {
        if (up.matches('main, nav, body, dialog, [role=dialog]')) break;
        near.push(up);
        if (up.matches('[data-surface=card]')) break;
      }
      return near;
    };
    const shift = ({ transform, translate, scale }: CSSStyleDeclaration) =>
      [
        transform === 'none' || new DOMMatrix(transform).isIdentity ? '' : transform,
        translate,
        scale
      ]
        .filter((value) => value && value !== 'none' && value !== '1')
        .join(' ');
    const spins = (one: Animation) => one.effect?.getComputedTiming().iterations === Infinity;
    const lookOf = (el: Element) => {
      const near = around(el)
        .filter((one) => !one.getAnimations().some(spins))
        .flatMap(styles);
      const plates = [
        ...(el.closest('[data-group]')?.querySelectorAll('[data-group-plate]') ?? [])
      ];
      return {
        ring: near
          .map((one) =>
            one.outlineStyle === 'none' ? '' : `${one.outlineWidth} ${one.outlineColor}`
          )
          .join('|'),
        rise: near.map(shift).filter(Boolean).join('|'),
        shadow: near
          .map((one) => (one.boxShadow === 'none' || one.opacity === '0' ? '' : one.boxShadow))
          .join('|'),
        wash: near
          .map((one) => `${one.backgroundColor} ${one.opacity} ${one.borderColor}`)
          .join('|'),
        plate: plates
          .map((one) => `${getComputedStyle(one).opacity} ${(one as HTMLElement).style.transform}`)
          .join('|')
      };
    };
    type Look = ReturnType<typeof lookOf>;

    const FOCUSABLE =
      'a[href], button, input:not([type=hidden]), select, textarea, summary, [tabindex], [contenteditable=true]';
    const FIELDS =
      'input:not([type=checkbox], [type=radio]), textarea, select, [contenteditable=true], [role=slider], [role=log], [role=region], [role=application], [role=img], [tabindex]:not(a, button, label)';
    const ITEMS =
      '.ui-inset, [data-press]:not([data-lift]), [aria-haspopup], [aria-expanded], [role=combobox], [role=tab], [role=radio], [role^=menuitem], [role=option]';
    const GROUPS =
      'nav, aside, header, table, [role=tablist], [role=radiogroup], [role=toolbar], [role=menu], [role=listbox], [role=group]';
    const need = (el: Element) => {
      if (el.matches(FIELDS) || el.matches('[aria-disabled=true]')) return 'ring';
      if (el.matches(ITEMS) || el.closest(GROUPS))
        return el.matches('[aria-selected=true], [aria-checked=true], [aria-current]')
          ? 'ring'
          : 'highlight';
      return 'lift';
    };

    let before = new Map<Element, Look>();
    const reached = new Set<Element>();
    const met = { bare: [] as string[], flat: [] as string[], moved: [] as string[] };
    let still = false;
    const judge = () => {
      const el = document.activeElement;
      const off = el && before.get(el);
      if (!el || !off || reached.has(el)) return;
      reached.add(el);
      const on = lookOf(el);
      const changed = (...keys: (keyof Look)[]) => keys.some((key) => on[key] !== off[key]);
      if (still) {
        if (changed('rise')) met.moved.push(name(el));
        return;
      }
      if (!changed('ring') || !/[2-9]px/.test(on.ring)) met.bare.push(name(el));
      const wanted = need(el);
      if (wanted === 'lift' && !changed('rise', 'shadow')) met.flat.push(name(el));
      if (wanted === 'highlight' && !changed('rise', 'shadow', 'wash', 'plate'))
        met.flat.push(`${name(el)} has no highlight`);
    };

    const over = (top: number[], ground: number[]) =>
      [0, 1, 2].map((i) => top[i] * top[3] + ground[i] * (1 - top[3]));
    const light = (rgb: number[]) => {
      const [r, g, b] = rgb.map((value) => {
        const part = value / 255;
        return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const ratio = (one: number[], two: number[]) => {
      const [a, b] = [light(one), light(two)];
      return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    };
    const strength = (el: Element) => {
      let all = 1;
      for (let up: Element | null = el; up; up = up.parentElement)
        all *= Number(getComputedStyle(up).opacity);
      return all;
    };
    const PICTURE = 'img, canvas, video, picture, svg image, [data-on-media]';

    type Layer = { color: number[]; material: boolean; picture: boolean };
    const layersOf = (el: Element): Layer[] => {
      const all = strength(el);
      const material = getComputedStyle(el).backdropFilter !== 'none';
      return styles(el).flatMap((style, i) => {
        if (i && (style.position !== 'absolute' || style.inset !== '0px')) return [];
        const [r, g, b, a] = read(style.backgroundColor);
        const picture = (!i && el.matches(PICTURE)) || /url\(|gradient/.test(style.backgroundImage);
        const color = [r, g, b, a * all * (i ? Number(style.opacity) : 1)];
        return color[3] || picture ? [{ color, material: material && !i, picture }] : [];
      });
    };

    const readable = async (from = 'body') => {
      const low: string[] = [];
      let words = 0;
      let pictured = 0;
      const done = new Set<Node>();
      const style = document.createElement('style');
      style.textContent = '* { pointer-events: auto !important; transition: none !important }';
      document.head.append(style);
      const nodes: Text[] = [];
      const walk = document.createTreeWalker(document.querySelector(from)!, NodeFilter.SHOW_TEXT);
      while (walk.nextNode()) {
        const node = walk.currentNode as Text;
        const el = node.parentElement!;
        if (!node.data.trim() || el.closest('script, style, option, noscript, svg')) continue;
        if (el.closest('.sr-only, [data-audit-sample]') || !shown(el)) continue;
        nodes.push(node);
      }
      const range = document.createRange();
      const check = (node: Text) => {
        range.selectNodeContents(node);
        const box = range.getClientRects()[0];
        if (!box || box.width < 2 || box.height < 2) return done.add(node);
        const [x, y] = [box.left + Math.min(box.width / 2, 40), box.top + box.height / 2];
        if (y < 0 || y >= innerHeight || x < 0 || x >= innerWidth) return;
        const el = node.parentElement!;
        const stack = document.elementsFromPoint(x, y);
        const at = stack.indexOf(el);
        if (at < 0) return;
        if (
          stack
            .slice(0, at)
            .some((one) => !el.contains(one) && layersOf(one).some(({ color }) => color[3] > 0.5))
        )
          return;
        done.add(node);
        words += 1;
        const layers = stack.slice(at).reverse().flatMap(layersOf);
        const base = layers.findLastIndex(({ color, picture }) => color[3] > 0.995 && !picture);
        const drawn = layers.slice(Math.max(base, 0));
        if (drawn.some(({ picture }) => picture)) {
          pictured += 1;
          return;
        }
        const { color, fontSize, fontWeight, webkitTextFillColor } = getComputedStyle(el);
        const [r, g, b, a] = read(webkitTextFillColor || color);
        if (!a) return;
        const size = parseFloat(fontSize);
        const least = size >= 24 || (size >= 18.66 && Number(fontWeight) >= 700) ? 3 : 4.5;
        const top = drawn.findLastIndex(({ material }) => material);
        const starts = top > 0 ? [null, [0, 0, 0], [255, 255, 255]] : [null];
        const faded = a * strength(el);
        const worst = Math.min(
          ...starts.map((start) => {
            const ground = drawn
              .slice(start ? top : 0)
              .reduce((under, layer) => over(layer.color, under), start ?? [255, 255, 255]);
            return ratio(over([r, g, b, faded], ground), ground);
          })
        );
        if (worst < least - 0.05)
          low.push(
            `${name(el)} ${worst.toFixed(2)} of ${least}${top > 0 ? ' on its material' : ''}`
          );
      };
      const inner = [...document.querySelectorAll('[data-page] *, aside *')].filter(
        (el) =>
          el.scrollHeight > el.clientHeight + 40 &&
          /auto|scroll/.test(getComputedStyle(el).overflowY)
      );
      const sweep = () => nodes.forEach((node) => done.has(node) || check(node));
      const step = innerHeight - 120;
      for (let top = 0; top < document.documentElement.scrollHeight; top += step) {
        scrollTo({ top, behavior: 'instant' });
        sweep();
      }
      for (const el of inner.slice(0, 6)) {
        el.scrollIntoView({ block: 'center', behavior: 'instant' });
        const from = el.scrollTop;
        for (let top = 0; top < el.scrollHeight; top += Math.max(40, el.clientHeight - 40)) {
          el.scrollTop = top;
          sweep();
        }
        el.scrollTop = from;
      }
      scrollTo({ top: 0, behavior: 'instant' });
      style.remove();
      return { low: [...new Set(low)], words, pictured };
    };

    Object.assign(window, {
      acceptance: {
        moving: () => {
          watch();
          const found = [...moving];
          moving.clear();
          return found;
        },
        readable,
        toggle: () => document.querySelector<HTMLElement>('[data-testid=scheme-toggle]')!.click(),
        surfaces: (selector: string) =>
          [...document.querySelectorAll(selector)].filter(shown).map((el) => {
            const { backdropFilter, backgroundColor } = getComputedStyle(el);
            const blur = Number(backdropFilter.match(/blur\(([\d.]+)px\)/)?.[1] ?? 0);
            const alpha = read(backgroundColor)[3];
            return {
              name: `${(el as HTMLElement).dataset.material} ${name(el)}`,
              blur,
              alpha,
              bare: !blur && !alpha
            };
          }),
        fits: () => {
          const room = document.documentElement.clientWidth;
          const out: string[] = [];
          for (const el of document.body.querySelectorAll('*')) {
            const { left, right, width } = el.getBoundingClientRect();
            if (width < 2 || (right <= room + 1 && left >= -1) || !shown(el)) continue;
            if (el.closest('[inert], .sr-only')) continue;
            let held = false;
            for (
              let up = el.parentElement;
              up && up !== document.body && !held;
              up = up.parentElement
            )
              held = getComputedStyle(up).overflowX !== 'visible';
            if (!held) out.push(name(el));
          }
          const { scrollWidth } = document.documentElement;
          if (scrollWidth > innerWidth) out.push(`the page is ${scrollWidth}px wide`);
          scrollTo({ left: 200, behavior: 'instant' });
          if (scrollX > 0) out.push(`the page scrolls sideways by ${scrollX}`);
          scrollTo({ left: 0, behavior: 'instant' });
          return out;
        },
        edges: () => {
          const box = (selector: string) => {
            const el = document.querySelector(selector);
            const rect = el?.getBoundingClientRect();
            return el && rect?.width && shown(el)
              ? [rect.left, rect.width, rect.height].map((value) => Math.round(value * 100) / 100)
              : null;
          };
          const at = (selector: string) => box(selector)?.slice(0, 2) ?? null;
          const end = (selector: string) =>
            document.querySelector(selector)?.getBoundingClientRect().bottom;
          const head = end('aside[data-material] nav > .top');
          return {
            head: head ? [head - end('header[data-material]')!] : null,
            sidebar: box('aside[data-material]'),
            brand: box('aside[data-material] .home'),
            bar: box('header[data-material]'),
            title: at('main[data-page] h1')?.slice(0, 1) ?? null,
            column: at('main[data-page] .sections'),
            tools: at('[data-page] .page > .bar > :first-child')?.slice(0, 1) ?? null
          };
        },
        focusFrom: (quiet: boolean, start: string) => {
          still = quiet;
          before = new Map();
          reached.clear();
          met.bare = [];
          met.flat = [];
          met.moved = [];
          (document.activeElement as HTMLElement | null)?.blur();
          for (const el of document.querySelectorAll<HTMLElement>(FOCUSABLE)) {
            if (el.tabIndex < 0 || el.matches(':disabled') || el.closest('[inert]')) continue;
            if (
              el.closest('.show-focus, .show-hover') ||
              !el.checkVisibility({ visibilityProperty: true })
            )
              continue;
            before.set(el, lookOf(el));
          }
          const root = document.querySelector(start)!;
          const mark = document.createElement('span');
          mark.tabIndex = -1;
          mark.style.cssText = 'position: absolute; outline: none';
          root.before(mark);
          mark.focus({ preventScroll: true });
          mark.remove();
          document.addEventListener('focusin', judge);
          return [...before.keys()].filter(
            (el) => root.contains(el) || root.compareDocumentPosition(el) & 4
          ).length;
        },
        focused: () => {
          document.removeEventListener('focusin', judge);
          (document.activeElement as HTMLElement | null)?.blur();
          return { stops: reached.size, ...met };
        },
        cards: () => {
          const kinds = new Set<string>();
          return [
            ...document.querySelectorAll<HTMLElement>(
              '[data-page] :is([data-lift=card], [data-lift=tile])'
            )
          ]
            .filter((el) => {
              const kind = `${el.dataset.lift} ${el.className}`;
              if (
                el.closest('[inert]') ||
                !shown(el) ||
                el.matches(':disabled, [aria-disabled=true]')
              )
                return false;
              return !kinds.has(kind) && kinds.add(kind);
            })
            .slice(0, 3)
            .map((el, i) => {
              el.dataset.accept = String(i);
              return name(el);
            });
        },
        card: (at: number) => {
          const el = document.querySelector(`[data-accept="${at}"]`)!;
          const after = getComputedStyle(el, '::after');
          const own = getComputedStyle(el);
          return {
            transform: own.transform,
            shadow: `${own.boxShadow} ${after.boxShadow} ${after.opacity}`
          };
        }
      }
    });
  });

type Kit = {
  moving: () => string[];
  toggle: () => void;
  readable: (from?: string) => Promise<{ low: string[]; words: number; pictured: number }>;
  surfaces: (selector: string) => { name: string; blur: number; alpha: number; bare: boolean }[];
  fits: () => string[];
  edges: () => Record<string, number[] | null>;
  focusFrom: (quiet: boolean, start: string) => number;
  focused: () => Focus;
  cards: () => string[];
  card: (at: number) => { transform: string; shadow: string };
};
declare global {
  interface Window {
    acceptance: Kit;
  }
}

export const quiet = (page: Page) =>
  page.evaluate(async () => {
    for (let round = 0; round < 6; round++) {
      const brief = document
        .getAnimations()
        .filter((one) => Number(one.effect?.getComputedTiming().endTime) < 3000);
      if (!brief.length) return;
      await Promise.allSettled(brief.map((one) => one.finished));
      await new Promise((next) => requestAnimationFrame(next));
    }
  });

export async function tabThrough(page: Page, calm: boolean, start = 'header') {
  const style = await page.addStyleTag({
    content: '*, *::before, *::after { transition: none !important; }'
  });
  const total = await page.evaluate(([one, two]) => window.acceptance.focusFrom(one, two), [
    calm,
    start
  ] as [boolean, string]);
  for (let left = total; left > 0; left -= 20)
    await Promise.all(Array.from({ length: Math.min(left, 20) }, () => page.keyboard.press('Tab')));
  const found = await page.evaluate(() => window.acceptance.focused());
  await style.evaluate((el: Element) => el.remove());
  return found;
}
