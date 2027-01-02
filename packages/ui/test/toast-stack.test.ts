import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  TOAST_GAP,
  TOAST_HEIGHT,
  TOAST_LIMIT,
  TOAST_PEEK,
  createTouchOrder,
  stackToasts
} from '../src/components/overlays/stack';
import type { Toast } from '../src/components/overlays/types';

const toast = (id: string, more: Partial<Toast> = {}): Toast => ({
  id,
  title: id,
  color: 'info',
  version: 0,
  ...more
});
const step = TOAST_HEIGHT + TOAST_GAP;
const unmeasured = () => undefined;

describe('toast stack', () => {
  it('puts the newest at the edge and tucks what does not fit', () => {
    const list = ['a', 'b', 'c', 'd'].map((id) => toast(id));
    const places = stackToasts(list, createTouchOrder()(list), unmeasured);
    expect(places.get('d')).toEqual({ offset: 0, tucked: false, depth: 0 });
    expect(places.get('c')).toEqual({ offset: step, tucked: false, depth: 0 });
    expect(places.get('b')).toEqual({ offset: step * 2, tucked: false, depth: 0 });
    expect(places.get('a')).toEqual({ offset: step * 2, tucked: true, depth: 0 });
  });

  it('makes room for an open toast', () => {
    const list = [toast('a'), toast('b')];
    const places = stackToasts(list, createTouchOrder()(list), (id) =>
      id === 'b' ? 120 : undefined
    );
    expect(places.get('a')?.offset).toBe(120 + TOAST_GAP);
  });

  it('closes the gap while a toast leaves, and brings a tucked one back', () => {
    const list = ['a', 'b', 'c', 'd'].map((id) => toast(id, { exiting: id === 'd' }));
    const places = stackToasts(list, createTouchOrder()(list), unmeasured);
    expect(places.get('d')?.offset).toBe(0);
    expect(places.get('c')?.offset).toBe(0);
    expect(places.get('a')).toEqual({ offset: step * 2, tucked: false, depth: 0 });
  });

  it('piles them behind the newest until the stack is opened', () => {
    const list = ['a', 'b', 'c', 'd'].map((id) => toast(id));
    const at = (height?: number) =>
      stackToasts(
        list,
        createTouchOrder()(list),
        (id) => (id === 'd' ? height : undefined),
        TOAST_LIMIT,
        false
      );
    const places = at();
    expect(places.get('d')).toEqual({ offset: 0, tucked: false, depth: 0 });
    expect(places.get('c')).toEqual({ offset: TOAST_PEEK, tucked: false, depth: 1 });
    expect(places.get('b')).toEqual({ offset: TOAST_PEEK * 2, tucked: false, depth: 2 });
    expect(places.get('a')).toEqual({ offset: TOAST_PEEK * 2, tucked: true, depth: 2 });
    expect(at(100).get('c')?.offset).toBe(100 - TOAST_HEIGHT + TOAST_PEEK);
  });

  it('sends the front toast to its edge and one behind it into the stack', () => {
    const leaves = (gone: string[]) => {
      const list = ['a', 'b', 'c'].map((id) => toast(id, { exiting: gone.includes(id) }));
      const places = stackToasts(list, createTouchOrder()(list), unmeasured);
      return gone.map((id) => places.get(id));
    };
    expect(leaves(['c'])[0]).toMatchObject({ leaves: 'edge', offset: 0 });
    expect(leaves(['b'])[0]).toMatchObject({ leaves: 'stack', offset: 0 });
    expect(leaves(['a', 'b', 'c']).map((place) => place?.leaves)).toEqual(['edge', 'edge', 'edge']);
  });

  it('moves a toast to its place on a spring, and quicker when it leaves', () => {
    const source = readFileSync(
      new URL('../src/components/overlays/ToastItem.svelte', import.meta.url),
      'utf8'
    );
    const style = source.slice(source.indexOf('<style>')).replace(/\s+/g, ' ');
    const rule = (selector: string) => {
      const from = style.indexOf(`${selector} {`);
      expect(from, selector).toBeGreaterThan(-1);
      return style.slice(from, style.indexOf('}', from));
    };
    expect(rule(' .toast')).toContain('--place: calc(var(--offset) * var(--away));');
    expect(rule(' .toast')).toContain(
      'translate: 0 calc(var(--place) + (var(--beyond) - var(--place)) * var(--motion-move));'
    );
    expect(style).toContain(
      'translate calc(var(--spring-bounce-duration) * var(--motion-move)) var(--spring-bounce)'
    );
    expect(style).toContain(
      'translate calc(var(--spring-bounce-exit-duration) * var(--motion-move)) var(--spring-bounce-exit)'
    );
    expect(source).toContain('class="plate"');
    expect(source).not.toContain('data-material');
  });

  it('draws a toast with the solid fill, shadow, mark and type main has', () => {
    const source = readFileSync(
      new URL('../src/components/overlays/ToastItem.svelte', import.meta.url),
      'utf8'
    );
    const style = source.slice(source.indexOf('<style>')).replace(/\s+/g, ' ');
    const rule = (selector: string) => {
      const from = style.indexOf(`${selector} {`);
      expect(from, selector).toBeGreaterThan(-1);
      return style.slice(from, style.indexOf('}', from));
    };
    expect(TOAST_HEIGHT).toBe(40);
    expect(TOAST_GAP).toBe(12);
    expect(rule(' .plate')).toContain('background: var(--toast-fill);');
    expect(rule(' .shape')).toContain('fill: var(--toast-fill);');
    expect(rule(' .plate, .canvas')).toContain(
      'filter: drop-shadow(0 0 0.5px color-mix(in oklab, var(--neutral-10) 30%, transparent)) drop-shadow(0 8px 20px rgb(0 0 0 / 0.16));'
    );
    expect(rule(' .plate')).not.toContain('box-shadow');
    expect(style).not.toContain('backdrop-filter');
    expect(rule(' .glyph')).toContain('border-radius: var(--radius-pill);');
    expect(rule(' .glyph')).toContain('color: var(--tone-on);');
    expect(rule(' .glyph')).toContain('background: var(--tone);');
    expect(source).toContain(
      '<Glyph name={ICONS[layer.color]} text="footnote" weight="semibold" />'
    );
    for (const tone of ['success', 'error', 'warning', 'info', 'loading']) {
      expect(rule(`[data-tone='${tone}']`)).toContain(`--tone: var(--toast-${tone});`);
      expect(rule(`[data-tone='${tone}']`)).toContain(`--tone-on: var(--toast-${tone}-on);`);
    }
    expect(rule(' .label')).toContain('font-size: var(--text-callout);');
    expect(rule(' .label')).toContain('line-height: var(--lh-caption);');
    expect(rule(' .label')).toContain('font-weight: var(--weight-medium);');
    expect(rule(' .content--single .description')).toContain(
      'padding: 0 var(--text-end) var(--space-3) var(--text-x);'
    );
    expect(rule(' .content--single .description')).toContain('line-height: var(--lh-callout);');
    expect(rule(' .action')).toContain('height: var(--control-sm);');
    expect(rule(' .action')).toContain('padding: 0 var(--control-pad-sm);');
    expect(rule(' .action')).toContain(
      'background: color-mix(in oklab, var(--tone) 28%, transparent);'
    );
    expect(rule(' .action:hover')).toContain(
      'background: color-mix(in oklab, var(--tone) 40%, transparent);'
    );
    expect(rule(' .close:hover')).toContain(
      'background: color-mix(in oklab, var(--toast-ink) 14%, transparent);'
    );
    expect(style).not.toContain('.action:first-child');
    expect(source).not.toContain('OPEN_SHIFT');
  });

  it('draws a tooltip dark on light, with the floating shadow and no material', () => {
    for (const file of ['Tooltip', 'TipBubble']) {
      const source = readFileSync(
        new URL(`../src/components/overlays/${file}.svelte`, import.meta.url),
        'utf8'
      );
      const style = source.slice(source.indexOf('<style>')).replace(/\s+/g, ' ');
      const from = style.indexOf(' .tip {');
      const tip = style.slice(from, style.indexOf('}', from));
      expect(source, file).not.toContain('data-material');
      if (file === 'Tooltip') expect(source).toContain('material: false');
      expect(tip, file).toContain('padding: calc(var(--space-1) * 1.25) var(--space-2);');
      expect(tip, file).toContain('background: var(--ink);');
      expect(tip, file).toContain('color: var(--bg-app);');
      expect(tip, file).toContain('border: 0;');
      expect(tip, file).toContain('font-size: var(--text-caption);');
      expect(tip, file).toContain('line-height: var(--lh-caption);');
      expect(tip, file).toContain('font-weight: var(--weight-medium);');
      expect(tip, file).toContain('box-shadow: var(--shadow-floating);');
      expect(style, file).not.toContain('backdrop-filter');
      expect(style, file).not.toContain('--bg-raised');
    }
  });

  it('brings a tucked toast back when its text changes', () => {
    const order = createTouchOrder();
    const list = ['a', 'b', 'c', 'd'].map((id) => toast(id));
    order(list);
    const changed = [toast('a', { version: 1, color: 'error' }), ...list.slice(1)];
    const places = stackToasts(changed, order(changed), unmeasured);
    expect(places.get('a')?.tucked).toBe(false);
    expect(places.get('b')?.tucked).toBe(true);
  });
});
