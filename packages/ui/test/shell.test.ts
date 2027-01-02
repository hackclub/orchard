import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { render } from 'svelte/server';
import { createRawSnippet } from 'svelte';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { AppFrame, MiddleTruncate, RelativeTime, ToneTile, TopBar } from '../src/components/shell';

vi.hoisted(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 28, 12, 0, 0) });
});
afterAll(() => {
  vi.useRealTimers();
});

const text = (html: string) => html.replace(/<!--.*?-->/g, '').replace(/<[^>]*>/g, '');
const folder = join(import.meta.dirname, '..', 'src', 'components');
const styles = ['shell', 'navigation'].flatMap((name) =>
  readdirSync(join(folder, name))
    .filter((file) => file.endsWith('.svelte'))
    .map((file) => {
      const source = readFileSync(join(folder, name, file), 'utf8');
      return [`${name}/${file}`, source.match(/<style>([\s\S]*)<\/style>/)?.[1] ?? ''] as const;
    })
);

describe('relative time', () => {
  const ago = (ms: number) =>
    text(render(RelativeTime, { props: { date: new Date(Date.now() - ms) } }).body);
  const minute = 60_000;
  const day = 24 * 60 * minute;

  it('counts up to a month, then gives the date', () => {
    expect(ago(20_000)).toBe('just now');
    expect(ago(5 * minute)).toBe('5m ago');
    expect(ago(3 * 60 * minute)).toBe('3h ago');
    expect(ago(day)).toBe('1d ago');
    expect(ago(7 * day)).toBe('7d ago');
    expect(ago(29 * day)).toBe('29d ago');
    expect(ago(30 * day)).toBe('Nov 28');
  });

  it('says nothing for a date it cannot read', () => {
    expect(text(render(RelativeTime, { props: { date: 'soon' } }).body)).toBe('');
  });
});

describe('middle truncate', () => {
  it('never splits a character made of several parts', () => {
    const family = '\u{1F469}\u200D\u{1F469}\u200D\u{1F467}';
    const { body } = render(MiddleTruncate, { props: { text: family.repeat(6), tail: 2 } });
    expect(body).toContain(`>${family.repeat(4)}</span>`);
    expect(body).toContain(`>${family.repeat(2)}</span>`);
  });
});

describe('corners follow size', () => {
  const children = createRawSnippet(() => ({ render: () => '<i></i>' }));

  it('draws a tone tile in one of three sizes', () => {
    const tile = (size: number) =>
      render(ToneTile, { props: { size, children } }).body.match(/ui-tone-tile--(sm|md|lg)/)?.[1];
    expect([16, 24, 28, 36, 40, 64].map(tile)).toEqual(['sm', 'sm', 'md', 'md', 'lg', 'lg']);
  });
});

describe('top bar', () => {
  it('is chrome once scrolled and always says where people are', () => {
    const org = { name: 'North Pier' };
    const { body } = render(TopBar, { props: { org, onMenu: () => {} } });
    expect(body).not.toContain('data-material');
    expect(text(body)).toContain('North Pier');
    const raised = render(TopBar, { props: { org, scrolled: true, onMenu: () => {} } }).body;
    expect(raised).toContain('data-material="chrome"');
    expect(text(raised)).toContain('North Pier');
  });
});

describe('app frame', () => {
  it('starts with the sheet closed and nothing over the page', () => {
    const { body } = render(AppFrame, {
      props: { sidebar: () => {}, children: () => {} } as never
    });
    expect(body).not.toContain('side--sheet');
    expect(body).not.toContain('scrim');
  });
});

describe('styles', () => {
  it.each(styles)('%s moves on spring and fade tokens only', (_, css) => {
    const timings = css.match(/transition:[^;]*;/g) ?? [];
    for (const timing of timings) {
      expect(timing).not.toMatch(/[1-9]\d*(ms|s)\b/);
      expect(timing).not.toMatch(/--dur-|\bease(-in|-out)?\b|\ball\b/);
    }
  });
});
