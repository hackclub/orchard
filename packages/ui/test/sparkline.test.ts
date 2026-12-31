import { describe, expect, it } from 'vitest';
import { knobOf, padOf, shapeOf } from '../src/components/data/sparkline';

describe('the shape of a sparkline', () => {
  it('draws a plain one the same at every height', () => {
    for (const height of [12, 14, 24, 28, 64]) {
      const { stroke, pad, area } = shapeOf(height, true);
      expect({ stroke, area }).toEqual({ stroke: 2, area: true });
      expect(pad / height).toBeCloseTo(0.075);
    }
  });

  it('draws a finer one with marks when there is less room', () => {
    const strokes = [12, 16, 24, 40].map((height) => shapeOf(height).stroke);
    expect(strokes).toEqual([1, 1.5, 1.75, 2]);
  });

  it('keeps most of its height for the line, with room for the knob', () => {
    for (const height of [12, 14, 24, 28]) {
      const { size, ring } = knobOf(height);
      const room = size / 2 + ring;
      const pad = (padOf(height, room) / 100) * height;
      expect(pad).toBeCloseTo(room);
      expect(height - pad * 2).toBeGreaterThan(height * 0.6);
    }
    expect(padOf(4, 6)).toBe(25);
  });
});
