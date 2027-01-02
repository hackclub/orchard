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
const spill =
  '<style>#icon { background: none } #icon::before { content: ""; position: absolute; inset: -6px; border-radius: 50%; background: #ddd }</style>';
const words = (text: string, rest = '') =>
  `<span style="white-space:nowrap;${rest}">${text}</span>`;

type Run = (page: Stage) => Promise<Finding[]>;
const cases: { check: Check; bad: string; good: string; run: Run }[] = [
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
    bad: icon('border-radius:8px; padding:8px 4px 8px 12px'),
    good: icon('border-radius:8px'),
    run: (page) => presses(page, where(page), [])
  },
  {
    check: 'hover-shift',
    bad: '<style>li { border-bottom: 1px solid #ddd } li:has(+ li:hover) { border-color: transparent }</style><ul><li>One</li><li>Two</li><li>Three</li></ul>',
    good: '<style>li { border-bottom: 1px solid #ddd } li:hover { background: #eee }</style><ul><li>One</li><li>Two</li><li>Three</li></ul>',
    run: (page) => rows(page, where(page), [])
  }
];

const dimmed = (moves: boolean) => `
  <style>.rows:has(:hover) li:not(:hover) { opacity: 0.6; ${moves ? 'border-bottom: 1px solid #00f' : ''} }</style>
  <ul class="rows" data-group="dim">${['One', 'Two', 'Three'].map((name) => `<li style="height:24px">${name}</li>`).join('')}</ul>`;
const swept = (time: number, pace: string) =>
  `<style>@keyframes go { to { opacity: 0.5 } }</style><div style="width:100px; height:40px; background:#abc; animation: go ${time}ms ${pace}">Left</div>`;
const listbox = (names: string) => `
  <style>input { outline: none; border: 0 } </style>
  <input aria-label="Find" ${names} /><div id="first">First</div>`;
const edged = (attribute: string) =>
  grows(200, 150, 200).replace('id="menu"', `id="menu" ${attribute}`);

const modal = `
  <button id="open" aria-haspopup="dialog">Open</button>
  <dialog id="box" style="width:400px; height:200px">A dialog</dialog>
  <script>
    const box = document.getElementById('box');
    document.getElementById('open').addEventListener('click', () => {
      box.showModal();
      box.animate([{ opacity: 0, scale: 0.9 }, { opacity: 1, scale: 1 }], 200);
    });
    box.addEventListener('cancel', (event) => {
      event.preventDefault();
      box.animate([{ opacity: 1 }, { opacity: 0 }], 150).finished.then(() => box.close());
    });
  </script>`;
const headed = `<div style="display:flex; justify-content:space-between; height:24px"><h2 style="margin:0; font-size:16px; line-height:24px">A title</h2><button style="height:40px; margin-top:-8px; background:#999">Add</button></div><p style="margin:16px 0 0; height:40px; background:#999">A line</p>`;

const narrow: { what: string; check: Check; bad: string; good: string; run: Run }[] = [
  {
    what: 'a small corner at the floor',
    check: 'concentric-corner',
    bad: '<div class="card" style="border-radius:12px; padding:10px"><div style="height:100px; border-radius:16px; background:#456"></div></div>',
    good: '<div class="card" style="border-radius:12px; padding:10px"><div style="height:100px; border-radius:6px; background:#456"></div></div>',
    run: still
  },
  {
    what: 'a capsule button in a card',
    check: 'concentric-corner',
    bad: '<div class="card" style="padding:8px"><div style="height:40px; border-radius:4px; background:#456"></div></div>',
    good: '<div class="card" style="padding:8px"><button style="display:block; width:120px; height:40px; border-radius:20px; background:#456">Save</button></div>',
    run: still
  },
  {
    what: 'a handle on a wheel',
    check: 'curve-clearance',
    bad: '<div style="position:relative; width:100px; height:100px; border-radius:50%; background:#abc"><span style="position:absolute; left:2px; top:10px; width:20px; height:20px; background:#456"></span></div>',
    good: '<div style="position:relative; width:100px; height:100px; border-radius:50%; background:#abc"><span data-handle style="position:absolute; left:2px; top:10px; width:20px; height:20px; background:#456"></span></div>',
    run: still
  },
  {
    what: 'an icon in the middle of a small badge',
    check: 'curve-clearance',
    bad: '<div style="display:grid; place-items:center; width:20px; height:20px; border-radius:50%; background:#abc"><svg viewBox="0 0 16 16" width="16" height="16" style="display:block"><path d="M0 0h16v16H0z"/></svg></div>',
    good: '<div style="display:grid; place-items:center; width:20px; height:20px; border-radius:50%; background:#abc"><svg viewBox="0 0 16 16" width="11" height="11" style="display:block"><path d="M0 0h16v16H0z"/></svg></div>',
    run: still
  },
  {
    what: 'a name over its data bar',
    check: 'painted-overflow',
    bad: `<div style="position:relative; height:24px"><span style="position:absolute; inset:0 auto 0 0; width:30px; background:#abc"></span>${words('/checkout/payment', 'position:relative')}</div>`,
    good: `<div style="position:relative; height:24px"><span data-bar style="position:absolute; inset:0 auto 0 0; width:30px; background:#abc"></span>${words('/checkout/payment', 'position:relative')}</div>`,
    run: still
  },
  {
    what: 'a long name that stays readable',
    check: 'stub-truncation',
    bad: `<div style="width:40px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap">storefront-production-eu-west-1-checkout-7f9c</div>`,
    good: `<div style="width:110px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap">storefront-production-eu-west-1-checkout-7f9c</div>`,
    run: still
  },
  {
    what: 'the parents of a folded breadcrumb',
    check: 'stub-truncation',
    bad: '<nav><ol><li><a href="#a">Home</a></li><li><span style="display:block; width:24px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap">Storefront</span></li></ol></nav>',
    good: '<nav><ol><li><a href="#a" style="display:block; width:24px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap">Northwind</a></li><li>Storefront</li></ol></nav>',
    run: still
  },
  {
    what: 'a checkbox edge',
    check: 'stray-outline',
    bad: '<span style="display:block; width:200px; height:60px; box-shadow:inset 0 0 0 1px #669"></span>',
    good: '<style>:root { --control-ring: #669 }</style><input type="checkbox" style="appearance:none; width:16px; height:16px; box-shadow:inset 0 0 0 1px #669" />',
    run: still
  },
  {
    what: 'a field edge',
    check: 'stray-outline',
    bad: '<style>:root { --control-edge: #669 }</style><div style="width:200px; height:40px; border:1px solid #669"></div>',
    good: '<style>:root { --control-edge: #669 }</style><input aria-label="Name" style="width:200px; height:40px; border:1px solid #669" />',
    run: still
  },
  {
    what: 'the gap round an avatar in a stack',
    check: 'stray-outline',
    bad: '<div style="width:32px; height:32px; border-radius:50%; background:#456; box-shadow:0 0 0 2px #00f"></div>',
    good: '<div style="width:32px; height:32px; border-radius:50%; background:#456; box-shadow:0 0 0 2px #fff"></div>',
    run: still
  },
  {
    what: 'a white ring edged in black',
    check: 'double-edge',
    bad: '<div style="width:200px; height:60px; border:1px solid #669; box-shadow:0 0 0 3px #06c"></div>',
    good: '<div style="width:24px; height:24px; border-radius:50%; box-shadow:0 0 0 2px #fff, 0 0 0 3px rgb(0 0 0 / 0.5)"></div>',
    run: still
  },
  {
    what: 'a focus ring beside the raised edge of its card',
    check: 'double-edge',
    bad: '<style>:root { --focus-ring: #06c } button { border: none } button:focus-visible { outline: 2px solid #06c; box-shadow: 0 0 0 1px #c33 }</style><div style="width:200px; padding:4px; box-shadow:0 0 0 1px var(--border-default), 0 1px 2px rgb(0 0 0 / 0.04)"><button>Press it</button></div>',
    good: '<style>:root { --focus-ring: #06c } button { border: none } button:focus-visible { outline: 2px solid #06c }</style><div style="width:200px; padding:4px; box-shadow:0 0 0 1px var(--border-default), 0 1px 2px rgb(0 0 0 / 0.04)"><button>Press it</button></div>',
    run: (page) => presses(page, where(page), [])
  },
  {
    what: 'a focused button away from the edge of its bordered field',
    check: 'double-edge',
    bad: '<style>:root { --focus-ring: #06c } button { border: none } button:focus-visible { outline: 2px solid #06c }</style><label class="ui-textbox" style="display:flex; width:200px; padding:4px; box-shadow:0 0 0 1px var(--border-default), 0 1px 2px rgb(0 0 0 / 0.04)"><button>Clear</button></label>',
    good: '<style>:root { --focus-ring: #06c } button { border: none } button:focus-visible { outline: 2px solid #06c }</style><label class="ui-textbox" style="display:flex; width:200px; padding:12px; box-shadow:0 0 0 1px var(--border-default), 0 1px 2px rgb(0 0 0 / 0.04)"><button>Clear</button></label>',
    run: (page) => presses(page, where(page), [])
  },
  {
    what: 'a focus ring beside a card edge that comes with focus',
    check: 'double-edge',
    bad: '<style>:root { --focus-ring: #06c } button { border: none } button:focus-visible { outline: 2px solid #06c } .card:focus-within { box-shadow: 0 0 0 1px #c33 }</style><div class="card" style="width:200px; padding:4px"><button>Press it</button></div>',
    good: '<style>:root { --focus-ring: #06c } button { border: none } button:focus-visible { outline: 2px solid #06c }</style><div style="width:200px; padding:4px; box-shadow:0 0 0 1px #c33"><button>Press it</button></div>',
    run: (page) => presses(page, where(page), [])
  },
  {
    what: 'a card stretched by its neighbour',
    check: 'dead-space',
    bad: '<div style="display:grid; grid-template-columns:300px 300px; gap:16px"><div class="card" style="height:300px">Short</div><div class="card" style="height:80px; align-self:start">Short</div></div>',
    good: `<div style="display:grid; grid-template-columns:300px 300px; gap:16px"><div class="card">Short</div><div class="card">${'A line<br />'.repeat(12)}A line</div></div>`,
    run: still
  },
  {
    what: 'rows inset alike on three sides',
    check: 'uneven-padding',
    bad: '<div class="card" style="padding:24px 24px 4px">A title<br />A line<br />A line</div>',
    good: '<div class="card" style="padding:24px 8px 8px"><div style="padding:0 16px 12px">A title</div><div style="height:60px; border-radius:16px; background:#999"></div></div>',
    run: still
  },
  {
    what: 'a tile beside text',
    check: 'uneven-padding',
    bad: '<div class="card" style="padding:16px 16px 40px"><div style="width:32px; height:32px; background:#999"></div><p style="margin:0">A line</p></div>',
    good: '<div class="card" style="padding:16px"><div style="width:32px; height:32px; background:#999"></div><p style="margin:0">A line</p></div>',
    run: still
  },
  {
    what: 'a list that scrolls in a card',
    check: 'uneven-padding',
    bad: `<div class="card" style="padding:20px 20px 60px"><p style="margin:0">A title</p><div style="height:120px; overflow:auto">${'A line<br />'.repeat(12)}</div></div>`,
    good: `<div class="card" style="padding:20px"><p style="margin:0">A title</p><div style="height:120px; overflow:auto">${'A line<br />'.repeat(12)}</div></div>`,
    run: still
  },
  {
    what: 'a button taller than the title beside it',
    check: 'uneven-padding',
    bad: `<div class="card" style="padding:24px 24px 48px">${headed}</div>`,
    good: `<div class="card" style="padding:24px">${headed}</div>`,
    run: still
  },
  {
    what: 'a layer that is not shown',
    check: 'uneven-padding',
    bad: '<div class="card" style="position:relative; padding:24px 24px 64px"><p style="margin:0; height:40px; background:#999">A line</p><div style="position:absolute; bottom:0; right:0; width:80px; height:24px; background:#456"></div></div>',
    good: '<div class="card" style="position:relative; padding:24px"><p style="margin:0; height:40px; background:#999">A line</p><div style="position:absolute; opacity:0; bottom:0; right:0; width:80px; height:24px; background:#456"></div></div>',
    run: still
  },
  {
    what: 'a page that starts with text before its first heading',
    check: 'below-fold',
    bad: '<div data-screen><nav><a href="#a">One</a> <a href="#b">Two</a></nav><p style="margin-top:620px">A line</p><h1>Title</h1></div>',
    good: '<div data-screen><nav><a href="#a">One</a> <a href="#b">Two</a></nav><p>A line</p><h1 style="margin-top:620px">Title</h1></div>',
    run: layered
  },
  {
    what: 'a clock that runs down',
    check: 'long-motion',
    bad: swept(4000, 'ease'),
    good: swept(4000, 'linear'),
    run: longMotion
  },
  {
    what: 'a sheet from the edge of the window',
    check: 'motion-origin',
    bad: grows(200, 150, 200),
    good: edged('data-grow-edge="right"'),
    run: (page) => layerMotion(page, where(page), [])
  },
  {
    what: 'a dialog in the middle of the window',
    check: 'motion-origin',
    bad: grows(200, 150, 200),
    good: modal,
    run: (page) => layerMotion(page, where(page), [])
  },
  {
    what: 'rows that dim beside the hovered one',
    check: 'hover-shift',
    bad: dimmed(true),
    good: dimmed(false),
    run: (page) => rows(page, where(page), [])
  },
  {
    what: 'a field that marks the active option instead',
    check: 'keyboard-ring',
    bad: listbox(''),
    good: listbox('aria-activedescendant="first"'),
    run: (page) => presses(page, where(page), [])
  },
  {
    what: 'a focus ring beside a ring that is there at rest',
    check: 'double-edge',
    bad: '<style>:root { --focus-ring: #333 } button:focus-visible { box-shadow: 0 0 0 1px #06c }</style><button>Press it</button>',
    good: '<style>:root { --focus-ring: #333 } button { box-shadow: 0 0 0 1px #bbb }</style><button>Press it</button>',
    run: (page) => presses(page, where(page), [])
  },
  {
    what: 'a focus ring inside a card that has its ring at rest',
    check: 'double-edge',
    bad: '<style>:root { --focus-ring: #333 } div:focus-within { box-shadow: 0 0 0 1px #06c }</style><div style="width:200px; padding:3px"><button>Press it</button></div>',
    good: '<style>:root { --focus-ring: #333 }</style><div style="width:200px; padding:3px; box-shadow:0 0 0 1px #bbb"><button>Press it</button></div>',
    run: (page) => presses(page, where(page), [])
  },
  {
    what: 'a circle where main had one',
    check: 'icon-circle',
    bad: icon('border-radius:50%; position:relative') + spill,
    good: icon('border-radius:50%'),
    run: (page) => presses(page, where(page), [])
  },
  {
    what: 'a picture with an edit mark',
    check: 'icon-circle',
    bad: icon('width:40px'),
    good: icon('width:40px').replace('<svg', '<span data-tile></span><svg'),
    run: (page) => presses(page, where(page), [])
  }
];

for (const { what, check: name, bad, good, run } of [
  ...cases.map((one) => ({ ...one, what: '' })),
  ...narrow
])
  test(`${name} catches the bug and passes ${what || 'the fix'}`, async ({ on }) => {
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
