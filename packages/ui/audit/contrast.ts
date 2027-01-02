import type { CDPSession, Page } from '@playwright/test';

export type Kind =
  | 'text'
  | 'large text'
  | 'icon'
  | 'edge'
  | 'field'
  | 'line'
  | 'focus ring'
  | 'selected';

export type Finding = {
  component: string;
  state: string;
  theme: string;
  kind: Kind;
  what: string;
  ratio: number;
  need: number;
  color: string;
  ground: string;
  disabled: boolean;
  short: boolean;
  at: string;
};

export type Theme = { name: string; dark: boolean; high: boolean };

export const THEMES: Theme[] = [
  { name: 'light', dark: false, high: false },
  { name: 'dark', dark: true, high: false },
  { name: 'light, high contrast', dark: false, high: true },
  { name: 'dark, high contrast', dark: true, high: true }
];

export const NEED: Record<Kind, number> = {
  text: 4.5,
  'large text': 3,
  icon: 3,
  edge: 3,
  field: 1.3,
  line: 3,
  'focus ring': 3,
  selected: 3
};
export const SLID = { thumb: 1.1, plate: 1.08, row: 1.25 };
export const LEGIBLE = 2;

export const GROUNDS = [
  'page',
  'card',
  'raised',
  'thin',
  'regular',
  'thick',
  'chrome',
  'success',
  'warning',
  'error',
  'info'
] as const;

const CONTROLS = [
  'a[href]',
  'button',
  'input:not([type=hidden])',
  'select',
  'textarea',
  'summary',
  '[tabindex="0"]',
  '[role^=menuitem]',
  '[role=option]',
  '[role=tab]',
  '[role=treeitem]'
].join(',');

const CARET_ONLY = '.bar > .field, .search > .field';

const STATES: Record<'rest' | 'hover' | 'pressed' | 'focused', string[]> = {
  rest: [],
  hover: ['hover'],
  pressed: ['hover', 'active'],
  focused: ['focus', 'focus-visible']
};
export type State = keyof typeof STATES;

const SKIP = '[data-audit-inert][aria-hidden=true], [data-audit-crowd]';

type Shape = {
  kind: Kind;
  what: string;
  component: string;
  disabled: boolean;
  rects: number[][];
  points?: number[][][];
  need?: number;
};

export const OVERLAYS =
  ':is(:popover-open, dialog[open], [data-floating], [role=menu]:not([inert], [popover], [popover] *)):not([data-audit-standing])';
export const FLOATS = ':is(:popover-open, dialog[open]):not([data-audit-standing])';
const CHOICES = ':is([role^=menuitem], [role=option])';
const OPENERS = '[aria-haspopup], [role=combobox]';

const STYLE = `
*, *::before, *::after { transition: none !important; caret-color: transparent !important; }
html { scroll-behavior: auto !important; }
html[data-audit='find'] :not([data-audit-crowd]) { pointer-events: auto !important; }
html[data-audit] :is(*, *::placeholder, *::before, *::after) {
  text-shadow: none !important;
}
html[data-audit='ground'] :is(*, *::placeholder, *::before, *::after) {
  -webkit-text-fill-color: transparent !important;
  text-decoration-color: transparent !important;
}
html[data-audit='ground'] svg:not(:has(filter)) { opacity: 0 !important; }
html[data-audit='marks'] :is(*, *::placeholder) {
  -webkit-text-stroke: 2px currentcolor !important;
  paint-order: stroke fill;
}
html[data-audit='marks'] svg[data-audit-icon] :is(path, line, polyline, polygon, circle, rect, ellipse) {
  stroke-width: 3px;
}
`;

export async function still(page: Page) {
  await page.evaluate(async (css) => {
    if (!document.querySelector('style[data-audit-style]')) {
      const style = document.createElement('style');
      style.dataset.auditStyle = '';
      style.textContent = css;
      document.head.append(style);
    }
    const places = () =>
      [...document.querySelectorAll(':popover-open, dialog[open]')]
        .map((el) => Object.values(el.getBoundingClientRect().toJSON()).join())
        .concat(String(scrollY))
        .join(' ');
    let last = places();
    for (let calm = 0, turn = 0; calm < 4 && turn < 40; turn++) {
      const moving = document.getAnimations().filter((motion) => motion.playState === 'running');
      for (const motion of moving) {
        const end = motion.effect?.getComputedTiming().endTime;
        if (typeof end === 'number' && Number.isFinite(end)) motion.finish();
        else motion.pause();
      }
      const now = places();
      calm = moving.length || now !== last ? 0 : calm + 1;
      last = now;
      await new Promise((next) => setTimeout(next, 25));
    }
  }, STYLE);
}

export async function paint(page: Page, theme: Theme) {
  await page.evaluate(({ dark, high }) => {
    const root = document.documentElement;
    root.classList.toggle('dark', dark);
    root.classList.toggle('contrast-high', high);
    root.style.colorScheme = dark ? 'dark' : 'light';
  }, theme);
}

async function collect(page: Page, scope: string, state: string, high: boolean) {
  return page.evaluate(
    ({ scope, controls, caretOnly, focused, moving, skip, exact, slid }) => {
      document.documentElement.dataset.audit = 'find';
      const unmeasured = exact ? `${skip}, [data-pinned]` : skip;
      const asleep = [...document.querySelectorAll<HTMLElement>('[inert]')];
      for (const el of asleep) {
        el.dataset.auditInert = '';
        el.inert = false;
      }
      const live = controls
        .split(',')
        .map((control) => `:is(${control}):not([data-audit-inert] *)`)
        .join(',');
      const roots = [...document.querySelectorAll<HTMLElement>(scope)];
      const shapes: Shape[] = [];
      const seen = new Map<Element, { left: number; top: number; right: number; bottom: number }>();
      const everything = { left: 0, top: 0, right: innerWidth, bottom: innerHeight };
      const top = document.querySelectorAll(':popover-open, dialog[open]');

      const holder = (el: Element): Element | null => {
        if ([...top].includes(el)) return null;
        for (let up = el.parentElement; up; up = up.parentElement) {
          const { transform, filter, backdropFilter, contain, containerType } =
            getComputedStyle(up);
          if ([transform, filter, backdropFilter].some((value) => value !== 'none')) return up;
          if (/paint|layout|strict|content/.test(contain) || containerType !== 'normal') return up;
        }
        return null;
      };
      const windowOf = (el: Element | null): typeof everything => {
        if (!el || el === document.documentElement) return everything;
        const known = seen.get(el);
        if (known) return known;
        const style = getComputedStyle(el);
        const fixed = style.position === 'fixed' || [...top].includes(el);
        let box = windowOf(fixed ? holder(el) : el.parentElement);
        const [wide, high] = [style.overflowX, style.overflowY].map((flow) => flow !== 'visible');
        if (wide || high) {
          const rect = el.getBoundingClientRect();
          box = {
            left: wide ? Math.max(box.left, rect.left) : box.left,
            top: high ? Math.max(box.top, rect.top) : box.top,
            right: wide ? Math.min(box.right, rect.right) : box.right,
            bottom: high ? Math.min(box.bottom, rect.bottom) : box.bottom
          };
        }
        seen.set(el, box);
        return box;
      };
      const edgeFades = [...document.querySelectorAll<HTMLElement>('[data-edge-fade]')]
        .filter((fade) => Number(getComputedStyle(fade).opacity) > 0)
        .map((fade) => ({
          side: fade.dataset.edgeFade!,
          over: fade.parentElement!.parentElement!,
          rect: fade.getBoundingClientRect()
        }));
      const unfaded = (el: Element, box: typeof everything, text: DOMRect) => {
        const clear = { ...box };
        for (const { side, over, rect } of edgeFades) {
          if (!over.contains(el)) continue;
          const beside = side === 'left' || side === 'right';
          if (beside && (text.bottom <= rect.top || text.top >= rect.bottom)) continue;
          if (!beside && (text.right <= rect.left || text.left >= rect.right)) continue;
          if (side === 'left') clear.left = Math.max(clear.left, rect.right);
          if (side === 'right') clear.right = Math.min(clear.right, rect.left);
          if (side === 'top') clear.top = Math.max(clear.top, rect.bottom);
          if (side === 'bottom') clear.bottom = Math.min(clear.bottom, rect.top);
        }
        return clear;
      };
      const clip = (el: Element, rects: Iterable<DOMRect>) => {
        const shown = windowOf(el);
        return [...rects]
          .map((rect) => {
            const box = unfaded(el, shown, rect);
            return [
              Math.max(box.left, rect.left),
              Math.max(box.top, rect.top),
              Math.min(box.right, rect.right),
              Math.min(box.bottom, rect.bottom)
            ];
          })
          .filter(([left, top, right, bottom]) => right - left >= 2 && bottom - top >= 2);
      };
      const strength = (el: Element) => {
        let all = 1;
        for (let up: Element | null = el; up; up = up.parentElement)
          all *= Number(getComputedStyle(up).opacity);
        return all;
      };
      const covered = (el: Element, [left, top, right, bottom]: number[]) => {
        return [0.5, 0.15, 0.85].some((part) => {
          const at = document.elementsFromPoint(left + (right - left) * part, (top + bottom) / 2);
          for (const over of at) {
            if (over === el || el.contains(over) || over.contains(el)) return false;
            const style = getComputedStyle(over);
            if (/rgba\(.*, 0\)|transparent/.test(style.backgroundColor)) continue;
            if (strength(over) > 0.5) return true;
          }
          return false;
        });
      };
      const high = document.documentElement.classList.contains('contrast-high');
      const dimmed = (el: Element) =>
        !high &&
        !!el.closest(
          '.button:disabled, .ui-textbox:disabled, .ui-textbox[data-disabled], .trigger:disabled, .select:disabled, .select:disabled + .chev, .seg--disabled, .seg .opt:disabled, .seg .opt[aria-disabled="true"], .row--disabled'
        );
      const disabled = (el: Element) =>
        !!el.closest(
          ':disabled, [aria-disabled=true], [data-disabled]:not([data-disabled=false]), [data-audit-disabled]'
        ) || !!(el.closest('label') as HTMLLabelElement | null)?.control?.matches(':disabled');
      const about = (el: Element) => {
        const names: string[] = [];
        for (let up: Element | null = el; up && names.length < 3; up = up.parentElement) {
          const name = [...up.classList].find((name) => !/^s-|svelte-/.test(name));
          names.unshift(up.tagName.toLowerCase() + (name ? `.${name}` : ''));
        }
        return names.join(' > ');
      };
      const veils = new Map<Element, { across: boolean; at: (spot: number) => number } | null>();
      const veil = (el: Element) => {
        const known = veils.get(el);
        if (known !== undefined) return known;
        const mask = getComputedStyle(el).maskImage;
        const body = mask.match(/^linear-gradient\((.*)\)$/)?.[1] ?? '';
        let depth = 0;
        const parts = [...body].reduce(
          (list, char) => {
            depth += char === '(' ? 1 : char === ')' ? -1 : 0;
            if (char === ',' && !depth) return [...list, ''];
            list[list.length - 1] += char;
            return list;
          },
          ['']
        );
        const turn = /^\s*(to |-?[\d.]+deg)/.test(parts[0]) ? parts.shift()!.trim() : 'to bottom';
        const across = /right|left|90deg|270deg/.test(turn);
        const back = /left|top|270deg|^0deg/.test(turn);
        const { width, height } = el.getBoundingClientRect();
        const size = across ? width : height;
        const stops = parts.map((part, i) => {
          const [, color, spot] = part.trim().match(/^(\w+\([^)]*\)|\w+)\s*(.*)$/) ?? ['', '', ''];
          const solid =
            color === 'transparent' ? 0 : Number(color.match(/rgba\(.*,\s*([\d.]+)\)/)?.[1] ?? 1);
          const sum = spot
            .replaceAll('calc', '')
            .replace(/(-?[\d.]+)%/g, (_, share) => String((Number(share) / 100) * size))
            .replaceAll('px', '');
          const place = spot
            ? new Function(`return ${sum}`)()
            : (i / Math.max(1, parts.length - 1)) * size;
          return { solid, place };
        });
        const at = (spot: number) => {
          const from = back ? size - spot : spot;
          const next = stops.findIndex(({ place }) => place >= from);
          if (next < 0) return stops[stops.length - 1].solid;
          if (!next) return stops[0].solid;
          const [a, b] = [stops[next - 1], stops[next]];
          return a.solid + ((b.solid - a.solid) * (from - a.place)) / (b.place - a.place || 1);
        };
        const found = body && size && stops.some(({ solid }) => solid < 1) ? { across, at } : null;
        veils.set(el, found);
        return found;
      };
      const faded = (el: Element, [left, top, right, bottom]: number[] = [0, 0, 0, 0]) => {
        for (let up: Element | null = el; up && up !== document.body; up = up.parentElement) {
          const mask = veil(up);
          if (!mask) continue;
          const box = up.getBoundingClientRect();
          const [from, to] = mask.across
            ? [left - box.left, right - box.left]
            : [top - box.top, bottom - box.top];
          if ([from, (from + to) / 2, to].some((spot) => mask.at(spot) < 0.98)) return true;
        }
        return false;
      };
      const place = (el: Element) =>
        (el.closest('[data-audit-ground]') as HTMLElement | null)?.dataset.auditGround ??
        el.closest('figure')?.querySelector('figcaption')?.textContent?.trim() ??
        '';
      const add = (
        el: Element,
        kind: Kind,
        what: string,
        rects: number[][],
        points?: number[][][],
        need?: number
      ) => {
        if (moving && !el.closest(live)) return;
        if (focused && kind !== 'focus ring') return;
        if (kind === 'focus ring' && disabled(el)) return;
        if (/text|icon/.test(kind) && dimmed(el)) return;
        if (faded(el, rects[0])) return;
        if (!rects.length || el.closest(unmeasured) || strength(el) < 0.05 || covered(el, rects[0]))
          return;
        shapes.push({
          kind,
          what: `${what} ${about(el)}`,
          component: place(el),
          disabled: disabled(el),
          rects,
          points,
          need
        });
      };
      const shown = (el: Element) => el.checkVisibility({ visibilityProperty: true });
      const sized = (style: CSSStyleDeclaration): Kind => {
        const size = parseFloat(style.fontSize);
        return size >= 24 || (size >= 18.66 && Number(style.fontWeight) >= 700)
          ? 'large text'
          : 'text';
      };

      const pen = new OffscreenCanvas(1, 1).getContext('2d')!;
      const inked = (text: string, style: CSSStyleDeclaration) => {
        if (!/^[\u0250-\uffff]{1,3}$/.test(text)) return true;
        pen.canvas.width = pen.canvas.height = 48;
        pen.font = `${style.fontWeight} 24px ${style.fontFamily}`;
        pen.fillText(text, 8, 32);
        const drawn = pen.getImageData(0, 0, 48, 48).data.some((value) => value > 0);
        return drawn;
      };
      const shrunk = (el: HTMLElement) => el.getBoundingClientRect().width < el.offsetWidth * 0.9;
      const smeared = (el: HTMLElement) =>
        !exact && Math.abs(el.getBoundingClientRect().width / el.offsetWidth - 1) > 0.01;

      for (const root of roots) {
        const words = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
        for (let node = words.nextNode(); node; node = words.nextNode()) {
          const text = node.textContent?.trim();
          const el = node.parentElement;
          if (!text || !el || /^(SCRIPT|STYLE|OPTION|TITLE|NOSCRIPT)$/i.test(el.tagName)) continue;
          if (el.closest('svg') || el.hasAttribute('data-audit-sample') || !shown(el)) continue;
          if (!inked(text, getComputedStyle(el))) continue;
          const range = document.createRange();
          range.selectNodeContents(node);
          const lines = [...range.getClientRects()].flatMap((line) =>
            clip(el, [line]).filter(
              ([left, top, right, bottom]) =>
                bottom - top >= line.height * 0.7 && right - left >= Math.min(line.width * 0.5, 16)
            )
          );
          add(el, sized(getComputedStyle(el)), `"${text.slice(0, 40)}"`, lines);
        }
        for (const el of root.querySelectorAll<HTMLInputElement>('input, textarea')) {
          if (!shown(el) || /checkbox|radio|range|color|file|hidden/.test(el.type)) continue;
          const text = el.value || el.placeholder;
          if (!text) continue;
          const style = getComputedStyle(el);
          pen.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
          const { left, top, width, height } = el.getBoundingClientRect();
          const inner = width - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
          const wide = Math.min(pen.measureText(text.split('\n')[0]).width, inner);
          const spare = /right|end/.test(style.textAlign)
            ? inner - wide
            : style.textAlign === 'center'
              ? (inner - wide) / 2
              : 0;
          const start = left + parseFloat(style.paddingLeft) + spare;
          const line = el.matches('textarea')
            ? new DOMRect(
                start,
                top + parseFloat(style.paddingTop),
                wide,
                parseFloat(style.lineHeight) || 16
              )
            : new DOMRect(start, top + height / 4, wide, height / 2);
          const [box] = clip(el, [line]);
          if (box) add(el, sized(getComputedStyle(el)), `"${text.slice(0, 40)}"`, [box]);
        }
        for (const el of root.querySelectorAll<HTMLElement>(
          '.ui-textbox, [role=checkbox], [role=switch], input[type=checkbox], input[type=radio], [data-audit-edge]'
        )) {
          if (
            !shown(el) ||
            shrunk(el) ||
            (getComputedStyle(el).appearance === 'none' && strength(el) < 0.05)
          )
            continue;
          if (
            !high &&
            el.matches('.switch[role=switch]:not([aria-checked=true], [aria-invalid=true])')
          )
            continue;
          const whole = el.getBoundingClientRect();
          const box = clip(el, [whole]);
          if (!box.length || box[0][2] - box[0][0] < 10) continue;
          const soft =
            el.matches('.ui-textbox') &&
            !el.matches('[data-audit-edge], [data-error], [aria-invalid=true]') &&
            !el.querySelector('[aria-invalid=true]');
          add(el, soft ? 'field' : 'edge', 'edge', box, [
            [
              [whole.left, whole.top],
              [whole.right, whole.bottom]
            ]
          ]);
        }
        for (const svg of root.querySelectorAll<SVGSVGElement>('svg')) {
          if (!shown(svg) || svg.closest('[data-brand], [data-audit-art], .ui-avatar')) continue;
          const rect = svg.getBoundingClientRect();
          if (svg.parentElement?.closest('svg')) continue;
          if (rect.width <= 48 && rect.height <= 48) {
            const parts = [
              ...svg.querySelectorAll('path, line, circle, rect, polyline, polygon, ellipse, use')
            ];
            if (parts.some((part) => strength(part) > 0.05)) {
              svg.setAttribute('data-audit-icon', '');
              const seen = clip(svg, [rect]).filter(
                ([l, t, r, b]) => r - l > rect.width * 0.7 && b - t > rect.height * 0.7
              );
              add(
                svg,
                'icon',
                svg.getAttribute('class')?.match(/lucide-[\w-]+/)?.[0] ?? 'icon',
                seen
              );
            }
            continue;
          }
          for (const line of svg.querySelectorAll<SVGGeometryElement>(
            '[data-line], .line, path.stroke'
          )) {
            if (getComputedStyle(line).stroke === 'none') continue;
            const matrix = line.getScreenCTM();
            const length = line.getTotalLength();
            if (!matrix || length < 8) continue;
            const points = Array.from({ length: 16 }, (_, i) => {
              const at = line.getPointAtLength((length * (i + 0.5)) / 16).matrixTransform(matrix);
              return [at.x, at.y];
            }).filter(([x, y]) => !covered(line, [x, y, x, y]));
            add(line, 'line', 'chart line', clip(svg, [rect]), [points]);
          }
        }
      }
      const rows =
        '[aria-selected=true], [aria-pressed=true], [aria-checked=true], [aria-current]:not([aria-current=false]), [data-highlighted]';
      const states = [
        'aria-selected',
        'aria-pressed',
        'aria-checked',
        'aria-current',
        'data-highlighted'
      ];
      const marked = (el: Element) => el.matches(rows);
      const peers = (el: Element) => {
        const role = el.getAttribute('role');
        for (let up = el.parentElement, i = 0; up && i < 4; up = up.parentElement, i++) {
          const same = [...up.querySelectorAll(role ? `[role="${role}"]` : el.tagName)].filter(
            (other) =>
              other !== el &&
              !marked(other) &&
              shown(other) &&
              !disabled(other) &&
              other.classList[0] === el.classList[0]
          );
          if (same.length) return same;
        }
        return [];
      };
      const icons = (el: Element) =>
        [...el.querySelectorAll('svg, [data-check]')].filter(
          (svg) => shown(svg) && strength(svg) > 0.5 && svg.getBoundingClientRect().width > 4
        ).length;
      const weight = (el: Element) => {
        const words = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
        for (let node = words.nextNode(); node; node = words.nextNode())
          if (node.textContent?.trim() && node.parentElement)
            return Number(getComputedStyle(node.parentElement).fontWeight);
        return 0;
      };
      for (const root of roots) {
        for (const el of root.querySelectorAll<HTMLElement>(rows)) {
          if (
            !shown(el) ||
            shrunk(el) ||
            smeared(el) ||
            el.matches('[role=switch], [role=checkbox], [role=radio]:not(:has(*)), input')
          )
            continue;
          if (!high && el.matches('.seg .opt')) continue;
          const [peer] = peers(el);
          if (!peer) continue;
          const over = (mark: Element | null | undefined) => {
            if (!mark || !shown(mark) || strength(mark) < 0.5) return false;
            const [a, b] = [mark, el].map((one) => one.getBoundingClientRect());
            const wide = Math.min(a.right, b.right) - Math.max(a.left, b.left);
            const tall = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
            return wide > b.width * 0.8 && tall > b.height * 0.8;
          };
          const filled = (one: Element) =>
            !/^(transparent|rgba\(0, 0, 0, 0\))$/.test(getComputedStyle(one).backgroundColor);
          const soft = !exact
            ? undefined
            : el.matches('[role=tab]')
              ? over(
                  el.parentElement?.querySelector(
                    ':scope > :is(.ink--pill, .ink--toolbar, .ink--card)'
                  )
                )
                ? slid.thumb
                : undefined
              : el.matches('tr[aria-selected=true]')
                ? Number(getComputedStyle(el, '::after').opacity) > 0.5 &&
                  !/^(transparent|rgba\(0, 0, 0, 0\))$/.test(
                    getComputedStyle(el, '::after').backgroundColor
                  )
                  ? slid.row
                  : undefined
                : el.matches('nav [aria-current], .item--active[aria-current]') &&
                    ([...(el.closest('nav')?.querySelectorAll('.plate') ?? [])].some(over) ||
                      filled(el))
                  ? slid.plate
                  : undefined;
          const [own, its] = [el, peer].map((one) =>
            Math.max(
              ...[one, ...one.querySelectorAll('*')].map(
                (part) => part.getBoundingClientRect().width
              )
            )
          );
          if (!el.textContent?.trim() && own > its * 1.4) continue;
          if (icons(el) !== icons(peer) || Math.abs(weight(el) - weight(peer)) >= 100) continue;
          const row = el.closest('[class*="--selected"]');
          const family = row?.classList[0] ?? '';
          const twin = family ? peer.closest(`.${CSS.escape(family)}`) : null;
          const pair = row && twin && twin !== row ? [row, twin] : [el, peer];
          const [box, other] = pair.map((one) => {
            const { left, top, width, height } = one.getBoundingClientRect();
            return clip(one, [new DOMRect(left, top, width, height + 4)])[0];
          });
          if (box && other)
            add(
              el,
              'selected',
              `${states.filter((name) => el.hasAttribute(name)).join(' ')} "${el.textContent?.trim().slice(0, 24)}"`,
              [box, other],
              undefined,
              soft
            );
        }
        if (!focused) continue;
        const rings = new Set<Element>();
        const outlined = new Set<Element>();
        for (const el of root.querySelectorAll(live))
          for (let up: Element | null = el, i = 0; up && i < 3; up = up.parentElement, i++)
            rings.add(up);
        for (const slide of root.querySelectorAll('.focus-ring-slide')) rings.add(slide);
        for (const el of rings) {
          if (!shown(el) || shrunk(el as HTMLElement)) continue;
          const style = getComputedStyle(el);
          const wide = parseFloat(style.outlineWidth);
          if (
            style.outlineStyle === 'none' ||
            !wide ||
            /, 0\)$|^transparent$/.test(style.outlineColor)
          )
            continue;
          const shared = el.matches('.focus-ring-slide')
            ? [...el.closest('.seg')!.querySelectorAll(live)]
            : [];
          const owner = el.matches(live) ? el : (shared[0] ?? el.querySelector(live) ?? el);
          const fields = [...el.querySelectorAll('input, textarea')];
          for (const one of [owner, ...shared, ...fields]) outlined.add(one);
          const out = parseFloat(style.outlineOffset) + wide / 2;
          const rect = el.getBoundingClientRect();
          const box = windowOf(el.parentElement);
          const [left, top, right, bottom] = [
            rect.left - out,
            rect.top - out,
            rect.right + out,
            rect.bottom + out
          ];
          const [x, y] = [(left + right) / 2, (top + bottom) / 2];
          const points = [
            [x, top, 0, -1],
            [x, bottom, 0, 1],
            [left, y, -1, 0],
            [right, y, 1, 0],
            [left + (right - left) * 0.3, top, 0, -1],
            [left + (right - left) * 0.7, bottom, 0, 1]
          ].filter(([x, y]) => x > box.left && x < box.right && y > box.top && y < box.bottom);
          if (points.length > 2 && rect.width > 4)
            add(
              owner,
              'focus ring',
              'ring',
              [[rect.left, rect.top, rect.right, rect.bottom]],
              [points]
            );
        }
        for (const el of root.querySelectorAll<HTMLElement>(live)) {
          if (outlined.has(el) || el.matches(caretOnly) || !shown(el) || shrunk(el)) continue;
          const rect = el.getBoundingClientRect();
          if (rect.width > 4 && rect.height > 4)
            add(el, 'focus ring', 'focus', clip(el, [rect]).slice(0, 1));
        }
      }
      for (const el of asleep) {
        el.inert = true;
        delete el.dataset.auditInert;
      }
      delete document.documentElement.dataset.audit;
      return shapes;
    },
    {
      scope,
      controls: CONTROLS,
      caretOnly: CARET_ONLY,
      focused: state === 'focused',
      moving: state in STATES && state !== 'rest',
      skip: SKIP,
      exact: !high,
      slid: SLID
    }
  );
}

type Clip = { x: number; y: number; width: number; height: number };

function around(shapes: Shape[], view: { width: number; height: number }): Clip {
  let [left, top, right, bottom] = [view.width, view.height, 0, 0];
  for (const { rects } of shapes)
    for (const [l, t, r, b] of rects) {
      left = Math.min(left, l);
      top = Math.min(top, t);
      right = Math.max(right, r);
      bottom = Math.max(bottom, b);
    }
  const x = Math.max(0, Math.floor(left) - 8);
  const y = Math.max(0, Math.floor(top) - 8);
  return {
    x,
    y,
    width: Math.min(view.width, Math.ceil(right) + 8) - x,
    height: Math.min(view.height, Math.ceil(bottom) + 8) - y
  };
}

async function shoot(
  cdp: CDPSession,
  page: Page,
  mode: 'ground' | 'marks',
  clip: Clip,
  name: string = mode
) {
  const [left, top] = await page.evaluate((mode) => {
    document.documentElement.dataset.audit = mode;
    return [scrollX, scrollY];
  }, mode);
  const { data } = await cdp.send('Page.captureScreenshot', {
    format: 'png',
    optimizeForSpeed: true,
    clip: { ...clip, x: clip.x + left, y: clip.y + top, scale: 1 }
  });
  await page.evaluate(
    async ({ data, name }) => {
      const bytes = Uint8Array.from(atob(data), (char) => char.charCodeAt(0));
      const image = await createImageBitmap(new Blob([bytes], { type: 'image/png' }), {
        colorSpaceConversion: 'none'
      });
      const context = new OffscreenCanvas(image.width, image.height).getContext('2d', {
        willReadFrequently: true
      })!;
      context.drawImage(image, 0, 0);
      const store = ((window as any).auditShots ??= {});
      store[name] = context.getImageData(0, 0, image.width, image.height);
    },
    { data, name }
  );
}

type Before = { name: string; clip: Clip };
type Measured = { ratio: number; color: string; ground: string } | null;

async function measure(page: Page, shapes: Shape[], clip: Clip, before?: Before) {
  const moved = shapes.map((shape) => ({
    ...shape,
    rects: shape.rects.map(([l, t, r, b]) => [l - clip.x, t - clip.y, r - clip.x, b - clip.y]),
    points: shape.points?.map((list) =>
      list.map(([x, y, ...rest]) => [x - clip.x, y - clip.y, ...rest])
    )
  }));
  const restAt = before && {
    name: before.name,
    left: clip.x - before.clip.x,
    top: clip.y - before.clip.y
  };
  return page.evaluate(
    ({ shapes, restAt }) => {
      const shots = (window as any).auditShots as Record<string, ImageData>;
      const { ground, marks } = shots;
      const rest = restAt && shots[restAt.name];
      const width = ground.width;
      const height = ground.height;
      const linear = Array.from({ length: 256 }, (_, v) =>
        v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4
      );
      type Rgb = [number, number, number];
      const light = ([r, g, b]: Rgb) =>
        0.2126 * linear[r] + 0.7152 * linear[g] + 0.0722 * linear[b];
      const ratio = (a: Rgb, b: Rgb) => {
        const [x, y] = [light(a), light(b)];
        return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
      };
      const hex = (color: Rgb) => `#${color.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
      const at = (shot: ImageData, x: number, y: number): Rgb => {
        const i = (y * width + x) * 4;
        return [shot.data[i], shot.data[i + 1], shot.data[i + 2]];
      };
      const calm = (x: number, y: number): Rgb => {
        const i = ((y + restAt!.top) * rest!.width + x + restAt!.left) * 4;
        return [rest!.data[i], rest!.data[i + 1], rest!.data[i + 2]];
      };
      const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < width && y < height;
      const middle = (values: number[]) => values.sort((a, b) => a - b)[values.length >> 1];
      const low = <T extends { ratio: number }>(values: T[], share: number) =>
        values.sort((a, b) => a.ratio - b.ratio)[Math.floor(values.length * share)];

      const drawn = (shape: Shape): Measured => {
        const pixels: { under: Rgb; over: Rgb; far: number }[] = [];
        let seen: Rgb | null = null;
        for (const [left, top, right, bottom] of shape.rects)
          for (let y = Math.max(0, Math.floor(top)); y < Math.min(height, bottom); y++)
            for (let x = Math.max(0, Math.floor(left)); x < Math.min(width, right); x++) {
              const under = at(ground, x, y);
              seen ??= under;
              const over = at(marks, x, y);
              const far = Math.hypot(over[0] - under[0], over[1] - under[1], over[2] - under[2]);
              if (far > 6) pixels.push({ under, over, far });
            }
        if (!seen) return null;
        if (pixels.length < 4) return { ratio: 1, color: 'the same', ground: hex(seen) };
        const fars = pixels.map(({ far }) => far).sort((a, b) => a - b);
        const full = fars[Math.floor(fars.length * 0.95)] * 0.85;
        const solid = pixels.filter(({ far }) => far >= full);
        const color = [0, 1, 2].map((i) => middle(solid.map(({ over }) => over[i]))) as Rgb;
        const worst = low(
          pixels
            .filter(({ far }) => far >= full * 0.5)
            .map(({ under }) => ({ ratio: ratio(color, under), under })),
          0.05
        );
        return { ratio: worst.ratio, color: hex(color), ground: hex(worst.under) };
      };

      const edged = ([left, top, right, bottom]: number[], [start, end]: number[][]): Measured => {
        const cut = top - start[1] > 1 || end[1] - bottom > 1;
        const curve = Math.min(end[1] - start[1], end[0] - start[0]) / 2;
        const curved = (y: number) => cut && Math.min(y - start[1], end[1] - y) < curve * 0.6;
        const sides: { ratio: number; edge: Rgb; outside: Rgb }[] = [];
        const probe = (x: number, y: number, dx: number, dy: number) => {
          const from = [Math.round(x - 0.5 + dx * 3), Math.round(y - 0.5 + dy * 3)];
          if (!inside(from[0], from[1])) return;
          const outside = at(ground, from[0], from[1]);
          let best = { ratio: 0, edge: outside, outside };
          for (let step = 2; step >= -4; step--) {
            const [px, py] = [Math.round(x - 0.5 + dx * step), Math.round(y - 0.5 + dy * step)];
            if (!inside(px, py)) continue;
            const edge = at(ground, px, py);
            const found = ratio(edge, outside);
            if (found > best.ratio) best = { ratio: found, edge, outside };
          }
          sides.push(best);
        };
        for (const part of [0.35, 0.5, 0.65]) {
          const x = left + (right - left) * part;
          const y = top + (bottom - top) * part;
          if (top - start[1] <= 1) probe(x, top, 0, -1);
          if (end[1] - bottom <= 1) probe(x, bottom, 0, 1);
          if (curved(y)) continue;
          probe(left, y, -1, 0);
          probe(right, y, 1, 0);
        }
        if (!sides.length) return null;
        const found = low(sides, 0.5);
        return { ratio: found.ratio, color: hex(found.edge), ground: hex(found.outside) };
      };

      const traced = (points: number[][]): Measured => {
        const found = points.flatMap(([x, y]) => {
          const [column, row] = [Math.floor(x), Math.floor(y)];
          if (!inside(column - 1, row - 1) || !inside(column + 1, row + 1)) return [];
          let best: { ratio: number; over: Rgb; under: Rgb } | null = null;
          for (let dy = -1; dy <= 1; dy++)
            for (let dx = -1; dx <= 1; dx++) {
              const [px, py] = [column + dx, row + dy];
              const [over, under] = [at(marks, px, py), at(ground, px, py)];
              const now = ratio(over, under);
              if (!best || now > best.ratio) best = { ratio: now, over, under };
            }
          return best ? [best] : [];
        });
        if (!found.length) return null;
        const worst = low(found, 0.5);
        return { ratio: worst.ratio, color: hex(worst.over), ground: hex(worst.under) };
      };

      const ringed = (points: number[][]): Measured => {
        const found = points.flatMap(([x, y, dx, dy]) => {
          if (!rest) return [];
          let best: { ratio: number; over: Rgb; under: Rgb } | null = null;
          const away = [Math.floor(x + dx * 3), Math.floor(y + dy * 3)];
          for (let step = -1; step <= 1; step++) {
            const [px, py] = [Math.floor(x + dx * step), Math.floor(y + dy * step)];
            if (!inside(px, py)) continue;
            const over = at(ground, px, py);
            const grounds = [calm(px, py)];
            if (inside(away[0], away[1])) grounds.push(calm(away[0], away[1]));
            for (const under of grounds) {
              const now = ratio(over, under);
              if (!best || now > best.ratio) best = { ratio: now, over, under };
            }
          }
          return best ? [best] : [];
        });
        if (!found.length) return null;
        const worst = low(found, 0.5);
        return { ratio: worst.ratio, color: hex(worst.over), ground: hex(worst.under) };
      };

      const answered = ([left, top, right, bottom]: number[]): Measured => {
        if (!rest) return null;
        const found: { ratio: number; over: Rgb; under: Rgb }[] = [];
        for (let y = Math.floor(top) - 8; y < bottom + 8; y++)
          for (let x = Math.floor(left) - 8; x < right + 8; x++) {
            if (!inside(x, y)) continue;
            const [over, under] = [at(ground, x, y), calm(x, y)];
            found.push({ ratio: ratio(over, under), over, under });
          }
        found.sort((a, b) => b.ratio - a.ratio);
        const best = found[Math.floor(Math.min(120, right - left + bottom - top)) - 1];
        return best ? { ratio: best.ratio, color: hex(best.over), ground: hex(best.under) } : null;
      };

      const chosen = ([box, other]: number[][]): Measured => {
        const wide = Math.min(box[2] - box[0], other[2] - other[0]);
        const tall = Math.min(box[3] - box[1], other[3] - other[1]);
        const found: { ratio: number; over: Rgb; under: Rgb }[] = [];
        for (let dy = 0; dy < tall; dy++)
          for (let dx = 0; dx < wide; dx++) {
            const [x, y] = [Math.floor(box[0] + dx), Math.floor(box[1] + dy)];
            const [ox, oy] = [Math.floor(other[0] + dx), Math.floor(other[1] + dy)];
            if (!inside(x, y) || !inside(ox, oy)) continue;
            const [over, under] = [at(ground, x, y), at(ground, ox, oy)];
            found.push({ ratio: ratio(over, under), over, under });
          }
        if (found.length < 48) return null;
        found.sort((a, b) => b.ratio - a.ratio);
        const best = found[24];
        return { ratio: best.ratio, color: hex(best.over), ground: hex(best.under) };
      };

      return shapes.map((shape) => {
        if (shape.kind === 'selected') return chosen(shape.rects);
        if (shape.kind === 'focus ring')
          return shape.points ? ringed(shape.points[0]) : answered(shape.rects[0]);
        if (shape.kind === 'edge' || shape.kind === 'field')
          return edged(shape.rects[0], shape.points![0]);
        if (shape.kind === 'line') return traced(shape.points![0]);
        return drawn(shape);
      });
    },
    { shapes: moved, restAt }
  );
}

async function forcer(cdp: CDPSession, scope: string) {
  const { root } = await cdp.send('DOM.getDocument', { depth: 0 });
  const selector = scope
    .split(',')
    .flatMap((part) =>
      CONTROLS.split(',').map((control) => `${part.trim()} ${control}:not([inert] *)`)
    )
    .join(',');
  return async (forcedPseudoClasses: string[]) => {
    const { nodeIds } = await cdp.send('DOM.querySelectorAll', { nodeId: root.nodeId, selector });
    await Promise.all(
      nodeIds.map((nodeId) =>
        cdp.send('CSS.forcePseudoState', { nodeId, forcedPseudoClasses }).catch(() => {})
      )
    );
  };
}

export async function openAudit(page: Page) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('DOM.enable');
  await cdp.send('CSS.enable');
  return cdp;
}

type Force = Awaited<ReturnType<typeof forcer>>;
type Look = { component: string; scope: string; theme: Theme; state: State | string };

const holds = (outer: Clip, inner: Clip) =>
  inner.x >= outer.x &&
  inner.y >= outer.y &&
  inner.x + inner.width <= outer.x + outer.width &&
  inner.y + inner.height <= outer.y + outer.height;

async function look(
  page: Page,
  cdp: CDPSession,
  { component, scope, theme, state }: Look,
  force: Force | null,
  kept: Map<string, Before>
): Promise<Finding[]> {
  const focused = state === 'focused';
  const shapes = await collect(page, scope, state, theme.high);
  if (!shapes.length) return [];
  const clip = around(shapes, page.viewportSize()!);
  await shoot(cdp, page, 'ground', clip);
  if (!focused) await shoot(cdp, page, 'marks', clip);
  let before = kept.get(theme.name);
  if (focused && !(before && holds(before.clip, clip))) {
    await force?.([]);
    before = { name: 'rest', clip };
    await shoot(cdp, page, 'ground', clip, 'rest');
    await force?.(STATES.focused);
  }
  const measured = await measure(page, shapes, clip, focused ? before : undefined);
  if (state === 'rest') {
    const name = `rest, ${theme.name}`;
    kept.set(theme.name, { name, clip });
    await page.evaluate((name) => {
      const shots = (window as any).auditShots;
      shots[name] = shots.ground;
    }, name);
  }
  await page.evaluate(() => delete document.documentElement.dataset.audit);
  return shapes.flatMap((shape, i) => {
    const found = measured[i];
    if (!found) return [];
    const kind = shape.kind === 'field' && theme.high ? 'edge' : shape.kind;
    const need = shape.disabled ? LEGIBLE : (shape.need ?? NEED[kind]);
    return [
      {
        component,
        state: shape.component ? `${state}, ${shape.component}` : state,
        theme: theme.name,
        kind,
        what: shape.what,
        ratio: Math.floor(found.ratio * 100) / 100,
        need,
        short: found.ratio < need,
        color: found.color,
        ground: found.ground,
        disabled: shape.disabled,
        at: shape.rects[0].slice(0, 2).map(Math.round).join(',')
      }
    ];
  });
}

export async function scanEach(
  page: Page,
  cdp: CDPSession,
  {
    component,
    scope,
    themes,
    states
  }: { component: string; scope: string; themes: Theme[]; states: State[] }
): Promise<Finding[]> {
  const found: Finding[] = [];
  const kept = new Map<string, Before>();
  const force = states.some((state) => STATES[state].length) ? await forcer(cdp, scope) : null;
  for (const state of states) {
    if (state === 'focused')
      await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    for (const theme of themes) {
      await paint(page, theme);
      await force?.(STATES[state]);
      found.push(...(await look(page, cdp, { component, scope, theme, state }, force, kept)));
    }
  }
  await force?.([]);
  return found;
}

export const scan = (
  page: Page,
  cdp: CDPSession,
  { state = 'rest', ...rest }: Omit<Look, 'state'> & { state?: string }
) => look(page, cdp, { ...rest, state }, null, new Map());

export const fails = ({ short, kind, disabled }: Finding) =>
  !(disabled && /edge|field|icon|selected/.test(kind)) && short;

export const told = ({ ratio, need, kind, theme, state, what, color, ground, at }: Finding) =>
  `${ratio}:1 of ${need}:1, ${kind}, ${theme}, ${state}: ${what} ${color} on ${ground} at ${at}`;

export const pale = (hex: string) =>
  [1, 3, 5].every((at) => parseInt(hex.slice(at, at + 2), 16) > 128);

export const freeze = (page: Page) =>
  page.evaluate(() => {
    for (let id = Number(setTimeout(() => {})); id > 0; id--) clearTimeout(id);
  });

export const SCROLLERS = [
  '[role=log]',
  '[role=listbox]',
  '[role=region][tabindex="0"]',
  'textarea',
  '.frame--scroll',
  '.section--scrolls',
  '.section--fill > .body',
  '.widget--fill > .fill',
  '.bar--drawer > .list'
].join(',');
const TALLEST = 9000;
const OVERLAP = 600;

const overflows = (page: Page, within: string) =>
  page.evaluate(
    ({ within, scrollers }) =>
      [...document.querySelectorAll<HTMLElement>(`${within}, ${within} *`)]
        .filter(
          (el) =>
            !el.matches(scrollers) &&
            !el.closest('[inert]') &&
            el.scrollHeight > el.clientHeight + 1 &&
            /auto|scroll/.test(getComputedStyle(el).overflowY) &&
            el.checkVisibility({ visibilityProperty: true })
        )
        .map((el) => ({
          name: `${el.tagName.toLowerCase()}.${el.classList[0] ?? ''}`,
          hidden: el.scrollHeight - el.clientHeight
        })),
    { within, scrollers: SCROLLERS }
  );

export async function fit(page: Page, width: number, within = 'main') {
  let height = 900;
  await page.setViewportSize({ width, height });
  for (let calm = 0; calm < 3 && height < TALLEST;) {
    await page.evaluate(async () => {
      for (let i = 0; i < 6; i++) await new Promise(requestAnimationFrame);
    });
    const whole = await page.evaluate(() => document.documentElement.scrollHeight);
    const inner = (await overflows(page, within)).map(({ hidden }) => hidden);
    const more = Math.max(whole - height, ...inner);
    calm = more < 1 ? calm + 1 : 0;
    if (calm) continue;
    height = Math.min(height + more, TALLEST);
    await page.setViewportSize({ width, height });
  }
}

export const unreached = async (page: Page, within = 'main') =>
  (await overflows(page, within)).map(({ name, hidden }) => `${name} hides ${hidden}px`);

export async function eachSlice(page: Page, run: () => Promise<void>) {
  for (let top = 0, more = true; more;) {
    more = await page.evaluate((top) => {
      scrollTo(0, top);
      return top + innerHeight < document.documentElement.scrollHeight;
    }, top);
    await run();
    top += page.viewportSize()!.height - OVERLAP;
  }
  await page.evaluate(() => scrollTo(0, 0));
}

export async function spread(page: Page, source: string) {
  return page.evaluate(
    ({ source, grounds }) => {
      const from = document.querySelector(source);
      const main = document.querySelector('main');
      if (!from || !main || from.querySelector('canvas, [data-audit-art]')) return false;
      document.querySelector('[data-audit-sheet]')?.remove();
      const sheet = document.createElement('div');
      sheet.dataset.auditSheet = '';
      sheet.style.cssText =
        'position:absolute;inset:0 0 auto;z-index:2147483000;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));background:var(--bg-app)';
      const plain: Record<string, string> = {
        page: 'var(--bg-app)',
        card: 'var(--bg-surface)',
        raised: 'var(--bg-raised)'
      };
      for (const name of grounds) {
        const cell = document.createElement('div');
        cell.style.cssText = 'position:relative;padding:12px;min-width:0;overflow:hidden';
        const face = document.createElement('div');
        face.dataset.auditGround = `on ${name}`;
        face.style.cssText =
          'padding:16px;min-width:0;border-radius:12px;display:grid;place-items:center';
        if (plain[name]) face.style.background = plain[name];
        else if (['thin', 'regular', 'thick', 'chrome'].includes(name)) {
          face.dataset.material = name;
          cell.style.background =
            'repeating-linear-gradient(90deg,#000 0 60px,#fff 60px 120px,#e01b24 120px 180px,#1a5fb4 180px 240px,#f6d32d 240px 300px)';
        } else face.style.background = `var(--status-${name}-bg)`;
        const copy = from.cloneNode(true) as HTMLElement;
        for (const el of [copy, ...copy.querySelectorAll('*')])
          for (const name of ['id', 'name', 'for', 'popover']) el.removeAttribute(name);
        for (const el of copy.querySelectorAll('[data-open], dialog, canvas')) el.remove();
        copy.style.background = 'none';
        copy.style.width = '100%';
        face.append(copy);
        cell.append(face);
        sheet.append(cell);
      }
      if (getComputedStyle(main).position === 'static') main.style.position = 'relative';
      main.append(sheet);
      return true;
    },
    { source, grounds: [...GROUNDS] }
  );
}

export const gather = (page: Page) =>
  page.evaluate(() => document.querySelector('[data-audit-sheet]')?.remove());

export async function crowd(page: Page, on: boolean) {
  await page.evaluate((on) => {
    document.querySelector('[data-audit-crowd]')?.remove();
    if (!on) return;
    const crowd = document.createElement('div');
    crowd.dataset.auditCrowd = '';
    crowd.style.cssText =
      'position:fixed;inset:0;z-index:2147482000;pointer-events:none;background:repeating-linear-gradient(90deg,#000 0 60px,#fff 60px 120px,#e01b24 120px 180px,#1a5fb4 180px 240px,#f6d32d 240px 300px)';
    document.body.append(crowd);
  }, on);
}

async function tagOpeners(page: Page, within: string, every: boolean, previewed: string) {
  return page.evaluate(
    ({ openers, within, every, previewed }) => {
      for (const el of document.querySelectorAll<HTMLElement>(':popover-open, dialog[open]'))
        el.dataset.auditStanding = '';
      const kinds = new Set<string>();
      const found = [
        ...document.querySelectorAll<HTMLElement>(
          `${within} :is(${openers}${every ? ', button' : ''})`
        )
      ];
      return found
        .filter((el) => {
          const kind = [
            el.classList[0],
            el.getAttribute('aria-haspopup'),
            el.getAttribute('role'),
            el.closest('figure') ? el.textContent?.trim() : ''
          ].join(' ');
          const shown = el.checkVisibility() && el.getBoundingClientRect().width > 1;
          if (
            !shown ||
            !el.closest(previewed) ||
            el.closest('[inert]') ||
            el.matches(':disabled, [aria-disabled=true]')
          )
            return false;
          if (kinds.has(kind)) return false;
          kinds.add(kind);
          return true;
        })
        .map((el, i) => {
          el.dataset.auditOpener = String(i);
          return {
            name: (el.getAttribute('aria-label') ?? el.innerText)
              .replace(/\s+/g, ' ')
              .trim()
              .slice(0, 30),
            due: el.matches(openers) && el.getAttribute('aria-expanded') !== 'true',
            tip: !el.matches(openers) && !!el.closest('[data-melt-tooltip-trigger]')
          };
        });
    },
    { openers: OPENERS, within, every, previewed }
  );
}

const REST = 1000;

export async function rest(page: Page) {
  return page.evaluate(
    async ({ overlays, limit }) => {
      const frame = () => new Promise(requestAnimationFrame);
      const home = () => {
        const at = document.activeElement;
        return !!at && at !== document.body && at.checkVisibility();
      };
      const until = performance.now() + limit;
      let landed = home();
      while (!landed && !document.querySelector(overlays) && performance.now() < until) {
        await frame();
        landed = home();
      }
      await frame();
      await frame();
      return landed;
    },
    { overlays: OVERLAYS, limit: REST }
  );
}

export async function openEach(
  page: Page,
  cdp: CDPSession,
  {
    component,
    dark,
    within,
    every = false,
    previewed = '*',
    themes = THEMES.filter((theme) => theme.dark === dark),
    ready = async () => {},
    again
  }: {
    component: string;
    dark: boolean;
    within: string;
    every?: boolean;
    previewed?: string;
    themes?: Theme[];
    ready?: () => Promise<void>;
    again: () => Promise<void>;
  }
) {
  const found: Finding[] = [];
  const stuck: string[] = [];
  const open = page.locator(OVERLAYS);
  await ready();
  let openers = await tagOpeners(page, within, every, previewed);
  const tried = openers.length;
  for (let i = 0; i < openers.length; i++) {
    const { name, due, tip } = openers[i];
    const opener = page.locator(`[data-audit-opener="${i}"]`);
    await opener.focus();
    if (!tip) await opener.press('Enter');
    const waited = (timeout: number) =>
      open
        .first()
        .waitFor({ timeout })
        .then(
          () => true,
          () => false
        );
    let shown = await waited(due ? 1200 : 400);
    if (!shown && due) {
      await opener.press('ArrowDown');
      shown = await waited(1200);
    }
    if (!shown) {
      if (due) stuck.push(`"${name}" opened nothing`);
      continue;
    }
    await page.waitForTimeout(200);
    if (
      await page
        .locator(CHOICES)
        .and(page.locator(`:is(${OVERLAYS}) *`))
        .count()
    )
      await page.keyboard.press('ArrowDown');
    await still(page);
    const floats = (await page.locator(FLOATS).count()) > 0;
    for (const theme of themes) {
      await paint(page, theme);
      if (floats && !theme.high) await crowd(page, true);
      found.push(
        ...(await scan(page, cdp, {
          component,
          scope: OVERLAYS,
          theme,
          state: theme.high || !floats ? `open, ${name}` : `open over busy content, ${name}`
        }))
      );
      await crowd(page, false);
    }
    for (let press = 0; press < 4 && (await open.count()); press++) {
      await page.keyboard.press('Escape');
      await page.waitForTimeout(60);
      await rest(page);
    }
    if (!(await open.count())) continue;
    const shut = open.getByRole('button', { name: /^(close|done|cancel|hide)/i }).last();
    if (await shut.count()) await shut.click();
    await page.waitForTimeout(100);
    if (!(await open.count())) continue;
    stuck.push(`"${name}" did not close`);
    await again();
    await ready();
    openers = await tagOpeners(page, within, every, previewed);
  }
  return { found, stuck, tried };
}
