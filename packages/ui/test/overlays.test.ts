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
