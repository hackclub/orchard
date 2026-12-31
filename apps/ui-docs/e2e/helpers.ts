import { expect, test as base, type CDPSession, type Locator, type Page } from '@playwright/test';

export const SCHEME_KEY = 'ui-docs:scheme';
export const ACCENT_KEY = 'ui-docs:accent';

export const everyMode = { tag: '@every-mode' };
export const bothThemes = { tag: '@both-themes' };
export const bothWidths = { tag: '@both-widths' };

export type Scope = Page | Locator;

const slowed = new WeakMap<Page, CDPSession>();
const rates = new WeakMap<Page, number>();

async function pace(page: Page, playbackRate: number) {
  const link = slowed.get(page) ?? (await page.context().newCDPSession(page));
  slowed.set(page, link);
  await link.send('Animation.enable');
  await link.send('Animation.setPlaybackRate', { playbackRate });
  rates.set(page, playbackRate);
}

export const paceOf = (page: Page) => rates.get(page) ?? 1;

export const slowMotion = (page: Page) => pace(page, 0.15);

export const test = base.extend<{ warmPage: Page; slowPage: Page }, { keptPage: Page }>({
  keptPage: [
    async ({ browser }, use, { project }) => {
      const { baseURL, colorScheme, viewport } = project.use;
      const context = await browser.newContext({ baseURL, colorScheme, viewport });
      await use(await context.newPage());
      await context.close();
    },
    { scope: 'worker' }
  ],
  warmPage: async ({ keptPage, viewport }, use) => {
    const size = keptPage.viewportSize()!;
    if (size.width !== viewport!.width || size.height !== viewport!.height)
      await keptPage.setViewportSize(viewport!);
    await use(keptPage);
    if (slowed.has(keptPage)) await pace(keptPage, 1);
    keptPage.removeAllListeners();
    await keptPage.emulateMedia({ reducedMotion: null });
    await keptPage.context().clearPermissions();
    await keptPage.mouse.move(-1, -1);
    if (keptPage.url() !== 'about:blank')
      await keptPage.evaluate(() => {
        localStorage.clear();
        sessionStorage.clear();
      });
  },
  slowPage: async ({ warmPage }, use) => {
    await pace(warmPage, 0.25);
    await use(warmPage);
  }
});

function requireTag(name: string, ...allowed: { tag: string }[]) {
  if (!allowed.some(({ tag }) => base.info().tags.includes(tag)))
    throw new Error(`${name} depends on the window: pass everyMode to this test`);
}

export function isNarrow(page: Page) {
  requireTag('isNarrow', everyMode, bothWidths);
  return page.viewportSize()!.width < 768;
}

declare global {
  interface Window {
    e2eFocus?: { read: () => Record<string, string>; stop: () => void };
    e2eOutside?: (el: Element) => string;
  }
}

const INTERACTIVE = [
  'a[href]',
  'button',
  'input:not([type=hidden])',
  'select',
  'textarea',
  'summary',
  '[tabindex]',
  '[contenteditable=""]',
  '[contenteditable="true"]',
  '[role=button]',
  '[role=link]',
  '[role=tab]',
  '[role=menuitem]',
  '[role=menuitemcheckbox]',
  '[role=menuitemradio]',
  '[role=option]',
  '[role=switch]',
  '[role=checkbox]',
  '[role=radio]',
  '[role=combobox]',
  '[role=slider]'
].join(',');

function isPage(scope: Scope): scope is Page {
  return 'goto' in scope;
}

function inScope<R>(
  page: Page,
  scope: Scope | undefined,
  fn: (root: Element, arg: string) => R,
  arg: string
): Promise<R> {
  const locator = !scope || isPage(scope) ? page.locator(':root') : scope;
  return locator.evaluate(fn, arg);
}

function pageOf(scope: Scope | undefined, fallback: Page): Page {
  if (!scope) return fallback;
  return isPage(scope) ? scope : scope.page();
}

export async function setScheme(page: Page, scheme: 'light' | 'dark') {
  await page.addInitScript(([key, value]) => localStorage.setItem(key, value), [
    SCHEME_KEY,
    scheme
  ] as [string, string]);
  if (page.url() !== 'about:blank') {
    await page.evaluate(
      ([key, value]) => {
        localStorage.setItem(key, value);
        document.documentElement.classList.toggle('dark', value === 'dark');
        document.documentElement.style.colorScheme = value;
      },
      [SCHEME_KEY, scheme] as [string, string]
    );
  }
}

const fontsDrawn = (page: Page) =>
  page.evaluate(async () => {
    await document.fonts.ready;
    const probe = document.body.appendChild(document.createElement('span'));
    probe.textContent = 'iiiiiiii';
    const width = (family: string) => {
      probe.style.cssText = `position: absolute; font: 400 100px ${family}`;
      return probe.getBoundingClientRect().width;
    };
    await Promise.all(
      ['Allo', "'JetBrains Mono'"].map((family) => document.fonts.load(`400 100px ${family}`))
    );
    const drawn =
      width('Allo, monospace') !== width('monospace') &&
      width("'JetBrains Mono', sans-serif") !== width('sans-serif');
    probe.remove();
    return drawn;
  });

export async function settle(page: Page) {
  for (let visit = 0; visit < 4; visit++) {
    if (visit) await page.reload();
    await page.locator('html[data-ready]').waitFor({ state: 'attached' });
    if (await fontsDrawn(page)) return;
  }
}

export async function gotoDocs(page: Page, path = '/') {
  await page.goto(path);
  await settle(page);
}

export async function slowly<T>(page: Page, run: () => Promise<T>) {
  const session = await page.context().newCDPSession(page);
  await session.send('Animation.enable');
  await session.send('Animation.setPlaybackRate', { playbackRate: 0.25 });
  try {
    return await run();
  } finally {
    await session.send('Animation.setPlaybackRate', { playbackRate: 1 });
    await session.detach();
  }
}

export async function expectAllFocusable(page: Page, scope?: Scope) {
  requireTag('expectAllFocusable', everyMode);
  const target = pageOf(scope, page);
  const total = await inScope(
    target,
    scope,
    (root, selector) => {
      const doc = root.ownerDocument;
      doc
        .querySelectorAll('[data-e2e-focus]')
        .forEach((el) => el.removeAttribute('data-e2e-focus'));
      const radios = new Set<string>();
      const found: Element[] = [];
      const candidates = [
        ...(root.matches(selector) ? [root] : []),
        ...root.querySelectorAll(selector)
      ];
      for (const el of candidates) {
        const html = el as HTMLElement;
        if (html.getAttribute('tabindex') !== null && Number(html.getAttribute('tabindex')) < 0)
          continue;
        if ((el as HTMLButtonElement).disabled) continue;
        if (el.closest('[inert]')) continue;
        const style = getComputedStyle(html);
        if (style.visibility === 'hidden' || style.display === 'none') continue;
        const rect = html.getBoundingClientRect();
        if (rect.width === 0 && rect.height === 0) continue;
        if (el instanceof HTMLInputElement && el.type === 'radio' && el.name) {
          const checked = candidates.find(
            (other) =>
              other instanceof HTMLInputElement &&
              other.type === 'radio' &&
              other.name === el.name &&
              other.form === el.form &&
              other.checked &&
              !other.disabled
          );
          if (checked && checked !== el) continue;
          const key = `${el.form ? 'f' : ''}${el.name}`;
          if (radios.has(key)) continue;
          radios.add(key);
        }
        found.push(el);
      }
      const outside = (el: Element) => {
        const beside = [...(el.parentElement?.children ?? [])].filter((other) => other !== el);
        const drawn = beside.flatMap((other) => [other, ...other.querySelectorAll('*')]);
        const row = el.closest('tr, [role=row]');
        const around: Element[] = [];
        for (let up = el.parentElement; up && around.length < 5; up = up.parentElement)
          around.push(up);
        return [
          ...[...drawn, ...around, ...el.querySelectorAll('*')].map((other) => {
            const style = getComputedStyle(other);
            return `${style.boxShadow} ${style.outlineStyle} ${style.outlineWidth}`;
          }),
          row ? getComputedStyle(row, '::after').opacity : ''
        ].join('|');
      };
      window.e2eOutside = outside;
      found.forEach((el, i) => {
        el.setAttribute('data-e2e-outside', outside(el));
        el.setAttribute('data-e2e-focus', String(i));
        el.setAttribute('data-e2e-shadow', getComputedStyle(el).boxShadow);
      });
      return found.length;
    },
    INTERACTIVE
  );
  expect(total, 'no focusable controls found in scope').toBeGreaterThan(0);

  const first = target.locator('[data-e2e-focus="0"]');
  await first.focus();
  await target.keyboard.press('Shift+Tab');
  await target.keyboard.press('Tab');

  await target.evaluate(() => {
    const seen: Record<string, string> = {};
    const record = () => {
      const el = document.activeElement;
      const tag = el?.getAttribute('data-e2e-focus');
      if (!el || tag === null || tag === undefined || tag in seen) return;
      const around = el.closest('tr, [role=row]') ?? el.parentElement ?? el;
      for (const animation of around.getAnimations({ subtree: true }))
        if (animation instanceof CSSTransition) animation.finish();
      const style = getComputedStyle(el);
      const outline =
        style.outlineStyle !== 'none' &&
        parseFloat(style.outlineWidth) > 0 &&
        style.outlineStyle !== 'hidden';
      const shadow =
        style.boxShadow !== 'none' && style.boxShadow !== el.getAttribute('data-e2e-shadow');
      const label = el.getAttribute('aria-label') || el.textContent?.trim().slice(0, 40) || '';
      seen[tag] =
        outline || shadow || window.e2eOutside!(el) !== el.getAttribute('data-e2e-outside')
          ? ''
          : `<${el.tagName.toLowerCase()}> ${label}: no visible focus indicator`;
    };
    window.addEventListener('keydown', record, true);
    window.e2eFocus = {
      read: () => {
        record();
        return seen;
      },
      stop: () => window.removeEventListener('keydown', record, true)
    };
  });

  let visited: Record<string, string> = {};
  let left = total * 2 + 10;
  while (left > 0 && Object.keys(visited).length < total) {
    const presses = Math.min(left, total - Object.keys(visited).length);
    for (let i = 0; i < presses; i++) await target.keyboard.press('Tab');
    left -= presses;
    visited = await target.evaluate(() => window.e2eFocus!.read());
  }
  await target.evaluate(() => window.e2eFocus!.stop());

  const offenders: string[] = [];
  const names = await target.evaluate(() =>
    [...document.querySelectorAll('[data-e2e-focus]')].map((el) => {
      const label = el.getAttribute('aria-label') || el.textContent?.trim().slice(0, 40) || '';
      return `<${el.tagName.toLowerCase()}> ${label}`;
    })
  );
  for (let i = 0; i < total; i++) {
    if (!(i in visited)) offenders.push(`${names[i]}: not reachable with Tab`);
    else if (visited[i]) offenders.push(visited[i]);
  }
  expect(offenders, `focus problems:\n${offenders.join('\n')}`).toEqual([]);
}

export async function expectFocusTrap(
  page: Page,
  { opener, dialog }: { opener: Locator; dialog: Locator }
) {
  await opener.click();
  await expect(dialog).toBeVisible();

  const inside = () => dialog.evaluate((el) => el.contains(document.activeElement));
  await expect.poll(inside, { message: 'focus moves into the dialog' }).toBe(true);

  const count = await dialog.evaluate(
    (el, selector) =>
      [...el.querySelectorAll(selector)].filter((node) => {
        const html = node as HTMLElement;
        const tabindex = html.getAttribute('tabindex');
        return (
          !(tabindex !== null && Number(tabindex) < 0) &&
          !(node as HTMLButtonElement).disabled &&
          html.getClientRects().length > 0
        );
      }).length,
    INTERACTIVE
  );

  for (let i = 0; i < count + 2; i++) {
    await page.keyboard.press('Tab');
    expect(await inside(), `focus left the dialog on Tab ${i + 1}`).toBe(true);
  }
  for (let i = 0; i < count + 2; i++) {
    await page.keyboard.press('Shift+Tab');
    expect(await inside(), `focus left the dialog on Shift+Tab ${i + 1}`).toBe(true);
  }

  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(opener).toBeFocused();
}

export async function expectNoOverflow(page: Page, scope?: Scope) {
  requireTag('expectNoOverflow', everyMode);
  const target = pageOf(scope, page);
  if (scope && !isPage(scope))
    await scope.evaluate(async (el) => {
      const moving = el
        .getAnimations({ subtree: true })
        .filter(
          (one) =>
            one.playState === 'running' && one.effect?.getComputedTiming().endTime !== Infinity
        );
      await Promise.allSettled(moving.map((one) => one.finished));
    });
  const document = await target.evaluate(() => ({
    scrollWidth: window.document.documentElement.scrollWidth,
    clientWidth: window.document.documentElement.clientWidth
  }));
  expect(document.scrollWidth, 'document scrolls horizontally').toBeLessThanOrEqual(
    document.clientWidth
  );

  const offenders = await inScope(
    target,
    scope,
    (root) => {
      const out: string[] = [];
      const width = window.innerWidth;
      const describe = (el: Element) => {
        const id = el.id ? `#${el.id}` : '';
        const cls =
          typeof el.className === 'string' && el.className
            ? `.${el.className.trim().split(/\s+/).slice(0, 3).join('.')}`
            : '';
        return `<${el.tagName.toLowerCase()}${id}${cls}> ${el.textContent?.trim().slice(0, 30) ?? ''}`;
      };
      const scrolls = (el: Element) => {
        const style = getComputedStyle(el);
        return /(auto|scroll)/.test(style.overflowX);
      };
      const all = [root, ...root.querySelectorAll('*')];
      for (const el of all) {
        if (el.closest('[data-allow-clip]')) continue;
        const style = getComputedStyle(el);
        if (style.display === 'none' || style.visibility === 'hidden') continue;
        const rect = el.getBoundingClientRect();
        if (rect.width <= 1 && rect.height <= 1) continue;
        let scrollParent = false;
        for (let p = el.parentElement; p && p !== root.parentElement; p = p.parentElement) {
          if (scrolls(p)) {
            scrollParent = true;
            break;
          }
        }
        if (
          !scrollParent &&
          !(el instanceof SVGElement && !el.closest('svg')) &&
          rect.right > width + 1
        ) {
          out.push(
            `${describe(el)}: extends past the right edge (${Math.round(rect.right)} > ${width})`
          );
        }
        const clips = /(hidden|clip)/.test(style.overflowX) && !(el instanceof HTMLInputElement);
        const html = el as HTMLElement;
        const shortened = style.textOverflow === 'ellipsis' && el.closest('[data-truncates]');
        if (clips && !shortened && rect.height > 1 && html.scrollWidth > html.clientWidth + 1) {
          out.push(`${describe(el)}: content clipped (${html.scrollWidth} > ${html.clientWidth})`);
        }
      }
      return out;
    },
    ''
  );
  expect(offenders, `overflow problems:\n${offenders.join('\n')}`).toEqual([]);
}

export function nativeControls(page: Page) {
  return page.evaluate(() => {
    const seen = (el: Element) => {
      const { width, height } = el.getBoundingClientRect();
      return (
        width > 2 &&
        height > 2 &&
        el.checkVisibility({ opacityProperty: true, visibilityProperty: true })
      );
    };
    const name = (el: Element) => el.outerHTML.slice(0, 120);
    const drawn = [
      ...document.querySelectorAll('button, input, select, textarea, progress, meter')
    ].filter((el) => {
      const { appearance } = getComputedStyle(el);
      return seen(el) && appearance !== 'none' && appearance !== 'textfield';
    });
    const popups = [...document.querySelectorAll('input[type=color], details')].filter(seen);
    const titles = [...document.querySelectorAll('[title]:not(iframe)')];
    const bars = [...document.querySelectorAll<HTMLElement>('*')].filter((el) => {
      const { overflowY, borderLeftWidth, borderRightWidth } = getComputedStyle(el);
      if (!['auto', 'scroll'].includes(overflowY) || el.matches('html, body')) return false;
      const bar =
        el.offsetWidth -
        el.clientWidth -
        parseFloat(borderLeftWidth) -
        parseFloat(borderRightWidth);
      return bar > 11;
    });
    return [
      ...drawn.map((el) => `drawn by the browser: ${name(el)}`),
      ...popups.map((el) => `native popup: ${name(el)}`),
      ...titles.map((el) => `title tooltip: ${name(el)}`),
      ...bars.map((el) => `wide scrollbar: ${name(el)}`)
    ];
  });
}
