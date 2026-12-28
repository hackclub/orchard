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

  it('counts up to a week, then gives the date', () => {
    expect(ago(20_000)).toBe('just now');
    expect(ago(5 * minute)).toBe('5 min ago');
    expect(ago(3 * 60 * minute)).toBe('3 h ago');
    expect(ago(day)).toBe('1 day ago');
    expect(ago(7 * day)).toBe('7 days ago');
    expect(ago(8 * day)).toBe('20 Dec 2026');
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

  it('gives a tone tile the corner of its height', () => {
    const corner = (size: number) =>
      render(ToneTile, { props: { size, children } }).body.match(
        /--tile-corner: var\((.*?)\)/
      )?.[1];
    expect([16, 24, 28, 36, 44].map(corner)).toEqual([
      '--radius-mark-sm',
      '--radius-mark',
      '--radius-control-sm',
      '--radius-control',
      '--radius-control-lg'
    ]);
  });
});

describe('top bar', () => {
  it('is chrome and always says where people are', () => {
    const { body } = render(TopBar, {
      props: { org: { name: 'North Pier' }, onMenu: () => {} }
    });
    expect(body).toContain('data-material="chrome"');
    expect(text(body)).toContain('North Pier');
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
