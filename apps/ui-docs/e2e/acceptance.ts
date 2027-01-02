import type { CDPSession, Page } from '@playwright/test';
import { DIMMED } from '../tests/contrast';

export type Focus = {
  stops: number;
  bare: string[];
  flat: string[];
  moved: string[];
  missed: string[];
};

const link = new WeakMap<Page, CDPSession>();

export async function media(page: Page, wanted: Record<string, string>) {
  const session = link.get(page) ?? (await page.context().newCDPSession(page));
  link.set(page, session);
  await session.send('Emulation.setEmulatedMedia', {
    features: Object.entries(wanted).map(([name, value]) => ({ name, value }))
  });
}

export const install = (page: Page) =>
  page.addInitScript((dimmed: string) => {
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

    const paints = (el: Element) => {
      if (el.matches('img, canvas, video, svg, input, textarea')) return true;
      if ([...el.childNodes].some((node) => node.nodeType === 3 && node.textContent?.trim()))
        return true;
      return styles(el).some(
        ({ backgroundColor, backgroundImage, borderTopWidth, borderLeftWidth, boxShadow }) =>
          read(backgroundColor)[3] > 0 ||
          backgroundImage !== 'none' ||
          boxShadow !== 'none' ||
          parseFloat(borderTopWidth) + parseFloat(borderLeftWidth) > 0
      );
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
      if (el.nextElementSibling) near.push(el.nextElementSibling);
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
        .filter((value) => value && !/^(none|1|0px( 0px)*)$/.test(value))
        .join(' ');
    const placed = ({ transform, translate, opacity }: CSSStyleDeclaration) => {
      const { e, f } = new DOMMatrix(transform === 'none' ? '' : transform);
      const slid = /^(none|0px( 0px)*)$/.test(translate) ? '' : translate;
      return { hidden: opacity === '0', at: `${Math.round(e)} ${Math.round(f)} ${slid}` };
    };
    const slides = (off: Look, on: Look) =>
      [...on.places].some(([el, now]) => {
        const then = off.places.get(el);
        return !!then && !then.hidden && !now.hidden && then.at !== now.at;
      });
    const spins = (one: Animation) => one.effect?.getComputedTiming().iterations === Infinity;
    const lookOf = (el: Element) => {
      const steady = around(el).filter((one) => !one.getAnimations().some(spins));
      const near = steady.flatMap(styles);
      const plates = [
        ...(el.closest('[data-group]')?.querySelectorAll('[data-group-plate]') ?? [])
      ];
      return {
        open: el.getAttribute('aria-expanded'),
        places: new Map(steady.map((one) => [one, placed(getComputedStyle(one))])),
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
      '.ui-inset, [aria-haspopup], [popovertarget], [role=combobox], [role=tab], [role^=menuitem], [role=option]';
    const GROUPS =
      'nav, aside[data-material], header[data-material], [data-switcher], [role=tablist], [role=radiogroup], [role=toolbar], [role=menu], [role=listbox], tr, [role=row]';
    const BOXED = ':has(> input:not([type=checkbox], [type=radio])), :has(> .field > input)';
    const CHOSEN = '[aria-selected=true], [aria-checked=true], [aria-current], :checked';
    const LIFTED = '[data-lift=card], [data-lift=tile]';
    const need = (el: Element) => {
      if (el.matches(FIELDS) || el.matches('[aria-disabled=true]')) return 'ring';
      if (!el.matches(ITEMS) && !el.closest(GROUPS) && !el.closest(BOXED))
        return el.matches(LIFTED) ? 'lift' : 'still';
      return el.matches(CHOSEN) ? 'ring' : 'highlight';
    };

    let before = new Map<Element, Look>();
    const reached = new Set<Element>();
    const met = { bare: [] as string[], flat: [] as string[], moved: [] as string[] };
    let still = false;
    let wanted: HTMLElement[] = [];
    const missed = () =>
      wanted.filter((el) => {
        if (reached.has(el) || !el.isConnected || el.tabIndex < 0) return false;
        if (el.matches(':disabled') || el.closest('[inert]')) return false;
        if (!el.checkVisibility({ visibilityProperty: true })) return false;
        if (!(el instanceof HTMLInputElement) || el.type !== 'radio' || !el.name) return true;
        const group = [...document.querySelectorAll<HTMLInputElement>('input[type=radio]')].filter(
          (one) => one !== el && one.name === el.name && one.form === el.form
        );
        return !group.some((one) => one.checked || reached.has(one));
      });
    const judge = () => {
      const el = document.activeElement;
      const off = el && before.get(el);
      if (!el || !off || reached.has(el)) return;
      reached.add(el);
      const on = lookOf(el);
      const changed = (...keys: (keyof Look)[]) => keys.some((key) => on[key] !== off[key]);
      if (on.open === 'true' && off.open === 'false') return;
      if (still) {
        if (changed('rise') && !el.matches('input[role=combobox]')) met.moved.push(name(el));
        return;
      }
      const opens = el.matches('input[role=combobox]') && changed('rise', 'shadow');
      if (opens) return;
      if (!changed('ring') || !/[2-9]px/.test(on.ring)) met.bare.push(name(el));
      const owed = need(el);
      if (owed === 'lift' && !changed('rise', 'shadow')) met.flat.push(name(el));
      if (owed === 'still' && slides(off, on)) met.flat.push(`${name(el)} slides`);
      if (owed === 'highlight' && !changed('rise', 'shadow', 'wash', 'plate'))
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

    const board = new OffscreenCanvas(24, 6).getContext('2d', { willReadFrequently: true })!;
    const shades = (source: CanvasImageSource, ...from: number[]) => {
      board.imageSmoothingEnabled = false;
      board.clearRect(0, 0, 24, 6);
      const [x, y, w, h] = from;
      board.drawImage(source, x, y, w, h, 0, 0, 24, 6);
      const { data } = board.getImageData(0, 0, 24, 6);
      const seen = new Map<string, number[]>();
      for (let i = 0; i < data.length; i += 4) {
        const [r, g, b, a] = data.subarray(i, i + 4);
        seen.set(`${r} ${g} ${b} ${a}`, [r, g, b, a / 255]);
      }
      return [...seen.values()];
    };
    const drawnUnder = (el: Element, text: DOMRect) => {
      const box = el.getBoundingClientRect();
      const isImage = el instanceof HTMLImageElement;
      if (!isImage && !(el instanceof HTMLCanvasElement)) return;
      const [w, h] = isImage ? [el.naturalWidth, el.naturalHeight] : [el.width, el.height];
      if (!w || !h || !box.width || !box.height) return;
      const fit = getComputedStyle(el).objectFit;
      const [across, down] = [box.width / w, box.height / h];
      const cover = Math.max(across, down);
      const [sx, sy] = fit === 'cover' ? [cover, cover] : [across, down];
      const left = (text.left - box.left - (box.width - w * sx) / 2) / sx;
      const top = (text.top - box.top - (box.height - h * sy) / 2) / sy;
      try {
        if (!isImage && !el.getContext('2d')) return;
        return shades(el, left, top, text.width / sx, text.height / sy);
      } catch {
        return;
      }
    };

    type Layer = {
      color: number[];
      material: boolean;
      picture: boolean;
      image?: boolean;
      stops?: number[][];
    };
    const MAINS_OWN = 'nav .heading, nav .plan, .tabs--pill .tab';
    const layersOf = (el: Element, text?: DOMRect): Layer[] => {
      const all = strength(el);
      if (el instanceof SVGGeometryElement) {
        const { fill, fillOpacity } = getComputedStyle(el);
        const [r, g, b, a] = fill === 'none' || fill.startsWith('url') ? [0, 0, 0, 0] : read(fill);
        const color = [r, g, b, a * all * Number(fillOpacity)];
        return color[3] ? [{ color, material: false, picture: false }] : [];
      }
      const material = getComputedStyle(el).backdropFilter !== 'none';
      return styles(el).flatMap((style, i) => {
        if (i && (style.position !== 'absolute' || style.inset !== '0px')) return [];
        const [r, g, b, a] = read(style.backgroundColor);
        const pixels = !i && text ? drawnUnder(el, text) : undefined;
        if (pixels) {
          const stops = pixels.map(([r, g, b, a]) => [r, g, b, a * all]);
          return [{ color: [0, 0, 0, 0], material: false, picture: true, image: true, stops }];
        }
        const hairline = /(^| )[0-2]px/.test(style.backgroundSize);
        const drawing = hairline ? 'none' : style.backgroundImage;
        const picture = (!i && el.matches(PICTURE)) || /url\(|gradient/.test(drawing);
        const color = [r, g, b, a * all * (i ? Number(style.opacity) : 1)];
        const stops =
          /gradient/.test(drawing) && !/url\(/.test(drawing)
            ? (drawing.match(/(?:rgba?|color|oklab|oklch|lab|lch|hsla?)\([^()]*\)/g) ?? [])
                .map(read)
                .map(([r, g, b, a]) => [r, g, b, a * all * (i ? Number(style.opacity) : 1)])
            : undefined;
        return color[3] || picture
          ? [{ color, material: material && !i, picture, image: picture && !stops, stops }]
          : [];
      });
    };

    const readable = async (from = 'body') => {
      const low: string[] = [];
      let words = 0;
      const done = new Set<Node>();
      const style = document.createElement('style');
      style.textContent = '* { pointer-events: auto !important; transition: none !important }';
      document.head.append(style);
      const still = [...document.querySelectorAll('[inert]')];
      for (const el of still) el.removeAttribute('inert');
      const spoken = (el: Element) => {
        for (let up: Element | null = el; up && up !== document.body; up = up.parentElement) {
          const { clipPath, clip, position, overflow } = getComputedStyle(up);
          if (clipPath === 'inset(50%)' || (position === 'absolute' && clip.startsWith('rect(0px')))
            return true;
          const { width, height } = up.getBoundingClientRect();
          if (width <= 1.5 && height <= 1.5 && overflow !== 'visible') return true;
        }
        return false;
      };
      const high =
        document.documentElement.classList.contains('contrast-high') ||
        matchMedia('(prefers-contrast: more)').matches;
      const exact = (el: Element) => !high && el.closest('[data-pinned]') !== null;
      const covered = new Set<string>();
      const pictured = new Set<string>();
      const cut = (el: Element, x: number, y: number) => {
        for (let up: Element | null = el; up && up !== document.body; up = up.parentElement) {
          const { clipPath, overflowX, overflowY } = getComputedStyle(up);
          if (clipPath !== 'none') return true;
          const { left, right, top, bottom } = up.getBoundingClientRect();
          if (overflowX !== 'visible' && (x < left || x > right)) return true;
          if (overflowY !== 'visible' && (y < top || y > bottom)) return true;
        }
        return false;
      };
      const nodes: Text[] = [];
      const walk = document.createTreeWalker(document.querySelector(from)!, NodeFilter.SHOW_TEXT);
      while (walk.nextNode()) {
        const node = walk.currentNode as Text;
        const el = node.parentElement!;
        if (!node.data.trim() || el.closest('script, style, option, noscript, title, desc'))
          continue;
        if (el.closest('.sr-only, [data-audit-sample]') || !shown(el) || spoken(el)) continue;
        nodes.push(node);
      }
      const range = document.createRange();
      const check = (node: Text, last = false) => {
        if (!node.isConnected) return done.add(node);
        range.selectNodeContents(node);
        const box = [...range.getClientRects()].sort((one, two) => two.width - one.width)[0];
        if (!box || box.width < 2 || box.height < 2) return done.add(node);
        const [x, y] = [box.left + Math.min(box.width / 2, 40), box.top + box.height / 2];
        const el = node.parentElement!;
        if (!high && el.closest(dimmed)) return done.add(node);
        const hide = () => {
          covered.add(name(el));
          done.add(node);
        };
        if (y < 0 || y >= innerHeight || x < 0 || x >= innerWidth) {
          if (last && cut(el, x, y)) hide();
          return;
        }
        const stack = document.elementsFromPoint(x, y);
        const at = stack.indexOf(el);
        if (at < 0) {
          if (last && cut(el, x, y)) hide();
          return;
        }
        if (
          stack
            .slice(0, at)
            .some((one) => !el.contains(one) && layersOf(one).some(({ color }) => color[3] > 0.5))
        ) {
          if (last) hide();
          return;
        }
        done.add(node);
        words += 1;
        const layers = stack
          .slice(at)
          .reverse()
          .flatMap((one) => layersOf(one, box));
        const base = layers.findLastIndex(({ color, picture }) => color[3] > 0.995 && !picture);
        const drawn = layers.slice(Math.max(base, 0));
        const { color, fontSize, fontWeight, webkitTextFillColor, fill } = getComputedStyle(el);
        const drawnAs = el.closest('svg') ? fill : webkitTextFillColor || color;
        const [r, g, b, a] = read(drawnAs);
        if (!a) return;
        const size = parseFloat(fontSize);
        const top = drawn.findLastIndex(({ material }) => material);
        const photo = drawn.findLastIndex(({ image }) => image);
        const photoShown = drawn[photo]?.stops;
        if (
          photo >= 0 &&
          photo >= top &&
          (!photoShown || drawn.slice(photo + 1).some(({ stops }) => stops))
        ) {
          pictured.add(name(el));
          return;
        }
        const least = size >= 24 || (size >= 18.66 && Number(fontWeight) >= 700) ? 3 : 4.5;
        const under =
          top > 0 && !el.closest(MAINS_OWN) ? [null, [0, 0, 0], [255, 255, 255]] : [null];
        const faded = a * strength(el);
        const grounds = under.flatMap((start) =>
          drawn.slice(start ? top : 0).reduce(
            (each, layer) =>
              each.flatMap((ground) => {
                const plain = over(layer.color, ground!);
                if (!layer.stops) return [plain];
                const all = layer.stops.map((stop) => over(stop, plain));
                all.sort((one, two) => light(one) - light(two));
                return [all[0], all.at(-1)!];
              }),
            [start ?? [255, 255, 255]]
          )
        );
        const worst = Math.min(
          ...grounds.map((ground) => ratio(over([r, g, b, faded], ground), ground))
        );
        if (worst < least && exact(el)) return;
        if (worst < least && drawn.some(({ stops }) => stops)) pictured.add(name(el));
        else if (worst < least)
          low.push(
            `${name(el)} ${worst.toFixed(2)} of ${least}${top > 0 ? ' on its material' : ''}`
          );
      };
      for (const node of nodes) {
        check(node);
        if (done.has(node)) continue;
        node.parentElement!.scrollIntoView({
          block: 'center',
          inline: 'center',
          behavior: 'instant'
        });
        check(node, true);
      }
      const unread = nodes
        .filter((node) => !done.has(node))
        .map((node) => name(node.parentElement!));
      scrollTo({ top: 0, behavior: 'instant' });
      style.remove();
      for (const el of still) el.setAttribute('inert', '');
      return {
        covered: [...covered],
        pictured: [...pictured],
        unread: [...new Set(unread)],
        low: [...new Set(low)],
        words
      };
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
            if (!held && paints(el)) out.push(name(el));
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
          wanted = ([...before.keys()] as HTMLElement[]).filter(
            (el) => root.contains(el) || root.compareDocumentPosition(el) & 4
          );
          return wanted.length;
        },
        left: () => missed().length,
        focused: () => {
          document.removeEventListener('focusin', judge);
          (document.activeElement as HTMLElement | null)?.blur();
          return { stops: reached.size, ...met, missed: missed().map(name) };
        },
        cards: () => {
          for (const old of document.querySelectorAll('[data-accept]'))
            old.removeAttribute('data-accept');
          const kinds = new Set<string>();
          const area = ({ width, height }: DOMRect) => width * height;
          const covers = (link: Element, card: Element) => {
            const whole = area(card.getBoundingClientRect());
            if (area(link.getBoundingClientRect()) > whole * 0.8) return true;
            return ['::before', '::after'].some((part) => {
              const { content, position, width, height } = getComputedStyle(link, part);
              if (content === 'none' || position !== 'absolute') return false;
              return parseFloat(width) * parseFloat(height) > whole * 0.8;
            });
          };
          const target = (card: Element) =>
            card.matches('a[href], button') ||
            [...card.querySelectorAll('a[href], button:not([aria-expanded])')].some(
              (link) => link.closest('[data-surface=card]') === card && covers(link, card)
            );
          const tiles = [
            ...document.querySelectorAll('[data-page] :is(ul, ol) > li > :is(a[href], button)')
          ].filter((el) => {
            const { width, height } = el.getBoundingClientRect();
            return height > 120 && width > 120 && !el.closest('[data-surface=card]');
          });
          return [...document.querySelectorAll('[data-page] [data-surface=card]')]
            .filter((card) => !card.matches('[role=list]') && target(card))
            .concat(tiles)
            .filter((el) => {
              if (el.closest('[inert], .show-hover, .show-focus') || !shown(el)) return false;
              if (el.matches(':disabled, [aria-disabled=true], [data-lift=row]')) return false;
              return !kinds.has(el.className) && kinds.add(el.className);
            })
            .map((el, i) => {
              (el as HTMLElement).dataset.accept = String(i);
              return name(el);
            });
        },
        card: (at: number) => {
          const el = document.querySelector(`[data-accept="${at}"]`)!;
          const face = el.querySelector('[data-lift=card]') ?? el;
          const after = getComputedStyle(face, '::after');
          const own = getComputedStyle(face);
          return {
            transform: own.transform,
            shadow: `${own.boxShadow} ${after.boxShadow} ${after.opacity}`
          };
        }
      }
    });
  }, DIMMED);

type Kit = {
  moving: () => string[];
  toggle: () => void;
  readable: (from?: string) => Promise<{
    low: string[];
    unread: string[];
    covered: string[];
    pictured: string[];
    words: number;
  }>;
  surfaces: (selector: string) => { name: string; blur: number; alpha: number; bare: boolean }[];
  fits: () => string[];
  edges: () => Record<string, number[] | null>;
  focusFrom: (quiet: boolean, start: string) => number;
  left: () => number;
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
  await page.waitForFunction(
    (move) => getComputedStyle(document.body).getPropertyValue('--motion-move').trim() === move,
    calm ? '0' : '1'
  );
  await quiet(page);
  const total = await page.evaluate(([one, two]) => window.acceptance.focusFrom(one, two), [
    calm,
    start
  ] as [boolean, string]);
  for (let left = total; left > 0; left -= 20)
    await Promise.all(Array.from({ length: Math.min(left, 20) }, () => page.keyboard.press('Tab')));
  let left = await page.evaluate(() => window.acceptance.left());
  for (let round = 0; left && round < 10; round++) {
    await page.keyboard.press('Escape');
    await Promise.all(Array.from({ length: 10 }, () => page.keyboard.press('Tab')));
    left = await page.evaluate(() => window.acceptance.left());
  }
  const found = await page.evaluate(() => window.acceptance.focused());
  await style.evaluate((el: Element) => el.remove());
  return found;
}
