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

  it('lets the others close the gap when the middle of three leaves', () => {
    const before = ['a', 'b', 'c'].map((id) => toast(id));
    const order = createTouchOrder();
    const resting = stackToasts(before, order(before), unmeasured);
    expect(['a', 'b', 'c'].map((id) => resting.get(id)?.offset)).toEqual([step * 2, step, 0]);
    const after = before.map((item) => ({ ...item, exiting: item.id === 'b' }));
    const places = stackToasts(after, order(after), unmeasured);
    expect(places.get('c')).toEqual({ offset: 0, tucked: false });
    expect(places.get('b')).toEqual({ offset: step, tucked: false });
    expect(places.get('a')).toEqual({ offset: step, tucked: false });
  });

  it('shows three of ten and tucks the rest behind the last one', () => {
    const list = Array.from({ length: 10 }, (_, i) => toast(`t${i}`));
    const places = stackToasts(list, createTouchOrder()(list), unmeasured);
    const shown = list.filter(({ id }) => !places.get(id)?.tucked).map(({ id }) => id);
    expect(shown).toEqual(['t7', 't8', 't9']);
    for (const { id } of list.slice(0, 7))
      expect(places.get(id)).toEqual({ offset: step * 2, tucked: true });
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
