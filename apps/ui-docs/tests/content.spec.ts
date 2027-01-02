import { expect } from '@playwright/test';
import {
  everyMode,
  expectAllFocusable,
  expectNoOverflow,
  gotoDocs,
  slowly,
  test
} from '../e2e/helpers';

const PAGES = [
  ['alert', 'Alert'],
  ['avatar', 'Avatar'],
  ['badge', 'Badge'],
  ['card', 'Card'],
  ['divider', 'Divider'],
  ['empty-state', 'Empty state'],
  ['metric', 'Metric'],
  ['progress', 'Progress'],
  ['skeleton', 'Skeleton'],
  ['spinner', 'Spinner'],
  ['status-badge', 'Status badge'],
  ['status-dot', 'Status dot']
] as const;

const route = (name: string) => `/components/content/${name}`;

test.describe('content components', () => {
  for (const [name, title] of PAGES) {
    test(
      `${name} fits the window and is reachable by keyboard`,
      everyMode,
      async ({ warmPage: page }) => {
        const errors: string[] = [];
        page.on('pageerror', (error) => errors.push(error.message));
        await gotoDocs(page, route(name));
        await expect(
          page.getByRole('heading', { level: 1, name: title, exact: true })
        ).toBeVisible();
        await expectNoOverflow(page);
        await expectAllFocusable(page, page.getByRole('main'));
        expect(errors).toEqual([]);
      }
    );
  }

  test('interactive cards take focus', everyMode, async ({ warmPage: page }) => {
    await gotoDocs(page, route('card'));
    await expectAllFocusable(page, page.getByTestId('interactive-cards'));
  });

  test('interactive cards press and keep inner links separate', async ({ warmPage: page }) => {
    await gotoDocs(page, route('card'));
    const cards = page.getByTestId('interactive-cards');
    const button = cards.getByRole('button', { name: /Button card/ });
    await button.focus();
    await page.keyboard.press('Enter');
    await expect(button).toContainText('Pressed 1 time');

    await cards.getByRole('link', { name: 'Progress' }).click();
    await expect(page).toHaveURL(/\/metrics\/progress$/);
    await page.goBack();
    await cards
      .getByText('The header link stays separate')
      .click({ force: true, position: { x: 8, y: 8 } });
    await expect(page).toHaveURL(/\/metrics\/metric$/);
    await page.goBack();
    await cards.getByRole('link', { name: 'Alert' }).click();
    await expect(page).toHaveURL(/\/content\/alert$/);
  });

  test('tiles in a row share their edges', everyMode, async ({ warmPage: page }) => {
    for (const name of ['avatar', 'badge', 'metric', 'skeleton']) {
      await gotoDocs(page, route(name));
      const uneven = await page.getByRole('main').evaluate((main) => {
        const rows = new Map<number, Set<number>>();
        for (const figure of main.querySelectorAll('figure')) {
          const top = Math.round(figure.getBoundingClientRect().top);
          const caption = figure.querySelector('figcaption')!.getBoundingClientRect().top;
          rows.set(top, (rows.get(top) ?? new Set()).add(Math.round(caption)));
        }
        return [...rows.values()].filter((captions) => captions.size > 1).length;
      });
      expect(uneven, name).toBe(0);
    }
  });

  test('status dot turns only while something runs', async ({ warmPage: page }) => {
    await gotoDocs(page, route('status-dot'));
    const row = page.locator('figure', { hasText: 'starting and finishing' });
    await expect(row.locator('svg')).toHaveCount(0);
    await row.getByRole('button', { name: 'Start' }).click();
    await expect(row.locator('.dot--live')).toHaveCount(1);
    await row.getByRole('button', { name: 'Finish' }).click();
    await expect(row.locator('svg')).toHaveCount(0);
  });

  test('status dot stays still with reduced motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await gotoDocs(page, route('status-dot'));
    const names = await page
      .locator('.orbit')
      .evaluateAll((nodes) => nodes.map((node) => getComputedStyle(node).animationName));
    expect(names.length).toBeGreaterThan(0);
    expect(new Set(names)).toEqual(new Set(['none']));
  });

  for (const [label, segments] of [
    ['starting and finishing', 0],
    ['steps, then done', 4]
  ] as const) {
    for (const motion of ['no-preference', 'reduce'] as const) {
      test(`status dot, ${label}: the same ring fades out with ${motion}`, async ({ page }) => {
        await page.emulateMedia({ reducedMotion: motion });
        await gotoDocs(page, route('status-dot'));
        const row = page.locator('figure', { hasText: label });
        await row.getByRole('button', { name: 'Start' }).click();
        await expect(row.locator('.gauge')).toHaveCSS('opacity', '1');
        const seen = await row.evaluate(async (figure) => {
          const ring = figure.querySelector('.gauge')!;
          const button = figure.querySelector('button')!;
          const frame = () => new Promise(requestAnimationFrame);
          const look = () => ({
            opacity: Number(getComputedStyle(ring).opacity),
            segments: ring.querySelectorAll('.seg').length,
            gauge: Number(getComputedStyle(ring.querySelector('.gauge-layer')!).opacity),
            alone: figure.querySelectorAll('.gauge').length === 1,
            moving: ring
              .getAnimations({ subtree: true })
              .filter((it) => it instanceof CSSAnimation && it.playState === 'running').length
          });
          const frames: ReturnType<typeof look>[] = [];
          button.click();
          await Promise.resolve();
          const kept = ring.isConnected;
          const [fade] = ring.getAnimations();
          fade.pause();
          const length = Number(fade.effect!.getComputedTiming().endTime);
          for (let step = 0; step <= 20; step++) {
            fade.currentTime = Math.min((length * step) / 20, length - 0.01);
            frames.push(look());
            await frame();
          }
          await new Promise((done) => setTimeout(done, length * 3));
          const held = ring.isConnected;
          fade.play();
          await fade.finished;
          await frame();
          return { kept, held, frames, left: figure.querySelectorAll('.gauge').length };
        });
        expect(seen.kept).toBe(true);
        expect(seen.held).toBe(true);
        expect(seen.left).toBe(0);
        const opacities = seen.frames.map((frame) => frame.opacity);
        expect(opacities[0]).toBeGreaterThan(0.9);
        expect(opacities.some((opacity) => opacity > 0.05 && opacity < 0.95)).toBe(true);
        expect(opacities).toEqual([...opacities].sort((a, b) => b - a));
        expect(opacities.at(-1)).toBeCloseTo(0, 2);
        for (const frame of seen.frames) {
          expect(frame.alone).toBe(true);
          expect(frame.segments).toBe(segments);
          expect(frame.gauge).toBe(segments ? 1 : 0);
          if (motion === 'reduce') expect(frame.moving).toBe(0);
        }
      });
    }

    test(`status dot, ${label}: starting again brings the fading ring back`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      await gotoDocs(page, route('status-dot'));
      const row = page.locator('figure', { hasText: label });
      await row.getByRole('button', { name: 'Start' }).click();
      await expect(row.locator('.gauge')).toHaveCSS('opacity', '1');
      const { before, after, same } = await row.evaluate(async (figure) => {
        const ring = figure.querySelector('.gauge')!;
        const button = figure.querySelector('button')!;
        const seen = () => Number(getComputedStyle(ring).opacity);
        button.click();
        await Promise.resolve();
        while (ring.isConnected && seen() > 0.6) await new Promise(requestAnimationFrame);
        const before = seen();
        button.click();
        await Promise.resolve();
        return { before, after: seen(), same: figure.querySelector('.gauge') === ring };
      });
      expect(same).toBe(true);
      expect(before).toBeGreaterThan(0);
      expect(Math.abs(after - before)).toBeLessThan(0.05);
      await page.waitForTimeout(700);
      await expect(row.locator('.gauge')).toHaveCSS('opacity', '1');
    });
  }

  test('full motion overrides the system, but not a reduced choice', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await gotoDocs(page, route('status-dot'));
    const orbit = page.locator('.orbit').first();
    const root = page.locator('html');
    await expect(orbit).toHaveCSS('animation-name', 'none');
    await root.evaluate((html) => html.classList.replace('motion-reduce', 'motion-full'));
    await expect(orbit).not.toHaveCSS('animation-name', 'none');
    await expect(orbit).toHaveCSS('animation-duration', '0.95s');
    await expect(orbit).toHaveCSS('animation-iteration-count', 'infinite');
    await root.evaluate((html) => html.classList.add('motion-reduce'));
    await expect(orbit).toHaveCSS('animation-iteration-count', '1');
  });

  test('delayed progress waits with reduced motion', async ({ warmPage: page }) => {
    await gotoDocs(page, route('progress'));
    const tile = page.locator('figure', { hasText: 'delay, 1 second' });
    const waited = await tile.evaluate(async (figure) => {
      document.documentElement.classList.add('motion-reduce');
      const started = performance.now();
      figure.querySelector('button')!.click();
      while (performance.now() - started < 5000) {
        await new Promise(requestAnimationFrame);
        const bar = figure.querySelector('.progress');
        if (bar && getComputedStyle(bar).visibility === 'visible') {
          return performance.now() - started;
        }
      }
      return Infinity;
    });
    expect(waited).toBeGreaterThan(900);
    expect(waited).toBeLessThan(5000);
  });

  test('avatar replaces an image that fails with initials', async ({ warmPage: page }) => {
    await gotoDocs(page, route('avatar'));
    const failed = page.locator('figure', { hasText: 'image that fails' });
    await expect(failed.getByRole('img', { name: 'Grace Hopper' })).toHaveText('GH');
  });

  test('avatar without a size is 32 pixels', everyMode, async ({ warmPage: page }) => {
    await gotoDocs(page, route('avatar'));
    for (const label of ['image, default size', 'initials, default size']) {
      const box = await page
        .locator('figure', { hasText: label })
        .locator('.ui-avatar')
        .boundingBox();
      expect([box?.width, box?.height], label).toEqual([32, 32]);
    }
  });

  test(
    'avatar without a size takes the size its page gives it',
    everyMode,
    async ({ warmPage: page }) => {
      await gotoDocs(page, route('avatar'));
      await page.addStyleTag({
        content: `
        .sizes-child > * { width: 56px; height: 56px; }
        @layer utilities { .sizes-itself { width: 48px; height: 48px; } }
      `
      });
      for (const label of ['image, default size', 'initials, default size']) {
        const avatar = page.locator('figure', { hasText: label }).locator('.ui-avatar');
        await avatar.evaluate((node) => node.classList.add('sizes-itself'));
        const own = await avatar.boundingBox();
        expect([own?.width, own?.height], `${label}, own class`).toEqual([48, 48]);
        await avatar.evaluate((node) => node.parentElement?.classList.add('sizes-child'));
        const parent = await avatar.boundingBox();
        expect([parent?.width, parent?.height], `${label}, parent`).toEqual([56, 56]);
      }
    }
  );

  test(
    'metric values and prop tables stay whole at every width',
    everyMode,
    async ({ warmPage: page }) => {
      await gotoDocs(page, route('metric'));
      for (const width of [320, 375, 640, 768, 800, 1024, 1100, 1280, 1440, 1920]) {
        await page.setViewportSize({ width, height: 900 });
        const broken = await page.getByRole('main').evaluate((main) => {
          const lines = (node: Element) => {
            const range = document.createRange();
            range.selectNodeContents(node);
            return new Set([...range.getClientRects()].map((rect) => Math.round(rect.top))).size;
          };
          const table = main.querySelector('[aria-label="Props table"]')!;
          return [
            ...[...main.querySelectorAll('.value:not(:has(.roll)), .unit')]
              .filter((node) => lines(node) > 1)
              .map((node) => node.textContent),
            ...(table.scrollWidth > table.clientWidth ? ['props table'] : [])
          ];
        });
        expect(broken, `${width}px`).toEqual([]);
      }
    }
  );

  test(
    'filled link card without a header scrolls and opens',
    everyMode,
    async ({ warmPage: page }) => {
      await gotoDocs(page, route('card'));
      const card = page
        .getByTestId('interactive-cards')
        .locator('section', { has: page.getByRole('link', { name: /Skeleton/ }) });
      await card.scrollIntoViewIfNeeded();
      await card.hover();
      await page.mouse.wheel(0, 60);
      await expect.poll(() => card.evaluate((node) => node.scrollTop)).toBeGreaterThan(0);
      const box = (await card.boundingBox())!;
      await page.mouse.click(box.x + box.width / 2, box.y + box.height - 12);
      await expect(page).toHaveURL(/\/content\/skeleton$/);
    }
  );

  test(
    'alert output is shown in full on its own line and copies',
    everyMode,
    async ({ warmPage: page }) => {
      await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
      await gotoDocs(page, route('alert'));
      const output = page.locator('#pull-output');
      await expect(output).toBeHidden();
      await page.getByRole('button', { name: 'Show output' }).click();
      await expect(output).toBeVisible();
      const text = output.locator('code');
      expect(await text.evaluate((node) => node.scrollWidth - node.clientWidth)).toBe(0);
      await expectNoOverflow(page);
      await page.getByRole('button', { name: 'Copy output' }).click();
      expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
        await text.textContent()
      );
      await page.getByRole('button', { name: 'Hide output' }).click();
      await expect(output).toBeHidden();
    }
  );

  test('an empty search names what was typed and clears', async ({ warmPage: page }) => {
    await gotoDocs(page, route('empty-state'));
    const tile = page.locator('figure', { hasText: 'Nothing found' });
    await expect(tile.getByText('No databases match “checkout”')).toBeVisible();
    await tile.getByRole('button', { name: 'Clear search' }).click();
    await expect(tile.getByRole('listitem')).toHaveCount(3);
    await expect(tile.getByRole('searchbox')).toHaveValue('');
    await tile.getByRole('searchbox').fill('zebra');
    await expect(tile.getByText('No databases match “zebra”')).toBeVisible();
  });

  test('alert can be dismissed', async ({ warmPage: page }) => {
    await gotoDocs(page, route('alert'));
    await page.getByRole('button', { name: 'Dismiss' }).click();
    await expect(page.getByText('Import finished')).toBeHidden();
    await page.getByRole('button', { name: 'Show the alert again' }).click();
    await expect(page.getByText('Import finished')).toBeVisible();
  });

  test('solid status text is readable on every fill', everyMode, async ({ warmPage: page }) => {
    await gotoDocs(page, route('status-badge'));
    const low = await page.locator('.sb--solid').evaluateAll((nodes) => {
      const canvas = document.createElement('canvas');
      const context = canvas.getContext('2d', { willReadFrequently: true })!;
      const luminance = (value: string) => {
        context.fillStyle = value;
        context.fillRect(0, 0, 1, 1);
        const [r, g, b] = [...context.getImageData(0, 0, 1, 1).data].slice(0, 3).map((part) => {
          const channel = part / 255;
          return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
        });
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      };
      return nodes.flatMap((node) => {
        const style = getComputedStyle(node);
        const [dark, light] = [luminance(style.backgroundColor), luminance(style.color)].sort(
          (a, b) => a - b
        );
        const ratio = (light + 0.05) / (dark + 0.05);
        return ratio < 4.3 ? [`${node.textContent?.trim()}: ${ratio.toFixed(2)}`] : [];
      });
    });
    expect(low).toEqual([]);
  });

  test('hovering a card lifts it and dims the others', async ({ warmPage: page }) => {
    await gotoDocs(page, route('card'));
    const cards = page.getByTestId('card-group').getByRole('link');
    await expect(cards).toHaveCount(3);
    const shadow = () => cards.nth(1).evaluate((card) => getComputedStyle(card, '::after').opacity);
    expect(await shadow()).toBe('0');
    await cards.nth(1).hover();
    await expect(cards.nth(1)).toHaveCSS('transform', 'matrix(1, 0, 0, 1, 0, 0)');
    await expect.poll(shadow).toBe('1');
    for (const at of [0, 2]) {
      await expect(cards.nth(at)).toHaveCSS('opacity', '0.92');
      await expect(cards.nth(at)).toHaveCSS('scale', '0.99');
    }
    await expect(cards.nth(1)).toHaveCSS('opacity', '1');
    await page.mouse.move(0, 0);
    for (const at of [0, 1, 2]) await expect(cards.nth(at)).toHaveCSS('opacity', '1');
    await expect.poll(shadow).toBe('0');
  });

  test('tabbing to a card shows a ring and lifts it', async ({ warmPage: page }) => {
    await gotoDocs(page, route('card'));
    const section = page
      .getByTestId('interactive-cards')
      .locator('section', { hasText: 'The header link stays separate' });
    for (const card of [page.getByTestId('card-group').getByRole('link').first(), section]) {
      const hit =
        (await card.evaluate((node) => node.tagName)) === 'A' ? card : card.locator('> .hit');
      await hit.focus();
      await page.keyboard.press('Shift+Tab');
      await expect(card).toHaveCSS('outline-style', 'none');
      await page.keyboard.press('Tab');
      await expect(hit).toBeFocused();
      await expect(card).toHaveCSS('outline-style', 'solid');
      await expect(card).toHaveCSS('outline-width', '2px');
      await expect
        .poll(() => card.evaluate((node) => getComputedStyle(node, '::after').opacity))
        .toBe('1');
      expect(await card.evaluate((node) => getComputedStyle(node, '::after').boxShadow)).not.toBe(
        'none'
      );
      expect(await card.evaluate((node) => new DOMMatrix(getComputedStyle(node).transform).a)).toBe(
        1
      );
      const { e, f } = await card.evaluate((node) => {
        const { e, f } = new DOMMatrix(getComputedStyle(node).transform);
        return { e, f };
      });
      expect([e, f]).toEqual([0, 0]);
    }
  });

  test('a picture in a card has the card corner minus the padding', async ({ warmPage: page }) => {
    await gotoDocs(page, route('card'));
    const read = () =>
      page.getByTestId('card-group').evaluate((group) => {
        const card = group.querySelector<HTMLElement>('a')!;
        const outer = getComputedStyle(card);
        const picture = getComputedStyle(card.querySelector('[data-lift-media]')!);
        return {
          outer: parseFloat(outer.borderRadius),
          padding: parseFloat(outer.paddingLeft),
          inner: parseFloat(picture.borderRadius),
          scale: parseFloat(outer.getPropertyValue('--corner-scale'))
        };
      });
    const card = page.getByTestId('card-group').getByRole('link').first();
    for (const radius of ['22px', '14px', '0']) {
      await card.evaluate((node, value) => node.style.setProperty('--section-r', value), radius);
      const { outer, padding, inner, scale } = await read();
      expect(outer).toBeCloseTo(parseFloat(radius) * scale, 1);
      expect(inner).toBeCloseTo(Math.max(6, outer / scale - padding) * scale, 1);
    }
  });

  test('removing a card closes the gap over several frames', async ({ slowPage: page }) => {
    await gotoDocs(page, route('card'));
    const group = page.getByTestId('card-group');
    await group.scrollIntoViewIfNeeded();
    const places = await group.evaluate(async (node) => {
      const card = [...node.querySelectorAll('a')].find((link) =>
        link.textContent!.includes('Checkout API')
      )!;
      const button = [...node.parentElement!.querySelectorAll('button')].find(
        ({ textContent }) => textContent!.trim() === 'Remove first'
      )!;
      const home = card.getBoundingClientRect();
      const away = () => {
        const { left, top } = card.getBoundingClientRect();
        return Math.hypot(left - home.left, top - home.top);
      };
      const seen = [away()];
      button.click();
      const started = performance.now();
      while (performance.now() - started < 2600) {
        await new Promise(requestAnimationFrame);
        seen.push(away());
      }
      return seen;
    });
    const [from, to] = [places[0], places.at(-1)!];
    expect(to - from).toBeGreaterThan(100);
    const between = new Set(places.filter((at) => at > from + 1 && at < to - 1).map(Math.round));
    expect(between.size).toBeGreaterThan(3);
  });

  test('a skeleton gives way to content with no layout shift', everyMode, async ({ page }) => {
    await page.addInitScript(() => {
      const shifts: number[] = [];
      Object.assign(window, { shifts });
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries())
          shifts.push((entry as PerformanceEntry & { value: number }).value);
      }).observe({ type: 'layout-shift', buffered: true });
    });
    await gotoDocs(page, `${route('skeleton')}?tempo=4`);
    const swap = page.getByTestId('skeleton-swap');
    await swap.scrollIntoViewIfNeeded();
    const before = await swap.boundingBox();
    await expect(swap.locator('[data-bone]').first()).toHaveCSS('opacity', '1');
    const faded = await slowly(page, () =>
      swap.evaluate(async (node) => {
        const { shifts } = window as unknown as { shifts: number[] };
        shifts.length = 0;
        node.querySelector('button')!.click();
        const seen = new Set<string>();
        const leaving: number[] = [];
        const started = performance.now();
        while (performance.now() - started < 2400) {
          await new Promise(requestAnimationFrame);
          const content = node.querySelector('[data-loaded]');
          if (content) seen.add(getComputedStyle(content).opacity);
          const layer = document.querySelector('[data-handoff]');
          const bone = layer?.querySelector('[data-bone]');
          if (layer && bone)
            leaving.push(
              Number(getComputedStyle(layer).opacity) * Number(getComputedStyle(bone).opacity)
            );
        }
        return { steps: seen.size, shifts: [...shifts], leaving };
      })
    );
    expect(faded.shifts).toEqual([]);
    expect(faded.steps).toBeGreaterThan(3);
    expect(faded.leaving[0]).toBeGreaterThan(0.5);
    expect(faded.leaving).toEqual([...faded.leaving].sort((a, b) => b - a));
    expect(new Set(faded.leaving.map((at) => at.toFixed(2))).size).toBeGreaterThan(2);
    expect(await swap.boundingBox()).toEqual(before);
    await expect(page.locator('[data-handoff]')).toHaveCount(0);
  });

  test('cards never move with reduced motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await gotoDocs(page, route('card'));
    const cards = page.getByTestId('card-group').getByRole('link');
    const moved = cards.first().evaluate(async (card) => {
      const group = card.parentElement!;
      const seen = new Set<string>();
      const started = performance.now();
      while (performance.now() - started < 1500) {
        await new Promise(requestAnimationFrame);
        for (const node of group.children) {
          const { transform, scale, translate } = getComputedStyle(node);
          seen.add(`${transform} ${scale} ${translate}`);
        }
      }
      return [...seen];
    });
    await cards.nth(1).hover();
    await page.mouse.down();
    await page.mouse.up();
    await page.keyboard.press('Tab');
    const poses = await moved;
    for (const pose of poses)
      expect(pose).toMatch(/^(none|matrix\(1, 0, 0, 1, 0, 0\)) (none|1) (none|0px)$/);
    await cards.nth(1).hover();
    await expect
      .poll(() => cards.nth(1).evaluate((card) => getComputedStyle(card, '::after').opacity))
      .toBe('1');
  });

  test('a skeleton that never showed does not flash on its way out', async ({ warmPage: page }) => {
    await gotoDocs(page, route('skeleton'));
    const swap = page.getByTestId('skeleton-swap');
    await swap.scrollIntoViewIfNeeded();
    const seen = await swap.evaluate(async (node) => {
      const frame = () => new Promise(requestAnimationFrame);
      const button = node.querySelector('button')!;
      button.click();
      for (let at = 0; at < 30; at++) await frame();
      button.click();
      for (let at = 0; at < 3; at++) await frame();
      button.click();
      const opacities: number[] = [];
      for (let at = 0; at < 20; at++) {
        await frame();
        const bone = document.querySelector('[data-handoff] [data-bone]');
        if (bone) opacities.push(Number(getComputedStyle(bone).opacity));
      }
      return opacities;
    });
    expect(seen.length).toBeGreaterThan(0);
    expect(Math.max(...seen)).toBe(0);
  });

  test('a value that changes twice never shows the first again', async ({ warmPage: page }) => {
    await gotoDocs(page, route('metric'));
    const tile = page.locator('figure', { hasText: 'changing value' });
    await tile.scrollIntoViewIfNeeded();
    const seen = await tile.evaluate(async (node) => {
      const button = node.querySelector('button')!;
      const shown = () => [...node.querySelectorAll('.value')].map((el) => el.textContent!.trim());
      const frame = () => new Promise(requestAnimationFrame);
      const frames = [shown()];
      button.click();
      await frame();
      frames.push(shown());
      const started = performance.now();
      while (performance.now() - started < 30) await frame();
      button.click();
      const gap = performance.now() - started;
      const after: string[][] = [];
      while (performance.now() - started < 600) {
        await frame();
        after.push(shown());
      }
      return { frames, gap, after };
    });
    expect(seen.gap).toBeLessThan(90);
    expect(seen.frames).toEqual([['42'], ['38', '42']]);
    expect(new Set(seen.after.map((values) => values.join()))).toEqual(new Set(['51']));
  });

  test('a clickable card keeps wide content inside', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await gotoDocs(page, route('card'));
    const card = page.getByTestId('interactive-cards').locator('section').first();
    const read = () =>
      card.evaluate((node) => {
        const body = node.querySelector('.body')!;
        const { right } = node.getBoundingClientRect();
        const text = document.createRange();
        text.selectNodeContents(body.querySelector('p')!);
        return {
          clip: getComputedStyle(body).overflowX,
          past: Math.max(...[...text.getClientRects()].map((rect) => rect.right)) - right,
          reaches: node.scrollWidth - node.clientWidth
        };
      });
    await card.evaluate((node) => {
      node.querySelector('.body p')!.textContent = 'x'.repeat(200);
    });
    const text = await read();
    expect(text.past).toBeLessThanOrEqual(0);
    expect(text).toMatchObject({ clip: 'clip', reaches: 0 });
    await expect(card).toHaveCSS('overflow-x', 'visible');
    await card.evaluate((node) => {
      const pre = document.createElement('pre');
      pre.textContent = 'x'.repeat(200);
      node.querySelector('.body')!.append(pre);
    });
    expect((await read()).reaches).toBe(0);
  });

  test('a rolling number reads, copies and lines up like plain text', async ({
    warmPage: page
  }) => {
    for (const [path, group] of [
      [route('metric'), '.value-line'],
      [route('progress'), '.head'],
      ['/components/metrics/capacity-list', '.item'],
      ['/components/activity/live-island', '.sheet-title, .sheet-head']
    ]) {
      await gotoDocs(page, path);
      await expect(page.locator('.roll').first()).toBeVisible();
      const rolls = await page.locator('.roll:not(.roll--plain)').evaluateAll((all, row) => {
        const baseline = (el: Element) => {
          const mark = document.createElement('span');
          mark.style.cssText = 'display:inline-block;width:0;height:0';
          el.append(mark);
          const { bottom } = mark.getBoundingClientRect();
          mark.remove();
          return bottom;
        };
        return all.map((roll) => {
          const text = roll.querySelector('.text')!;
          const slots = [...roll.querySelectorAll<HTMLElement>('.slot')];
          const beside = roll
            .closest(row)
            ?.querySelector('.label, .name, .unit, .sheet-state > .line');
          return {
            read: roll.textContent!.trim(),
            shown: slots
              .reverse()
              .map(({ dataset }) => dataset.ch)
              .join(''),
            off: Math.max(...slots.map((slot) => Math.abs(baseline(slot) - baseline(text)))),
            wide: Math.abs(
              roll.querySelector('.slots')!.getBoundingClientRect().width -
                text.getBoundingClientRect().width
            ),
            beside:
              beside &&
              (row !== '.item' ||
                (beside.getBoundingClientRect().bottom > roll.getBoundingClientRect().top &&
                  beside.getBoundingClientRect().top < roll.getBoundingClientRect().bottom))
                ? Math.abs(baseline(beside) - baseline(text))
                : null
          };
        });
      }, group);
      expect(rolls.length, path).toBeGreaterThan(0);
      if (group === '.item')
        expect(rolls.filter(({ beside }) => beside !== null).length, path).toBeGreaterThan(0);
      for (const { read, shown, off, wide, beside } of rolls) {
        expect(shown, path).toBe(read);
        expect(off, path).toBeLessThan(0.1);
        expect(wide, path).toBeLessThan(1);
        if (beside !== null) expect(beside, path).toBeLessThan(0.1);
      }
    }
  });

  test('a skeleton takes the height its class gives it', async ({ warmPage: page }) => {
    await gotoDocs(page, route('skeleton'));
    const bone = page.locator('figure', { hasText: 'Line' }).locator('[data-bone]').first();
    const read = () =>
      bone.evaluate((node) => {
        node.scrollIntoView({ block: 'center' });
        const box = node.getBoundingClientRect();
        const hit = (y: number) =>
          document.elementsFromPoint(box.left + box.width / 2, y).includes(node);
        return { height: box.height, edges: [hit(box.top + 2), hit(box.bottom - 2)] };
      });
    expect(await read()).toEqual({ height: 20, edges: [false, false] });
    await page.addStyleTag({ content: '@layer utilities { .tall-bone { height: 5rem; } }' });
    await bone.evaluate((node) => node.classList.add('tall-bone'));
    expect(await read()).toEqual({ height: 80, edges: [true, true] });
  });

  test('people are circles and organizations are rounded squares', async ({ warmPage: page }) => {
    await gotoDocs(page, route('avatar'));
    const radii = (label: string) =>
      page
        .locator('figure', { hasText: label })
        .locator('.ui-avatar')
        .evaluateAll((nodes) =>
          nodes.map((node) => {
            const style = getComputedStyle(node);
            const scale = parseFloat(style.getPropertyValue('--corner-scale'));
            return style.borderRadius === '50%' ? '50%' : parseFloat(style.borderRadius) / scale;
          })
        );
    expect(new Set(await radii('Image at'))).toEqual(new Set(['50%']));
    for (const label of ['Organization logo at', 'Organization initials at'])
      expect(
        (await radii(label)).map((at) => Number(Number(at).toFixed(1))),
        label
      ).toEqual([22.5, 22.5, 22.5, 22.5, 22.5]);
  });
});
