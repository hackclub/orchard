import type { Finding } from './checks';
import { away, each, LAUNCHERS, quiet, shut, type Reach, type Where } from './hands';
import type { Stage } from './visit';

const LONG = 400;
const SLOW_BY_DESIGN = 'sheet|island';
const NAV_ITEMS = 'a[href], button:is([aria-current], [aria-pressed], [aria-selected])';

export const setMotion = (page: Stage, level: 'full' | 'off') =>
  page.evaluate((level) => {
    const { classList } = document.documentElement;
    classList.toggle('motion-full', level === 'full');
    classList.toggle('motion-reduce', level === 'off');
    classList.toggle('motion-off', level === 'off');
    for (const animation of document.getAnimations())
      if (animation.effect?.getComputedTiming().endTime === Infinity) animation.pause();
  }, level);

export const longMotion = (page: Stage, scope = '[data-page] *, [popover], dialog') =>
  page.evaluate(
    ([long, exempt, scope]) => {
      const found: Finding[] = [];
      const slow = new RegExp(exempt as string, 'i');
      const ms = (value: string) =>
        value.split(', ').map((one) => parseFloat(one) * (one.endsWith('ms') ? 1 : 1000));
      const clock = (style: CSSStyleDeclaration, time: number) =>
        time >= 2000 && style.animationTimingFunction === 'linear';
      const own = (el: Element) => {
        for (let up: Element | null = el; up; up = up.parentElement)
          if (slow.test([...up.classList].join(' ')) && !up.matches('.layer')) return true;
        return false;
      };
      for (const el of document.querySelectorAll(scope as string)) {
        if (!(el instanceof HTMLElement) || !window.reticle.visible(el) || own(el)) continue;
        for (const pseudo of ['', '::before', '::after']) {
          const style = getComputedStyle(el, pseudo || undefined);
          if (pseudo && (style.content === 'none' || style.content === 'normal')) continue;
          const names = style.transitionProperty.split(', ');
          const times = ms(style.transitionDuration);
          const worst = names
            .map((name, i) => [name, times[i % times.length]] as const)
            .filter(([name]) => name !== 'none')
            .sort((a, b) => b[1] - a[1])[0];
          const turns = style.animationIterationCount.split(', ');
          const runs = ms(style.animationDuration);
          const animated = style.animationName
            .split(', ')
            .map((name, i) => [name, runs[i % runs.length], turns[i % turns.length]] as const)
            .filter(
              ([name, time, count]) =>
                name !== 'none' && count !== 'infinite' && !clock(style, time)
            )
            .sort((a, b) => b[1] - a[1])[0];
          for (const [kind, one] of [
            ['transition of', worst],
            ['animation', animated]
          ] as const)
            if (one && one[1] > (long as number))
              found.push({
                check: 'long-motion',
                at: window.guard.selector(el) + pseudo,
                detail: `${kind} ${one[0].replace(/\bs(?:velte)?-[a-z0-9]+-/i, '')} runs ${Math.round(one[1])}ms`
              });
        }
      }
      return found;
    },
    [LONG, SLOW_BY_DESIGN, scope] as const
  );

const watchLayer = (page: Stage, index: number, closing: boolean) =>
  page.evaluate(
    ([i, closing, long, exempt]) => {
      const trigger = window.hands.targets[i as number];
      const before = new Set(window.hands.layers());
      const frame = () => new Promise((done) => requestAnimationFrame(done));
      const at = window.guard.selector(trigger);
      const { layer: opened } = window.hands;
      const state = (el: HTMLElement) => {
        const box = el.getBoundingClientRect();
        const style = getComputedStyle(el);
        const shown =
          box.width > 0 && el.checkVisibility({ visibilityProperty: true }) && el.isConnected;
        return { box, opacity: shown ? Number(style.opacity) : 0, clip: style.clipPath };
      };
      const apart = (a: ReturnType<typeof state>, b: ReturnType<typeof state>) => {
        if (a.opacity < 0.01 && b.opacity < 0.01) return false;
        return (
          Math.abs(a.opacity - b.opacity) > 0.02 ||
          a.clip !== b.clip ||
          (['left', 'right', 'top', 'bottom'] as const).some(
            (side) => Math.abs(a.box[side] - b.box[side]) > 0.75
          )
        );
      };
      const running = (el: HTMLElement) =>
        document.getAnimations().filter((animation) => {
          const effect = animation.effect as KeyframeEffect | null;
          const end = effect?.getComputedTiming().endTime;
          return (
            effect?.target === el && typeof end === 'number' && Number.isFinite(end) && end > 0
          );
        });
      const run = async () => {
        const found: Finding[] = [];
        let layer: HTMLElement | undefined;
        if (closing) layer = opened;
        const input = new Promise((done) =>
          addEventListener(closing ? 'keydown' : 'click', done, { capture: true, once: true })
        );
        await input;
        for (let tries = 0; !closing && tries < 20 && !layer; tries++) {
          layer = [...document.querySelectorAll<HTMLElement>(':popover-open, dialog[open]')].find(
            (el) => !before.has(el) && !el.matches('[role="tooltip"]') && el.offsetWidth > 0
          );
          if (!layer) await frame();
        }
        if (!layer) return found;
        let moving = running(layer);
        for (let tries = 0; tries < 20 && !moving.length; tries++) {
          await frame();
          moving = running(layer);
        }
        window.hands.layer = layer;
        const what = `${window.guard.selector(layer)} ${closing ? 'closes' : 'opens'}`;
        if (!moving.length) {
          const stays = closing && layer.matches(':popover-open, [open]');
          if (!stays && (layer.isConnected || closing))
            found.push({ check: 'motion-speed', at, detail: `${what} at once, with no movement` });
          return found;
        }
        const seek = (ms: number) => {
          for (const animation of moving) {
            const end = Number(animation.effect!.getComputedTiming().endTime);
            animation.pause();
            animation.currentTime = Math.min(ms, end - 0.01);
          }
          return state(layer!);
        };
        const limit = closing ? 180 : 260;
        const first = seek(0);
        const early = seek(40);
        const late = seek(limit);
        const last = seek(1e6);
        const end = Math.max(
          ...moving.map((animation) => Number(animation.effect!.getComputedTiming().endTime))
        );
        if (!apart(early, last))
          found.push({
            check: 'motion-speed',
            at,
            detail: `${what} within 40ms, a pop`
          });
        if (apart(late, last))
          found.push({
            check: 'motion-speed',
            at,
            detail: `${what} in ${Math.round(end)}ms and is still moving at ${limit}ms, opacity ${late.opacity.toFixed(2)}, ${Math.max(Math.abs(late.box.width - last.box.width), Math.abs(late.box.height - last.box.height), Math.abs(late.box.top - last.box.top), Math.abs(late.box.left - last.box.left)).toFixed(1)}px to go`
          });
        if (end > (long as number) && !new RegExp(exempt as string, 'i').test(layer.className))
          found.push({
            check: 'long-motion',
            at,
            detail: `${what} in ${Math.round(end)}ms`
          });
        const middle = (last.box.left + last.box.right) / 2;
        const wide = document.documentElement.clientWidth;
        const modal =
          layer.matches('dialog:modal') &&
          (Math.abs(middle - wide / 2) <= 2 ||
            Math.min(last.box.left, wide - last.box.right) <= 16);
        if (!closing && !layer.dataset.growEdge && !modal) {
          const field = trigger.matches('input') && trigger.closest('.ui-control');
          const from = (field || trigger).getBoundingClientRect();
          const gap = Math.hypot(
            Math.max(0, first.box.left - from.right, from.left - first.box.right),
            Math.max(0, first.box.top - from.bottom, from.top - first.box.bottom)
          );
          if (gap > 1)
            found.push({
              check: 'motion-origin',
              at,
              detail: `${what} from a first frame ${gap.toFixed(1)}px away from its trigger`
            });
        }
        for (const animation of moving)
          try {
            animation.finish();
          } catch {
            animation.cancel();
          }
        return found;
      };
      window.hands.motion = run();
    },
    [index, closing, LONG, SLOW_BY_DESIGN] as const
  );

const watched = (page: Stage) =>
  page.evaluate(() =>
    Promise.race([
      window.hands.motion ?? [],
      (async () => {
        for (let frames = 0; frames < 90; frames++)
          await new Promise((done) => requestAnimationFrame(done));
        return [] as Finding[];
      })()
    ])
  );

export async function layerMotion(page: Stage, where: Where, reached: Reach[]) {
  const found: Finding[] = [];
  const query = { what: 'menu motion', query: LAUNCHERS };
  await each(page, where, reached, query, async (i, at) => {
    await watchLayer(page, i, false);
    await page.mouse.click(at.x, at.y);
    found.push(...(await watched(page)));
    if (
      await page.evaluate(() => window.hands.layers().some((el) => !window.hands.steady.has(el)))
    ) {
      await watchLayer(page, i, true);
      await page.keyboard.press('Escape');
      found.push(...(await watched(page)));
    }
    await shut(page);
    await away(page);
  });
  return found;
}

const gatherGroups = (page: Stage, scope: string, only?: number) =>
  page.evaluate(
    ([scope, items, only]) => {
      const kinds = new Map<string, { el: Element; items: HTMLElement[] }[]>();
      for (const el of document.querySelectorAll(scope)) {
        if (!el.matches('[role="tablist"], [role="radiogroup"], nav')) continue;
        if (!window.reticle.visible(el) || el.closest('[inert]')) continue;
        const own = [
          ...el.querySelectorAll<HTMLElement>(
            el.matches('nav') ? items : '[role="tab"], [role="radio"]'
          )
        ].filter(
          (item) =>
            window.reticle.visible(item) &&
            !(item as HTMLButtonElement).disabled &&
            !item.hasAttribute('aria-haspopup')
        );
        if (own.length < 2) continue;
        const name = window.guard.selector(el);
        kinds.set(name, [...(kinds.get(name) ?? []), { el, items: own }]);
      }
      window.selection.groups = [...kinds.values()]
        .flatMap((all) => (all.length > 2 ? [all[0], all[all.length - 1]] : all))
        .filter((_, g) => only === undefined || g === only);
      return window.selection.groups.map(({ el, items }) => ({
        at: window.guard.selector(el),
        items: items.length
      }));
    },
    [scope, NAV_ITEMS, only] as const
  );

type Paint = { item: number; color: number[]; alpha: number; part: Element };

declare global {
  interface Window {
    selection: {
      groups: { el: Element; items: HTMLElement[] }[];
      paints: (group: { el: Element; items: HTMLElement[] }, most?: number) => Paint[];
      chosen: (items: HTMLElement[]) => number;
      frames: { at: number; groups: Paint[][] }[];
      stop: boolean;
      rest: Paint[][];
    };
  }
}

export function installSelection() {
  const chosen = (items: HTMLElement[]) =>
    items.findIndex((item) =>
      item.matches(
        '[aria-selected="true"], [aria-checked="true"], [aria-pressed="true"], [aria-current]:not([aria-current="false"]), :checked'
      )
    );
  const paints = ({ el, items }: { el: Element; items: HTMLElement[] }, most = Infinity) => {
    const { rgba } = window.guard;
    const found: Paint[] = [];
    const boxes = items.map((item) => item.getBoundingClientRect());
    const opacity = (part: Element) => {
      let value = 1;
      for (let up: Element | null = part; up && up !== el.parentElement; up = up.parentElement)
        value *= Number(getComputedStyle(up).opacity);
      return value;
    };
    const parts = [...el.querySelectorAll('*:not(svg, svg *)')].slice(0, most);
    for (const part of parts) {
      const box = part.getBoundingClientRect();
      const holder = items.findIndex((item) => item === part || item.contains(part));
      if (holder < 0 && items.some((item) => part.contains(item))) continue;
      if (holder < 0 && part.closest('a[href], button')) continue;
      for (const pseudo of holder >= 0 && items[holder] === part
        ? ['', '::before', '::after']
        : ['']) {
        const style = getComputedStyle(part, pseudo || undefined);
        if (pseudo && (style.content === 'none' || style.content === 'normal')) continue;
        const color = rgba(style.backgroundColor);
        if (color[3] <= 5) continue;
        const wide = pseudo ? parseFloat(style.width) || 0 : box.width;
        let item = holder;
        if (item < 0) {
          const middle = [(box.left + box.right) / 2, (box.top + box.bottom) / 2];
          const away = (at: DOMRect) =>
            Math.hypot(
              Math.max(0, at.left - middle[0], middle[0] - at.right),
              Math.max(0, at.top - middle[1], middle[1] - at.bottom)
            );
          item = boxes.reduce((best, at, i) => (away(at) < away(boxes[best]) ? i : best), 0);
        }
        if (wide < boxes[item].width * 0.5) continue;
        const own = pseudo ? Number(style.opacity) : 1;
        found.push({ item, color, alpha: (color[3] / 255) * opacity(part) * own, part });
      }
    }
    return found;
  };
  window.selection = { groups: [], paints, chosen, frames: [], stop: false, rest: [] };
}

const chosen = (page: Stage, group: number, item: number) =>
  page.evaluate(
    async ([g, i]) => {
      const { selection } = window;
      for (let frames = 0; frames < 150; frames++) {
        const { el, items } = selection.groups[g];
        if (!el.isConnected) return 'gone';
        if (selection.chosen(items) === i) return 'chosen';
        await new Promise((done) => requestAnimationFrame(done));
      }
      return 'other';
    },
    [group, item] as const
  );

async function landed(page: Stage, where: Where, group: number, item: number, only?: number) {
  let now = await chosen(page, group, item);
  if (!where.show) return now === 'chosen';
  await page.evaluate(async (g) => {
    const { el } = window.selection.groups[g];
    for (let frames = 0; el.isConnected && frames < 60; frames++)
      await new Promise((done) => requestAnimationFrame(done));
  }, group);
  await where.show();
  if (!(await gatherGroups(page, where.scope, only))[group]) return false;
  now = await chosen(page, group, item);
  return now === 'chosen';
}

async function chooseTwice(page: Stage, where: Where, missed: Set<number>, only?: number) {
  if (!where.site)
    await page.evaluate(() => {
      const hold = (event: Event) => {
        if ((event.target as Element).closest?.('a[href]')) event.preventDefault();
      };
      document.addEventListener('click', hold, true);
    });
  const groups = await gatherGroups(page, where.scope, only);
  if (!groups.length) return { groups, found: [] };
  const spot = (g: number, i: number) =>
    page.evaluate(
      ([g, i]) => {
        const item = window.selection.groups[g]?.items[i];
        if (!item?.isConnected) return null;
        const seen = item.getBoundingClientRect();
        if (seen.top < 60 || seen.bottom > innerHeight - 10)
          item.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
        const box = item.getBoundingClientRect();
        const at = { x: box.left + box.width / 2, y: box.top + box.height / 2 };
        const hit = document.elementFromPoint(at.x, at.y);
        return hit && (item.contains(hit) || hit.contains(item) || hit.closest('label'))
          ? at
          : null;
      },
      [g, i] as const
    );
  const click = async (g: number, i: number) => {
    const at = await spot(g, i);
    if (at) await page.mouse.click(at.x, at.y);
    else missed.add(g);
    await away(page);
    if (where.site && !(await landed(page, where, g, i, only))) missed.add(g);
    await shut(page);
  };
  const pick = groups.map(({ items }) => [0, Math.min(items - 1, 2)]);
  for (const [g, [a]] of pick.entries()) await click(g, a);
  await quiet(page);
  await page.waitForTimeout(60);
  await quiet(page);
  await page.evaluate(() => {
    const { selection } = window;
    selection.frames = [];
    selection.stop = false;
    const sample = () => {
      if (selection.stop) return;
      setTimeout(() => requestAnimationFrame(sample), 12);
      selection.frames.push({
        at: performance.now(),
        groups: selection.groups.map((group) => selection.paints(group, 160))
      });
    };
    requestAnimationFrame(sample);
  });
  for (const [g, [, b]] of pick.entries()) await click(g, b);
  await page.waitForTimeout(600);
  if (where.site) await quiet(page);
  else if (new URL(page.url()).pathname !== where.path) {
    for (const g of groups.keys()) missed.add(g);
    await where.reopen();
    return { groups, found: [] };
  }
  const gone = await page.evaluate(() =>
    window.selection.groups.flatMap(({ el }, g) => (el.isConnected ? [] : [g]))
  );
  for (const g of gone) missed.add(g);
  const found = await page.evaluate((): Finding[] => {
    const { selection, guard } = window;
    selection.stop = true;
    const found: Finding[] = [];
    const same = (a: number[], b: number[]) => [0, 1, 2].every((k) => Math.abs(a[k] - b[k]) <= 10);
    selection.rest = selection.groups.map((group) => selection.paints(group));
    selection.groups.forEach((group, g) => {
      const at = guard.selector(group.el);
      const last = selection.rest[g];
      const now = selection.chosen(group.items);
      if (now < 0 || !group.el.isConnected) return;
      const plain = (paint: Paint) =>
        last.some((other) => other.item !== now && same(other.color, paint.color)) &&
        group.items.length > 2 &&
        last.filter((other) => same(other.color, paint.color)).length >= group.items.length;
      const mark = last
        .filter((paint) => paint.item === now && !plain(paint))
        .sort((a, b) => b.alpha - a.alpha)[0];
      if (!mark) return;
      const lit = (paints: Paint[], share: number) =>
        new Set(
          paints
            .filter(({ color, alpha }) => same(color, mark.color) && alpha >= mark.alpha * share)
            .map(({ item }) => item)
        );
      const end = lit(last, 0.25);
      if (end.size > 1)
        found.push({
          check: 'double-highlight',
          at,
          detail: `${end.size} items stay highlighted 600ms after a click`
        });
      let from = 0;
      let to = 0;
      for (const { at: time, groups } of selection.frames) {
        if (lit(groups[g], 0.9).size < 2) continue;
        from ||= time;
        to = time;
      }
      if (to && end.size <= 1)
        found.push({
          check: 'double-highlight',
          at,
          detail: `two items are fully highlighted at once for ${Math.round(to - from)}ms of the change`
        });
    });
    return found;
  });
  for (const [g, { items }] of groups.entries())
    for (let i = 0; i < Math.min(items, 4); i++) {
      const at = await spot(g, i);
      if (at) await page.mouse.move(at.x, at.y);
    }
  await away(page);
  await quiet(page);
  await page.waitForTimeout(60);
  await quiet(page);
  found.push(
    ...(await page.evaluate((): Finding[] => {
      const { selection, guard } = window;
      return selection.groups.flatMap((group, g) => {
        const now = selection.paints(group);
        const left = now.find(
          (paint) =>
            paint.alpha > 0.03 &&
            !selection.rest[g].some(
              (was) => was.part === paint.part && Math.abs(was.alpha - paint.alpha) < 0.05
            )
        );
        return left && group.el.isConnected
          ? [
              {
                check: 'double-highlight' as const,
                at: guard.selector(group.items[left.item]),
                detail: `keeps a hover fill of ${(left.alpha * 100).toFixed(0)}% after the pointer leaves`
              }
            ]
          : [];
      });
    }))
  );
  return { groups, found };
}

export async function selection(page: Stage, where: Where, reached: Reach[]) {
  const missed = new Set<number>();
  const { groups, found } = await chooseTwice(page, where, missed);
  if (!groups.length) return [];
  const lost: string[] = [];
  if (groups.length > 1)
    for (const g of missed) {
      const again = new Set<number>();
      await where.reopen();
      const alone = await chooseTwice(page, where, again, g);
      found.push(...alone.found);
      if (again.size || !alone.groups.length) lost.push(groups[g].at);
    }
  else lost.push(...[...missed].map((g) => groups[g].at));
  if (where.site) await where.reopen();
  reached.push({
    path: where.path,
    what: 'tab sets and navs',
    had: groups.length,
    missed: lost,
    covered: []
  });
  return found;
}
