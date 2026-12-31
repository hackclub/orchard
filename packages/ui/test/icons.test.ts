import { readFileSync } from 'node:fs';
import { Database } from '@lucide/svelte';
import type { Component } from 'svelte';
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import { GithubMark, Icon, SlackMark } from '../src/components/icons';
import { ICON_PX, iconStroke, iconWeight, type IconText } from '../src/components/icons/icon';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const theme = read('../src/tokens/theme.css');
const semantic = read('../src/tokens/semantic.css');
const source = read('../src/components/icons/Icon.svelte');

const svg = (props: Record<string, unknown>) =>
  render(Icon as Component<any>, { props: { icon: Database, ...props } }).body.match(
    /<svg[^>]*>/
  )![0];

const px = (name: string): number => {
  const value = theme.match(new RegExp(`--text-${name}: ([^;]+);`))![1];
  const other = value.match(/var\(--text-([\w-]+)\)/);
  return other ? px(other[1]) : parseFloat(value) * 16;
};

describe('Icon', () => {
  it.each(Object.keys(ICON_PX) as IconText[])('is sized from the %s text style', (text) => {
    expect(ICON_PX[text]).toBe(Math.round((px(text) * 1.15) / 2) * 2);
    expect(source).toContain(`--icon-text: var(--text-${text})`);
    expect(svg({ text })).toContain(`width="${ICON_PX[text]}"`);
    expect(svg({ text })).toContain(`ui-icon--fit ui-icon--${text}`);
  });

  it.each(['regular', 'medium', 'semibold', 'display'] as const)(
    'draws the %s stroke from the text weight',
    (weight) => {
      const value = Number(semantic.match(new RegExp(`--weight-${weight}: (\\d+)`))![1]);
      expect(iconStroke(weight)).toBeCloseTo(2 + (value - 450) * 0.0025);
      expect(svg({ weight })).toContain(`stroke-width="${iconStroke(weight)}"`);
    }
  );

  it('takes the weight its text style has', () => {
    expect(iconWeight('body')).toBe('regular');
    expect(iconWeight('title-2')).toBe('semibold');
    expect(iconWeight('title-2', 'regular')).toBe('regular');
  });

  it('follows the text around it when no style is given', () => {
    expect(svg({})).toContain('ui-icon--fit');
    expect(svg({})).not.toContain('ui-icon--body');
  });

  it('keeps an exact size when a drawing needs one', () => {
    expect(svg({ size: 11 })).toContain('width="11"');
    expect(svg({ size: 11 })).not.toContain('ui-icon--fit');
  });

  it('takes its color from the text around it', () => {
    expect(svg({})).toContain('stroke="currentColor"');
  });

  it('is silent unless it has a name', () => {
    expect(svg({})).toContain('aria-hidden="true"');
    expect(svg({ 'aria-label': 'Database' })).toContain('role="img"');
    expect(svg({ 'aria-label': 'Database' })).not.toContain('aria-hidden');
  });

  it.each([GithubMark, SlackMark])('draws a brand mark like any other icon', (icon) => {
    const mark = svg({ icon, text: 'body', class: 'mine' });
    expect(mark).toContain('width="16"');
    expect(mark).toContain('stroke="currentColor"');
    expect(mark).toContain('ui-icon--body mine');
  });
});
