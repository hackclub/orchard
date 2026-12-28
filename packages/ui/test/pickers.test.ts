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

describe('picker controls', () => {
  const html = (component: unknown, props: Record<string, unknown>) =>
    render(component as Component<Record<string, unknown>>, { props }).body;
  const picker = { options, value: 'a', values: ['a', 'c'], label: 'Project' };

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
