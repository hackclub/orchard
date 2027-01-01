import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { createRawSnippet, type Component } from 'svelte';
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import { parseRules } from './css';
import {
  Disclosure,
  HoverActions,
  ItemLine,
  ItemRow,
  ItemTile,
  List,
  ListRow,
  SectionTitle,
  Widget
} from '../src/components/lists';

const FOLDER = join(import.meta.dirname, '..', 'src', 'components', 'lists');
const Icon = (() => {}) as unknown as Component<any>;
const status = { kind: 'success', label: 'Running' } as const;
const text = (value: string) => createRawSnippet(() => ({ render: () => `<span>${value}</span>` }));

function html<P extends Record<string, any>>(component: Component<P>, props: P): string {
  return render(component as Component<any>, { props }).body.replace(/<!--[\s\S]*?-->/g, '');
}

function style(name: string) {
  return readFileSync(join(FOLDER, `${name}.svelte`), 'utf8').split('<style>')[1] ?? '';
}

describe('lists', () => {
  it('marks only rows people can open as targets of the highlight', () => {
    expect(html(ListRow, { title: 'storefront', href: '#storefront' })).toContain(
      'data-row-face="target"'
    );
    expect(html(ListRow, { title: 'Region' })).not.toContain('data-row-face="target"');
  });

  it('names a list and lets its rows flow', () => {
    const out = html(List, { label: 'Domains', children: text('shop.example.com') });
    expect(out).toContain('role="list"');
    expect(out).toContain('aria-label="Domains"');
    expect(out).toContain('data-flow');
  });

  it('gives a row with two lines the taller height', () => {
    expect(html(ListRow, { title: 'storefront' })).not.toContain('row--tall');
    expect(html(ListRow, { title: 'storefront', subtitle: 'shop.example.com' })).toContain(
      'row--tall'
    );
  });

  it('keeps the full text of a clipped row in its tooltips', () => {
    const out = html(ListRow, { title: 'storefront', subtitle: 'Production', trailing: '2m ago' });
    for (const part of ['storefront', 'Production', '2m ago'])
      expect(out).toContain(`data-allow-clip="">${part}</span>`);
    expect(out).not.toMatch(/\stitle=/);
  });

  it('starts the separator at the text and never hides it', () => {
    const css = style('ListRow');
    expect(css).toMatch(/\.content::before \{[^}]*inset-inline: 0;/);
    expect(css).toMatch(/\.content::before \{[^}]*height: 1px;/);
    const lines = parseRules(css).filter(({ selector }) => selector.includes('::before'));
    expect(lines.length).toBeGreaterThan(0);
    for (const { selector } of lines) expect(selector).not.toMatch(/hover|selected|focus/);
  });

  it('keeps names, headings and actions readable', () => {
    expect(html(ItemRow, { name: 'storefront', icon: Icon, href: '#a', status })).toContain(
      'storefront'
    );
    expect(html(ItemLine, { name: 'storefront', icon: Icon, status })).toContain('storefront');
    expect(html(ItemTile, { icon: Icon })).toContain('tile');
    expect(html(SectionTitle, { title: 'Domains', count: 2, level: 3 })).toMatch(/<h3[^>]*>/);
    expect(html(Widget, { title: 'Usage', children: text('0.42') })).toContain('Usage');
    expect(html(Disclosure, { title: 'Build settings', children: text('Vite') })).toContain(
      'aria-expanded="false"'
    );
    expect(
      html(HoverActions, { pinned: true, actions: [{ label: 'Open', icon: Icon, href: '#a' }] })
    ).toContain('aria-label="Open"');
  });
});

describe('list and content styles', () => {
  const folders = ['content', 'lists'];
  const files = folders.flatMap((folder) => {
    const root = join(FOLDER, '..', folder);
    return readdirSync(root)
      .filter((name) => name.endsWith('.svelte'))
      .map((name) => [name, readFileSync(join(root, name), 'utf8').split('<style>')[1] ?? '']);
  });

  it.each(files)('%s takes its corners and curves from the tokens', (_, css) => {
    const corners = [...css.matchAll(/border(?:-[a-z-]+)?-radius:\s*([^;]+);/g)].map(
      ([, value]) => value
    );
    for (const value of corners) expect(value).toMatch(/var\(--|inherit|^50%$|^0$/);
    for (const [, value] of css.matchAll(/\btransition:\s*([^;]+);/g))
      expect(value).toMatch(/var\(--|^none$/);
    expect(css).not.toMatch(/transition:\s*all\b/);
  });
});
