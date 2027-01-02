import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { createRawSnippet, type Component } from 'svelte';
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import {
  Disclosure,
  HoverActions,
  ItemGroup,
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

  it('draws the separator across the row, as on main, and never hides it', () => {
    const css = style('ListRow');
    const lines = [...css.matchAll(/\n  (\.[^{}]*) \{[^}]*inset 0 1px 0 var\(--border-default\)/g)];
    expect(lines).toHaveLength(1);
    const selector = lines[0][1].replace(/\s+/g, ' ');
    expect(selector).toMatch(/^\.row:not\(/);
    expect(selector).toContain(':first-child');
    expect(selector).not.toMatch(/hover|selected|focus/);
    expect(css).not.toContain('.content::before');
  });

  it("gives a row main's height, padding, gaps and type", () => {
    const css = style('ListRow');
    const rule = (selector: string) =>
      Object.fromEntries(
        (css.split(`\n  ${selector} {\n`)[1]?.split('\n  }')[0] ?? '')
          .split(';')
          .filter((line) => line.includes(':'))
          .map((line) => line.split(/:(.*)/s).map((part) => part.trim()))
      );
    expect(rule('.row')['min-height']).toBe('var(--row-list)');
    expect(rule('.row').padding).toBeUndefined();
    expect(rule('.face').padding).toBe('calc(var(--space-1) * 2.5) var(--space-4)');
    expect(rule('.face').gap).toBe('var(--gap-row)');
    expect(rule('.face')['border-radius'].replace(/\s+/g, ' ')).toBe(
      'var(--row-top, var(--row-r, 0)) var(--row-top, var(--row-r, 0)) var(--row-bottom, var(--row-r, 0)) var(--row-bottom, var(--row-r, 0))'
    );
    expect(rule('.row--flush > .face').padding).toBe('var(--space-3) var(--space-2)');
    expect(rule('.text').gap).toBe('calc(var(--space-1) / 2)');
    expect(rule('.title')['font-weight']).toBe('var(--weight-medium)');
    expect(rule('.subtitle').gap).toBe('var(--gap-control-sm)');
    expect(rule('.row--interactive > .face::before').background).toBe('var(--bg-hover)');
    expect(rule('.actions')['margin-right']).toBeUndefined();
    expect(css).not.toContain('row-list-lg');
    expect(rule('.row--selected .title')['font-weight']).toBe('var(--weight-semibold)');
    expect(css).not.toContain('\n  .row--flush {\n');
    expect(rule('.row--flush > .face')['margin-inline']).toBe('calc(var(--space-2) * -1)');
  });

  it("fills the hovered row with main's hover colour edge to edge", () => {
    const css = style('List');
    expect(css).toMatch(/\.list--inset \{[^}]*overflow: clip;/);
    expect(css).toMatch(/\[data-group-plate\]\) \{\s*background: var\(--bg-hover\);/);
    expect(css).toMatch(/\[data-group-plate\]\[data-on\]\) \{\s*opacity: 1;/);
    expect(css).not.toContain('--list-gap');
  });

  it("sets labels, titles and widgets in main's type and spacing", () => {
    const label = style('ItemLabel');
    expect(label).toContain('padding-block: calc(var(--space-1) * 2.5)');
    expect(label).toContain('gap: calc(var(--space-1) / 2)');
    expect(label).not.toContain('min-height');
    const title = style('SectionTitle');
    expect(title).toMatch(/\.row \{[^}]*min-height: var\(--control-sm\);/);
    expect(title).toMatch(/\.title--sm \{[^}]*font-size: var\(--text-callout\);/);
    expect(title).toMatch(/\.title \{[^}]*text-box: trim-both cap alphabetic;/);
    expect(title).not.toContain('padding-inline');
    const widget = style('Widget');
    expect(widget).toMatch(/\.widget \{[^}]*\n    gap: var\(--widget-pad\);/);
    expect(widget).toMatch(/\.title \{[^}]*font-weight: var\(--weight-medium\);/);
    expect(widget).toContain('margin-bottom: calc(var(--widget-title-gap) - var(--widget-pad))');
    expect(widget).toMatch(/\.widget \{[^}]*box-shadow: var\(--shadow-raised\);/);
    const disclosure = style('Disclosure');
    expect(disclosure).toMatch(/\.summary \{[^}]*gap: var\(--gap-control-sm\);/);
    expect(disclosure).toMatch(
      /\.disclosure--lg \.summary \{[^}]*min-height: calc\(var\(--control-md\) \+ var\(--space-1\)\);/
    );
    expect(disclosure).toMatch(/\.disclosure--lg \.note \{[^}]*margin-left: var\(--space-1\);/);
    expect(disclosure).toMatch(/\.disclosure--lg \.body \{[^}]*padding-top: var\(--space-2\);/);
  });

  it("draws tiles, cards, lines and groups with main's sizes and depth", () => {
    const tile = style('ItemTile');
    expect(tile).toContain('width: var(--tile-size, var(--control-md))');
    expect(tile).toContain('background: linear-gradient(var(--bg-surface), var(--neutral-2))');
    expect(tile).toContain(
      'box-shadow: 0 1px 2px color-mix(in oklab, var(--neutral-10) 8%, transparent)'
    );
    expect(tile).not.toContain('--fill-soft');
    const card = style('ItemCard');
    expect(card).toMatch(/\.card \{[^}]*gap: calc\(var\(--space-1\) \* 3\.5\);/);
    expect(card).toMatch(/\.card \{[^}]*--lift-shadow: var\(--shadow-floating\);/);
    expect(card).toMatch(/\.card \{[^}]*background: var\(--bg-raised\);/);
    expect(card).toMatch(/\.name \{[^}]*font-weight: var\(--weight-medium\);/);
    expect(card).toMatch(/\.detail \{[^}]*color: var\(--text-faint\);/);
    expect(card).toMatch(/\.bottom \{[^}]*padding-top: calc\(var\(--space-1\) \* 3\.5\);/);
    expect(card).not.toMatch(/\.bottom \{[^}]*margin-inline/);
    const line = style('ItemLine');
    expect(line).toMatch(/\.line \{[^}]*min-height: var\(--control-sm\);/);
    expect(line).toMatch(/\.line \{[^}]*padding: 0 var\(--space-2\);/);
    expect(line).toMatch(/\.line \{[^}]*font-size: var\(--text-caption\);/);
    expect(line).toMatch(/\.line--interactive::before \{[^}]*background: var\(--bg-hover\);/);
    expect(line).toMatch(/\.detail \{[^}]*color: var\(--text-faint\);/);
    const row = style('ItemRow');
    expect(row).toMatch(/\.tag \{[^}]*background: var\(--bg-active\);/);
    expect(row).toMatch(/\.tag \{[^}]*font-size: var\(--text-caption\);/);
    const group = style('ItemGroup');
    expect(group).toContain('--head-h: calc(var(--space-10) * 2)');
    expect(group).toContain('--group-r: var(--radius-card);');
    expect(group).toContain('--item-r: var(--card-r, var(--radius-card));');
    expect(group).toMatch(/\.head \{[^}]*padding: 0 var\(--space-5\) 0 var\(--space-3\);/);
    expect(group).toMatch(/\.items \{[^}]*grid-template-columns: repeat\(2, minmax\(0, 1fr\)\);/);
    expect(group).toMatch(/\.items \{[^}]*gap: var\(--space-3\);/);
    expect(group).toMatch(/\.name \{[^}]*letter-spacing: var\(--track-title\);/);
    const actions = style('HoverActions');
    expect(actions).toMatch(
      /\.fan--corner \.item :global\(\.button\.button--ghost\) \{\s*background: var\(--bg-hover\);\s*box-shadow: var\(--shadow-raised\);/
    );
    expect(actions).not.toMatch(/9%|11%/);
  });

  it('puts the status of a group before its actions, as on main', () => {
    const out = html(ItemGroup, {
      name: 'Acme',
      icon: Icon,
      status,
      actions: [{ label: 'Open', icon: Icon, href: '#a' }],
      children: text('row')
    });
    expect(out.indexOf('class="status')).toBeGreaterThan(-1);
    expect(out.lastIndexOf('class="status')).toBeLessThan(out.indexOf('data-hover-actions'));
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
