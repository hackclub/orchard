import { readFileSync } from 'node:fs';
import { Database } from '@lucide/svelte';
import type { Component } from 'svelte';
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import { GithubMark, Icon, SlackMark } from '../src/components/icons';
import {
  boxText,
  ICON_PX,
  iconStroke,
  iconWeight,
  type IconText
} from '../src/components/icons/icon';
import EmptyState from '../src/components/content/EmptyState.svelte';
import GitHostMark from '../src/components/shell/GitHostMark.svelte';
import ToneTile from '../src/components/shell/ToneTile.svelte';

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

  it.each([
    ['regular', 2],
    ['medium', 2.25],
    ['semibold', 2.5],
    ['display', 2.875]
  ] as const)('draws the %s weight with a constant %s stroke', (weight, stroke) => {
    expect(iconStroke(weight)).toBe(stroke);
    expect(svg({ weight })).toContain(`stroke-width="${stroke}"`);
    expect(svg({ weight })).toContain(`--icon-stroke: ${stroke}px;`);
  });

  it('takes its stroke from the drawing and never from the weight of the text', () => {
    const css = source.replace(/\s+/g, ' ');
    expect(css).toContain('stroke-width: var(--icon-stroke, 2px);');
    expect(css.match(/stroke-width:/g)).toHaveLength(1);
    expect(source).not.toContain('--icon-weight');
    expect(source).not.toContain('--weight-');
    expect(semantic).toMatch(/--weight-regular: 430/);
  });

  it.each(Object.keys(ICON_PX) as IconText[])(
    'draws the %s text style at the regular stroke unless a weight is asked for',
    (text) => {
      expect(iconWeight()).toBe('regular');
      expect(iconWeight('semibold')).toBe('semibold');
      expect(svg({ text })).toContain('stroke-width="2"');
      expect(svg({ text })).toContain('--icon-stroke: 2px;');
      expect(svg({ text, weight: 'semibold' })).toContain('stroke-width="2.5"');
      expect(svg({ text })).toContain('ui-icon--regular');
    }
  );

  it('draws an exact stroke when a drawing needs one', () => {
    const mark = svg({ size: 17, strokeWidth: 1.75 });
    expect(mark).toContain('width="17"');
    expect(mark).toContain('stroke-width="1.75"');
    expect(mark).toContain('--icon-stroke: 1.75px;');
    expect(mark).toContain('ui-icon--drawn');
    expect(mark).not.toMatch(/ui-icon--(regular|medium|semibold|heavy)/);
  });

  it('keeps the stroke an exact drawing asks for over a weight', () => {
    expect(svg({ weight: 'semibold', strokeWidth: 2.25 })).toContain('stroke-width="2.25"');
    expect(svg({ weight: 'semibold', strokeWidth: 2.25 })).toContain('--icon-stroke: 2.25px;');
    expect(svg({ weight: 'semibold' })).toContain('stroke-width="2.5"');
  });

  it('keeps a style of its own beside the stroke', () => {
    expect(svg({ style: 'color: red' })).toContain('style="--icon-stroke: 2px; color: red"');
  });

  it('follows the text around it when no style is given', () => {
    expect(svg({})).toContain('ui-icon--fit');
    expect(svg({})).not.toContain('ui-icon--body');
  });

  it('leaves the size to the drawing in a browser without round()', () => {
    const css = source.replace(/\s+/g, ' ');
    expect(css).toContain(
      '@supports (width: round(nearest, 3px, 2px)) { :global(.ui-icon--fit) { --icon-size: round('
    );
    expect(css.match(/ width: var\(--icon-size\)/g)).toHaveLength(1);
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

  it.each([
    [20, 12],
    [28, 16],
    [44, 20],
    [48, 24],
    [56, 28],
    [64, 36]
  ])('fits a box of %spx with a %spx icon', (box, size) => {
    expect(ICON_PX[boxText(box)]).toBe(size);
    expect(svg({ box })).toContain(`width="${size}"`);
    expect(svg({ box })).toContain('stroke-width="2"');
  });

  const inside = (parent: Component<any>, props: object, slot: string, icon: object) => {
    const draw = ((renderer: unknown) =>
      (Icon as any)(renderer, { icon: Database, ...icon })) as unknown;
    return render(parent, { props: { ...props, [slot]: draw } }).body.match(/<svg[^>]*>/)![0];
  };

  it('takes its size from the tile it stands in', () => {
    expect(inside(ToneTile, { size: 20 }, 'children', {})).toContain('width="12"');
    expect(inside(ToneTile, { size: 32 }, 'children', {})).toContain('width="16"');
    expect(inside(ToneTile, { size: 44 }, 'children', {})).toContain('width="20"');
    expect(inside(ToneTile, { size: 44 }, 'children', { text: 'micro' })).toContain('width="12"');
  });

  it('takes its size from an empty state', () => {
    const mark = inside(EmptyState, { title: 'No jobs' }, 'icon', {});
    expect(mark).toContain('width="24"');
    expect(mark).toContain('stroke-width="2"');
  });

  it.each([
    [GithubMark, 'fill'],
    [SlackMark, 'stroke']
  ])('draws a brand mark in the color of the text', (icon, paint) => {
    const mark = svg({ icon, text: 'body', class: 'mine' });
    expect(mark).toContain('width="16"');
    expect(mark).toContain(`${paint}="currentColor"`);
    expect(mark).toContain(`${paint === 'fill' ? 'stroke' : 'fill'}="none"`);
    expect(mark).toContain('ui-icon--body mine');
  });

  it('has one GitHub logo', () => {
    const path = (html: string) => html.match(/ d="([^"]+)"/)![1];
    expect(path(render(GitHostMark, { props: { host: 'github' } }).body)).toBe(
      path(render(Icon as Component<any>, { props: { icon: GithubMark } }).body)
    );
  });
});
