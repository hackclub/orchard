import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Component } from 'svelte';
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import {
  Combobox,
  MultiSelect,
  SearchField,
  SearchPicker,
  TagInput
} from '../src/components/pickers';
import { matching, nextEnabled } from '../src/components/pickers/internal/match';

const options = [
  { value: 'a', label: 'table-booking' },
  { value: 'b', label: 'book-club', disabled: true },
  { value: 'c', label: 'Jo Li', description: 'jo@riverside.example' },
  { value: 'd', label: 'notebook' }
];
const values = (typed: string) => matching(options, typed).map(({ value }) => value);

describe('picker search', () => {
  it('keeps every option in order until something is typed', () => {
    expect(values('  ')).toEqual(['a', 'b', 'c', 'd']);
  });

  it('puts names with a word that starts with the text first', () => {
    expect(values('BOOK')).toEqual(['a', 'b', 'd']);
    expect(values('jo@riverside.example')).toEqual(['c']);
    expect(values('greenhouse')).toEqual([]);
  });
});

describe('picker keyboard', () => {
  it('skips options that are off and wraps at both ends', () => {
    expect(nextEnabled(options, 1, 1)).toBe(2);
    expect(nextEnabled(options, 1, -1)).toBe(0);
    expect(nextEnabled(options, 4, 1)).toBe(0);
    expect(nextEnabled(options, -1, -1)).toBe(3);
  });

  it('finds nothing when every option is off', () => {
    expect(nextEnabled([options[1]], 0, 1)).toBe(-1);
    expect(nextEnabled([], 0, 1)).toBe(-1);
  });
});

const html = (component: unknown, props: Record<string, unknown>) =>
  render(component as Component<Record<string, unknown>>, { props }).body;
const picker = { options, value: 'a', values: ['a', 'c'], label: 'Project' };

describe('picker controls', () => {
  it.each(['sm', 'md', 'lg'])('share the measures of a %s button', (size) => {
    for (const component of [SearchPicker, MultiSelect, Combobox, SearchField])
      expect(html(component, { ...picker, value: 'a', size })).toContain(
        `ui-control ui-control--${size}`
      );
  });

  it('say where their text starts, so a hint can line up with it', () => {
    for (const component of [SearchPicker, Combobox, SearchField])
      expect(html(component, picker)).toContain('data-text-edge="md');
    expect(html(TagInput, { values: ['web'], label: 'Tags' })).toContain('data-text-edge="md');
  });
});

describe('picker look', () => {
  const source = (name: string) =>
    readFileSync(resolve(import.meta.dirname, '../src/components/pickers', name), 'utf8');
  const rule = (name: string, selector: string) => {
    const text = source(name);
    const at = text.indexOf(`${selector} {`);
    expect(at, `${name} ${selector}`).toBeGreaterThan(-1);
    return text.slice(at, text.indexOf('}', at)).replace(/\s+/g, ' ');
  };

  it('gives lists the menu measures of main, not the ones of their trigger', () => {
    const list = rule('pickers.css', '.ui-list:is(.ui-picker, .ui-combo)');
    for (const name of ['pad', 'r', 'item-r', 'item-h', 'item-px', 'item-gap'])
      expect(list).toContain(`--float-${name}: inherit;`);
    const option = rule('pickers.css', '.ui-list:is(.ui-picker, .ui-combo) .ui-dropdown-option');
    expect(option).toContain('padding: calc(var(--space-1) * 1.5) var(--float-item-px);');
    expect(option).toContain('font-size: var(--text-body);');
    expect(option).toContain('line-height: var(--lh-body);');
    expect(
      rule('pickers.css', '.ui-list:is(.ui-picker, .ui-combo) .ui-dropdown-option--rich')
    ).toContain('padding-block: var(--control-pad-sm);');
    expect(source('Combobox.svelte')).toContain('ui-list ui-list--match ui-combo');
    expect(rule('pickers.css', '.ui-list.ui-picker')).toContain('24rem');
  });

  it('draws lists on main’s glass and leaves the colours on glass to the shared rule', () => {
    const list = rule('pickers.css', '.ui-list:is(.ui-picker, .ui-combo)');
    expect(list).toContain('background: var(--material-glass-bg);');
    expect(list).toContain('backdrop-filter: var(--material-glass-filter);');
    expect(list).toContain('color: var(--text-default);');
    expect(list).not.toMatch(/--(text|danger|status|tinted|focus|material)-[a-z-]+:/);
    expect(source('pickers.css')).not.toMatch(
      /--(text-muted|text-faint|danger-text|status-[a-z-]+):/
    );
    expect(source('pickers.css')).not.toMatch(/--material-glass-(bg|filter):/);
    expect(source('Combobox.svelte')).not.toContain('data-material');
    expect(source('pickers.css')).toMatch(
      /\.ui-list\.ui-combo\s+:is\(\.ui-dropdown-option-desc[^{]*\{\s*color: var\(--material-regular-text-muted\);/
    );
    expect(source('CommandMenu.svelte')).toContain('class="command ui-command"');
    expect(source('CommandMenu.svelte')).not.toMatch(/--material-glass-(bg|filter):/);
  });

  it('keeps the search in a list small and concentric, with a ruled action below', () => {
    const head = rule('pickers.css', '.ui-picker-head');
    expect(head).toContain(
      'padding: calc(var(--space-1) / 2) calc(var(--space-1) / 2) var(--float-pad);'
    );
    expect(rule('pickers.css', '.ui-picker-head .ui-textbox')).toContain(
      'border-radius: calc(var(--float-item-r) - var(--space-1) / 2);'
    );
    const foot = rule('pickers.css', '.ui-picker-foot');
    expect(foot).toContain('margin-top: var(--float-pad);');
    expect(foot).toContain('padding-top: var(--float-pad);');
    expect(foot).toContain('border-top: var(--hairline) solid var(--rule);');
    expect(source('internal/SearchList.svelte')).toContain("size = 'sm',");
    expect(source('MultiSelect.svelte')).toContain("size={narrow.current ? 'md' : 'sm'}");
  });

  it('draws the combobox on the shared field with faint marks', () => {
    const control = rule('Combobox.svelte', '  .control');
    expect(control).not.toContain('background');
    expect(control).toContain('height: var(--ctl-h);');
    expect(rule('Combobox.svelte', '  .lead')).toContain('color: var(--text-faint);');
    expect(rule('Combobox.svelte', '  .control::placeholder')).toContain(
      'color: var(--text-faint);'
    );
    const end = rule('Combobox.svelte', '  .end .ui-inset');
    expect(end).not.toContain('corner-shape');
    expect(end).toContain('color: var(--text-faint);');
    expect(end).not.toContain('border-radius');
    expect(source('../forms/internal/controls.css')).toMatch(
      /\.ui-inset \{[^}]*border-radius: 50%;/
    );
    expect(source('Combobox.svelte')).not.toMatch(/\.field--disabled \{[^}]*opacity/);
    expect(rule('Combobox.svelte', '  .field--lg .control')).toContain(
      'font-size: var(--text-body);'
    );
    const body = html(Combobox, picker);
    expect(body).toMatch(/class="lead[^>]*>.*?width="14"/s);
  });

  it('draws the search field clear as a filled mark and the key in micro', () => {
    const clear = rule('SearchField.svelte', '  .clear');
    expect(clear).toContain('background: var(--text-muted);');
    expect(clear).toContain('color: var(--bg-surface);');
    expect(clear).toContain('width: calc(var(--space-4) + var(--space-1) / 2);');
    expect(rule('SearchField.svelte', '  .kbd')).toContain('font-size: var(--text-micro);');
    expect(rule('SearchField.svelte', '  .kbd')).toContain('box-shadow: var(--shadow-raised);');
    expect(html(SearchField, { value: 'rota' })).toMatch(/class="clear[^>]*>.*?width="12"/s);
    expect(html(SearchField, { value: 'rota' })).not.toContain('ui-inset');
    expect(html(SearchField, {})).toMatch(/class="icon[^>]*>.*?width="15"/s);
    expect(html(SearchField, { size: 'sm' })).toMatch(/class="icon[^>]*>.*?width="14"/s);
  });

  it('draws tags raised, in footnote, with a round remove', () => {
    const tag = rule('TagInput.svelte', '  .tag');
    expect(tag).toContain('gap: calc(var(--space-1) / 2);');
    expect(tag).toContain('background: var(--bg-raised);');
    expect(tag).toContain('box-shadow: var(--shadow-raised);');
    expect(tag).toContain('font-size: var(--text-footnote);');
    const remove = rule('TagInput.svelte', '  .tag-remove');
    expect(remove).toContain('border-radius: 50%;');
    expect(remove).not.toContain('corner-shape');
    expect(rule('TagInput.svelte', '    .tag-remove:hover')).toContain(
      'background-color: var(--bg-hover);'
    );
    expect(html(TagInput, { values: ['web'], label: 'Tags' })).toMatch(
      /class="tag-remove[^>]*>.*?width="12"/s
    );
  });

  it('draws the command menu on main’s glass with labels and hints readable on it', () => {
    const panel = rule('CommandMenu.svelte', '  .command');
    expect(panel).toContain('background: var(--material-glass-bg);');
    expect(panel).toContain('backdrop-filter: var(--material-glass-filter);');
    expect(panel).toContain('box-shadow: var(--shadow-overlay);');
    expect(source('CommandMenu.svelte')).not.toContain('data-material');
    const search = rule('CommandMenu.svelte', '  .search');
    expect(search).toContain('height: calc(var(--space-12) + var(--space-1));');
    expect(search).toContain('border-bottom: 1px solid var(--border-default);');
    const label = rule('CommandMenu.svelte', '  .group-label');
    expect(label).toContain('padding: var(--space-2) var(--space-2) var(--control-pad-sm);');
    expect(label).toContain('color: var(--material-regular-text-muted);');
    expect(label).toContain('font-size: var(--text-caption);');
    expect(label).toContain('font-weight: var(--weight-medium);');
    const item = rule('CommandMenu.svelte', '  .item');
    expect(item).toContain('min-height: var(--control-lg);');
    expect(item).toContain('padding: 0 var(--space-3);');
    expect(rule('CommandMenu.svelte', '  .item--active .item-label')).toContain(
      'font-weight: var(--weight-semibold);'
    );
    expect(rule('CommandMenu.svelte', '  .item-label')).not.toContain('font-weight');
    expect(source('CommandMenu.svelte')).toMatch(
      /\.item-label::after \{\s*content: attr\(data-label\);\s*height: 0;\s*overflow: hidden;\s*visibility: hidden;\s*font-weight: var\(--weight-semibold\);/
    );
    expect(source('CommandMenu.svelte')).toMatch(
      /\.item-hint \{\s*flex: 1;\s*color: var\(--material-regular-text-muted\);\s*font-size: var\(--text-callout\);/
    );
    expect(rule('CommandMenu.svelte', '  .hint-text')).toContain(
      'color: var(--material-regular-text-muted);'
    );
    expect(rule('CommandMenu.svelte', '  .field::placeholder')).toContain(
      'color: var(--material-regular-text-muted);'
    );
    const foot = rule('CommandMenu.svelte', '  .foot');
    expect(foot).toContain('padding: var(--control-pad-sm) var(--space-4);');
    expect(foot).toContain('border-top: 1px solid var(--border-default);');
  });

  it('pads the new button evenly and lets its menu keep main’s padding', () => {
    const trigger = rule('LiquidNewButton.svelte', '  .trigger');
    expect(trigger).toContain('padding: 0 var(--ctl-pad);');
    expect(trigger).toContain('font-size: var(--text-body);');
    expect(trigger).toContain('font-weight: var(--weight-medium);');
    expect(rule('LiquidNewButton.svelte', '  .face')).toContain('gap: var(--gap-control-sm);');
    expect(rule('LiquidNewButton.svelte', '  .skin--accent')).toContain(
      'box-shadow: 0 1px 2px color-mix(in oklab, var(--neutral-10) 14%, transparent);'
    );
    expect(rule('LiquidNewButton.svelte', '  .sheet')).toContain('gap: calc(var(--space-1) / 2);');
    for (const name of ['LiquidNewButton.svelte', 'AccessMenu.svelte'])
      expect(source(name)).not.toMatch(/--float-(pad|r|item-r):/);
    expect(rule('AccessMenu.svelte', '  .search')).toContain(
      'padding: calc(var(--space-1) / 2) calc(var(--space-1) / 2) var(--float-pad);'
    );
  });
});
