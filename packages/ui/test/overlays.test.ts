import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { get } from 'svelte/store';
import type { CommandGroup, PaletteAction, PaletteItem } from '../src/contracts';
import {
  matchesShortcut,
  shortcutCaps,
  typesText,
  type KeyPress
} from '../src/components/overlays/keys';
import { countLabel, searchPalette, selectedIndex } from '../src/components/overlays/palette';
import {
  TOAST_DURATION,
  TOAST_EXIT_MS,
  TOAST_RESUME_MS,
  createToastStore
} from '../src/components/overlays/toast';
import { createTouchOrder, stackToasts } from '../src/components/overlays/stack';
import {
  DRAG_FADE,
  DRAG_RESIST,
  DRAG_START,
  THROW_SHARE,
  THROW_SPEED,
  dragCloses,
  dragOffset,
  dragTravel
} from '../src/components/overlays/drag';
import { recentOpener, sameOrigin } from '../src/components/overlays/motion.svelte';
import { TIP_DELAY, TIP_WARM, tipDelay } from '../src/components/overlays/tips';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { parseRules, readToken, scopeVars } from './css';

describe('toast store', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('removes a toast after its time and lets it animate out first', () => {
    const store = createToastStore();
    store.add({ title: 'Saved', color: 'success' });
    vi.advanceTimersByTime(TOAST_DURATION);
    expect(get(store)[0].exiting).toBe(true);
    vi.advanceTimersByTime(TOAST_EXIT_MS);
    expect(get(store)).toEqual([]);
  });

  it('keeps errors and loading until they are dismissed', () => {
    const store = createToastStore();
    const id = store.add({ title: 'Build failed', color: 'error' });
    store.add({ title: 'Saving', color: 'loading' });
    vi.advanceTimersByTime(TOAST_DURATION * 100);
    expect(get(store)).toHaveLength(2);
    store.remove(id);
    vi.advanceTimersByTime(TOAST_EXIT_MS);
    expect(get(store).map((t) => t.title)).toEqual(['Saving']);
  });

  it('honours a duration on the toast and on the store', () => {
    const store = createToastStore({ duration: 1000, durations: { warning: 2000 } });
    expect(store.lifetime({ color: 'success' })).toBe(1000);
    expect(store.lifetime({ color: 'warning' })).toBe(2000);
    expect(store.lifetime({ color: 'error' })).toBe(0);
    expect(store.lifetime({ color: 'error', duration: 50 })).toBe(50);
  });

  it('stops the clock while paused and leaves time to read on resume', () => {
    const store = createToastStore();
    store.add({ title: 'Saved', color: 'success' });
    vi.advanceTimersByTime(TOAST_DURATION - 100);
    store.pause();
    vi.advanceTimersByTime(TOAST_DURATION * 5);
    expect(get(store)[0].exiting).toBeUndefined();
    store.resume();
    vi.advanceTimersByTime(TOAST_RESUME_MS - 1);
    expect(get(store)[0].exiting).toBeUndefined();
    vi.advanceTimersByTime(1);
    expect(get(store)[0].exiting).toBe(true);
  });

  it('gives every toast in a burst its time on screen', () => {
    const store = createToastStore();
    const order = createTouchOrder();
    const shown = new Map<string, number>();
    const places = () => stackToasts(get(store), order(get(store)), () => undefined);
    const settle = () =>
      store.hold([...places()].filter(([, place]) => place.tucked).map(([id]) => id));
    const ids = Array.from({ length: 10 }, (_, i) =>
      store.add({ title: `Service ${i} restarted`, color: 'success' })
    );
    settle();
    for (let ms = 0; ms < TOAST_DURATION * 5; ms += 100) {
      for (const [id, place] of places())
        if (!place.tucked && !get(store).find((toast) => toast.id === id)?.exiting)
          shown.set(id, (shown.get(id) ?? 0) + 100);
      vi.advanceTimersByTime(100);
      settle();
    }
    expect(get(store)).toEqual([]);
    expect(ids.map((id) => shown.get(id)! >= TOAST_DURATION)).toEqual(ids.map(() => true));
  });

  it('keeps a held toast held when the pause ends', () => {
    const store = createToastStore();
    const id = store.add({ title: 'Saved', color: 'success' });
    store.hold([id]);
    store.pause();
    store.resume();
    vi.advanceTimersByTime(TOAST_DURATION * 10);
    expect(get(store)[0].exiting).toBeUndefined();
    store.hold([]);
    vi.advanceTimersByTime(TOAST_DURATION);
    expect(get(store)[0].exiting).toBe(true);
  });

  it('still says a promise worked after its loading toast was dismissed', async () => {
    const store = createToastStore();
    const work = store.promise(new Promise<void>((done) => setTimeout(done, 5000)), {
      loading: 'Saving',
      success: 'Saved',
      error: 'Failed',
      description: 'Live in a minute',
      position: 'top-center'
    });
    store.remove(get(store)[0].id);
    vi.advanceTimersByTime(5000);
    await work;
    expect(get(store)).toMatchObject([
      {
        title: 'Saved',
        color: 'success',
        description: 'Live in a minute',
        position: 'top-center'
      }
    ]);
  });

  it('turns a loading toast into a success that goes away', async () => {
    const store = createToastStore();
    const copy = { loading: 'Saving', success: (n: number) => `Saved ${n}`, error: 'Failed' };
    await store.promise(Promise.resolve(3), copy);
    expect(get(store)).toMatchObject([{ title: 'Saved 3', color: 'success' }]);
    vi.advanceTimersByTime(TOAST_DURATION + TOAST_EXIT_MS);
    expect(get(store)).toEqual([]);
  });

  it('turns a loading toast into an error that stays and passes the error on', async () => {
    const store = createToastStore();
    const copy = { loading: 'Saving', success: 'Saved', error: 'Failed' };
    await expect(store.promise(Promise.reject(new Error('no')), copy)).rejects.toThrow('no');
    vi.advanceTimersByTime(TOAST_DURATION * 10);
    expect(get(store)).toMatchObject([{ title: 'Failed', color: 'error' }]);
  });

  it('still says so when the work fails after its loading toast is gone', async () => {
    const store = createToastStore();
    const copy = { loading: 'Saving', success: 'Saved', error: 'Failed' };
    let fail = (_: Error) => {};
    const work = store.promise(new Promise((_, reject) => (fail = reject)), copy);
    store.clear();
    fail(new Error('no'));
    await expect(work).rejects.toThrow('no');
    vi.advanceTimersByTime(TOAST_EXIT_MS);
    expect(get(store)).toMatchObject([{ title: 'Failed', color: 'error' }]);
  });

  it('drops a description that repeats the title and clears everything', () => {
    const store = createToastStore();
    store.add({ title: 'Saved', description: 'Saved', color: 'success' });
    store.add({ title: 'Failed', color: 'error' });
    expect(get(store)[0].description).toBeUndefined();
    store.clear();
    vi.advanceTimersByTime(TOAST_EXIT_MS);
    expect(get(store)).toEqual([]);
  });
});

const icon = (() => {}) as unknown as PaletteAction['icon'];
const item = (label: string, kind: PaletteItem['kind'], sublabel?: string): PaletteItem => ({
  id: `${kind}-${label}`,
  label,
  kind,
  sublabel,
  href: `/${label}`
});
const action = (label: string, keywords?: string[]): PaletteAction => ({
  id: label,
  label,
  keywords,
  icon,
  run: () => {}
});

const items = [
  item('web', 'deployment', 'shop'),
  item('api', 'deployment', 'shop'),
  item('my-web', 'deployment'),
  item('cobweb', 'deployment'),
  item('shop', 'project'),
  item('orders', 'database')
];
const actions = [action('New deployment', ['create']), action('Settings')];
const groups: CommandGroup[] = [{ label: 'Go to', items: [{ id: 'home', label: 'Home' }] }];
const labels = (query: string, limit?: number) =>
  searchPalette({ query, items, actions, groups, limit }).sections.map((section) => [
    section.title,
    section.rows.map((row) => row.label.map((part) => part.text).join(''))
  ]);

describe('palette search', () => {
  it('groups everything when nothing is typed', () => {
    expect(labels('')).toEqual([
      ['Go to', ['Home']],
      ['Deployments', ['web', 'api', 'my-web', 'cobweb']],
      ['Projects', ['shop']],
      ['Databases', ['orders']],
      ['Actions', ['New deployment', 'Settings']]
    ]);
  });

  it('puts a match at the start before one at a word and one inside', () => {
    expect(labels('web')).toEqual([['Deployments', ['web', 'my-web', 'cobweb']]]);
  });

  it('puts the group with the best match first', () => {
    expect(labels('shop').map(([title]) => title)).toEqual(['Projects', 'Deployments']);
  });

  it('finds actions by keyword and loose letters', () => {
    expect(labels('create')).toEqual([['Actions', ['New deployment']]]);
    expect(labels('newdep')).toEqual([['Actions', ['New deployment']]]);
  });

  it('marks the letters that matched', () => {
    const [row] = searchPalette({ query: 'WEB', items: [items[2]] }).rows;
    expect(row.label).toEqual([
      { text: 'my-', hit: false },
      { text: 'web', hit: true }
    ]);
  });

  it('marks the right letters when lowercasing changes the length', () => {
    const [row] = searchPalette({ query: 'bul', items: [item('İstanbul', 'project')] }).rows;
    expect(row.label).toEqual([
      { text: 'İstan', hit: false },
      { text: 'bul', hit: true }
    ]);
    expect(searchPalette({ query: 'istan', items: [item('İstanbul', 'project')] }).total).toBe(1);
  });

  it('rests on what was opened last and tops it up with apps', () => {
    const pool = [
      item('riverside', 'project'),
      item('web', 'deployment'),
      item('orders', 'database'),
      item('cleanup', 'job'),
      item('api', 'deployment')
    ];
    const shown = searchPalette({ query: '', items: pool, recent: ['deployment-api', 'gone'] });
    expect(shown.sections.map((section) => section.title)).toEqual(['Recent']);
    expect(shown.rows.map((row) => row.label[0].text)).toEqual(['api', 'web', 'orders']);
    expect(searchPalette({ query: '#', items: pool, recent: [] }).sections[0].title).toBe(
      'Projects'
    );
  });

  it('joins apps under one heading with a limit for each', () => {
    const pool = ['web-1', 'web-2', 'web-3'].flatMap((name) => [
      item(name, 'deployment'),
      item(`${name}-db`, 'database'),
      item(`${name}-site`, 'project')
    ]);
    const limit = { apps: 4, projects: 1 };
    const found = searchPalette({ query: 'web', items: pool, joinApps: true, limit });
    expect(found.sections.map((s) => [s.title, s.rows.length])).toEqual([
      ['Apps', 4],
      ['Projects', 1]
    ]);
    expect(searchPalette({ query: '#web', items: pool, joinApps: true, limit }).rows).toHaveLength(
      3
    );
  });

  it('answers sums and unit conversions only when asked to', () => {
    expect(searchPalette({ query: '2+2' }).rows).toEqual([]);
    const [sum] = searchPalette({ query: '2+2', answers: true }).rows;
    expect(sum.source).toMatchObject({ type: 'answer', answer: { copy: '4' } });
    expect(searchPalette({ query: '1gb in mb', answers: true }).sections[0].title).toBe('Memory');
    expect(searchPalette({ query: '>2+2', answers: true }).rows).toEqual([]);
  });

  it('keeps rows apart when two kinds share an id', () => {
    const shared = [
      { ...item('web', 'deployment'), id: '1' },
      { ...item('web', 'project'), id: '1' }
    ];
    const keys = searchPalette({ query: '', items: shared }).rows.map((row) => row.key);
    expect(new Set(keys).size).toBe(2);
  });

  it('keeps the chosen row when more results arrive above it', () => {
    const before = searchPalette({ query: '', items: [items[4], items[5]] }).rows;
    const after = searchPalette({ query: '', items }).rows;
    const key = before[1].key;
    expect(after[selectedIndex(after, key)].source).toEqual(before[1].source);
    expect(selectedIndex(after, null)).toBe(0);
    expect(selectedIndex(after, 'gone')).toBe(0);
  });

  it('narrows with > and #', () => {
    expect(labels('>').map(([title]) => title)).toEqual(['Go to', 'Actions']);
    expect(labels('# sh')).toEqual([['Projects', ['shop']]]);
  });

  it('counts matches beyond the limit', () => {
    const results = searchPalette({ query: '', items, limit: 2 });
    expect(results.rows).toHaveLength(4);
    expect(countLabel(results.rows.length, results.total)).toBe('4 of 6 results');
  });

  it('gives nothing for no match', () => {
    const results = searchPalette({ query: 'zzz', items, actions, groups });
    expect(results.rows).toEqual([]);
    expect(countLabel(0, results.total)).toBe('No results');
  });
});

describe('shortcuts', () => {
  const press = (key: string, held: Partial<KeyPress> = {}): KeyPress => ({
    key,
    metaKey: false,
    ctrlKey: false,
    altKey: false,
    shiftKey: false,
    ...held
  });

  it('takes command or control for mod', () => {
    expect(matchesShortcut(press('k', { metaKey: true }), 'mod+k')).toBe(true);
    expect(matchesShortcut(press('k', { ctrlKey: true }), 'mod+k')).toBe(true);
    expect(matchesShortcut(press('k'), 'mod+k')).toBe(false);
    expect(matchesShortcut(press('k', { ctrlKey: true, shiftKey: true }), 'mod+k')).toBe(false);
  });

  it('lets the host pick another key', () => {
    expect(matchesShortcut(press('/'), '/')).toBe(true);
    expect(matchesShortcut(press('P', { ctrlKey: true, shiftKey: true }), 'mod+shift+p')).toBe(
      true
    );
  });

  it('knows which shortcuts would type into a field', () => {
    expect(['/', 'k', 'shift+k', 'enter'].map(typesText)).toEqual([true, true, true, true]);
    expect(['mod+k', 'ctrl+/', 'alt+k', 'F8'].map(typesText)).toEqual([false, false, false, false]);
  });

  it('draws the keys for the platform', () => {
    expect(shortcutCaps('mod+k', true)).toEqual(['⌘', 'K']);
    expect(shortcutCaps('mod+k', false)).toEqual(['Ctrl', 'K']);
  });

  it('puts the keys in the order the platform writes them', () => {
    expect(shortcutCaps('⇧⌘R', false)).toEqual(['Ctrl', 'Shift', 'R']);
    expect(shortcutCaps('mod+shift+r', true)).toEqual(['⇧', '⌘', 'R']);
    expect(shortcutCaps('g h', false)).toEqual(['G', 'H']);
    expect(shortcutCaps('+', false)).toEqual(['+']);
    expect(shortcutCaps('F2', false)).toEqual(['F2']);
  });
});

describe('what an overlay grows from', () => {
  const el = {} as Element;

  it('uses the control that was just clicked', () => {
    expect(recentOpener({ el, at: 1000 }, 1000, 1000)).toBe(el);
    expect(recentOpener({ el, at: 1000 }, 2000, 1000)).toBe(el);
  });

  it('forgets a click that is too old to have opened it', () => {
    expect(recentOpener({ el, at: 1000 }, 2001, 1000)).toBeNull();
  });

  it('has no origin after a shortcut or when the host turns it off', () => {
    expect(recentOpener(null, 1000, 1000)).toBeNull();
    expect(recentOpener({ el, at: 1000 }, 1000, 0)).toBeNull();
  });
});

describe('dragging a sheet shut', () => {
  it('closes past two fifths of its height', () => {
    expect(THROW_SHARE).toBe(0.4);
    expect(dragCloses(159, 400, 0)).toBe(false);
    expect(dragCloses(160, 400, 0)).toBe(true);
  });

  it('closes on a flick down however short', () => {
    expect(THROW_SPEED).toBe(500);
    expect(dragCloses(4, 400, 499)).toBe(false);
    expect(dragCloses(4, 400, 500)).toBe(true);
  });

  it('stays open on a flick back up however far it was pulled', () => {
    expect(dragCloses(390, 400, -500)).toBe(false);
  });

  it('never closes a sheet with no height', () => {
    expect(dragCloses(10, 0, 0)).toBe(false);
  });
});

describe('tooltips in a group', () => {
  it('waits half a second for the first', () => {
    expect(TIP_DELAY).toBe(500);
    expect(tipDelay(TIP_DELAY, 5000, Number.NEGATIVE_INFINITY, false)).toBe(500);
  });

  it('shows the next at once while one is open or just closed', () => {
    expect(TIP_WARM).toBe(300);
    expect(tipDelay(TIP_DELAY, 5000, Number.NEGATIVE_INFINITY, true)).toBe(0);
    expect(tipDelay(TIP_DELAY, 5300, 5000, false)).toBe(0);
  });

  it('waits again once the pointer has been away', () => {
    expect(tipDelay(TIP_DELAY, 5301, 5000, false)).toBe(500);
    expect(tipDelay(120, 5301, 5000, false)).toBe(120);
  });
});

describe('overlay styles', () => {
  const folder = join(import.meta.dirname, '..', 'src', 'components', 'overlays');
  const sheet = readFileSync(join(folder, 'overlays.css'), 'utf8');
  const components = readdirSync(folder)
    .filter((name) => name.endsWith('.svelte'))
    .map((name) => ({ name, source: readFileSync(join(folder, name), 'utf8') }));
  const styleOf = (source: string) =>
    source.includes('<style>')
      ? source.slice(source.indexOf('<style>') + 7, source.lastIndexOf('</style>'))
      : '';
  const block = (selector: string) => {
    const at = sheet.indexOf(`\n${selector} {\n`);
    return at < 0 ? '' : sheet.slice(at, sheet.indexOf('}', at)).replace(/\s+/g, ' ');
  };
  const px = (value: string) => parseFloat(value) * (value.endsWith('rem') ? 16 : 1);

  it('keeps a closing layer on top until its exit ends, and puts an opening one there at once', () => {
    for (const selector of ['.ui-grow', '.ui-grow[data-open]']) {
      const rule =
        selector === '.ui-grow' ? `${sheet.slice(0, sheet.indexOf('}'))}` : block(selector);
      const transition = rule.replace(/\s+/g, ' ');
      expect(transition).toContain('scale var(--_grow-time) var(--_grow-curve)');
      expect(transition).toContain('display var(--_grow-time) allow-discrete');
    }
    expect(sheet.slice(0, sheet.indexOf('}'))).toContain(
      'overlay var(--_grow-time) allow-discrete'
    );
    expect(block('.ui-grow[data-open]')).not.toContain('overlay');
    expect(sheet.slice(0, sheet.indexOf('}'))).toContain('opacity var(--fade-out)');
    expect(block('.ui-grow[data-open]')).toContain('opacity var(--fade-in)');
  });

  it('keeps a row concentric with the menu corner', () => {
    const tokens = scopeVars(parseRules(readToken('semantic.css')), ':root');
    expect(px(tokens['--radius-panel'])).toBe(14);
    expect(tokens['--radius-float']).toBe('var(--radius-panel)');
    expect(tokens['--radius-palette']).toBe('var(--radius-panel)');
    expect(tokens['--float-pad']).toBe(
      'calc(0.375rem + max(0px, (var(--radius-float) - 0.875rem) / 4))'
    );
    expect(tokens['--float-r']).toBe('calc(var(--radius-float) * var(--corner-scale))');
    expect(tokens['--float-item-r']).toBe(
      'max(var(--radius-floor), var(--radius-float) - var(--float-pad))'
    );
    for (const selector of ['.ui-menu-item', '.ui-dropdown-option:focus-visible'])
      expect(block(selector)).toContain('border-radius: var(--float-item-r);');
    const panel = sheet.slice(sheet.indexOf('.ui-menu,\n.ui-popover {'));
    const rule = panel.slice(0, panel.indexOf('}'));
    expect(rule).toContain('border-radius: var(--float-r);');
    expect(rule).toContain('padding: var(--float-pad);');
    expect(rule).toContain('corner-shape: var(--corner);');
    const row = readFileSync(
      new URL('../src/components/overlays/MenuItem.svelte', import.meta.url),
      'utf8'
    );
    const leading = row.slice(row.indexOf('  .leading {'));
    expect(leading.slice(0, leading.indexOf('}')).replace(/\s+/g, ' ')).toContain(
      'border-radius: calc( max(var(--radius-floor), var(--radius-panel) - var(--float-pad) * 2) * var(--corner-scale) );'
    );
  });

  it('spaces everything from the named gaps', () => {
    const loose: string[] = [];
    const check = (where: string, css: string) => {
      for (const [, name, value] of css.matchAll(/(?:^|[\s;{])((?:row-|column-)?gap):\s*([^;]+);/g))
        if (!/^(0|var\(--(gap|space|float)-[a-z0-9-]+\))$/.test(value.trim()))
          loose.push(`${where} ${name}: ${value.trim()}`);
    };
    check('overlays.css', sheet);
    for (const { name, source } of components) check(name, styleOf(source));
    expect(loose).toEqual([]);
  });

  const source = (name: string) => components.find((component) => component.name === name)!.source;
  const scoped = (name: string, selector: string) => {
    const css = styleOf(source(name));
    const at = css.indexOf(`\n  ${selector} {\n`);
    return at < 0 ? '' : css.slice(at, css.indexOf('}', at)).replace(/\s+/g, ' ');
  };

  it('draws a dialog and a sheet on the solid raised surface of main', () => {
    const modal = block('.ui-modal');
    expect(modal).toContain('background: var(--bg-raised);');
    expect(modal).toContain('color: var(--text-default);');
    expect(modal).toContain(
      'box-shadow: inset 0 0.5px 0 color-mix(in oklab, var(--on-solid) 10%, transparent), var(--shadow-overlay);'
    );
    expect(modal).not.toContain('backdrop-filter');
    const sheet = scoped('Sheet.svelte', '.sheet');
    expect(sheet).toContain('background: var(--bg-raised);');
    expect(sheet).toContain('box-shadow: var(--shadow-overlay);');
    expect(sheet).not.toContain('backdrop-filter');
    for (const name of ['Dialog.svelte', 'Sheet.svelte'])
      expect(source(name), name).not.toContain('data-material');
  });

  it('draws a menu and a popover on the glass of main', () => {
    const panel = sheet.slice(sheet.indexOf('.ui-menu,\n.ui-popover {'));
    const rule = panel.slice(0, panel.indexOf('}')).replace(/\s+/g, ' ');
    expect(rule).toContain('background: var(--material-glass-bg);');
    expect(rule).toContain('backdrop-filter: var(--material-glass-filter);');
    expect(rule).toContain(
      'box-shadow: inset 0 0.5px 0 color-mix(in oklab, var(--on-solid) 14%, transparent), var(--shadow-floating);'
    );
    expect(rule).toContain('border: none;');
    const over = sheet.slice(sheet.indexOf(':is(.ui-menu, .ui-popover)[data-material] {'));
    const forced = over.slice(0, over.indexOf('}')).replace(/\s+/g, ' ');
    expect(forced).toContain('background: var(--material-glass-bg);');
    expect(forced).toContain('backdrop-filter: var(--material-glass-filter);');
    expect(forced).toContain('border: none;');
    for (const name of ['Menu.svelte', 'Popover.svelte'])
      expect(source(name), name).toContain('data-material="regular"');
    expect(sheet).toMatch(/\n\.ui-popover \{\s+padding: var\(--inset-panel\);/);
    expect(sheet.replace(/\s+/g, ' ')).toContain(
      '@media (prefers-reduced-transparency: reduce), (prefers-contrast: more), (forced-colors: active) { :is(.ui-menu, .ui-popover, .ui-combo, .ui-picker, .ui-command) { --material-glass-bg: var(--bg-raised); --material-glass-filter: none; } }'
    );
  });

  it('draws the command palette as the solid panel of main', () => {
    const palette = 'CommandPalette.svelte';
    expect(source(palette)).not.toContain('data-material');
    expect(source(palette)).not.toContain('EmptyState');
    const panel = scoped(palette, '.palette');
    expect(panel).toContain('background: var(--bg-raised);');
    expect(panel).toContain('var(--shadow-floating);');
    expect(panel).toContain('color: var(--text-default);');
    expect(panel).toContain('border: none;');
    expect(panel).not.toContain('backdrop-filter');
    const backdrop = scoped(palette, '.palette::backdrop');
    expect(backdrop).toContain('color-mix(in oklab, var(--neutral-10) 12%, transparent)');
    expect(backdrop).toContain('color-mix(in oklab, var(--neutral-1) 45%, transparent)');
    const bar = scoped(palette, '.bar');
    expect(bar).toContain('gap: var(--float-item-gap);');
    expect(bar).toContain('padding: 0 var(--space-4) 0 var(--edge);');
    const heading = scoped(palette, '.heading');
    expect(heading).toContain('padding: var(--space-3) var(--space-2) calc(var(--space-1) * 1.5);');
    expect(heading).toContain('color: var(--text-faint);');
    expect(heading).toContain('font-size: var(--text-caption);');
    expect(heading).toContain('font-weight: var(--weight-semibold);');
    const option = scoped(palette, '.option');
    expect(option).toContain('gap: var(--float-item-gap);');
    expect(option).toContain(
      'padding: 0 calc(var(--space-1) * 2.5) 0 calc(var(--space-1) * 1.75);'
    );
    expect(option).toContain('font-size: var(--text-body);');
    expect(option).toContain('cursor: default;');
    expect(scoped(palette, '.option + .option')).toContain('margin-top: var(--space-1);');
    const foot = scoped(palette, '.foot');
    expect(foot).toContain('padding: 0 calc(var(--space-1) * 3.5) 0 var(--edge);');
    expect(foot).toContain('color: var(--text-faint);');
    expect(foot).toContain('font-size: var(--text-caption);');
    const none = scoped(palette, '.none');
    expect(none).toContain('padding: calc(var(--space-1) * 3.5) var(--space-2);');
    expect(none).toContain('color: var(--text-muted);');
  });

  it('gives a menu row the height, padding and type of main', () => {
    const tokens = scopeVars(parseRules(readToken('semantic.css')), ':root');
    expect(px(tokens['--row-menu'])).toBe(36);
    expect(tokens['--float-item-h']).toBe('var(--row-menu)');
    expect(px(tokens['--float-item-px'])).toBe(8);
    expect(px(tokens['--float-item-gap'])).toBe(10);
    expect(px(tokens['--gap-control-sm'])).toBe(6);
    const row = block('.ui-menu-item');
    expect(row).toContain('min-height: var(--float-item-h);');
    expect(row).toContain('padding: var(--gap-control-sm) var(--float-item-px);');
    expect(row).toContain('gap: var(--float-item-gap);');
    expect(row).toContain('font-size: var(--text-body);');
    expect(row).toContain('line-height: var(--lh-body);');
    expect(row).toContain('font-weight: var(--weight-regular);');
    expect(row).toContain('color: var(--text-default);');
    expect(sheet).not.toContain('--_check-room');
    expect(sheet).not.toContain('--_icon-room');
    const option = block('.ui-dropdown-option');
    expect(option).toContain('min-height: var(--float-item-h);');
    expect(option).toContain('padding: 0.375rem var(--float-item-px);');
    expect(option).toContain('font-size: var(--text-body);');
    expect(block('.ui-dropdown-option--rich')).toContain(
      'padding-block: calc(var(--space-1) * 2.5);'
    );
    expect(block('.ui-dropdown-option-main')).toContain('gap: var(--space-2);');
  });

  it('colours a destructive row and its hover red, as on main', () => {
    expect(block('.ui-menu-item--danger,\n.ui-menu-item--danger > svg')).toContain(
      'color: var(--material-soft-error);'
    );
    expect(
      block('.ui-menu-item--danger:focus,\n.ui-menu-item--danger[data-highlighted]')
    ).toContain('background: color-mix(in oklab, var(--red-7) 12%, transparent);');
    expect(block('.ui-menu-item--danger:active:not(:disabled)')).toContain(
      'background: color-mix(in oklab, var(--red-7) 18%, transparent);'
    );
  });

  it('writes a menu shortcut as faint text and a group label faint', () => {
    const keys = scoped('MenuItem.svelte', '.keys :global(.ui-kbd)');
    expect(keys).toContain('background: none;');
    expect(keys).toContain('box-shadow: none;');
    expect(keys).toContain('color: var(--material-regular-text-muted);');
    expect(keys).toContain('font-size: var(--text-callout);');
    expect(keys).toContain('font-weight: var(--weight-regular);');
    expect(scoped('MenuItem.svelte', '.keys')).toContain('padding-left: var(--space-6);');
    const label = scoped('MenuLabel.svelte', '.label');
    expect(label).toContain('padding: var(--space-3) var(--float-item-px) var(--space-2);');
    expect(label).toContain('color: var(--material-regular-text-muted);');
    expect(label).toContain('font-size: var(--text-caption);');
    expect(label).toContain('font-weight: var(--weight-medium);');
    expect(scoped('MenuHeader.svelte', '.header')).toContain(
      'padding: var(--space-2) var(--float-item-px) calc(var(--space-1) * 2.5);'
    );
  });

  it('draws a key as the raised cap of main', () => {
    const cap = block('.ui-kbd');
    expect(cap).toContain('min-width: var(--space-5);');
    expect(cap).toContain('height: var(--space-5);');
    expect(cap).toContain('padding: 0 var(--kbd-pad, var(--space-1));');
    expect(cap).toContain('background: var(--bg-raised);');
    expect(cap).toContain('box-shadow: var(--shadow-raised);');
    expect(cap).toContain('color: var(--text-muted);');
    expect(cap).toContain('font-size: var(--text-kbd);');
    expect(cap).toContain('font-weight: var(--wt-kbd);');
  });

  it('sizes a dialog and lays out its header, body and footer as main does', () => {
    expect(block('.ui-modal')).toContain('width: min(var(--modal-room), 28rem);');
    expect(block('.ui-modal')).toContain('max-height: min(var(--modal-tall), 85vh, 48rem);');
    expect(block('.ui-modal')).toContain('--modal-pad: var(--space-6);');
    expect(block('.ui-modal--sm')).toContain('width: min(var(--modal-room), 22rem);');
    expect(block('.ui-modal--lg')).toContain('width: min(var(--modal-room), 40rem);');
    expect(block('.ui-modal--xl')).toContain('width: min(var(--modal-room), 56rem);');
    const header = block('.ui-modal-header');
    expect(header).toContain('align-items: center;');
    expect(header).not.toContain('flex-direction: column');
    expect(header).toContain('min-height: var(--space-10);');
    expect(header).toContain('padding: var(--space-3) var(--space-3) 0 var(--modal-pad);');
    const bare = block('.ui-modal-header:not(:has(.ui-modal-close))');
    expect(bare).toContain('padding-top: var(--modal-pad);');
    expect(bare).toContain('padding-right: var(--modal-pad);');
    const title = block('.ui-modal-title');
    expect(title).toContain('font-size: var(--text-headline);');
    expect(title).toContain('line-height: var(--lh-headline);');
    expect(title).toContain('font-weight: var(--weight-semibold);');
    expect(title).toContain('letter-spacing: var(--track-headline);');
    const close = block('.ui-modal-close');
    expect(close).toContain('width: var(--control-md);');
    expect(close).toContain('height: var(--control-md);');
    expect(close).toContain('border-radius: var(--radius-pill);');
    expect(close).toContain('margin-left: auto;');
    expect(block('.ui-modal-body')).toContain(
      'padding: var(--space-3) var(--modal-pad) var(--modal-pad);'
    );
    const description = block('.ui-modal-description');
    expect(description).toContain('margin: 0 0 var(--space-4);');
    expect(description).toContain('font-size: var(--text-callout);');
    expect(description).toContain('line-height: var(--lh-body);');
    expect(description).toContain('color: var(--text-muted);');
    const footer = block('.ui-modal-footer');
    expect(footer).toContain('justify-content: flex-end;');
    expect(footer).toContain('gap: var(--gap-related);');
    expect(footer).toContain('padding: 0 var(--modal-pad) var(--modal-pad);');
    const dialog = source('Dialog.svelte');
    expect(dialog.indexOf('ui-modal-description')).toBeGreaterThan(dialog.indexOf('ui-modal-body'));
    expect(dialog).not.toContain('ui-modal-bar');
  });

  it('dims the page behind a dialog and a sheet as much as main does', () => {
    expect(block('.ui-layer')).toContain(
      '--layer-scrim: color-mix(in oklab, var(--scrim) 70%, transparent);'
    );
    expect(block(":root.dark .ui-layer,\n[data-scheme='dark'] .ui-layer")).toContain(
      '--layer-scrim: color-mix(in oklab, var(--scrim) 83.33%, transparent);'
    );
    expect(block('.ui-layer::backdrop')).toContain('background: var(--layer-scrim);');
    expect(scoped('Sheet.svelte', '.sheet')).toContain(
      '--layer-scrim: color-mix(in oklab, var(--scrim) 55%, transparent);'
    );
    expect(styleOf(source('Sheet.svelte')).replace(/\s+/g, ' ')).toContain(
      '--layer-scrim: color-mix(in oklab, var(--scrim) 75%, transparent);'
    );
  });

  it('gives the intro of a dialog the tinted tile and the title of main', () => {
    const icon = scoped('DialogIntro.svelte', '.icon');
    expect(icon).toContain('width: calc(var(--space-1) * 11);');
    expect(icon).toContain('height: calc(var(--space-1) * 11);');
    expect(icon).toContain('border-radius: calc(var(--radius-md) * var(--corner-scale));');
    expect(icon).toContain(
      'background: color-mix(in oklab, var(--accent-solid) 12%, transparent);'
    );
    expect(scoped('DialogIntro.svelte', ".icon[data-tone='error']")).toContain(
      'background: var(--status-error-bg);'
    );
    const title = scoped('DialogIntro.svelte', '.title');
    expect(title).toContain('font-size: var(--text-title-3);');
    expect(title).toContain('line-height: var(--lh-headline);');
    expect(title).toContain('letter-spacing: var(--track-headline);');
    expect(scoped('DialogIntro.svelte', '.copy')).toContain('gap: var(--space-2);');
    expect(scoped('DialogIntro.svelte', '.intro')).toContain('gap: var(--gap-field);');
    expect(source('DialogIntro.svelte')).toContain('text="title-3"');
  });

  it('sizes a sheet and lays out its header, body and footer as main does', () => {
    const panel = scoped('Sheet.svelte', '.sheet');
    expect(panel).toContain('width: min(calc(100vw - var(--sheet-edge) * 2), 28rem);');
    expect(panel).toContain('--sheet-pad: var(--space-5);');
    expect(panel).toContain('--sheet-edge: var(--space-2);');
    expect(scoped('Sheet.svelte', '.sheet--sm')).toContain('24rem');
    expect(scoped('Sheet.svelte', '.sheet--lg')).toContain('36rem');
    expect(scoped('Sheet.svelte', '.head')).toContain(
      'padding: var(--space-2) var(--space-2) var(--space-4) var(--sheet-pad);'
    );
    const row = scoped('Sheet.svelte', '.title-row');
    expect(row).toContain('align-items: center;');
    expect(row).toContain('min-height: var(--control-md);');
    const title = scoped('Sheet.svelte', '.title');
    expect(title).toContain('font-size: var(--text-title-3);');
    expect(title).toContain('line-height: var(--lh-title-3);');
    expect(title).toContain('font-weight: var(--weight-semibold);');
    expect(title).toContain('letter-spacing: var(--track-title);');
    const desc = scoped('Sheet.svelte', '.desc');
    expect(desc).toContain('margin: calc(var(--space-1) * 1.5) 0 0;');
    expect(desc).toContain('font-size: var(--text-callout);');
    expect(desc).toContain('color: var(--text-muted);');
    const close = scoped('Sheet.svelte', '.close');
    expect(close).toContain('width: var(--control-md);');
    expect(close).toContain(
      'border-radius: calc((var(--radius-sheet) - var(--space-2)) * var(--corner-scale));'
    );
    expect(close).toContain('corner-shape: var(--corner);');
    expect(scoped('Sheet.svelte', '.body')).toContain(
      'padding: var(--space-1) var(--sheet-pad) var(--space-6);'
    );
    const foot = scoped('Sheet.svelte', '.foot');
    expect(foot).toContain('padding: var(--space-3) var(--sheet-pad);');
    expect(foot).toContain('box-shadow: inset 0 1px 0 var(--border-default);');
    expect(foot).toContain('gap: var(--gap-related);');
  });
});

describe('sameOrigin', () => {
  it('treats a rounding flip as the same point', () => {
    expect(sameOrigin('31.2px 0px', '31.3px 0px')).toBe(true);
    expect(sameOrigin('31.3px 0px', '31.2px 0.1px')).toBe(true);
  });

  it('lets a real move through', () => {
    expect(sameOrigin('31.2px 0px', '31.5px 0px')).toBe(false);
    expect(sameOrigin('31.2px 0px', '31.2px 12px')).toBe(false);
    expect(sameOrigin('', '31.2px 0px')).toBe(false);
  });
});

describe('dragTravel', () => {
  it('waits for 10 px, then follows without a jump', () => {
    expect(dragTravel(0)).toBe(0);
    expect(dragTravel(10)).toBe(0);
    expect(dragTravel(-10)).toBe(0);
    expect(dragTravel(11)).toBe(1);
    expect(dragTravel(40)).toBe(30);
    expect(dragTravel(-40)).toBe(-30);
    expect(dragTravel(40, 0)).toBe(40);
  });
});

describe('dragOffset', () => {
  it('follows 1:1 toward the closing edge', () => {
    expect(dragOffset(0, 30)).toBe(30);
    expect(dragOffset(100, 20)).toBe(120);
    expect(dragOffset(100, -40)).toBe(60);
  });

  it('resists at 0.55 past the open edge', () => {
    expect(dragOffset(0, -20)).toBeCloseTo(-11);
    expect(dragOffset(10, -30)).toBeCloseTo(-11);
    expect(dragOffset(0, -20, 1)).toBe(-20);
    expect(DRAG_RESIST).toBe(0.55);
    expect(DRAG_START).toBe(10);
    expect(DRAG_FADE).toBe(110);
  });
});
