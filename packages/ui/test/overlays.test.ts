import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { get } from 'svelte/store';
import type { CommandGroup, PaletteAction, PaletteItem } from '../src/contracts';
import { matchesShortcut, shortcutCaps, type KeyPress } from '../src/components/overlays/keys';
import { countLabel, searchPalette } from '../src/components/overlays/palette';
import {
  TOAST_DURATION,
  TOAST_EXIT_MS,
  TOAST_RESUME_MS,
  createToastStore
} from '../src/components/overlays/toast';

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

  it('draws the keys for the platform', () => {
    expect(shortcutCaps('mod+k', true)).toEqual(['⌘', 'K']);
    expect(shortcutCaps('mod+k', false)).toEqual(['Ctrl', 'K']);
  });
});
