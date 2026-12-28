import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  TOAST_GAP,
  TOAST_HEIGHT,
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
    expect(places.get('d')).toEqual({ offset: 0, tucked: false });
    expect(places.get('c')).toEqual({ offset: step, tucked: false });
    expect(places.get('b')).toEqual({ offset: step * 2, tucked: false });
    expect(places.get('a')).toEqual({ offset: step * 2, tucked: true });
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
    expect(places.get('a')).toEqual({ offset: step * 2, tucked: false });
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
      'translate: 0 calc(var(--place) - var(--space-4) * var(--away) * var(--motion-move));'
    );
    expect(style).toContain(
      'translate calc(var(--spring-bounce-duration) * var(--motion-move)) var(--spring-bounce)'
    );
    expect(style).toContain(
      'translate calc(var(--spring-bounce-exit-duration) * var(--motion-move)) var(--spring-bounce-exit)'
    );
    expect(source).toContain('class="plate ui-plate"');
    expect(source).toContain('data-material="regular"');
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
