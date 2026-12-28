import { describe, expect, it } from 'vitest';
import type { TransitionConfig } from 'svelte/transition';
import { morphLook, morphTime } from '../src/motion/morph.svelte';
import { renewed } from '../src/motion/renewed';
import { childCause, resizeFrames, resizePlan } from '../src/motion/resize';
import { MORPH_BLUR, REDUCED, SPRINGS, sampleSpring, tempo } from '../src/tokens/springs';

const calm = { added: false, removed: false, leaving: false };

describe('morph', () => {
  it('fades and sharpens between nothing and the new content', () => {
    expect(morphLook(0, 'full')).toEqual({ opacity: 0, blur: MORPH_BLUR });
    expect(morphLook(1, 'full')).toEqual({ opacity: 1, blur: 0 });
    expect(morphLook(1.2, 'full').opacity).toBe(1);
  });

  it('only fades with reduced motion, or when asked not to blur', () => {
    expect(morphLook(0, 'reduced').blur).toBe(0);
    expect(morphLook(0, 'full', false).blur).toBe(0);
  });

  it('takes 200 ms in full and no time when motion is off', () => {
    expect(morphTime('full')).toBe(200 * tempo());
    expect(morphTime('reduced')).toBe(REDUCED.spring);
    expect(morphTime('off')).toBe(0);
  });

  it('never goes past its end, unlike bounce', () => {
    expect(Math.max(...sampleSpring(SPRINGS.morph, 1000 / 60, 1).points)).toBeLessThanOrEqual(1);
    expect(Math.max(...sampleSpring(SPRINGS.bounce, 1000 / 60, 1).points)).toBeGreaterThan(1.005);
  });
});

describe('resize', () => {
  it('settles on morph when content is swapped or just has another size', () => {
    expect(resizePlan(calm).spring).toBe('morph');
    expect(resizePlan({ ...calm, added: true, leaving: true }).spring).toBe('morph');
    expect(resizePlan({ ...calm, added: true }, 'content').spring).toBe('morph');
  });

  it('does not count the fading copy of old content as a layout change', () => {
    const ghost = { dataset: { morphOld: '' } };
    const row = { dataset: {} };
    const none = { added: false, removed: false };
    expect(childCause({ addedNodes: [ghost], removedNodes: [] })).toEqual(none);
    expect(childCause({ addedNodes: [], removedNodes: [ghost] })).toEqual(none);
    expect(childCause({ addedNodes: [ghost, row], removedNodes: [{}] })).toEqual({
      added: true,
      removed: true
    });
  });

  it('moves on a layout spring when something is added or removed', () => {
    expect(resizePlan({ ...calm, added: true }).spring).not.toBe('morph');
    expect(resizePlan(calm, 'layout').spring).not.toBe('morph');
  });

  it('holds still for less than half a pixel and with reduced motion', () => {
    const from = { width: 100, height: 40 };
    expect(resizeFrames(from, { width: 100, height: 40.4 }, 'both', 'full')).toBeNull();
    expect(resizeFrames(from, { width: 100, height: 80 }, 'height', 'reduced')).toBeNull();
    expect(resizeFrames(from, { width: 100, height: 80 }, 'height', 'full')?.distance).toBe(40);
  });
});

describe('renewed', () => {
  it('plans again each time the same element turns around', () => {
    let runs = 0;
    const config: TransitionConfig = renewed(() => ({ duration: ++runs * 100 }));
    const play = () => [config.delay, config.duration];
    expect(play()).toEqual([0, 100]);
    expect(play()).toEqual([0, 200]);
    expect(play()).toEqual([0, 300]);
  });
});
