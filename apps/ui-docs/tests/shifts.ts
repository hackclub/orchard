import type { Page } from '@playwright/test';

const SLOW = {
  offline: false,
  latency: 120,
  downloadThroughput: 1_250_000,
  uploadThroughput: -1
};

export async function throttle(page: Page) {
  const link = await page.context().newCDPSession(page);
  await link.send('Network.enable');
  await link.send('Network.emulateNetworkConditions', SLOW);
  await link.send('Emulation.setCPUThrottlingRate', { rate: 2 });
}

export async function watchShifts(page: Page) {
  await page.addInitScript(() => {
    const shifts: string[] = [];
    const swaps: number[] = [];
    const seen: { at: number; text: string }[] = [];
    Object.assign(window, { shifts, swaps, seen });
    document.fonts.addEventListener('loadingdone', () => swaps.push(performance.now()));
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        const { value, sources } = entry as PerformanceEntry & {
          value: number;
          sources: { node: Node | null; previousRect: DOMRect; currentRect: DOMRect }[];
        };
        const logs = sources.every(({ node }) =>
          (node instanceof Element ? node : node?.parentElement)?.closest('[role="log"]')
        );
        if (sources.length && logs) continue;
        const at = sources.slice(0, 2).map(({ node, previousRect: a, currentRect: b }) => {
          const el = node instanceof Element ? node : node?.parentElement;
          const up = el?.parentElement;
          return `${up?.localName}.${up?.classList[0]}>${el?.localName}.${el?.classList[0]} ${[a.x, a.y, a.width, a.height].map(Math.round)} to ${[b.x, b.y, b.width, b.height].map(Math.round)}`;
        });
        seen.push({ at: entry.startTime, text: `${value.toFixed(4)} ${at.join('; ')}` });
      }
    }).observe({ type: 'layout-shift', buffered: true });
  });
}

export const shiftsOf = (page: Page) =>
  page.evaluate(() => {
    const { swaps, seen } = window as unknown as {
      swaps: number[];
      seen: { at: number; text: string }[];
    };
    return seen
      .filter(({ at }) => !swaps.some((swap) => at > swap - 400 && at < swap + 100))
      .map(({ text }) => text);
  });

type Still = { apart: (own: string | null) => void; stop: () => string[] };

export async function watchPlaces(page: Page) {
  await page.evaluate(async () => {
    const all = [
      ...document.querySelectorAll<HTMLElement>('main *, [data-page] *, body > div > header *')
    ].filter((el) => el instanceof HTMLElement);
    const LIVE = '[role="log"], [aria-rowcount], [role="dialog"], dialog, [popover]';
    const places = () => {
      const known = new Map<Element, [number, number, number]>();
      const at = (el: HTMLElement): [number, number, number] => {
        const seen = known.get(el);
        if (seen) return seen;
        const up = el.offsetParent as HTMLElement | null;
        const [x, y, depth] = up ? at(up) : [0, 0, 0];
        const own: [number, number, number] = [x + el.offsetLeft, y + el.offsetTop, depth + 1];
        known.set(el, own);
        return own;
      };
      return all.map((el) =>
        el.offsetWidth || el.offsetHeight ? `${at(el)},${el.offsetWidth},${el.offsetHeight}` : ''
      );
    };
    const frame = () => new Promise((done) => requestAnimationFrame(done));
    const rounded = (one: string, two: string) => {
      const [a, b] = [one, two].map((place) => place.split(',').map(Number));
      return a[2] !== b[2] && a.every((value, i) => i === 2 || Math.abs(value - b[i]) <= 1);
    };
    const floats = (el: Element) => {
      for (let up: Element | null = el; up; up = up.parentElement) {
        const { position } = getComputedStyle(up);
        if (position === 'fixed') return true;
        if (position === 'absolute' && up.closest('[aria-hidden="true"]')) return true;
      }
      return false;
    };
    const first = places();
    const restless = new Set<HTMLElement>(
      all.filter((el) => {
        const style = getComputedStyle(el);
        return style.position === 'sticky' || el.closest(LIVE);
      })
    );
    for (const el of all) if (el.parentElement && restless.has(el.parentElement)) restless.add(el);
    for (let i = 0; i < 12; i++) {
      await frame();
      places().forEach((place, at) => place !== first[at] && restless.add(all[at]));
    }
    let own: Element | null = null;
    let base = first;
    const moved = new Set<string>();
    let going = true;
    const look = () => {
      if (!going) return;
      const nows = places();
      all.forEach((el, at) => {
        if (!el.isConnected || restless.has(el) || own?.contains(el)) return;
        const now = nows[at];
        if (now === base[at] || !now || !base[at] || rounded(now, base[at])) return;
        if (el.closest(LIVE) || floats(el)) return;
        const [kind] = [...el.classList].filter((name) => !name.startsWith('s-'));
        moved.add(`${el.localName}.${kind} ${base[at]} to ${now}`);
      });
      requestAnimationFrame(look);
    };
    const still: Still = {
      apart: (selector) => {
        own = selector ? document.querySelector(selector) : null;
        base = places();
      },
      stop: () => {
        going = false;
        return [...moved];
      }
    };
    Object.assign(window, { still });
    requestAnimationFrame(look);
  });
}

export const apart = (page: Page, own: string | null) =>
  page.evaluate((selector) => (window as unknown as { still: Still }).still.apart(selector), own);

export const placesMoved = (page: Page) =>
  page.evaluate(() => (window as unknown as { still: Still }).still.stop());
