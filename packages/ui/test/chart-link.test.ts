import { describe, expect, it } from 'vitest';
import { ChartLink, Hold } from '../src/components/data/chart-link.svelte';
import type { ChartRange } from '../src/components/data/types';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const day = { from: 0, to: 24 * HOUR };

function hosted(range: ChartRange, { live = false, writes = false, step = 60_000 } = {}) {
  const host = { range, told: 0 };
  const link = new ChartLink({
    range: () => host.range,
    live: () => live,
    onzoom: (from, to) => {
      host.told += 1;
      if (writes) host.range = { from, to };
    }
  });
  link.join(() => ({ range: null, step }));
  const settle = link.settle;
  const pick = (next: ChartRange) => {
    host.range = next;
    const before = [link.zoom, link.past, link.measured];
    settle();
    expect([link.zoom, link.past, link.measured]).toEqual(before);
  };
  settle();
  return { host, link, settle, pick };
}

describe('chart link', () => {
  it('forgets the zoom, its history and the measurement on a new range', () => {
    for (const next of [
      { from: 18 * HOUR, to: 24 * HOUR },
      { from: -6 * 24 * HOUR, to: 24 * HOUR },
      { from: -24 * HOUR, to: 0 },
      { from: 24 * HOUR, to: 48 * HOUR }
    ]) {
      const { link, pick } = hosted(day);
      link.zoomTo(2 * HOUR, 8 * HOUR);
      link.zoomTo(3 * HOUR, 4 * HOUR);
      link.measured = { from: 3 * HOUR, to: 3.5 * HOUR };
      pick(next);
      expect([link.zoom, link.past, link.measured]).toEqual([null, [], null]);
      expect(link.range).toEqual(next);
    }
  });

  it('keeps the zoom when the same range is given again', () => {
    const { link, pick } = hosted(day);
    link.zoomTo(2 * HOUR, 8 * HOUR);
    pick({ ...day });
    expect(link.zoom).toEqual({ from: 2 * HOUR, to: 8 * HOUR });
  });

  it('keeps the zoom while a live window slides or grows', () => {
    const slid = hosted({ from: 0, to: HOUR }, { live: true });
    const grown = hosted({ from: 0, to: HOUR }, { live: true });
    slid.link.zoomTo(10 * MINUTE, 20 * MINUTE);
    grown.link.zoomTo(10 * MINUTE, 20 * MINUTE);
    for (let t = 5000; t <= HOUR; t += 5000) {
      slid.pick({ from: t, to: HOUR + t });
      grown.pick({ from: 0, to: HOUR + t });
    }
    expect(slid.link.zoom).toEqual({ from: 10 * MINUTE, to: 20 * MINUTE });
    expect(grown.link.zoom).toEqual({ from: 10 * MINUTE, to: 20 * MINUTE });
  });

  it('keeps the zoom over small refreshes when not live', () => {
    for (const by of [5000, MINUTE]) {
      const { link, pick } = hosted(day);
      link.zoomTo(2 * HOUR, 8 * HOUR);
      for (let i = 1; i <= 60; i += 1) pick({ from: i * by, to: 24 * HOUR + i * by });
      expect(link.zoom).toEqual({ from: 2 * HOUR, to: 8 * HOUR });
    }
  });

  it('ends the zoom on a later range when not live', () => {
    for (const step of [MINUTE, HOUR])
      for (const next of [
        { from: 2 * HOUR, to: 26 * HOUR },
        { from: 0, to: 24 * HOUR + MINUTE },
        { from: -5 * MINUTE, to: 24 * HOUR - 5 * MINUTE }
      ]) {
        const { link, pick } = hosted(day, { step });
        link.zoomTo(3 * HOUR, 8 * HOUR);
        pick(next);
        expect(link.zoom).toBeNull();
      }
  });

  it('holds what is shown only while live and zoomed', () => {
    const { link, pick } = hosted(day, { live: true });
    expect(link.reading).toBe(false);
    link.zoomTo(2 * HOUR, 8 * HOUR);
    expect(link.reading).toBe(true);
    pick({ from: 23 * HOUR, to: 24 * HOUR });
    expect(link.reading).toBe(false);
    const still = hosted(day);
    still.link.zoomTo(2 * HOUR, 8 * HOUR);
    expect(still.link.reading).toBe(false);
  });

  it('counts a turn when a chart shows another set, not when one joins or leaves', () => {
    const link = new ChartLink({});
    const chart = () => ({ range: null, step: 0 });
    let ids = ['web'];
    link.join(chart, () => ids);
    const start = link.turn;
    const leave = link.join(chart, () => ['memory']);
    expect(link.turn).toBe(start);
    leave();
    expect(link.turn).toBe(start);
    for (const next of [['web', 'api'], [], ['api'], ['web']]) {
      ids = next;
      expect(link.turn).toBe(start);
    }
    ids = ['billing'];
    expect(link.turn).not.toBe(start);
    const next = link.turn;
    expect(link.turn).toBe(next);
  });

  it('counts a turn when the source changes, with the same series or none', () => {
    for (const charts of [0, 1]) {
      const host = { source: 'storefront', points: [1], zoomed: true };
      const link = new ChartLink({ source: () => host.source });
      if (charts)
        link.join(
          () => ({ range: null, step: 0 }),
          () => ['cpu']
        );
      const hold = new Hold(
        () => host.zoomed,
        () => host.points,
        {
          key: () => link.turn,
          data: (points) => points,
          extend: (kept) => kept,
          gather: (seen, now) => [...seen, ...now]
        }
      );
      expect(hold.current).toEqual([1]);
      host.points = [2];
      expect(hold.current).toEqual([1]);
      Object.assign(host, { source: 'billing', points: [30] });
      expect(hold.current).toEqual([30]);
      Object.assign(host, { points: [40], zoomed: false });
      expect(hold.current).toEqual([30, 40]);
    }
  });

  it('knows the time its charts cover together', () => {
    const link = new ChartLink({});
    expect(link.extent).toBeNull();
    const leave = link.join(() => ({ range: { from: 0, to: 5 * MINUTE }, step: MINUTE }));
    link.join(() => ({ range: null, step: 0 }));
    link.join(() => ({ range: { from: 2 * MINUTE, to: 9 * MINUTE }, step: MINUTE }));
    expect(link.extent).toEqual({ from: 0, to: 9 * MINUTE });
    leave();
    expect(link.extent).toEqual({ from: 2 * MINUTE, to: 9 * MINUTE });
  });

  it('ends the zoom when a shorter live window is picked', () => {
    const { link, pick } = hosted(day, { live: true });
    link.zoomTo(2 * HOUR, 8 * HOUR);
    pick({ from: 23 * HOUR + 5000, to: 24 * HOUR + 5000 });
    expect(link.zoom).toBeNull();
  });

  it('goes back through a host that writes every zoom into its range', () => {
    const { host, link, settle } = hosted(day, { writes: true });
    link.zoomTo(2 * HOUR, 8 * HOUR);
    settle();
    link.zoomTo(3 * HOUR, 4 * HOUR);
    settle();
    expect(host.told).toBe(2);
    expect(link.past.length).toBe(2);
    link.back();
    settle();
    expect(host.range).toEqual({ from: 2 * HOUR, to: 8 * HOUR });
    link.back();
    settle();
    expect(host.range).toEqual(day);
    link.zoomTo(3 * HOUR, 4 * HOUR);
    settle();
    link.reset();
    settle();
    expect(host.range).toEqual(day);
    expect(host.told).toBe(6);
    expect(link.zoom).toBeNull();
  });

  it('offers its own way back only without a bar', () => {
    const { link } = hosted(day);
    expect(link.resets).toBe(false);
    link.zoomTo(2 * HOUR, 8 * HOUR);
    expect(link.resets).toBe(true);
    const remove = link.addBar();
    expect(link.resets).toBe(false);
    remove();
    expect(link.resets).toBe(true);
  });
});
