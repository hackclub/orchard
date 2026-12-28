import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  channelsOf,
  flatten,
  formatColor,
  normalizeHex,
  parseColor,
  withChannel
} from '../src/components/settings/color-space';
import {
  addDays,
  addMonths,
  between,
  dayKey,
  monthGrid,
  readDay,
  readTime,
  weekdayOf,
  within
} from '../src/components/forms/internal/calendar';

const FORMATS = ['rgb', 'hsl', 'oklch'] as const;

describe('ColorPicker values', () => {
  it.each([
    ['#4F6BED', '#4f6bed'],
    [' 4f6bed ', '#4f6bed'],
    ['#abc', '#aabbcc'],
    ['#4f6bed80', null],
    ['#12', null],
    ['red', null],
    ['', null]
  ])('reads %s as %s', (raw, hex) => expect(normalizeHex(raw)).toBe(hex));

  it('keeps opacity only when asked, and drops it at 100%', () => {
    expect(normalizeHex('#4f6bed80', true)).toBe('#4f6bed80');
    expect(normalizeHex('#abc8', true)).toBe('#aabbcc88');
    expect(normalizeHex('#4f6bedff', true)).toBe('#4f6bed');
    expect(formatColor(parseColor('#4f6bed80'), true)).toBe('#4f6bed80');
    expect(formatColor(parseColor('#4f6bed80'))).toBe('#4f6bed');
  });

  it('gives back the color it was given', () => {
    for (let n = 0; n < 0xffffff; n += 65793 / 3 + 4099) {
      const hex = `#${Math.floor(n).toString(16).padStart(6, '0')}`;
      const color = parseColor(hex);
      expect(formatColor(color)).toBe(hex);
      for (const format of FORMATS) {
        const [first] = channelsOf(color, format);
        const same = formatColor(withChannel(color, format, first.id, first.value).color);
        for (const at of [1, 3, 5])
          expect(
            Math.abs(parseInt(same.slice(at, at + 2), 16) - parseInt(hex.slice(at, at + 2), 16)),
            `${hex} ${format}`
          ).toBeLessThanOrEqual(1);
      }
    }
  });

  it('shows the numbers people know', () => {
    const shown = (hex: string, format: (typeof FORMATS)[number]) =>
      channelsOf(parseColor(hex), format).map((one) => Number(one.value.toFixed(one.digits)));
    expect(shown('#4f6bed', 'rgb')).toEqual([79, 107, 237]);
    expect(shown('#33d6a6', 'hsl')).toEqual([162, 67, 52]);
    expect(shown('#ff0000', 'oklch')).toEqual([63, 0.258, 29]);
    expect(shown('#808080', 'oklch').slice(1)).toEqual([0, 0]);
  });

  it('remembers the hue through black, white and grey', () => {
    const blue = parseColor('#4f6bed');
    for (const hex of ['#000000', '#ffffff', '#808080'])
      expect(parseColor(hex, blue).h).toBeCloseTo(blue.h);
    expect(parseColor('#000000', blue).s).toBeCloseTo(blue.s);
  });

  it('keeps a typed number inside its range', () => {
    const color = parseColor('#4f6bed');
    expect(formatColor(withChannel(color, 'rgb', 'r', 900).color)).toBe('#ff6bed');
    expect(formatColor(withChannel(color, 'hsl', 'l', -5).color)).toBe('#000000');
    expect(formatColor(withChannel(color, 'oklch', 'c', 9).color)).toMatch(/^#[0-9a-f]{6}$/);
  });
});

describe('ColorPicker fields', () => {
  const type = (hex: string, format: (typeof FORMATS)[number], ...edits: [string, number][]) => {
    let state: { color: ReturnType<typeof parseColor>; held?: Parameters<typeof channelsOf>[2] } = {
      color: parseColor(hex)
    };
    for (const [id, value] of edits)
      state = withChannel(state.color, format, id, value, state.held);
    const values = channelsOf(state.color, format, state.held).map((one) => one.value);
    return { ...state, hex: formatColor(state.color), values };
  };

  it('keeps an OKLCH hue typed on grey, and uses it once there is chroma', () => {
    const hue = type('#808080', 'oklch', ['h', 200]);
    expect(hue.hex).toBe('#808080');
    expect(hue.values[2]).toBe(200);
    const tinted = type('#808080', 'oklch', ['h', 200], ['c', 0.08]);
    expect(tinted.values.slice(1)).toEqual([0.08, 200]);
    expect(channelsOf(parseColor(tinted.hex), 'oklch')[2].value).toBeCloseTo(200, -1);
  });

  it('keeps an HSL saturation typed on black, and uses it once there is light', () => {
    const black = type('#000000', 'hsl', ['s', 80]);
    expect(black.hex).toBe('#000000');
    expect(black.values).toEqual([0, 80, 0]);
    const lit = type('#000000', 'hsl', ['s', 80], ['l', 50]);
    expect(lit.values).toEqual([0, 80, 50]);
    expect(lit.hex).toBe('#e61a1a');
  });

  it('forgets typed numbers in another format', () => {
    const { color, held } = type('#808080', 'oklch', ['h', 200]);
    expect(channelsOf(color, 'hsl', held)[0].value).toBe(0);
  });

  it('lays a see-through color over what is behind it', () => {
    expect(flatten(parseColor('#00000080'), '#ffffff')).toBe('#7f7f7f');
    expect(flatten(parseColor('#4f6bed'), '#ffffff')).toBe('#4f6bed');
    expect(flatten(parseColor('#4f6bed00'), '#123456')).toBe('#123456');
  });
});

describe('recent colors', () => {
  const store = new Map<string, string>();
  beforeEach(() => {
    vi.resetModules();
    store.clear();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => {
        store.set(key, value);
      }
    });
  });
  afterEach(() => vi.unstubAllGlobals());
  const load = () => import('../src/components/settings/recent-colors.svelte');

  it('puts the newest first, once, and keeps seven', async () => {
    const { rememberColor, recentColors, RECENT_COLORS } = await load();
    for (let n = 1; n < 10; n++) rememberColor('k', `#00000${n}`);
    rememberColor('k', '#000005');
    expect(recentColors('k')).toHaveLength(RECENT_COLORS);
    expect(recentColors('k').slice(0, 2)).toEqual(['#000005', '#000009']);
    expect(new Set(recentColors('k')).size).toBe(RECENT_COLORS);
    expect(JSON.parse(store.get('k')!)).toEqual([...recentColors('k')]);
  });

  it.each(['{', '{"a":1}', '[1,null,"red"]'])('starts empty from %s', async (saved) => {
    store.set('k', saved);
    const { loadRecent, recentColors } = await load();
    loadRecent('k');
    expect(recentColors('k')).toEqual([]);
  });
});

describe('calendar', () => {
  const day = (key: string) => readDay(key)!;

  it('moves by day and month across years and short months', () => {
    expect(dayKey(addDays(day('2026-12-31'), 1))).toBe('2027-01-01');
    expect(dayKey(addDays(day('2024-02-28'), 1))).toBe('2024-02-29');
    expect(dayKey(addMonths(day('2026-01-31'), 1))).toBe('2026-02-28');
    expect(dayKey(addMonths(day('2026-01-15'), -1))).toBe('2025-12-15');
    expect(dayKey(addDays(day('0099-12-31'), 1))).toBe('0100-01-01');
  });

  it.each([1, 7])('starts every week on day %i and holds the whole month', (firstDay) => {
    for (const key of ['2026-02-01', '2026-08-09', '2028-02-29']) {
      const weeks = monthGrid(day(key), firstDay);
      expect(weeks.map((week) => weekdayOf(week[0]))).toEqual(Array(6).fill(firstDay % 7));
      expect(weeks.flat().filter((one) => one.m === day(key).m).length).toBeGreaterThanOrEqual(28);
      expect(weeks.flat().map(dayKey)).toContain(key);
    }
  });

  it('reads values and keeps them inside the limits', () => {
    expect(readDay('')).toBeNull();
    expect(readTime('2026-12-24T09:30')).toBe('09:30');
    expect(readTime('2026-12-24')).toBeNull();
    expect(between(day('2026-12-24'), day('2026-12-24'), day('2026-12-24'))).toBe(true);
    expect(between(day('2026-12-25'), null, day('2026-12-24'))).toBe(false);
    expect(within('2026-12-24T09:30', '2026-12-24T10:00', '')).toBe('2026-12-24T10:00');
  });
});
