import { expect, type Locator, type Page } from '@playwright/test';
import {
  bothWidths,
  everyMode,
  expectNoOverflow,
  gotoDocs,
  slowly,
  slowMotion,
  test
} from '../e2e/helpers';

const PAGES = [
  'notifier',
  'live-island',
  'island-pill',
  'island-sheet',
  'alert-stack',
  'needs-attention',
  'recent-builds',
  'dock',
  'feature-hero',
  'activity-row',
  'activity-group',
  'action-row',
  'loading-bar',
  'avatar-stack'
];

const at = (name: string) => `/components/activity/${name}`;
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const SHEET = 'section:not([aria-label="Preview"]) [aria-expanded] ~ [role="dialog"]';
const sheetPill = (page: Page) =>
  page
    .getByRole('region', { name: 'Variants' })
    .getByRole('button', { name: 'web-1, ready', exact: true });

for (const name of PAGES) {
  test(`${name} page fits`, everyMode, async ({ warmPage: page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await gotoDocs(page, at(name));
    await expectNoOverflow(page);
    expect(errors).toEqual([]);
  });
}

for (const name of ['notifier', 'live-island']) {
  test(`${name} reads out a deploy that fails`, async ({ page }) => {
    await page.clock.install();
    await gotoDocs(page, at(name));
    const said = page.getByRole('alert').filter({ hasText: 'Storefront failed' });
    const before = await said.count();
    await button(page, 'Play a failure').click();
    await page.clock.runFor(8000);
    await expect(said).toHaveCount(before + 1);
  });
}

for (const [name, root] of [
  ['notifier', '.notifier:not(.notifier--inline)'],
  ['live-island', '.island:not(.island--inline)']
]) {
  test(`${name} reads out the same failure again`, async ({ page }) => {
    await page.clock.install();
    await gotoDocs(page, at(name));
    const said = page.locator(root).getByRole('alert');
    await button(page, 'Play a failure').click();
    await page.clock.runFor(8000);
    await expect(said).toContainText('Storefront failed');
    await button(page, 'Play a failure').click();
    await page.clock.runFor(1500);
    await expect(said).toBeEmpty();
    await page.clock.runFor(8000);
    await expect(said).toContainText('Storefront failed');
  });
}

for (const [name, clock] of [
  ['notifier', '.head-clock .text'],
  ['live-island', '.sheet-clock .text']
])
  test(`${name} keeps its time while the demo is paused`, async ({ page }) => {
    await page.clock.install({ time: 0 });
    await gotoDocs(page, at(name));
    const stage = page.getByRole('region', { name: 'Preview' });
    await stage.scrollIntoViewIfNeeded();
    await stage.getByRole('button', { name: 'Pause the demo' }).click();
    const time = stage.locator(clock).last();
    await page.clock.runFor(1000);
    const held = await time.textContent();
    expect(held).toMatch(/^\d+s$/);
    await page.clock.runFor(30_000);
    await expect(time).toHaveText(held!);
    await stage.getByRole('button', { name: 'Play the demo' }).click();
    await page.clock.runFor(1000);
    await expect
      .poll(async () => parseInt((await time.textContent())!) - parseInt(held!))
      .toBeLessThan(5);
  });

test('alert stack reads out a new problem', async ({ page }) => {
  await gotoDocs(page, at('alert-stack'));
  const said = page
    .getByRole('alert')
    .filter({ hasText: 'Storefront keeps running out of memory' });
  const before = await said.count();
  await button(page, 'Add alert').click();
  await expect(said).toHaveCount(before + 1);
});

async function hear(root: Locator) {
  await root.evaluate((el) => {
    const heard: string[] = [];
    (window as any).heard = heard;
    for (const role of ['status', 'alert']) {
      const region = el.querySelector(`[role="${role}"]`)!;
      new MutationObserver((changes) => {
        for (const { type, target, addedNodes } of changes)
          for (const node of type === 'characterData' ? [target] : addedNodes) {
            const text = node.nodeType === Node.COMMENT_NODE ? '' : node.textContent?.trim();
            if (text) heard.push(`${role}: ${text}`);
          }
      }).observe(region, { subtree: true, childList: true, characterData: true });
    }
  });
  return () => root.page().evaluate(() => (window as any).heard.splice(0) as string[]);
}

test('alert stack reads out problems that come back, and only those', async ({ page }) => {
  await gotoDocs(page, at('alert-stack'));
  const live = page.getByRole('figure').filter({ has: button(page, 'Add alert') });
  const heard = await hear(live);
  const add = button(page, 'Add alert');
  const memory =
    'alert: Storefront keeps running out of memory. Restarted 6 times in the last hour';
  const domain = 'status: shop.example.com does not point here. Add an A record for 203.0.113.10';
  const version = 'status: Postgres 17 is available';
  for (let round = 0; round < 2; round++) {
    await add.click();
    expect(await heard()).toEqual([memory]);
    await button(page, 'Clear all').click();
    expect(await heard()).toEqual([]);
  }
  for (const text of [memory, domain, version]) {
    await add.click();
    expect(await heard()).toEqual([text]);
  }
  for (const [name, text] of [
    ['Dismiss Postgres 17 is available', version],
    ['Dismiss shop.example.com does not point here', domain]
  ]) {
    await live.locator('.counts').focus();
    await live.getByRole('button', { name }).click();
    expect(await heard()).toEqual([]);
    await add.click();
    expect(await heard()).toEqual([text]);
  }
  await button(page, 'Turn warning into error').click();
  expect(await heard()).toEqual([domain.replace('status', 'alert')]);
});

test('alert stack comes back closed after it empties under the pointer', async ({ page }) => {
  await gotoDocs(page, at('alert-stack'));
  const live = page.getByRole('figure').filter({ has: button(page, 'Add alert') });
  const add = button(page, 'Add alert');
  const counts = live.locator('.counts');
  await add.click();
  await add.click();
  await counts.hover();
  await expect(counts).toHaveAttribute('aria-expanded', 'true');
  await button(page, 'Clear all').dispatchEvent('click');
  await expect(counts).toHaveCount(0);
  await add.click();
  await add.click();
  await expect(counts).toHaveAttribute('aria-expanded', 'false');
});

for (const [name, root] of [
  ['notifier', '.notifier:not(.notifier--inline)'],
  ['live-island', '.island:not(.island--inline)']
]) {
  for (const [play, storefront, docs] of [
    [
      'Play three failures',
      'alert: Storefront failed. Build ran out of memory at 512 MB',
      'alert: Docs failed. Build ran out of memory at 512 MB'
    ],
    [
      'Play three deploys',
      'status: Storefront deployed. Add gift cards to checkout',
      'status: Docs deployed. Fix the install steps'
    ]
  ])
    test(`${name} reads out every build: ${play}`, async ({ page }) => {
      await page.clock.install({ time: 0 });
      await gotoDocs(page, at(name));
      await page.clock.pauseAt(120_000);
      const heard = await hear(page.locator(root));
      await button(page, play).click();
      await heard();
      await page.clock.runFor(1300);
      expect(await heard()).toEqual([storefront, storefront]);
      await page.clock.runFor(1200);
      expect(await heard()).toEqual([docs]);
    });
}

for (const [name, root] of [
  ['notifier', '.notifier:not(.notifier--inline)'],
  ['live-island', '.island:not(.island--inline)']
])
  test(`${name} reads out each step of a deploy`, async ({ page }) => {
    await page.clock.install({ time: 0 });
    await gotoDocs(page, at(name));
    await page.clock.pauseAt(120_000);
    const heard = await hear(page.locator(root));
    await button(page, 'Play a deploy').click();
    await page.clock.runFor(6100);
    expect(await heard()).toEqual([
      ...['Queued', 'Cloning', 'Building', 'Pushing', 'Rolling out'].map(
        (step) => `status: Storefront. ${step}`
      ),
      'status: Storefront deployed. Add gift cards to checkout'
    ]);
  });

test('notifier shows a clock only when it knows the time', async ({ page }) => {
  await gotoDocs(page, at('notifier'));
  const saved = page.locator('.notifier', { hasText: 'Settings saved' });
  await expect(saved.locator('.head-title')).toHaveText('Settings saved');
  await expect(saved.locator('.head-clock')).toHaveCount(0);
  await page.clock.install();
  await button(page, 'Play a deploy').click();
  const live = page.locator('.notifier:not(.notifier--inline)');
  await expect(live.locator('.head-clock').last().getByText('0s', { exact: true })).toBeVisible();
});

test('island sheet takes focus and Escape gives it back', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await gotoDocs(page, at('island-sheet'));
  const sheets = page.getByRole('dialog');
  const pill = sheetPill(page);
  const before = await sheets.count();
  await pill.focus();
  await page.keyboard.press('Enter');
  await expect(sheets).toHaveCount(before + 1);
  await expect(page.locator('[role="dialog"]:focus-within')).toHaveCount(1);
  await page.keyboard.press('Escape');
  await expect(sheets).toHaveCount(before);
  await expect(pill).toBeFocused();
});

test('with reduced motion toasts and the notifier do not travel', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const moves = () =>
    page.evaluate(() =>
      document
        .getAnimations()
        .filter((animation) => Number(animation.effect?.getTiming().duration) > 1)
        .map((animation) =>
          (animation.effect as KeyframeEffect)
            .getKeyframes()
            .map(({ transform }) => String(transform ?? 'none'))
        )
        .filter(
          (frames) =>
            new Set(frames.map((frame) => String(new DOMMatrix(frame)))).size > 1 &&
            !frames.some((frame) => /rotate/.test(frame))
        )
    );
  await gotoDocs(page, '/components/overlays/toast');
  await button(page, 'Show error').click();
  await expect(page.locator('.toast').first()).toBeVisible();
  expect(await moves()).toEqual([]);
  await gotoDocs(page, at('notifier'));
  await button(page, 'Play a failure').click();
  expect(await moves()).toEqual([]);
});

test('a retried deploy stays in the island', async ({ page }) => {
  await page.clock.install();
  await gotoDocs(page, at('live-island'));
  const pills = page.getByRole('button', { name: 'Storefront, show details', exact: true });
  const before = await pills.count();
  await button(page, 'Play a retry').click();
  await page.clock.runFor(7500);
  await expect(pills).toHaveCount(before + 1);
  for (let ms = 0; ms < 3000; ms += 200) {
    await page.clock.runFor(200);
    expect(await pills.count()).toBe(before + 1);
  }
});

for (const [name, root, text] of [
  ['live-island', '.island:not(.island--inline)', '.face-app'],
  ['notifier', '.notifier:not(.notifier--inline)', '.head-title']
]) {
  test(`${name} keeps its text when a retry starts at once`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.addInitScript(() => {
      const { animate } = Element.prototype;
      Element.prototype.animate = function (frames, options) {
        const slow = typeof options === 'object' && options.fill === 'forwards';
        return animate.call(this, frames, slow ? { ...options, duration: 1500 } : options);
      };
    });
    await page.clock.install({ time: 0 });
    await gotoDocs(page, at(name));
    await page.clock.pauseAt(120_000);
    const title = page.locator(root).locator(text);
    await button(page, 'Play a retry').click();
    await page.clock.runFor(2000);
    await expect(title).toHaveText(['Storefront']);
    for (let ms = 0; ms < 10_000 && (await title.count()) < 2; ms += 200)
      await page.clock.runFor(200);
    await expect(title).toHaveCount(2);
    await page.clock.runFor(1300);
    await expect(title).toHaveText(['Storefront']);
    const faded = await title.evaluate((el) => {
      for (let node: Element | null = el; node; node = node.parentElement)
        if (Number(getComputedStyle(node).opacity) < 0.5) return true;
      return false;
    });
    expect(faded).toBe(false);
  });
}

test('the open notifier scrolls inside a short window', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 150 });
  await gotoDocs(page, at('notifier'));
  await button(page, 'Play a failure').click();
  const live = page.locator('.notifier:not(.notifier--inline)');
  await live.locator('.head-face').click();
  const sheet = live.getByRole('dialog');
  await expect(sheet).toBeFocused();
  const size = await sheet.evaluate((el) => ({
    bottom: el.getBoundingClientRect().bottom,
    client: el.clientHeight,
    scroll: el.scrollHeight
  }));
  expect(size.bottom).toBeLessThanOrEqual(134);
  expect(size.scroll).toBeGreaterThan(size.client);
});

function countShakes() {
  const { animate } = Element.prototype;
  (window as any).shakes = 0;
  Element.prototype.animate = function (frames, options) {
    if (Array.isArray(frames) && frames.some((frame) => 'translate' in frame))
      (window as any).shakes++;
    return animate.call(this, frames, options);
  };
}

for (const [play, result, flashes] of [
  ['Play a deploy', 'Storefront deployed', 1],
  ['Play a failure', 'Storefront failed', 0]
] as const)
  test(`${play}: the phase bar flashes ${flashes ? 'once' : 'never'}`, async ({ page }) => {
    await page.addInitScript(() => {
      const { animate } = Element.prototype;
      Object.assign(window, { flashes: 0 });
      Element.prototype.animate = function (frames, options) {
        if (this.matches('.track .flash')) (window as any).flashes++;
        return animate.call(this, frames, options);
      };
    });
    await gotoDocs(page, at('live-island'));
    await button(page, play).click();
    const island = page.locator('.island:not(.island--inline)');
    await expect(island).toContainText('Queued');
    await island
      .getByRole('button', { name: /show details/ })
      .first()
      .click();
    await expect(island.locator('.track')).toBeVisible();
    await expect(island).toContainText(result);
    await page.waitForTimeout(300);
    expect(await page.evaluate(() => (window as any).flashes)).toBe(flashes);
  });

for (const [motion, shakes] of [
  ['no-preference', 1],
  ['reduce', 0]
] as const)
  test(`a failed island shakes ${shakes ? 'once' : 'never'} with ${motion}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: motion });
    await page.addInitScript(() => {
      const { animate } = Element.prototype;
      Object.assign(window, { shakes: 0 });
      Element.prototype.animate = function (frames, options) {
        const shaking = Array.isArray(frames) && frames.some((frame) => 'translate' in frame);
        if (shaking && this.closest('.island:not(.island--inline)')) (window as any).shakes++;
        return animate.call(this, frames, options);
      };
    });
    await gotoDocs(page, at('live-island'));
    const seen = () => page.evaluate(() => (window as any).shakes);
    const island = page.locator('.island:not(.island--inline)');
    await button(page, 'Play a deploy').click();
    await expect(island).toContainText('Storefront deployed');
    expect(await seen()).toBe(0);
    await button(page, 'Play a failure').click();
    await expect(island).toContainText('Storefront failed');
    await page.waitForTimeout(600);
    expect(await seen()).toBe(shakes);
  });

test('an error toast shakes once', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.addInitScript(countShakes);
  const shakes = () => page.evaluate(() => (window as any).shakes);
  await gotoDocs(page, '/components/overlays/toast');
  await button(page, 'Show error').click();
  await expect.poll(shakes).toBe(1);
  const toast = page.getByRole('region', { name: 'Notifications' }).locator('.toast');
  await toast.getByRole('button', { name: 'Dismiss' }).click();
  await expect(toast).toHaveCount(0);
  expect(await shakes()).toBe(1);
});

test('an error that waited its turn shakes when it shows', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.addInitScript(countShakes);
  await page.clock.install();
  await gotoDocs(page, '/components/overlays/toast');
  await page.evaluate(() => {
    for (const name of ['Show error', 'Show five'])
      [...document.querySelectorAll('button')]
        .find((el) => el.textContent?.trim() === name)
        ?.click();
  });
  const shakes = () => page.evaluate(() => (window as any).shakes);
  const error = page.locator('.toast[role="alert"]');
  await page.clock.runFor(1000);
  await expect(error).toHaveAttribute('data-tucked');
  expect(await shakes()).toBe(0);
  await page.clock.runFor(8000);
  await expect(error).not.toHaveAttribute('data-tucked');
  expect(await shakes()).toBe(1);
});

test('toasts past the third wait their turn', async ({ page }) => {
  await page.clock.install();
  await gotoDocs(page, '/components/overlays/toast');
  const toasts = page.getByRole('region', { name: 'Notifications' }).locator('.toast');
  await button(page, 'Show five').click();
  await button(page, 'Show five').click();
  await expect(toasts).toHaveCount(10);
  await page.mouse.move(0, 0);
  for (const left of [7, 4, 1, 0]) {
    await page.clock.runFor(6600);
    await expect(toasts).toHaveCount(left);
  }
});

const example = (page: Page, name: string | RegExp) =>
  page.locator('figure').filter({ has: page.locator('figcaption', { hasText: name }) });

type Box = { x: number; y: number; width: number; height: number };

function boxesOf(watch: string, act: Locator, time = 900) {
  return act.evaluate(
    (trigger, { selector, time }) =>
      new Promise<Box[]>((done) => {
        const boxes: Box[] = [];
        const until = performance.now() + time;
        const read = () => {
          const el = document.querySelector(selector);
          if (!el) return;
          const { x, y, width, height } = el.getBoundingClientRect();
          const before = boxes.at(-1);
          const same = before && [
            x - before.x,
            y - before.y,
            width - before.width,
            height - before.height
          ];
          if (!same || same.some((by) => Math.abs(by) > 0.1)) boxes.push({ x, y, width, height });
        };
        const grown = new MutationObserver(read);
        const step = () => {
          read();
          if (performance.now() < until) return requestAnimationFrame(step);
          grown.disconnect();
          done(boxes);
        };
        grown.observe(document.body, { childList: true, subtree: true });
        (trigger as HTMLElement).click();
        requestAnimationFrame(step);
      }),
    { selector: watch, time }
  );
}

test('the island sheet grows out of its pill and goes back', async ({ page }) => {
  await gotoDocs(page, at('island-sheet'));
  const pill = sheetPill(page);
  await pill.scrollIntoViewIfNeeded();
  const from = (await pill.boundingBox())!;
  const live = `${SHEET} .shell`;
  const grown = await boxesOf(live, pill);
  for (const side of ['x', 'y', 'width', 'height'] as const)
    expect(Math.abs(grown[0][side] - from[side])).toBeLessThan(2);
  expect(grown.length).toBeGreaterThan(3);
  expect(grown.at(-1)!.height).toBeGreaterThan(from.height * 3);
  const close = page.locator(SHEET).getByRole('button', { name: /close/i });
  const shrunk = await boxesOf(live, close);
  expect(shrunk.at(-1)!.height).toBeLessThan(from.height * 2);
  await expect(page.locator(live)).toHaveCount(0);
});

test('dismissing an alert closes the gap over several frames', async ({ page }) => {
  await gotoDocs(page, at('alert-stack'));
  await slowMotion(page);
  const stack = example(page, 'Twenty, dismiss one');
  const second = stack.locator('.note').nth(1);
  const third = await stack.locator('.note').nth(2).elementHandle();
  const top = (await second.boundingBox())!.y;
  await third!.evaluate((el) => el.setAttribute('data-watched', ''));
  await second.evaluate((el) => {
    const state = window as Window & { faded?: number[] };
    state.faded = [];
    const step = () => {
      if (!el.isConnected) return;
      const now = Number(getComputedStyle(el).opacity);
      if (now < 1) state.faded!.push(now);
      requestAnimationFrame(step);
    };
    step();
  });
  const moved = await boxesOf(
    '[data-watched]',
    second.getByRole('button', { name: /^Dismiss/ }),
    4000
  );
  expect(moved.length).toBeGreaterThan(3);
  const faded = await page.evaluate(() => (window as Window & { faded?: number[] }).faded!);
  expect(new Set(faded).size).toBeGreaterThan(1);
  const now = (await stack.locator('[data-watched]').boundingBox())!.y;
  const first = (await stack.locator('.note').first().boundingBox())!.y;
  expect(moved[0].y - moved.at(-1)!.y).toBeGreaterThan(40);
  expect(now - first).toBeGreaterThan(40);
  expect(Math.abs(top - now)).toBeLessThan(120);
});

test('avatars make room for the one under the pointer', async ({ page }) => {
  await gotoDocs(page, at('avatar-stack'));
  const slots = example(page, 'Limit of 6').locator('.slot');
  const middle = async () => {
    const { x, y, width, height } = (await slots.nth(2).boundingBox())!;
    return [x + width / 2, y + height / 2];
  };
  await slots.nth(2).scrollIntoViewIfNeeded();
  const rest = await middle();
  await slots.nth(2).hover();
  await expect(slots.nth(2)).toHaveCSS('translate', 'none');
  await expect(slots.nth(3)).toHaveCSS('translate', '4px');
  await expect(slots.nth(1)).toHaveCSS('translate', '-4px');
  const held = await middle();
  for (const i of [0, 1]) expect(Math.abs(held[i] - rest[i])).toBeLessThan(1);
});

test('corners inside an alert follow its own', async ({ page }) => {
  await gotoDocs(page, at('alert-stack'));
  const stack = example(page, 'Several, spread');
  const read = () =>
    stack.evaluate((box) => {
      const radius = (el: Element) => {
        const style = getComputedStyle(el);
        const round = /^(round|superellipse\(1\))$/.test(
          style.getPropertyValue('corner-top-left-shape')
        );
        const scale = round ? 1 : Number(style.getPropertyValue('--corner-scale'));
        return parseFloat(style.borderTopLeftRadius) / scale;
      };
      const note = box.querySelector('.note')!;
      const counts = box.querySelector('.counts')!;
      return {
        outer: radius(note),
        gap: note.getBoundingClientRect().right - counts.getBoundingClientRect().right,
        padding: parseFloat(getComputedStyle(note).paddingRight),
        counts: radius(counts),
        actions: [...box.querySelectorAll('.acts .button')].map(radius),
        dismiss: [...box.querySelectorAll('.end .button')].map(
          (el) => getComputedStyle(el).borderTopLeftRadius
        )
      };
    });
  const corners = await read();
  expect(corners.gap).toBeCloseTo(corners.padding, 0);
  expect(corners.actions).toHaveLength(4);
  expect(corners.dismiss).toHaveLength(2);
  expect(corners.dismiss).toEqual(['50%', '50%']);
  for (const inner of [corners.counts, ...corners.actions])
    expect(inner).toBeCloseTo(Math.max(6, corners.outer - corners.padding), 1);
  await stack.evaluate((el) => el.style.setProperty('--radius-strip', '10px'));
  const small = await read();
  expect(small.dismiss).toEqual(['50%', '50%']);
  for (const inner of [small.counts, ...small.actions]) expect(inner).toBeCloseTo(6, 1);
});

test('a focused problem gets a ring and stays put', async ({ page }) => {
  await gotoDocs(page, at('needs-attention'));
  const row = example(page, 'Several').locator('a').first();
  await row.focus();
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  await expect(row).toBeFocused();
  await expect(row).toHaveCSS('outline-style', 'solid');
  await expect(row).toHaveCSS('transform', 'matrix(1, 0, 0, 1, 0, 0)');
});

test('build rows show short names in full and never push the time out', async ({ page }) => {
  await gotoDocs(page, at('recent-builds'));
  const read = (scope: Locator) =>
    scope.locator('.list .row').evaluateAll((rows) =>
      rows.map((row) => {
        const name = row.querySelector<HTMLElement>('.row-app')!;
        const when = row.querySelector<HTMLElement>('.row-when')!.getBoundingClientRect();
        const box = row.getBoundingClientRect();
        return {
          name: name.textContent!.trim(),
          cut: name.scrollWidth > name.clientWidth,
          inside: when.right <= box.right + 0.5 && when.width >= 1,
          after: when.left >= name.getBoundingClientRect().right
        };
      })
    );
  const small = await read(page.getByTestId('small-card'));
  expect(small.map((row) => row.name).slice(0, 3)).toEqual(['worker', 'shipwright', 'game-server']);
  expect(small.map((row) => row.cut)).toEqual([false, false, false, true]);
  for (const row of small) {
    expect(row.inside).toBe(true);
    expect(row.after).toBe(true);
  }
  const wide = await read(example(page, 'Running, live and failed'));
  expect(wide.length).toBeGreaterThan(0);
  for (const row of wide) expect(row.cut).toBe(false);
  const message = example(page, 'Running, live and failed').locator('.row-msg').first();
  await expect(message).toBeVisible();
});

test('the compact strip keeps long names inside and gives each a full touch target', async ({
  page
}) => {
  await gotoDocs(page, at('needs-attention'));
  const one = example(page, 'Compact, one');
  await expect(one.getByRole('link', { name: /Storefront/ })).toBeVisible();
  await expect(one.getByRole('link', { name: 'Open logs' })).toBeVisible();
  const strip = example(page, 'Compact, six long names');
  const links = strip.locator('a[data-attention]');
  await expect(links).toHaveCount(6);
  const notice = (await strip.locator('.notice').boundingBox())!;
  const boxes = await links.evaluateAll((all) =>
    all.map((link) => {
      const box = link.getBoundingClientRect();
      const name = link.querySelector('.link-name')!;
      const reason = link.querySelector('.link-reason')!.getBoundingClientRect();
      return {
        top: box.top,
        bottom: box.bottom,
        right: box.right,
        height: box.height,
        cut: name.scrollWidth > name.clientWidth,
        reason: reason.right
      };
    })
  );
  for (const [index, box] of boxes.entries()) {
    expect(box.height).toBeGreaterThanOrEqual(44);
    expect(box.cut).toBe(true);
    expect(box.right).toBeLessThanOrEqual(notice.x + notice.width + 0.5);
    expect(box.reason).toBeLessThanOrEqual(notice.x + notice.width + 0.5);
    if (index) expect(box.top).toBeGreaterThanOrEqual(boxes[index - 1].bottom - 0.5);
  }
  await links.first().locator('.link-name').hover();
  await expect(page.getByRole('tooltip')).toContainText('checkout-and-payments-1');
});

test('a long reason wraps under the name in the compact strip', async ({ page }) => {
  await gotoDocs(page, at('needs-attention'));
  const strip = page.getByTestId('long-reason');
  const notice = (await strip.locator('.notice').boundingBox())!;
  const rows = await strip.locator('a[data-attention]').evaluateAll((links) =>
    links.map((link) => {
      const name = link.querySelector<HTMLElement>('.link-name')!;
      const reason = link.querySelector<HTMLElement>('.link-reason')!;
      const nameBox = name.getBoundingClientRect();
      const reasonBox = reason.getBoundingClientRect();
      return {
        text: name.textContent!.trim(),
        nameWidth: nameBox.width,
        nameBottom: nameBox.bottom,
        nameRight: nameBox.right,
        reasonTop: reasonBox.top,
        reasonLeft: reasonBox.left,
        reasonRight: reasonBox.right,
        reasonCut: reason.scrollWidth > reason.clientWidth,
        linkWidth: link.getBoundingClientRect().width,
        cut: name.scrollWidth > name.clientWidth
      };
    })
  );
  const [long, short] = rows;
  expect(long.nameWidth).toBeGreaterThan(long.linkWidth - 1);
  expect(long.reasonTop).toBeGreaterThanOrEqual(long.nameBottom - 1);
  expect(short.cut).toBe(false);
  expect(short.text).toBe('worker');
  for (const row of rows) {
    expect(row.reasonCut).toBe(false);
    expect(row.reasonRight).toBeLessThanOrEqual(notice.x + notice.width + 0.5);
    expect(row.nameRight).toBeLessThanOrEqual(notice.x + notice.width + 0.5);
  }
});

test('with reduced motion the sheet and alerts stay in place', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await gotoDocs(page, at('island-sheet'));
  const live = `${SHEET} .shell`;
  expect(await boxesOf(live, sheetPill(page))).toHaveLength(1);
  await gotoDocs(page, at('alert-stack'));
  const stack = example(page, 'Twenty, dismiss one');
  const third = stack.locator('.note').nth(2);
  await third.evaluate((el) => el.setAttribute('data-watched', ''));
  const dismiss = stack
    .locator('.note')
    .nth(1)
    .getByRole('button', { name: /^Dismiss/ });
  expect((await boxesOf('[data-watched]', dismiss)).length).toBeLessThanOrEqual(2);
});

for (const motion of ['motion-full', 'motion-off']) {
  test(`a list emptied under the pointer comes back in its new order with ${motion}`, async ({
    page
  }) => {
    await gotoDocs(page, at('needs-attention'));
    await page.evaluate((name) => document.documentElement.classList.add(name), motion);
    const box = example(page, /^Live$/);
    const press = (name: string) =>
      box.getByRole('button', { name, exact: true }).evaluate((el: HTMLElement) => el.click());
    const names = () => box.locator('a .name').allTextContents();
    await press('Add a problem');
    await box.locator('a').first().hover();
    await press('Reverse the order');
    expect(await names()).toEqual(['Storefront', 'Orders']);
    await press('Clear all');
    await expect(box.locator('.rows')).toHaveCount(0);
    await page.mouse.move(0, 0);
    await press('Add a problem');
    await press('Add a problem');
    await expect(box.locator('a')).toHaveCount(2);
    expect(await names()).toEqual(['Orders', 'Storefront']);
  });
}

test('a long name leaves room for the phase on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const [name, text, title] of [
    ['notifier', '.head-sub', '.head-title'],
    ['live-island', '.face-phase', '.face-app']
  ]) {
    await gotoDocs(page, at(name));
    const pill = example(page, /^Long text$/);
    await expect(pill.locator(text)).toHaveText('Building');
    const read = (el: Element) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      const words = range.getBoundingClientRect();
      const box = el.getBoundingClientRect();
      return { cut: words.width - box.width, left: box.left, right: box.right };
    };
    const phase = await pill.locator(text).evaluate(read);
    const long = await pill.locator(title).evaluate(read);
    const next = await pill
      .locator(text)
      .evaluate(
        (el) =>
          (
            el.closest('.main-layer')?.querySelector('.face-meter') ??
            el.parentElement!.nextElementSibling!
          ).getBoundingClientRect().left
      );
    expect(phase.cut).toBeLessThanOrEqual(0.5);
    expect(phase.left).toBeGreaterThanOrEqual(long.right);
    expect(phase.right).toBeLessThanOrEqual(next);
    expect(long.right - long.left).toBeGreaterThan(40);
    await expect(pill.locator(title)).toHaveCSS('text-overflow', 'ellipsis');
  }
});

function dismissOne(box: Locator, time = 1200) {
  return box.evaluate(async (root, time) => {
    const rows = root.querySelectorAll<HTMLElement>('.live');
    const [gone, next] = rows;
    const recent = root.querySelector<HTMLElement>('.recent')!;
    const sheet = root.querySelector<HTMLElement>('.sheet')!;
    const seen = { faded: [] as string[], next: [] as number[], recent: [] as number[] };
    const pieces = [...root.querySelectorAll('.blob:last-child .piece')];
    const tall: number[] = [];
    const drift: number[] = [];
    const note = <T>(list: T[], value: T) => list.at(-1) !== value && list.push(value);
    const read = () => {
      const top = sheet.getBoundingClientRect().top;
      for (const one of gone.getAnimations())
        for (const frame of (one.effect as KeyframeEffect).getKeyframes())
          if (frame.opacity !== undefined) note(seen.faded, String(frame.opacity));
      note(seen.next, Math.round(next.getBoundingClientRect().top - top));
      note(seen.recent, Math.round(recent.getBoundingClientRect().top - top));
      const { bottom } = (
        sheet.closest('.sheet-window[data-moving]') ?? sheet
      ).getBoundingClientRect();
      note(tall, Math.round(bottom - top));
      drift.push(
        Math.abs(bottom - Math.max(...pieces.map((el) => el.getBoundingClientRect().bottom)))
      );
    };
    read();
    gone.querySelector<HTMLElement>('[aria-label^="Dismiss"]')!.click();
    const until = performance.now() + time;
    while (performance.now() < until) {
      await new Promise((painted) => requestAnimationFrame(() => setTimeout(painted)));
      read();
    }
    return {
      ...seen,
      tall,
      drift: Math.max(...drift),
      content: root.querySelector<HTMLElement>('.sheet-in')!.offsetHeight
    };
  }, time);
}

test('dismissing one of several activities closes the gap', async ({ page }) => {
  await gotoDocs(page, at('notifier'));
  const box = example(page, 'Open, dismiss one');
  await box.scrollIntoViewIfNeeded();
  const full = await slowly(page, () => dismissOne(box, 4800));
  expect(full.faded.length).toBeGreaterThan(2);
  expect(full.next.length).toBeGreaterThan(2);
  expect(full.recent.length).toBeGreaterThan(2);
  expect(full.recent[0] - full.recent.at(-1)!).toBeGreaterThan(40);
  expect(full.tall.length).toBeGreaterThan(2);
  expect(full.drift).toBeLessThan(2);
  expect(Math.abs(full.tall.at(-1)! - full.content)).toBeLessThan(2);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await gotoDocs(page, at('notifier'));
  await box.scrollIntoViewIfNeeded();
  const reduced = await slowly(page, () => dismissOne(box, 4800));
  expect(reduced.faded.length).toBeGreaterThan(2);
  expect(reduced.next).toHaveLength(2);
  expect(reduced.recent).toHaveLength(2);
});

test('an activity row is 56 tall with a second line and 44 without', async ({ page }) => {
  await gotoDocs(page, at('activity-row'));
  const heights = await page
    .locator('.ui-arow')
    .evaluateAll((all) => all.map((el) => (el as HTMLElement).offsetHeight));
  expect(new Set(heights)).toEqual(new Set([56, 44]));
  const short = example(page, 'Title only').locator('.ui-arow');
  expect((await short.boundingBox())!.height).toBe(44);
});

test('a list waits for the person on it, then ignores one stray press', async ({ page }) => {
  await gotoDocs(page, at('needs-attention'));
  const box = example(page, /^Live$/);
  const press = (name: string) =>
    box.getByRole('button', { name, exact: true }).evaluate((el: HTMLElement) => el.click());
  const names = () => box.locator('a:not([data-leaving]) .name').allTextContents();
  await press('Add a problem');
  const row = box.locator('a').first();
  await row.hover();
  const spot = (await row.boundingBox())!;
  const clicks = () => page.evaluate(() => (window as unknown as { hits: string[] }).hits);
  await box.evaluate((root) => {
    const hits: string[] = [];
    Object.assign(window, { hits });
    root.addEventListener('click', (event) => {
      const link = (event.target as Element).closest('a');
      if (!link) return;
      event.preventDefault();
      hits.push(link.querySelector('.name')!.textContent!);
    });
  });
  await press('Reverse the order');
  for (let turn = 0; turn < 8; turn++) {
    await page.mouse.move(spot.x + 40 + turn, spot.y + 20);
    await page.waitForTimeout(500);
    expect(await names()).toEqual(['Storefront', 'Orders']);
  }
  await page.mouse.down();
  await page.waitForTimeout(3300);
  expect(await names()).toEqual(['Storefront', 'Orders']);
  await page.mouse.up();
  expect(await clicks()).toEqual(['Storefront']);
  await box.evaluate(
    (root) =>
      new Promise<void>((done) => {
        const seen = new MutationObserver(() => {
          if (root.querySelector('a .name')!.textContent !== 'Orders') return;
          seen.disconnect();
          const link = root.querySelector('a')!;
          const at = { bubbles: true, cancelable: true, detail: 1 };
          link.dispatchEvent(new PointerEvent('pointerdown', at));
          link.dispatchEvent(new MouseEvent('click', at));
          done();
        });
        seen.observe(root, { childList: true, subtree: true });
      })
  );
  expect(await clicks()).toEqual(['Storefront']);
  await page.waitForTimeout(600);
  await page.mouse.move(spot.x + 60, spot.y + 24);
  await page.mouse.down();
  await page.mouse.up();
  expect(await clicks()).toEqual(['Storefront', 'Orders']);
});

test('a loading bar stops looking busy once it has failed', async ({ page }) => {
  await gotoDocs(page, at('loading-bar'));
  const bar = (label: string) =>
    page
      .locator('figure', { has: page.getByText(label, { exact: true }) })
      .getByRole('progressbar')
      .first();
  const moving = '.sheen, .slide';
  await expect(bar('Known length')).toHaveAttribute('aria-busy', 'true');
  await expect(bar('Known length').locator(moving)).toHaveCount(1);
  await expect(bar('Unknown length').locator(moving)).toHaveCount(1);
  for (const label of ['Failed', 'Failed before it started']) {
    await expect(bar(label)).toHaveAttribute('aria-busy', 'false');
    await expect(bar(label).locator(moving)).toHaveCount(0);
  }
});

const look = (part: Locator, props: string[]) =>
  part.first().evaluate((el, names) => {
    const style = getComputedStyle(el);
    return Object.fromEntries(names.map((name) => [name, style.getPropertyValue(name)]));
  }, props);

test("activity rows have main's padding, type and marks", async ({ page }) => {
  await gotoDocs(page, at('activity-row'));
  const row = example(page, 'Title, meta and time');
  expect(
    await look(row.locator('.ui-arow'), ['padding', 'min-height', 'column-gap', 'box-shadow'])
  ).toEqual({ padding: '8px', 'min-height': 'auto', 'column-gap': '12px', 'box-shadow': 'none' });
  expect(await look(row.locator('.ui-arow-title'), ['font-size', 'font-weight', 'height'])).toEqual(
    { 'font-size': '14px', 'font-weight': '550', height: '20px' }
  );
  expect(await look(row.locator('.ui-arow-meta'), ['font-size', 'line-height'])).toEqual({
    'font-size': '13px',
    'line-height': '18px'
  });
  const time = (await row.locator('.ui-arow-time').boundingBox())!;
  const box = (await row.locator('.ui-arow').boundingBox())!;
  expect(box.x + box.width - (time.x + time.width)).toBeCloseTo(8, 0);
  const chosen = example(page, /^Selected$/);
  expect(await look(chosen.locator('.ui-arow-title'), ['font-weight'])).toEqual({
    'font-weight': '650'
  });
  await gotoDocs(page, at('activity-group'));
  const group = example(page, 'With a label');
  expect(await look(group.locator('.ui-agroup'), ['row-gap'])).toEqual({ 'row-gap': '8px' });
  expect(await look(group.locator('.ui-agroup-label'), ['font-size', 'font-weight'])).toEqual({
    'font-size': '13px',
    'font-weight': '550'
  });
});

test("the notifier has main's pill, sheet and status discs", async ({ page }) => {
  await gotoDocs(page, at('notifier'));
  const pill = example(page, /^Working$/);
  expect(await look(pill.locator('.head-row'), ['height', 'column-gap', 'font-size'])).toEqual({
    height: '36px',
    'column-gap': '10px',
    'font-size': '13px'
  });
  expect(await look(pill.locator('.head-title'), ['font-weight'])).toEqual({
    'font-weight': '550'
  });
  const disc = await look(pill.locator('.head-row .glyph'), [
    'width',
    'height',
    'border-radius',
    'background-color'
  ]);
  expect(disc).toMatchObject({ width: '24px', height: '24px', 'border-radius': '50%' });
  expect(disc['background-color']).not.toBe('rgba(0, 0, 0, 0)');
  const surface = await look(pill.locator('.matter'), ['filter']);
  expect(surface.filter.match(/drop-shadow\(/g)).toHaveLength(3);
  expect(surface.filter).toMatch(/0px 2px 3px\).*0px 10px 20px\)$/);
  const sheet = example(page, 'Open, with recent');
  expect(await look(sheet.locator('.sheet-in'), ['padding', 'row-gap'])).toEqual({
    padding: '12px',
    'row-gap': '16px'
  });
  expect(await look(sheet.locator('.live'), ['padding', 'row-gap'])).toEqual({
    padding: '8px',
    'row-gap': '10px'
  });
  expect(await look(sheet.locator('.live-top'), ['column-gap', 'min-height'])).toEqual({
    'column-gap': '10px',
    'min-height': '24px'
  });
  expect(await look(sheet.locator('.live-title'), ['font-size', 'font-weight'])).toEqual({
    'font-size': '13px',
    'font-weight': '550'
  });
  expect(await look(sheet.locator('.phases'), ['margin-left'])).toEqual({ 'margin-left': '34px' });
  expect(await look(sheet.locator('.recent'), ['padding-bottom', 'row-gap'])).toEqual({
    'padding-bottom': '4px',
    'row-gap': '12px'
  });
  expect(await look(sheet.locator('.notes'), ['row-gap'])).toEqual({ 'row-gap': '10px' });
  const note = await look(sheet.locator('.note .glyph'), ['width', 'background-color']);
  expect(note.width).toBe('20px');
  expect(note['background-color']).not.toBe('rgba(0, 0, 0, 0)');
});

test("alerts have main's padding, type and depth", async ({ page }) => {
  await gotoDocs(page, at('alert-stack'));
  const one = example(page, /^error$/i).locator('.note');
  const card = await look(one, [
    'height',
    'padding-left',
    'padding-right',
    'column-gap',
    'box-shadow',
    'background-image'
  ]);
  expect(card).toMatchObject({
    height: '44px',
    'padding-left': '14px',
    'padding-right': '8px',
    'column-gap': '12px'
  });
  expect(card['box-shadow']).toMatch(/^\S+\(.*\) 0px 1px 2px 0px$/);
  expect(card['box-shadow']).not.toContain('inset');
  expect(card['background-image']).toContain('linear-gradient');
  expect(await look(one.locator('.title'), ['font-size', 'font-weight', 'line-height'])).toEqual({
    'font-size': '13px',
    'font-weight': '650',
    'line-height': '18px'
  });
  const rest = example(page, 'Several, at rest');
  expect(await look(rest.locator('.alerts'), ['margin-bottom'])).toEqual({
    'margin-bottom': '6px'
  });
  const counts = await look(rest.locator('.counts'), [
    'padding-left',
    'column-gap',
    'height',
    'background-color'
  ]);
  expect(counts).toMatchObject({ 'padding-left': '10px', 'column-gap': '10px', height: '28px' });
  expect(counts['background-color']).toMatch(/ \/ 0\.1\)$/);
  const cards = rest.locator('.note');
  const back = await cards.nth(1).evaluate((el) => new DOMMatrix(getComputedStyle(el).transform));
  expect(back.f).toBeCloseTo(7, 0);
  expect(back.a).toBeCloseTo(0.975, 2);
  const spread = await look(example(page, 'Several, spread').locator('.note'), ['box-shadow']);
  expect(spread['box-shadow'].split(/,(?![^(]*\))/)).toHaveLength(3);
});

test("builds, problems, tiles and bars have main's measures", async ({ page }) => {
  await gotoDocs(page, at('recent-builds'));
  const builds = example(page, 'Running, live and failed');
  expect(await look(builds.locator('.live'), ['row-gap'])).toEqual({ 'row-gap': '14px' });
  expect(await look(builds.locator('.list .row'), ['height', 'font-size'])).toEqual({
    height: '32px',
    'font-size': '13px'
  });
  expect(await look(builds.locator('.list'), ['padding-top', 'column-gap'])).toEqual({
    'padding-top': '10px',
    'column-gap': '8px'
  });
  const name = (await builds.locator('.list .row-app').first().boundingBox())!;
  const line = (await builds.locator('.list .row').first().boundingBox())!;
  expect(name.x - line.x).toBeCloseTo(56, 0);
  expect(await look(builds.locator('.live .mark'), ['width'])).toEqual({ width: '36px' });
  expect(await look(builds.locator('.list .mark'), ['width'])).toEqual({ width: '24px' });
  expect(await look(builds.locator('.live-app'), ['font-size', 'font-weight'])).toEqual({
    'font-size': '15px',
    'font-weight': '550'
  });
  await gotoDocs(page, at('needs-attention'));
  const problems = example(page, /^Several$/);
  expect(await look(problems.locator('.name'), ['font-size', 'font-weight'])).toEqual({
    'font-size': '14px',
    'font-weight': '450'
  });
  expect(await look(problems.locator('.text'), ['row-gap'])).toEqual({ 'row-gap': '6px' });
  expect(await look(problems.locator('a.row'), ['padding', 'column-gap'])).toEqual({
    padding: '8px',
    'column-gap': '12px'
  });
  await gotoDocs(page, at('dock'));
  const waiting = example(page, 'One is working');
  expect(await look(waiting.locator('.tile'), ['row-gap'])).toEqual({ 'row-gap': '14px' });
  expect(await look(waiting.locator('.tile[aria-disabled="true"]'), ['opacity'])).toEqual({
    opacity: '1'
  });
  expect(await look(waiting.locator('.shade'), ['filter'])).not.toEqual({ filter: 'none' });
  await gotoDocs(page, at('feature-hero'));
  const hero = example(page, 'With an image');
  expect(await look(hero.locator('.dot'), ['width', 'height'])).toEqual({
    width: '7px',
    height: '7px'
  });
  expect(await look(hero.locator('.dots'), ['column-gap'])).toEqual({ 'column-gap': '6px' });
  const poster = await look(hero.locator('.poster-tile'), ['box-shadow']);
  expect(poster['box-shadow']).toMatch(/0px 1px 2px 0px, .* 0px 18px 40px -18px$/);
  await gotoDocs(page, at('loading-bar'));
  const bar = example(page, 'With a detail').getByRole('progressbar');
  expect(await look(bar, ['row-gap'])).toEqual({ 'row-gap': '8px' });
  expect(await look(bar.locator('.label'), ['font-size', 'line-height', 'padding-top'])).toEqual({
    'font-size': '13px',
    'line-height': '18px',
    'padding-top': '0px'
  });
  await gotoDocs(page, at('avatar-stack'));
  const more = (await example(page, 'Over the limit').locator('.more').boundingBox())!;
  const count = (await example(page, 'Over the limit').locator('.more-label').boundingBox())!;
  expect(more.height).toBe(24);
  expect(count.x - more.x).toBeGreaterThanOrEqual(6);
  expect(more.x + more.width - count.x - count.width).toBeGreaterThanOrEqual(6);
  const crowd = (await example(page, 'Many people').locator('.more').boundingBox())!;
  expect(crowd.width).toBeGreaterThan(24);
});

async function openMany(page: Page) {
  await gotoDocs(page, at('live-island'));
  await button(page, 'Play sixteen deploys').click();
  const island = page.locator('.island:not(.island--inline)');
  await island.getByRole('button', { name: /^Site 1, show/ }).click();
  await expect(island.locator('.cards > li')).toHaveCount(15);
  return island;
}

test('a card leaving an open island lets the rest glide up, and passes on focus', async ({
  slowPage: page
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const island = await openMany(page);
  await page.waitForTimeout(800);
  await island.getByRole('button', { name: /^Site 2/ }).focus();
  const tops = await island.locator('[data-id="site-5"]').evaluate(
    (el) =>
      new Promise<number[]>((done) => {
        const seen: number[] = [];
        const until = performance.now() + 7000;
        const read = () => {
          seen.push(el.getBoundingClientRect().top);
          if (performance.now() < until) requestAnimationFrame(read);
          else done(seen);
        };
        read();
      })
  );
  await expect(island.locator('.cards > li')).toHaveCount(14);
  const last = tops.at(-1)!;
  const start = tops.findLastIndex((top) => top - last > 59);
  expect(start).toBeGreaterThan(0);
  const steps = tops.slice(start).map((top, i, all) => (i ? all[i - 1] - top : 0));
  expect(Math.max(...steps)).toBeLessThan(30);
  await expect(island.getByRole('button', { name: /^Site 3/ })).toBeFocused();
});

test(
  'sixteen deploys stay within the window and can all be reached',
  everyMode,
  async ({ page }) => {
    const island = await openMany(page);
    await page.waitForTimeout(1200);
    const stack = island.locator('.stack');
    const { bottom, right } = await stack.evaluate((el) => el.getBoundingClientRect());
    const { width, height } = page.viewportSize()!;
    expect(bottom).toBeLessThanOrEqual(height);
    expect(right).toBeLessThanOrEqual(width);
    const cut = await island.locator('.cards > li').evaluateAll(
      (cards, bottom) =>
        cards.some((card) => {
          const box = card.getBoundingClientRect();
          return box.top < bottom - 8 && box.bottom > bottom + 8;
        }),
      bottom
    );
    expect(cut).toBe(true);
    const last = island.getByRole('button', { name: /^Site 16/ });
    await last.scrollIntoViewIfNeeded();
    await expect(last).toBeInViewport({ ratio: 1 });
    await last.click();
    await expect(island.getByRole('dialog', { name: 'Site 16' })).toBeFocused();
  }
);

test('turning an opening island back halfway never flashes its details', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await gotoDocs(page, at('live-island'));
  await button(page, 'Play three deploys').click();
  const island = page.locator('.island:not(.island--inline)');
  const pill = island.locator('.hit--main');
  await expect(pill).toBeVisible();
  const jumps = await pill.evaluate(
    (pill) =>
      new Promise<number[]>((done) => {
        const root = pill.closest('.island')!;
        const found: number[] = [];
        const seen = () => Number(getComputedStyle(root.querySelector('.sheet')!).opacity);
        const frame = () => new Promise((next) => requestAnimationFrame(next));
        const until = async (test: () => boolean) => {
          while (!root.querySelector('.sheet') || !test()) await frame();
        };
        const turn = async (act: () => void) => {
          const before = seen();
          act();
          await Promise.resolve();
          await Promise.resolve();
          found.push(Math.abs(seen() - before));
        };
        const run = async () => {
          (pill as HTMLElement).click();
          await until(() => seen() > 0.15 && seen() < 0.9);
          await turn(() => dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })));
          await until(() => seen() < 0.8 && seen() > 0.05);
          await turn(() => root.querySelector<HTMLElement>('.hit--main')!.click());
          done(found);
        };
        void run();
      })
  );
  expect(jumps).toHaveLength(2);
  for (const jump of jumps) expect(jump).toBeLessThan(0.05);
});

test(
  'an open island keeps its state centred on the ring, from the first second',
  bothWidths,
  async ({ page }) => {
    await page.clock.install();
    await gotoDocs(page, at('live-island'));
    await page.clock.pauseAt(Date.now() + 60_000);
    const sheet = page.locator('.sheet--live');
    const measure = async (sheet: Locator) => {
      await page.waitForTimeout(600);
      return sheet.locator('.sheet-state').evaluate((state) => {
        const line = state.querySelector('.line:not([inert])')!;
        const words = line.getBoundingClientRect();
        const ring = state.querySelector('.meter')!.getBoundingClientRect();
        return {
          text: line.textContent,
          clock: state.querySelector('.sheet-clock .text')?.textContent,
          top: words.top,
          off: Math.abs(words.top + words.height / 2 - (ring.top + ring.height / 2))
        };
      });
    };

    const blog = sheet.filter({ hasText: 'Blog' });
    await button(page, 'Replay motion').first().click();
    await page.clock.runFor(100);
    const first = await measure(blog);
    expect(first).toMatchObject({ text: 'Queued', clock: '0s' });
    expect(first.off).toBeLessThan(1);
    await page.clock.runFor(1000);
    const second = await measure(blog);
    expect(second).toMatchObject({ text: 'Queued', clock: '1s' });
    expect(second.off).toBeLessThan(1);
    expect(second.top).toBeCloseTo(first.top, 1);

    for (const text of ['Building', 'Done', 'Failed']) {
      for (let i = 0; i < 40; i++) {
        if ((await blog.locator('.sheet-state .line:not([inert])').textContent()) === text) break;
        await page.clock.runFor(400);
      }
      const seen = await measure(blog);
      expect(seen.text).toBe(text);
      expect(seen.off, text).toBeLessThan(1);
    }

    const untimed = await measure(sheet.filter({ hasText: 'Import' }));
    expect(untimed.clock).toBeUndefined();
    expect(untimed.off).toBeLessThan(1);
  }
);

test('the clock starts on time after a quiet spell, and keeps up with fast updates', async ({
  page
}) => {
  await page.clock.install();
  await gotoDocs(page, at('live-island'));
  await page.clock.pauseAt(Date.now() + 600_000);
  await button(page, 'Play one under way').click();
  await page.clock.runFor(100);
  const island = page.locator('.island:not(.island--inline)');
  await island.locator('.hit--main').click();
  const time = island.locator('.sheet-clock .text');
  await expect(time).toHaveText('5:00');
  await page.clock.runFor(3000);
  await expect(time).toHaveText('5:03');
});

test('sixteen deploys fan out within 150 ms of each other', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.addInitScript(() => {
    const waits = new Map<Element, number>();
    Object.assign(window, { waits });
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (frames, options) {
      if (
        this.matches('.island:not(.island--inline) .cards > li') &&
        typeof options === 'object' &&
        !waits.has(this)
      )
        waits.set(this, Number(options.duration));
      return animate.call(this, frames, options);
    };
  });
  await openMany(page);
  const waits = await page.evaluate(() => [
    ...((window as any).waits as Map<Element, number>).values()
  ]);
  expect(waits).toEqual([0, 30, 60, 90, 120, ...Array(10).fill(150)]);
});

test.describe('on touch', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

  test('the second island is 44px to the finger, clear of the first', async ({ page }) => {
    await gotoDocs(page, at('live-island'));
    await button(page, 'Play three deploys').click();
    const island = page.locator('.island:not(.island--inline)');
    await expect(island.locator('.hit--bud')).toBeVisible();
    await page.waitForTimeout(600);
    const { bud, main, hits } = await island.evaluate((island) => {
      const area = (selector: string) => {
        const el = island.querySelector(selector)!;
        const box = el.getBoundingClientRect();
        const grown = getComputedStyle(el, '::after');
        return {
          left: box.left + parseFloat(grown.left),
          right: box.right - parseFloat(grown.right),
          top: box.top + parseFloat(grown.top),
          bottom: box.bottom - parseFloat(grown.bottom)
        };
      };
      const bud = area('.hit--bud');
      const main = area('.hit--main');
      const y = (bud.top + bud.bottom) / 2;
      const hits = [bud.left + 1, bud.right - 1].map((x) =>
        document.elementFromPoint(x, y)?.classList.contains('hit--bud')
      );
      return { bud, main, hits };
    });
    expect(bud.right - bud.left).toBeGreaterThanOrEqual(44);
    expect(bud.bottom - bud.top).toBeGreaterThanOrEqual(44);
    expect(bud.left).toBeGreaterThanOrEqual(main.right);
    expect(hits).toEqual([true, true]);
  });
});
