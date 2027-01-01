import type { Browser, BrowserContext, Frame, Page } from '@playwright/test';
import { settle } from '../../e2e/helpers';
import { RETICLE } from '../pages';
import { installKit, measure } from './checks';
import { HEIGHT, WIDTHS, type Scheme } from './known';

const NOW = Date.UTC(2026, 5, 10, 9);
const TIP_WAIT = 500;
const LONGEST_WAIT = 400;
const ORIGIN = '/_app/version.json';
const HOST = `<style>
  @keyframes tick { to { transform: translateX(1px) } }
  body { margin: 0; overflow: hidden }
  body::after { content: ''; position: fixed; top: 0; left: 0; width: 1px; height: 1px; background: #000; animation: tick 1s infinite }
  iframe { display: block; border: 0; opacity: 0; width: ${WIDTHS[0]}px; height: ${HEIGHT}px }
</style>
<iframe name="stage"></iframe>`;

export type Stage = Pick<
  Frame,
  'evaluate' | 'getByRole' | 'goto' | 'locator' | 'url' | 'waitForTimeout'
> &
  Pick<Page, 'close' | 'keyboard' | 'mouse'> & { width: number };

function installCalm({ now, tip, longest }: { now: number; tip: number; longest: number }) {
  const read = Storage.prototype.getItem;
  Storage.prototype.getItem = function (key) {
    if (key === 'ui-docs:motion') return 'off';
    if (key === 'ui-docs:scheme') return new URLSearchParams(window.name).get('scheme');
    return read.call(this, key);
  };
  const later = window.setTimeout.bind(window);
  window.setTimeout = ((run: TimerHandler, wait = 0, ...rest: unknown[]) => {
    return wait > longest && wait !== tip ? 0 : later(run, 0, ...rest);
  }) as typeof window.setTimeout;
  window.setInterval = (() => 0) as unknown as typeof window.setInterval;
  const RealDate = Date;
  window.Date = class extends RealDate {
    constructor(...from: unknown[]) {
      super(...((from.length ? from : [now]) as [number]));
    }
    static now() {
      return now;
    }
  } as DateConstructor;
  let seed = 1;
  Math.random = () => {
    seed = (seed * 48271) % 2147483647;
    return seed / 2147483647;
  };
}

export async function guarded(browser: Browser): Promise<BrowserContext> {
  const context = await browser.newContext({
    baseURL: `http://localhost:${process.env.UI_DOCS_SERVED}`,
    reducedMotion: 'reduce',
    viewport: { width: WIDTHS[0], height: HEIGHT }
  });
  await context.addInitScript(installCalm, { now: NOW, tip: TIP_WAIT, longest: LONGEST_WAIT });
  await context.addInitScript(RETICLE);
  await context.addInitScript(installKit);
  await context.addInitScript(`window.guard.measure = ${measure}`);
  return context;
}

export async function stage(context: BrowserContext): Promise<Stage> {
  const page = await context.newPage();
  await page.goto(ORIGIN);
  await page.setContent(HOST);
  const frame = page.frame('stage')!;
  return {
    close: page.close.bind(page),
    evaluate: frame.evaluate.bind(frame),
    getByRole: frame.getByRole.bind(frame),
    goto: frame.goto.bind(frame),
    locator: frame.locator.bind(frame),
    url: frame.url.bind(frame),
    waitForTimeout: frame.waitForTimeout.bind(frame),
    keyboard: page.keyboard,
    mouse: page.mouse,
    width: WIDTHS[0]
  };
}

export const still = (page: Stage) =>
  page.evaluate(async () => {
    const frame = () => new Promise((done) => requestAnimationFrame(done));
    let tries = 0;
    const size = () => {
      let sum = 0;
      let moving = 0;
      for (const el of document.querySelectorAll<HTMLElement>('[data-page] *')) {
        const { left, top, width, height } = el.getBoundingClientRect();
        sum = (sum * 31 + left * 2 + top * 3 + width * 5 + height * 7) % 1e9;
      }
      for (const animation of document.getAnimations()) {
        const end = animation.effect?.getComputedTiming().endTime;
        if (typeof end !== 'number') continue;
        if (!Number.isFinite(end)) {
          if (animation.playState !== 'running') continue;
          animation.pause();
          animation.currentTime = 0;
          moving++;
          continue;
        }
        if (animation.playState === 'finished') continue;
        animation.finish();
        moving++;
      }
      return moving && tries < 40 ? `moving ${tries}` : `${document.body.scrollHeight} ${sum}`;
    };
    let last = '';
    for (let same = 0; same < 3 && tries < 60; tries++) {
      await frame();
      const now = size();
      same = now === last ? same + 1 : 0;
      last = now;
    }
  });

export async function visit(page: Stage, path: string, scheme: Scheme) {
  await page.mouse.move(2, HEIGHT - 2);
  await page.evaluate((scheme) => {
    window.name = `scheme=${scheme}`;
  }, scheme);
  await page.goto(path);
  await settle({ ...page, reload: () => page.goto(path) } as unknown as Page);
  await page.evaluate(async () => {
    await Promise.all(
      [...document.images].map((image) => {
        image.loading = 'eager';
        return image.decode().catch(() => {});
      })
    );
    for (const button of document.querySelectorAll<HTMLElement>('[aria-label="Pause the demo"]'))
      button.click();
    if (window.hands) window.hands.steady = new Set(window.hands.layers());
  });
  await still(page);
}

export async function resize(page: Stage, width: number) {
  if (page.width === width) return;
  page.width = width;
  await page.evaluate((width) => {
    (window.frameElement as HTMLElement).style.width = `${width}px`;
  }, width);
  await still(page);
}

export const show = async (page: Stage, state: string) => {
  await page.getByRole('radio', { name: state, exact: true }).first().click();
  await page.mouse.move(2, HEIGHT - 2);
  await still(page);
};

export const check = (page: Stage, options: Parameters<typeof measure>[0]) =>
  page.evaluate((options) => window.guard.measure(options), options);
