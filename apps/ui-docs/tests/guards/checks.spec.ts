import { chromium, expect, test as base } from '@playwright/test';
import type { Check, Finding } from './checks';
import { installHands, launchers, PAGE, presses, rows, tooltips, type Reach } from './hands';
import { group, read, unknown, write, type Seen } from './known';
import { installSelection, layerMotion, longMotion, selection, setMotion } from './moves';
import { check, guarded, resize, stage, visit, type Stage } from './visit';

const test = base.extend<object, { on: (body: string) => Promise<Stage> }>({
  on: [
    async ({ launchOptions, channel }, use) => {
      const browser = await chromium.launch({ ...launchOptions, channel });
      const context = await guarded(browser);
      await context.addInitScript(installHands);
      await context.addInitScript(installSelection);
      let body = '';
      await context.route('**/planted', (route) =>
        route.fulfill({
          contentType: 'text/html',
          body: `<!doctype html><html data-ready><head><style>
            :root { --border-default: #ddd; --bg-app: #fff; --accent: #c00 }
            body { margin: 0; font: 14px/20px Arial; background: #fff }
            main { padding: 40px }
            button { border: 0; background: #eee; font: inherit; outline: none }
            button:focus-visible { outline: 2px solid #333 }
            .card { width: 300px; border-radius: 24px; background: #ddd; padding: 24px; box-sizing: border-box }
          </style></head><body><main data-page>${body}</main></body></html>`
        })
      );
      const page = await stage(context);
      await use(async (next) => {
        body = next;
        await visit(page, '/planted', 'light');
        return page;
      });
      await browser.close();
    },
    { scope: 'worker' }
  ]
});

const where = (page: Stage, site = false) => ({
  site,
  path: '/planted',
  scope: PAGE,
  reopen: () => visit(page, '/planted', 'light')
});
const still = (page: Stage) => check(page, { whole: false, screen: false });
const layered = (page: Stage) => check(page, { whole: false, screen: true });

const menu = (style: string, script = '') => `
  <button id="open" aria-haspopup="menu" popovertarget="menu">Open the menu</button>
  <div id="menu" popover style="margin:0; inset:auto; ${style}">One item</div>
  <script>
    const layer = document.getElementById('menu');
    ${script}
  </script>`;
const grows = (opens: number, closes: number, far = 0) =>
  menu(
    `left:40px; top:${60 + far}px`,
    `layer.addEventListener('toggle', (event) => {
      if (event.newState === 'open') layer.animate([{ opacity: 0 }, { opacity: 1 }], ${opens});
    });
    document.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape' || !layer.matches(':popover-open')) return;
      event.preventDefault();
      layer.animate([{ opacity: 1 }, { opacity: 0 }], ${closes}).finished.then(() => layer.hidePopover());
    });`
  ).replace('popover ', 'popover="manual" ');
const tip = (style: string) => `
  <button data-tip id="tip">Hover here</button>
  <div role="tooltip" id="says" popover="manual" style="margin:0; inset:auto; ${style}">What it does</div>
  <script>
    const [trigger, says] = ['tip', 'says'].map((id) => document.getElementById(id));
    trigger.addEventListener('pointerenter', () => says.showPopover());
    trigger.addEventListener('pointerleave', () => says.hidePopover());
  </script>`;
const tabs = (leaves: boolean) => `
  <style>[role=tab] { padding: 8px 16px; background: transparent } .on { background: #333; color: #fff }</style>
  <div role="tablist">
    <button role="tab" class="on" aria-selected="true">First</button>
    <button role="tab" aria-selected="false">Second</button>
    <button role="tab" aria-selected="false">Third</button>
  </div>
  <script>
    const tabs = [...document.querySelectorAll('[role=tab]')];
    for (const tab of tabs) tab.addEventListener('click', () => {
      for (const other of tabs) {
        other.setAttribute('aria-selected', String(other === tab));
        if (other === tab) other.classList.add('on');
        else if (${!leaves}) other.classList.remove('on');
      }
    });
  </script>`;
const icon = (style: string) => `
  <style>#icon { width: 32px; height: 32px; padding: 8px; ${style} }</style>
  <button id="icon" aria-label="Close"><svg viewBox="0 0 16 16" width="16" height="16" style="display:block"><path d="M0 0h16v16H0z"/></svg></button>`;
const words = (text: string, rest = '') =>
  `<span style="white-space:nowrap;${rest}">${text}</span>`;

const cases: {
  check: Check;
  bad: string;
  good: string;
  run: (page: Stage) => Promise<Finding[]>;
}[] = [
  {
    check: 'painted-overflow',
    bad: `<div class="bar" style="width:40px; background:#abc">${words('/checkout/payment')}</div>`,
    good: `<div class="bar" style="width:200px; background:#abc">${words('/checkout/payment')}</div>`,
    run: still
  },
  {
    check: 'curve-clearance',
    bad: `<div style="width:200px; height:40px; border-radius:20px; background:#abc">${words('Ends in the curve')}</div>`,
    good: `<div style="width:200px; height:40px; border-radius:20px; background:#abc; padding:10px 20px; box-sizing:border-box">${words('Clear of it')}</div>`,
    run: still
  },
  {
    check: 'concentric-corner',
    bad: '<div class="card" style="padding:8px"><div style="height:100px; border-radius:4px; background:#456"></div></div>',
    good: '<div class="card" style="padding:8px"><div style="height:100px; border-radius:16px; background:#456"></div></div>',
    run: still
  },
  {
    check: 'stub-truncation',
    bad: `<div style="width:30px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap">Storefront failed</div>`,
    good: `<div style="width:90px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap">Storefront failed</div>`,
    run: still
  },
  {
    check: 'stray-outline',
    bad: '<div style="width:200px; height:60px; border:1px solid #00f"></div>',
    good: '<div style="width:200px; height:60px; border:1px solid var(--border-default)"></div>',
    run: still
  },
  {
    check: 'overlap',
    bad: `<div style="position:relative; height:40px">${words('The first label', 'position:absolute; left:0')}${words('The second label', 'position:absolute; left:40px')}</div>`,
    good: `<div style="position:relative; height:40px">${words('The first label', 'position:absolute; left:0')}${words('The second label', 'position:absolute; left:200px')}</div>`,
    run: still
  },
  {
    check: 'dead-space',
    bad: '<div class="card" style="height:300px">Short text</div>',
    good: '<div class="card">Short text</div>',
    run: still
  },
  {
    check: 'double-edge',
    bad: '<div style="width:200px; padding:3px; border:1px solid var(--border-default)"><div style="height:60px; border:1px solid var(--border-default)"></div></div>',
    good: '<div style="width:200px; padding:12px; border:1px solid var(--border-default)"><div style="height:60px; border:1px solid var(--border-default)"></div></div>',
    run: still
  },
  {
    check: 'uneven-padding',
    bad: '<div class="card" style="padding:40px 24px 16px">A title<br />A line<br />A line</div>',
    good: '<div class="card">A title<br />A line<br />A line</div>',
    run: still
  },
  {
    check: 'below-fold',
    bad: '<div data-screen><nav><a href="#a">One</a> <a href="#b">Two</a></nav><h1 style="margin-top:640px">Title</h1></div>',
    good: '<div data-screen><nav><a href="#a">One</a> <a href="#b">Two</a></nav><h1>Title</h1></div>',
    run: layered
  },
  {
    check: 'edge-inset',
    bad: words('At the edge', 'position:absolute; left:2px'),
    good: words('Inside', 'position:absolute; left:16px'),
    run: still
  },
  {
    check: 'offscreen-layer',
    bad: menu('left:1400px; top:60px; width:200px'),
    good: menu('left:40px; top:60px; width:200px'),
    run: (page) => launchers(page, where(page), [])
  },
  {
    check: 'tooltip-anchor',
    bad: tip('left:400px; top:200px'),
    good: tip('left:40px; top:66px'),
    run: (page) => tooltips(page, where(page), [])
  },
  {
    check: 'motion-speed',
    bad: grows(390, 150),
    good: grows(200, 150),
    run: (page) => layerMotion(page, where(page), [])
  },
  {
    check: 'motion-origin',
    bad: grows(200, 150, 200),
    good: grows(200, 150),
    run: (page) => layerMotion(page, where(page), [])
  },
  {
    check: 'long-motion',
    bad: '<div style="width:100px; height:40px; background:#abc; transition:opacity 700ms">Slow</div>',
    good: '<div style="width:100px; height:40px; background:#abc; transition:opacity 200ms">Quick</div>',
    run: longMotion
  },
  {
    check: 'double-highlight',
    bad: tabs(true),
    good: tabs(false),
    run: (page) => selection(page, where(page), [])
  },
  {
    check: 'pointer-ring',
    bad: '<style>button:focus { outline: 2px solid #333 }</style><button>Press it</button>',
    good: '<button>Press it</button>',
    run: (page) => presses(page, where(page), [])
  },
  {
    check: 'keyboard-ring',
    bad: '<style>button:focus-visible { outline: none }</style><button>Press it</button>',
    good: '<button>Press it</button>',
    run: (page) => presses(page, where(page), [])
  },
  {
    check: 'icon-circle',
    bad: icon('border-radius:8px'),
    good: icon('border-radius:50%'),
    run: (page) => presses(page, where(page), [])
  },
  {
    check: 'hover-shift',
    bad: '<style>li { border-bottom: 1px solid #ddd } li:has(+ li:hover) { border-color: transparent }</style><ul><li>One</li><li>Two</li><li>Three</li></ul>',
    good: '<style>li { border-bottom: 1px solid #ddd } li:hover { background: #eee }</style><ul><li>One</li><li>Two</li><li>Three</li></ul>',
    run: (page) => rows(page, where(page), [])
  }
];

for (const { check: name, bad, good, run } of cases)
  test(`${name} catches the bug and passes the fix`, async ({ on }) => {
    for (const [body, caught] of [
      [bad, true],
      [good, false]
    ] as const) {
      const page = await on(body);
      await resize(page, 1440);
      await setMotion(page, 'full');
      const found = (await run(page)).filter((one) => one.check === name);
      expect(found.length > 0, `${caught ? 'bad' : 'good'}: ${JSON.stringify(found)}`).toBe(caught);
    }
  });

const routed = (keeps: boolean, follows = true) => `
  <style>nav a { display: block; padding: 8px 16px } .on { background: #333; color: #fff }</style>
  <nav>
    <a href="/planted/one">First</a><a href="/planted/two">Second</a><a href="/planted/three">Third</a>
  </nav>
  <script>
    const links = [...document.querySelectorAll('nav a')];
    for (const link of links) link.addEventListener('click', (event) => {
      event.preventDefault();
      if (!${follows}) return;
      history.pushState(null, '', link.href);
      for (const other of links) {
        const here = other.pathname === location.pathname;
        if (here) other.setAttribute('aria-current', 'page');
        else other.removeAttribute('aria-current');
        if (here || !${keeps}) other.classList.toggle('on', here);
      }
    });
  </script>`;

test('a nav whose highlight follows the route is tried through the change of page', async ({
  on
}) => {
  for (const [body, caught, lost] of [
    [routed(true), true, 0],
    [routed(false), false, 0],
    [routed(false, false), false, 1]
  ] as const) {
    const page = await on(body);
    await setMotion(page, 'full');
    const reached: Reach[] = [];
    const found = await selection(page, where(page, true), reached);
    expect(found.length > 0, JSON.stringify(found)).toBe(caught);
    expect(reached.map(({ missed }) => missed.length)).toEqual([lost]);
  }
});

test('a known finding passes, and one more of it or one elsewhere fails', () => {
  const one: Seen = {
    check: 'overlap',
    at: 'a.b',
    detail: 'over it',
    path: '/a',
    mode: '320 light'
  };
  const known = read(group([one]).map(write).join('\n'));
  expect(unknown([one], known)).toEqual([]);
  expect(unknown([one, one], known)).toHaveLength(1);
  for (const change of [{ path: '/b' }, { at: 'a.c' }, { mode: '375 light' }, { mode: '320 dark' }])
    expect(unknown([{ ...one, ...change }], known)).toHaveLength(1);
});
