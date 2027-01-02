import { readdirSync } from 'node:fs';
import { expect, type Page } from '@playwright/test';
import { COMPONENTS } from '../tests/pages';
import { install, media, quiet, tabThrough } from './acceptance';
import { gotoDocs, test } from './helpers';

const SIZES = { wide: { width: 1440, height: 900 }, narrow: { width: 390, height: 844 } };
const PARTS = 32;
const STEP = 4;
const ROUTES = readdirSync(new URL('../src/routes', import.meta.url), {
  recursive: true,
  encoding: 'utf8'
})
  .filter((file) => file.endsWith('+page.svelte'))
  .map((file) => `/${file.replace(/\/?\+page\.svelte$/, '')}`)
  .sort();

const CALM = { 'prefers-reduced-motion': 'reduce' };
const SOLID = {
  'reduced transparency': { ...CALM, 'prefers-reduced-transparency': 'reduce' },
  'more contrast': { ...CALM, 'prefers-contrast': 'more' }
};
const BARE = /^(thick nav\.bar|regular div\.actions)\b/;
const IN_CONTRAST_AUDIT = [
  '/components/lists/item-group',
  '/components',
  '/components/shell/project-spotlight',
  '/components/shell/setup-card',
  '/components/shell/setup-scene',
  '/components/shell/setup-step',
  '/screens/project',
  '/screens/setup',
  '/screens/your-apps'
];
const WITHOUT_PROPS = ['/components/jobs/pipeline-art'];
const CARDS = [
  '/components',
  '/components/content/card',
  '/components/lists/item-card',
  '/components/jobs/job-card'
];
const CHROME = '.frame > aside[data-material], .column > header[data-material]';

const EDGES: Record<keyof typeof SIZES, Record<string, number[] | null>> = {
  narrow: {
    head: null,
    sidebar: null,
    brand: null,
    bar: [0, 390, 48],
    title: [16],
    column: [16, 358],
    tools: [16]
  },
  wide: {
    head: [0],
    sidebar: [0, 256, 900],
    brand: [8, 144, 40],
    bar: [256, 1184, 48],
    title: [288],
    column: [288, 768],
    tools: [288]
  }
};

const RULES = {
  fits: 'nothing is wider than the window',
  edges: 'the sidebar, top bar and content stand on one 4px grid',
  chrome: 'the sidebar and top bar are translucent with blur',
  solid: 'every material is solid when asked',
  text: 'text meets WCAG AA on what is under it',
  calm: 'nothing moves with reduced motion',
  ring: 'keyboard focus shows a ring',
  lift: 'keyboard focus lifts or highlights',
  hover:
    'a hovered card lifts, or floats without growing as a plain card does, and its shadow changes',
  parts: 'a component page has every part'
};
type Rule = keyof typeof RULES;

function report() {
  const found = Object.fromEntries(
    Object.keys(RULES).map((rule) => [rule, [] as string[]])
  ) as Record<Rule, string[]>;
  return {
    add: (rule: Rule, where: string, wrong: string[]) =>
      found[rule].push(...wrong.map((one) => `${where}: ${one}`)),
    close: () => {
      for (const rule of Object.keys(RULES) as Rule[])
        expect.soft(found[rule], RULES[rule]).toEqual([]);
    }
  };
}

const settle = (page: Page) =>
  page.evaluate(
    () => new Promise((next) => requestAnimationFrame(() => requestAnimationFrame(next)))
  );
const moving = (page: Page) => page.evaluate(() => window.acceptance.moving());
const readable = (page: Page, root?: string) =>
  page.evaluate((from) => window.acceptance.readable(from), root);
const surfaces = (page: Page, selector: string) =>
  page.evaluate((one) => window.acceptance.surfaces(one), selector);

const clear = (seen: Awaited<ReturnType<typeof surfaces>>) =>
  seen
    .filter(({ blur, alpha }) => blur < 12 || alpha > 0.99)
    .map(({ name, blur, alpha }) => `${name} has a blur of ${blur} and a ground of ${alpha}`);

const opaque = (seen: Awaited<ReturnType<typeof surfaces>>) =>
  seen
    .filter(({ blur, alpha }) => blur > 0 || alpha < 1)
    .map(({ name, blur, alpha }) => `${name} has a blur of ${blur} and a ground of ${alpha}`);

async function see(page: Page, selector: string) {
  const wrong: string[] = [];
  for (const [when, features] of Object.entries(SOLID)) {
    await media(page, features);
    for (const { name, blur, alpha, bare } of await surfaces(page, selector))
      if (bare ? !BARE.test(name) : blur || alpha < 1)
        wrong.push(`${name} is see-through with ${when}`);
  }
  return wrong;
}

async function hovered(page: Page, calm: boolean) {
  const wrong: string[] = [];
  const cards = await page.evaluate(() => window.acceptance.cards());
  for (const [i, card] of cards.entries()) {
    const at = page.locator(`[data-accept="${i}"]`);
    await at.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await page.mouse.move(1, 1);
    await quiet(page);
    const off = await page.evaluate((one) => window.acceptance.card(one), i);
    const box = (await at.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + Math.min(box.height / 2, 24));
    await quiet(page);
    const on = await page.evaluate((one) => window.acceptance.card(one), i);
    const still = calm || /^\w+\.(panel|section)\./.test(card);
    if (still ? on.transform !== off.transform : on.transform === off.transform)
      wrong.push(`${card} goes from ${off.transform} to ${on.transform}`);
    if (on.shadow === off.shadow) wrong.push(`${card} keeps its shadow`);
  }
  await page.mouse.move(1, 1);
  return { wrong, count: cards.length };
}

const missing = (page: Page) =>
  page.evaluate(() => {
    const block = (title: string) =>
      [...document.querySelectorAll('main section')].find(
        (el) => el.querySelector('h2')?.textContent?.trim() === title
      );
    const drawn = (el: Element | null | undefined) =>
      !!el && el.getBoundingClientRect().height > 0 && el.childElementCount > 0;
    const pair = [...(block("Do and don't")?.querySelectorAll('.demo') ?? [])];
    const parts = {
      'a live example': drawn(document.querySelector('main .frame-box')),
      variants: drawn(block('Variants') ?? block('States')),
      'a props table': !!block('Props')?.querySelectorAll('tbody tr').length,
      "a do and don't pair": pair.length === 2 && pair.every(drawn)
    };
    return Object.entries(parts)
      .filter(([, there]) => !there)
      .map(([part]) => part);
  });

for (let part = 0; part < PARTS; part++)
  test(`every page is accepted, ${part + 1} of ${PARTS}`, async ({ page }) => {
    test.setTimeout(180_000);
    const { add, close } = report();
    const mine = ROUTES.filter((_, i) => i % PARTS === part);
    expect(mine.length).toBeGreaterThan(4);
    await install(page);

    for (const path of mine) {
      await page.setViewportSize(SIZES.wide);
      await media(page, CALM);
      await gotoDocs(page, path);
      const screen = path.startsWith('/screens/');

      for (const [size, viewport] of Object.entries(SIZES) as [
        keyof typeof SIZES,
        typeof SIZES.wide
      ][]) {
        const where = `${path} ${size}`;
        await page.setViewportSize(viewport);
        await quiet(page);
        add('calm', where, await moving(page));
        add('fits', where, await page.evaluate(() => window.acceptance.fits()));

        const edges = await page.evaluate(() => window.acceptance.edges());
        for (const [name, at] of Object.entries(EDGES[size])) {
          const other = screen ? name === 'title' || name === 'column' : name === 'tools';
          const wanted = other ? null : at;
          if (String(edges[name]) !== String(wanted))
            add('edges', where, [`${name} is at ${edges[name]}, not ${wanted}`]);
          if (edges[name] && edges[name][0] % STEP)
            add('edges', where, [`${name} is off the grid`]);
        }

        for (const theme of ['first theme', 'other theme']) {
          const { low, unread, covered, pictured, words } = await readable(page);
          for (const one of covered)
            test
              .info()
              .annotations.push({ type: 'under something else', description: `${where} ${one}` });
          add('text', `${where} ${theme}`, low);
          add(
            'text',
            `${where} ${theme}`,
            unread.map((one) => `${one} was never measured`)
          );
          if (pictured.length && !IN_CONTRAST_AUDIT.includes(path))
            add('text', where, [
              `${pictured.join(', ')} is over a picture and tests/contrast-audit.spec.ts is not known to measure it`
            ]);
          if (words < 8) add('text', where, [`only ${words} texts were measured`]);
          await media(page, CALM);
          const chrome = await surfaces(page, CHROME);
          if (chrome.length !== (size === 'wide' ? 2 : 1))
            add('chrome', where, [`${chrome.length} bars`]);
          add('chrome', where, clear(chrome));
          add('solid', where, await see(page, '[data-material]'));
          await media(page, CALM);
          if (theme === 'first theme') await page.evaluate(() => window.acceptance.toggle());
        }

        await quiet(page);
        add('calm', where, await moving(page));
        const calm = await tabThrough(page, true);
        add(
          'calm',
          where,
          calm.moved.map((one) => `${one} moves on focus`)
        );
        add('calm', where, (await hovered(page, true)).wrong);
        add('calm', where, await moving(page));

        await media(page, {});
        const { stops, bare, flat, missed } = await tabThrough(page, false);
        if (stops < 4) add('ring', where, [`only ${stops} stops were reached`]);
        add('ring', where, bare);
        add(
          'ring',
          where,
          missed.map((one) => `${one} was never reached with Tab`)
        );
        add('lift', where, flat);
        const lifted = await hovered(page, false);
        add('hover', where, lifted.wrong);
        if (CARDS.includes(path) && !lifted.count) add('hover', where, ['no card was found']);
        await quiet(page);
        await moving(page);
        await media(page, CALM);
        await settle(page);
        await moving(page);
      }
      if (COMPONENTS.includes(path) && path !== '/components/metrics/overview')
        add(
          'parts',
          path,
          (await missing(page)).filter(
            (part) => part !== 'a props table' || !WITHOUT_PROPS.includes(path)
          )
        );
    }
    close();
  });

test('every sidebar link shows a ring and a highlight', async ({ page }) => {
  await install(page);
  await page.setViewportSize(SIZES.wide);
  await gotoDocs(page, '/');
  const { stops, bare, flat, missed } = await tabThrough(page, false, 'aside');
  expect(stops).toBeGreaterThan(COMPONENTS.length);
  expect({ bare, flat, missed }).toEqual({ bare: [], flat: [], missed: [] });
});

type Overlay = {
  path: string;
  button: string;
  panel: string;
  only?: keyof typeof SIZES;
  hover?: true;
  surface?: string;
  solid?: true;
};
const at = (name: string) => `/components/overlays/${name}`;
const OVERLAYS: Record<string, Overlay> = {
  menu: { path: at('menu'), button: 'Manage project', panel: '[role=menu]', surface: '.ui-menu' },
  dropdown: {
    path: at('dropdown'),
    button: 'Service',
    panel: '[role=listbox]',
    surface: '.ui-popover'
  },
  dialog: {
    path: at('dialog'),
    button: 'Edit project',
    panel: 'dialog',
    surface: '.ui-modal',
    solid: true
  },
  sheet: {
    path: at('sheet'),
    button: 'Edit service',
    panel: 'dialog',
    surface: '.sheet',
    solid: true
  },
  popover: {
    path: at('popover'),
    button: 'Invite someone',
    panel: '[role=dialog], dialog',
    surface: '.ui-popover'
  },
  tooltip: {
    path: at('tooltip'),
    button: 'Copy link',
    panel: '[role=tooltip]:has-text("Copy link")',
    hover: true,
    surface: '.tip',
    solid: true
  },
  toast: {
    path: at('toast'),
    button: 'Deploy storefront',
    panel: '[role=region] .toast',
    surface: '.plate',
    solid: true
  },
  'command palette': {
    path: at('command-palette'),
    button: 'Open palette',
    panel: 'dialog',
    surface: '.palette',
    solid: true
  },
  search: {
    path: '/',
    button: 'Search components',
    panel: 'dialog',
    surface: '.palette',
    solid: true
  },
  navigation: { path: '/', button: 'Open navigation', panel: 'dialog', only: 'narrow' }
};

for (const [name, { path, button, panel, only, hover, surface, solid }] of Object.entries(OVERLAYS))
  test(`the ${name} is a readable, calm ${surface ? 'surface of main' : 'material'}`, async ({
    page
  }) => {
    const { add, close } = report();
    await install(page);
    for (const [size, viewport] of Object.entries(SIZES)) {
      if (only && size !== only) continue;
      for (const theme of ['light', 'dark']) {
        const where = `${size} ${theme}`;
        await page.setViewportSize(viewport);
        await media(page, CALM);
        await gotoDocs(page, path);
        const dark = await page.evaluate(() => document.documentElement.classList.contains('dark'));
        if (dark !== (theme === 'dark')) await page.evaluate(() => window.acceptance.toggle());
        await quiet(page);
        add('calm', `${where} on load`, await moving(page));
        const opener = page.getByRole('button', { name: button }).first();
        await (hover ? opener.hover() : opener.click());
        const open = page.locator(panel).filter({ visible: true }).first();
        await expect(open).toBeVisible();
        const box = await open.evaluate((el, surface) => {
          const own = surface ?? '[data-material]';
          const material = el.closest(own) ?? el.querySelector(own);
          material?.setAttribute('data-accepted', '');
          el.setAttribute('data-panel', '');
          return {
            found: !!material,
            material: !!(el.closest('[data-material]') ?? el.querySelector('[data-material]'))
          };
        }, surface);
        expect(box, `the ${name} has its surface`).toEqual({ found: true, material: !solid });
        await quiet(page);
        add('calm', where, await moving(page));
        const drawn = await surfaces(page, '[data-accepted]');
        expect(drawn.length, `the ${name} surface was measured`).toBeGreaterThan(0);
        add('chrome', where, solid ? opaque(drawn) : clear(drawn));
        const { low, unread, words } = await readable(page, '[data-panel]');
        add('text', where, low);
        add(
          'text',
          where,
          unread.map((one) => `${one} was never measured`)
        );
        if (!words) add('text', where, ['no text was measured']);
        add('solid', where, await see(page, '[data-accepted]'));
        await media(page, CALM);
        await moving(page);
        if (hover) await page.mouse.move(1, 1);
        else {
          if (name === 'toast') await open.focus();
          await page.keyboard.press('Escape');
        }
        await expect(open).toBeHidden();
        await quiet(page);
        add('calm', `${where} on close`, await moving(page));
      }
    }
    close();
  });
