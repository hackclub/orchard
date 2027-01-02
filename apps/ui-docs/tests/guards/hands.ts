import type { Edge, Finding } from './checks';
import { HEIGHT } from './known';
import type { Stage } from './visit';

const AWAY = { x: 2, y: HEIGHT - 2 };
const PER_KIND = 2;
const NEAR = 240;

const BUTTONS =
  'button, [role="button"], [role="switch"], [role="tab"], [role="radio"], [role="checkbox"], summary, input[type="checkbox"], input[type="radio"]';
const FIELDS =
  'input:not([type=hidden], [type=checkbox], [type=radio], [type=file], [type=range]), textarea, select';
export const LAUNCHERS = '[aria-haspopup], [popovertarget]';
const TIPS = '[data-tip], [data-melt-tooltip-trigger]';
export const SCREEN = '[data-screen] *';
export const PAGE = '[data-page] *';
export const CHROME = 'body *:not([data-page], [data-page] *)';
export const CHROME_LAUNCHERS = `${LAUNCHERS}, [aria-expanded]`;
export const SHEET = 'dialog[open] *';
const ROWS = 'li, tr, [role="row"], [role="option"], [class~="row"]';

type Hands = {
  layers: () => HTMLElement[];
  beside: (row: Element) => { name: string; looks: string[] }[];
  targets: Element[];
  steady: Set<Element>;
  before: Set<Element>;
  tried: Set<string>;
  hovered: WeakSet<EventTarget>;
  cut: (el: Element) => boolean;
  layer?: HTMLElement;
  motion?: Promise<Finding[]>;
  rest?: Set<string>;
  still?: Edge[];
};

declare global {
  interface Window {
    hands: Hands;
  }
}

export function installHands() {
  const listen = EventTarget.prototype.addEventListener;
  const hovered = new WeakSet<EventTarget>();
  EventTarget.prototype.addEventListener = function (type, ...rest) {
    if (type === 'pointerenter' || type === 'mouseenter') hovered.add(this);
    return listen.call(this, type, ...rest);
  };
  const look = (el: Element, pseudo?: string) => {
    const style = getComputedStyle(el, pseudo);
    if (pseudo && (style.content === 'none' || style.content === 'normal')) return '';
    const { width, height } = el.getBoundingClientRect();
    return [
      style.display === 'none' ? 'hidden' : style.visibility,
      `opacity ${style.opacity}`,
      ...(['Top', 'Right', 'Bottom', 'Left'] as const).map((side) => {
        const thick = parseFloat(style[`border${side}Width`]);
        const color = style[`border${side}Color`];
        return thick && window.guard.rgba(color)[3] > 5
          ? `${thick}px ${side.toLowerCase()} border in ${color}`
          : '';
      }),
      pseudo ? `${style.width} by ${style.height}` : `${width.toFixed(1)} by ${height.toFixed(1)}px`
    ]
      .filter(Boolean)
      .join(', ');
  };
  window.hands = {
    beside: (row) =>
      [...(row.parentElement?.children ?? [])]
        .filter(
          (el) =>
            el !== row &&
            (el.textContent!.trim() || !/absolute|fixed/.test(getComputedStyle(el).position))
        )
        .slice(0, 40)
        .map((el) => ({
          name: window.guard.selector(el),
          looks: [look(el), look(el, '::before'), look(el, '::after')]
        })),
    targets: [],
    steady: new Set(),
    before: new Set(),
    tried: new Set(),
    hovered,
    cut: (el) =>
      el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).textOverflow === 'ellipsis',
    layers: () =>
      [
        ...document.querySelectorAll<HTMLElement>(
          ':popover-open, dialog[open], [role="tooltip"], [data-melt-tooltip-content]'
        )
      ].filter((el) => {
        const { width, height } = el.getBoundingClientRect();
        return (
          width > 0 &&
          height > 0 &&
          el.checkVisibility({ opacityProperty: true, visibilityProperty: true })
        );
      })
  };
}

export type Where = {
  path: string;
  scope: string;
  reopen: () => Promise<unknown>;
  site?: boolean;
  show?: () => Promise<unknown>;
};
export type Reach = {
  path: string;
  what: string;
  had: number;
  missed: string[];
  covered: string[];
};
type Query = { what: string; query: string; hovers?: boolean; edges?: boolean };

const gather = (page: Stage, scope: string, { query, hovers = false, edges = false }: Query) =>
  page.evaluate(
    ({ scope, query, hovers, edges, most, near }) => {
      const { hands, guard, reticle } = window;
      const kinds = new Map<string, HTMLElement[]>();
      for (const el of document.querySelectorAll<HTMLElement>(scope)) {
        if (!el.matches(query) && !(hovers && (hands.hovered.has(el) || hands.cut(el)))) continue;
        if (el.closest('[inert]') || !reticle.visible(el)) continue;
        if ((el as HTMLButtonElement).disabled || el.ariaDisabled === 'true') continue;
        const name = guard.selector(el);
        const { left, right } = el.getBoundingClientRect();
        const far = left > near && innerWidth - right > near;
        if (edges && far && hands.tried.has(`${query} ${name}`)) continue;
        kinds.set(name, [...(kinds.get(name) ?? []), el]);
      }
      if (edges && innerWidth <= near * 2)
        for (const name of kinds.keys()) hands.tried.add(`${query} ${name}`);
      const middle = (el: Element) => {
        const { left, right } = el.getBoundingClientRect();
        return (left + right) / 2;
      };
      hands.targets = [...kinds.values()].flatMap((els) => {
        if (els.length <= most) return els;
        const across = edges ? [...els].sort((a, b) => middle(a) - middle(b)) : els;
        return [across[0], across[across.length - 1]];
      });
      return hands.targets.map((el) => guard.selector(el));
    },
    { scope, query, hovers, edges, most: PER_KIND, near: NEAR }
  );

const present = (page: Stage, index: number) =>
  page.evaluate((i) => !!window.hands.targets[i]?.isConnected, index);

export const moved = (page: Stage, where: Where) => {
  const { pathname, search } = new URL(page.url());
  return pathname + search !== where.path;
};

const inTheWay = (page: Stage, index: number) =>
  page.evaluate((i) => {
    const { hands } = window;
    const target = hands.targets[i];
    return hands
      .layers()
      .some(
        (el) => !hands.steady.has(el) && !el.matches('[role="tooltip"]') && !el.contains(target)
      );
  }, index);

const aim = (page: Stage, index: number, alone = false) =>
  page.evaluate(
    async ([i, alone]) => {
      const until = performance.now() + 400;
      while (
        alone &&
        window.hands.layers().some((el) => !window.hands.steady.has(el)) &&
        performance.now() < until
      )
        await new Promise((done) => setTimeout(done, 8));
      window.hands.before = new Set([...window.hands.steady, ...window.hands.layers()]);
      const el = window.hands.targets[i as number] as HTMLElement | undefined;
      if (!el?.isConnected) return null;
      el.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
      const box = el.getBoundingClientRect();
      if (box.width < 1 || box.height < 1) return null;
      for (const [x, y] of [
        [0.5, 0.5],
        [0.15, 0.5],
        [0.85, 0.5],
        [0.5, 0.15],
        [0.5, 0.85]
      ]) {
        const at = { x: box.left + box.width * x, y: box.top + box.height * y };
        const hit = document.elementFromPoint(at.x, at.y);
        const label = hit?.closest('label');
        if (hit && (el.contains(hit) || (el.matches('input') && label?.contains(el)))) return at;
      }
      return null;
    },
    [index, alone] as const
  );

export async function each(
  page: Stage,
  where: Where,
  reached: Reach[],
  query: Query,
  run: (index: number, at: { x: number; y: number }) => Promise<unknown>
) {
  if (moved(page, where)) await where.reopen();
  const names = await gather(page, where.scope, query);
  const missed: string[] = [];
  const covered: string[] = [];
  const back = async (i: number) =>
    (await present(page, i)) || (await gather(page, where.scope, query))[i] === names[i];
  for (let i = 0; i < names.length; i++) {
    if (moved(page, where)) await where.reopen();
    let there = await back(i);
    let at = there ? await aim(page, i, query.hovers) : null;
    if (!at && (!there || (await inTheWay(page, i)))) {
      await where.reopen();
      there = await back(i);
      at = there ? await aim(page, i, query.hovers) : null;
    }
    if (at) await run(i, at);
    else if (there && !(await inTheWay(page, i))) covered.push(names[i]);
    else missed.push(names[i]);
  }
  const had = names.length - covered.length;
  if (names.length) reached.push({ path: where.path, what: query.what, had, missed, covered });
}

export const quiet = (page: Stage) =>
  page.evaluate(async () => {
    const frame = () => new Promise((done) => requestAnimationFrame(done));
    await frame();
    for (const animation of document.getAnimations()) {
      const end = animation.effect?.getComputedTiming().endTime;
      if (typeof end === 'number' && Number.isFinite(end)) animation.finish();
    }
    await frame();
  });

export const away = (page: Stage) => page.mouse.move(AWAY.x, AWAY.y);

const offscreen = (page: Stage, index: number, tip: boolean) =>
  page.evaluate(
    async ([i, tip]) => {
      const found: Finding[] = [];
      const trigger = window.hands.targets[i as number];
      const frame = () => new Promise((done) => requestAnimationFrame(done));
      let layers: HTMLElement[] = [];
      const until = performance.now() + (tip ? 40 : 250);
      for (let n = 0; !layers.length && (n < 6 || performance.now() < until); n++) {
        await frame();
        layers = window.hands.layers().filter((el) => !window.hands.before.has(el));
      }
      if (!layers.length) return found;
      await frame();
      for (const animation of document.getAnimations()) {
        const end = animation.effect?.getComputedTiming().endTime;
        if (typeof end === 'number' && Number.isFinite(end)) animation.finish();
      }
      await frame();
      const wide = document.documentElement.clientWidth;
      for (const layer of layers) {
        const box = layer.getBoundingClientRect();
        const past = Object.entries({
          left: -box.left,
          right: box.right - wide,
          top: -box.top,
          bottom: box.bottom - window.innerHeight
        }).sort((a, b) => b[1] - a[1])[0];
        if (past[1] > 0.5)
          found.push({
            check: 'offscreen-layer',
            at: window.guard.selector(trigger),
            detail: `opens ${window.guard.selector(layer)}, ${box.width.toFixed(0)} by ${box.height.toFixed(0)}px, ${past[1].toFixed(1)}px past the ${past[0]} of the viewport`
          });
      }
      if (tip) {
        const shown = window.hands
          .layers()
          .filter((el) => !window.hands.before.has(el))
          .filter((el) => el.matches('[role="tooltip"], [data-melt-tooltip-content]'))
          .filter((el) => !el.matches('[data-page] [data-pinned] *'));
        const { hovered, cut } = window.hands;
        const hovers = (el: Element) =>
          hovered.has(el) || cut(el) || el.matches('[data-tip], [data-melt-tooltip-trigger]');
        const anchors = [trigger, ...trigger.querySelectorAll('*')].filter(hovers);
        for (let up = trigger.parentElement; up; up = up.parentElement)
          if (hovers(up)) anchors.push(up);
        const away = shown.map((el) => {
          const box = el.getBoundingClientRect();
          return Math.min(
            ...anchors.map((anchor) => {
              const from = anchor.getBoundingClientRect();
              return Math.hypot(
                Math.max(0, box.left - from.right, from.left - box.right),
                Math.max(0, box.top - from.bottom, from.top - box.bottom)
              );
            })
          );
        });
        const nearest = Math.min(...away);
        if (shown.length && nearest > 12)
          found.push({
            check: 'tooltip-anchor',
            at: window.guard.selector(trigger),
            detail: `its tooltip ${JSON.stringify(shown[away.indexOf(nearest)].textContent!.trim().slice(0, 40))} is ${nearest.toFixed(1)}px away`
          });
      }
      return found;
    },
    [index, tip] as const
  );

export async function tooltips(page: Stage, where: Where, reached: Reach[]) {
  const found: Finding[] = [];
  const query = {
    what: `tooltips at ${page.width}`,
    query: TIPS,
    hovers: true,
    edges: true
  };
  await each(page, where, reached, query, async (i, at) => {
    await page.mouse.move(at.x, at.y);
    found.push(...(await offscreen(page, i, true)));
    await away(page);
  });
  return found;
}

export const shut = async (page: Stage) => {
  for (let tries = 0; tries < 3; tries++) {
    const open = await page.evaluate(
      () =>
        window.hands
          .layers()
          .filter((el) => !el.matches('[role="tooltip"]') && !window.hands.steady.has(el)).length
    );
    if (!open) return;
    await page.keyboard.press('Escape');
    await quiet(page);
  }
};

export async function launchers(page: Stage, where: Where, reached: Reach[], openers = LAUNCHERS) {
  const found: Finding[] = [];
  const query = {
    what: `menus at ${page.width}`,
    query: openers,
    edges: true
  };
  await each(page, where, reached, query, async (i, at) => {
    await page.mouse.click(at.x, at.y);
    found.push(...(await offscreen(page, i, false)));
    await shut(page);
    await away(page);
  });
  return found;
}

const nameOf = (page: Stage, index: number) =>
  page.evaluate((i) => window.guard.selector(window.hands.targets[i]), index);

const beside = (page: Stage, index: number) =>
  page.evaluate((i) => window.hands.beside(window.hands.targets[i]), index);

export async function rows(page: Stage, where: Where, reached: Reach[]) {
  const found: Finding[] = [];
  await each(page, where, reached, { what: 'rows', query: ROWS }, async (i, at) => {
    await quiet(page);
    const before = await beside(page, i);
    if (!before.length) return;
    const dims = await page.evaluate(
      (i) => window.hands.targets[i].parentElement!.matches('[data-group="dim"]'),
      i
    );
    await page.mouse.move(at.x, at.y);
    await quiet(page);
    const after = await beside(page, i);
    await away(page);
    for (const [n, { name, looks }] of before.entries()) {
      const now = after[n]?.looks ?? [];
      const part = looks.findIndex((look, k) => look !== now[k]);
      if (part < 0) continue;
      const split = (look = '') => look.split(/, (?![^(]*\))/).filter(Boolean);
      const was = split(looks[part]).filter((one) => !split(now[part]).includes(one));
      const is = split(now[part]).filter((one) => !split(looks[part]).includes(one));
      if (dims && !part && [...was, ...is].every((one) => one.startsWith('opacity '))) continue;
      found.push({
        check: 'hover-shift',
        at: await nameOf(page, i),
        detail: `hovering it turns ${name}${['', '::before', '::after'][part]} from ${was.join(', ') || 'nothing'} to ${is.join(', ') || 'nothing'}`
      });
      break;
    }
  });
  return found;
}

const circle = (page: Stage, index: number) =>
  page.evaluate((i): Finding[] => {
    const el = window.hands.targets[i] as HTMLElement;
    const { rgba, selector } = window.guard;
    const icons = [...el.querySelectorAll('svg')].filter((svg) => window.reticle.visible(svg));
    if (!el.matches('button, [role="button"]') || icons.length !== 1) return [];
    if (el.querySelector('img, [data-tile], .ui-avatar')) return [];
    const spoken = [...el.querySelectorAll('*'), el].some((part) =>
      [...part.childNodes].some(
        (node) =>
          node.nodeType === 3 &&
          node.textContent!.trim() &&
          (part as HTMLElement).offsetWidth > 1 &&
          window.reticle.visible(part)
      )
    );
    if (spoken) return [];
    type Fill = {
      name: string;
      left: number;
      top: number;
      width: number;
      height: number;
      r: number;
    };
    const fills: Fill[] = [];
    const corner = (style: CSSStyleDeclaration, width: number) =>
      style.borderTopLeftRadius.includes('%')
        ? (parseFloat(style.borderTopLeftRadius) / 100) * width
        : parseFloat(style.borderTopLeftRadius);
    const paints = (style: CSSStyleDeclaration) =>
      rgba(style.backgroundColor)[3] > 5 && Number(style.opacity) > 0.02;
    for (const part of [el, ...el.querySelectorAll<HTMLElement>('*:not(svg, svg *)')]) {
      const style = getComputedStyle(part);
      const box = part.getBoundingClientRect();
      if (paints(style) && box.width > 8 && box.height > 8)
        fills.push({
          name: selector(part),
          left: box.left,
          top: box.top,
          width: box.width,
          height: box.height,
          r: corner(style, box.width)
        });
      for (const pseudo of ['::before', '::after']) {
        const own = getComputedStyle(part, pseudo);
        if (own.content === 'none' || own.content === 'normal' || !paints(own)) continue;
        const width = parseFloat(own.width);
        const height = parseFloat(own.height);
        if (!(width > 8) || !(height > 8)) continue;
        fills.push({
          name: selector(part) + pseudo,
          left: box.left + (parseFloat(own.left) || 0),
          top: box.top + (parseFloat(own.top) || 0),
          width,
          height,
          r: corner(own, width)
        });
      }
    }
    const fill = fills.sort((a, b) => b.width * b.height - a.width * a.height)[0];
    if (!fill) return [];
    const icon = icons[0].getBoundingClientRect();
    const x = icon.left + icon.width / 2 - fill.left - fill.width / 2;
    const y = icon.top + icon.height / 2 - fill.top - fill.height / 2;
    const button = el.getBoundingClientRect();
    const past = Math.max(
      button.left - fill.left,
      button.top - fill.top,
      fill.left + fill.width - button.right,
      fill.top + fill.height - button.bottom
    );
    const wrong = [
      Math.abs(fill.width - fill.height) > 1 && 'not square',
      past > 1 && `${past.toFixed(1)}px past its button`,
      Math.max(Math.abs(x), Math.abs(y)) > 1 && 'off centre'
    ].filter(Boolean);
    if (!wrong.length) return [];
    return [
      {
        check: 'icon-circle',
        at: selector(el),
        detail: `${wrong.join(', ')}: the fill is ${fill.width.toFixed(1)} by ${fill.height.toFixed(1)}px with radius ${fill.r.toFixed(1)}px, the icon sits ${x.toFixed(1)}px, ${y.toFixed(1)}px off its centre`
      }
    ];
  }, index);

type Step = 'rest' | 'pointer' | 'blur' | 'keyboard';

const ringStep = (page: Stage, index: number, step: Step) =>
  page.evaluate(
    ([i, step]): Finding[] => {
      const el = window.hands.targets[i as number] as HTMLElement;
      const { rings, rgba, near, selector, token, doubled } = window.guard;
      if (!el?.isConnected) return [];
      if (step === 'blur') (document.activeElement as HTMLElement | null)?.blur();
      for (const animation of document.getAnimations()) {
        const end = animation.effect?.getComputedTiming().endTime;
        if (typeof end === 'number' && Number.isFinite(end)) animation.finish();
      }
      const around: Element[] = [el];
      for (let up = el.parentElement, n = 0; up && n < 3; up = up.parentElement, n++)
        if (up.childElementCount <= 4) around.push(up);
      around.push(
        ...[...(el.parentElement?.children ?? [])].filter((beside) => beside !== el).slice(0, 12)
      );
      around.push(...[...el.querySelectorAll('*:not(svg *)')].slice(0, 20));
      const holder = el.closest(
        '.ui-textbox, [role="group"], [role="radiogroup"], [role="tablist"]'
      );
      if (holder)
        around.push(holder, ...holder.querySelectorAll('[class*="focus-ring"], [data-indicator]'));
      if (el.matches('input'))
        for (const beside of el.parentElement!.children)
          if (beside.matches('[aria-hidden="true"]')) around.push(...beside.children);
      const now = new Map<string, { width: number; color: string; kind: string; at: Element }>();
      for (const [n, part] of around.entries())
        for (const pseudo of ['', '::before', '::after']) {
          const style = getComputedStyle(part, pseudo || undefined);
          if (pseudo && (style.content === 'none' || style.content === 'normal')) continue;
          if (style.opacity === '0') continue;
          for (const ring of rings(style))
            now.set(`${n}${pseudo} ${ring.kind} ${ring.width} ${ring.color}`, {
              ...ring,
              at: part
            });
        }
      if (step === 'rest' || step === 'blur') {
        window.hands.rest = new Set(now.keys());
        const still = [...now.values()];
        for (let up = el.parentElement, n = 0; up && n < 12; up = up.parentElement, n++)
          still.push(...rings(getComputedStyle(up)).map((ring) => ({ ...ring, at: up })));
        window.hands.still = still.map(({ kind, width, color }) => ({
          kind,
          width,
          color: rgba(color)
        }));
        return [];
      }
      const fresh = [...now]
        .filter(([key]) => !window.hands.rest?.has(key))
        .map(([, ring]) => ring);
      const focus = ['--focus-ring', '--focus-ring-color'].map((name) => token(el, name));
      const edges = ['--control-ring', '--control-ring-hover'].map((name) => token(el, name));
      const loud = fresh.filter(
        ({ kind, width, color }) =>
          kind === 'outline' ||
          (kind === 'ring' &&
            !edges.some((one) => near(one, rgba(color))) &&
            (width >= 1.5 || focus.some((one) => near(one, rgba(color)))))
      );
      const say = (ring: { width: number; color: string; kind: string }) => {
        const [r, g, b, a] = rgba(ring.color);
        return `${ring.width}px ${ring.kind} in rgba(${r}, ${g}, ${b}, ${(a / 255).toFixed(2)})`;
      };
      if (step === 'pointer')
        return loud.length
          ? [
              {
                check: 'pointer-ring',
                at: selector(el),
                detail: `keeps a ${say(loud[0])} after a click`
              }
            ]
          : [];
      if (document.activeElement !== el || !el.matches(':focus-visible')) return [];
      const ringed = (edge: Edge) =>
        edge.kind === 'outline' && focus.some((one) => near(one, edge.color));
      const resting = (edge: Edge) =>
        edge.kind !== 'outline' &&
        (window.hands.still ?? []).some(
          (one) => one.kind === edge.kind && one.width === edge.width && near(one.color, edge.color)
        );
      const control = (outer?: Element) =>
        !!outer?.matches(
          'input, textarea, select, button, .ui-textbox, .ui-control, .trigger, [role="button"], [role="combobox"], [role="textbox"], [role="switch"], [role="checkbox"], [role="radio"]'
        );
      const withFocus = (a: Edge, b: Edge, outer?: Element) =>
        (ringed(a) && control(outer)) || !((ringed(a) && resting(b)) || (ringed(b) && resting(a)));
      const found: Finding[] = doubled(new Set([el, ...around]), undefined, withFocus).map(
        (one) => ({
          ...one,
          detail: `on focus, ${one.detail}`
        })
      );
      const ring =
        loud[0] ??
        fresh.find(({ width }) => width >= 1) ??
        [...now.values()].find(
          ({ kind, color }) => kind === 'outline' && focus.some((one) => near(one, rgba(color)))
        );
      const active = el.getAttribute('aria-activedescendant');
      if (!ring && active && document.getElementById(active)) return found;
      if (!ring)
        return [
          ...found,
          { check: 'keyboard-ring', at: selector(el), detail: 'shows no ring on keyboard focus' }
        ];
      const own = rgba(ring.color);
      const accents = ['', '-solid', '-hover', '-solid-hover', '-6', '-7', '-8', '-9'].map((name) =>
        token(el, `--accent${name}`)
      );
      const accent = accents.some(
        (one) => one[3] > 5 && [0, 1, 2].every((k) => Math.abs(one[k] - own[k]) <= 6)
      );
      if (accent)
        found.push({
          check: 'keyboard-ring',
          at: focus.some((one) => near(one, own)) ? ':focus-visible' : selector(el),
          detail: `the ring of ${selector(el)} is a ${say(ring)}, an accent colour`
        });
      return found;
    },
    [index, step] as const
  );

const marks = (page: Stage) =>
  page.evaluate(
    () =>
      `${document.documentElement.className} ${document.querySelectorAll('[aria-pressed="true"]').length}`
  );

async function regained(page: Stage, where: Where, query: Query, index: number, name: string) {
  await where.reopen();
  return (await gather(page, where.scope, query))[index] === name;
}

export async function presses(page: Stage, where: Where, reached: Reach[]) {
  const found: Finding[] = [];
  const query = { what: 'buttons and fields', query: `${BUTTONS}, ${FIELDS}` };
  await each(page, where, reached, query, async (i, at) => {
    await page.mouse.move(at.x, at.y);
    await quiet(page);
    const [round, , field] = await Promise.all([
      circle(page, i),
      ringStep(page, i, 'rest'),
      page.evaluate(([i, fields]) => window.hands.targets[i as number].matches(fields as string), [
        i,
        FIELDS
      ] as const)
    ]);
    found.push(...round);
    const [name, before] = where.site ? [await nameOf(page, i), await marks(page)] : ['', ''];
    if (!field) {
      await page.mouse.down();
      await page.mouse.up();
      await away(page);
      if (moved(page, where)) return where.reopen();
      await quiet(page);
      if (where.site && (await marks(page)) !== before) {
        await page.mouse.click(at.x, at.y);
        await away(page);
        await quiet(page);
      }
      found.push(...(await ringStep(page, i, 'pointer')));
      await shut(page);
      const lost = where.site && (!(await present(page, i)) || (await marks(page)) !== before);
      if (lost && !(await regained(page, where, query, i, name))) return;
    } else await away(page);
    await ringStep(page, i, 'blur');
    const ready = await page.evaluate((i) => {
      const el = window.hands.targets[i] as HTMLElement;
      if (!el.isConnected || el.tabIndex < 0) return false;
      el.focus({ preventScroll: true });
      return document.activeElement === el;
    }, i);
    if (!ready) return;
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Tab');
    await quiet(page);
    found.push(...(await ringStep(page, i, 'keyboard')));
    await shut(page);
  });
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  return found;
}
