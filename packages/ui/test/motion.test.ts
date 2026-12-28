import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { pace, springTiming, type MotionLevel } from '../src/motion';
import { inset, localBox, onScreen, unscale } from '../src/motion/geometry';
import { dims, plateMove, plateTransform } from '../src/motion/group';
import { GROW_SPRING, growOrigin, growSpring } from '../src/motion/grow.svelte';
import { liftScale, tiltPose, tiltTransform } from '../src/motion/lift';
import {
  flipOffset,
  presenceCss,
  presencePose,
  reflowPlan,
  staggerDelay,
  staggerFrames
} from '../src/motion/list';
import { resizeFrames } from '../src/motion/resize';
import { sharedStart } from '../src/motion/shared';
import { atRest, stepSpring } from '../src/motion/spring';
import {
  ARRIVE,
  CURVES,
  GROW,
  LIFT,
  NEIGHBOR,
  SPRINGS,
  STAGGER,
  exitSpec,
  physics,
  sampleSpring,
  type SpringSpec
} from '../src/tokens/springs';
import { mediaRules, parseRules, readToken, scopeVars } from './css';

const CALM: MotionLevel[] = ['reduced', 'off'];
const SCREEN = { width: 1440, height: 900 };
const MOVES = /scale|translate|rotate|transform|perspective/;

function seen(spec: SpringSpec) {
  const { points } = sampleSpring(spec, 1, 1);
  let at = points.length - 1;
  while (at > 0 && Math.abs(points[at - 1] - 1) <= 0.05) at--;
  return at;
}

function overshoot(spec: SpringSpec) {
  return Math.max(...sampleSpring(spec, 1, 1).points) - 1;
}

function run(from: number, velocity: number, target: number, spec: SpringSpec, ms: number) {
  let state = { value: from, velocity };
  const spring = physics(spec, 1);
  for (let t = 0; t < ms; t += 1000 / 60) state = stepSpring(state, target, spring, 1 / 60);
  return state;
}

describe('springs', () => {
  it('match the table in DESIGN.md', () => {
    const table: [keyof typeof CURVES, number, number, number, number][] = [
      ['press', 0.12, 1, 91, 0],
      ['settle', 0.17, 1, 128, 0],
      ['track', 0.18, 1, 136, 0],
      ['snap', 0.22, 0.88, 136, 0.003],
      ['pop', 0.24, 0.78, 125, 0.02],
      ['glide', 0.28, 0.92, 185, 0.001],
      ['lift', 0.3, 0.86, 179, 0.005],
      ['morph', 0.3, 1, 227, 0],
      ['bounce', 0.3, 0.8, 162, 0.015],
      ['sheet', 0.36, 0.9, 230, 0.001],
      ['bouncy', 0.32, 0.6, 266, 0.095],
      ['cinematic', 0.7, 0.86, 417, 0.005]
    ];
    expect(Object.keys(CURVES).sort()).toEqual(table.map(([name]) => name).sort());
    for (const [name, response, damping, visible, over] of table) {
      expect(CURVES[name], name).toEqual({ response, damping });
      expect(Math.abs(seen(CURVES[name]) - visible), `${name} seen`).toBeLessThanOrEqual(3);
      expect(Math.abs(overshoot(CURVES[name]) - over), `${name} overshoot`).toBeLessThan(0.002);
    }
  });

  it('give every spring an exit that is faster and has no bounce', () => {
    const css = scopeVars(parseRules(readToken('springs.css')), ':root');
    for (const [name, spec] of Object.entries(SPRINGS)) {
      const exit = exitSpec(spec);
      expect(exit.response, name).toBeCloseTo(spec.response * 0.65, 5);
      expect(exit.damping, name).toBeGreaterThanOrEqual(1);
      expect(overshoot(exit), name).toBeLessThan(0.001);
      for (const suffix of ['', '-duration', '-exit', '-exit-duration'])
        expect(css[`--spring-${name}${suffix}`], `--spring-${name}${suffix}`).toBeTruthy();
    }
    expect(exitSpec(SPRINGS.snap).response).toBeCloseTo(0.143, 3);
    expect(exitSpec(SPRINGS.sheet).response).toBeCloseTo(0.234, 3);
  });

  it('pace a long move a little slower, never more than 1.25', () => {
    expect(pace()).toBe(1);
    expect(pace(120)).toBe(1);
    expect(pace(240)).toBe(1);
    expect(pace(480)).toBeCloseTo(1.125, 5);
    expect(pace(720)).toBe(1.25);
    expect(pace(4000)).toBe(1.25);
    expect(SPRINGS.glide.response * pace(4000)).toBeCloseTo(0.35, 5);
  });

  it('time a spring for each tier', () => {
    const full = springTiming('glide', { level: 'full' });
    expect(full.easing).toMatch(/^linear\(/);
    expect(full.duration).toBeGreaterThan(185);
    expect(springTiming('glide', { level: 'full', exit: true }).duration).toBeLessThan(
      full.duration
    );
    expect(springTiming('glide', { level: 'full', distance: 720 }).duration).toBeGreaterThan(
      full.duration
    );
    expect(springTiming('glide', { level: 'reduced' }).duration).toBe(150);
    expect(springTiming('glide', { level: 'off' })).toEqual({ duration: 0 });
  });
});

describe('spring maths', () => {
  it('reaches the target and rests there', () => {
    for (const [name, spec] of Object.entries(CURVES)) {
      const end = run(0, 0, 100, spec, 1500);
      expect(end.value, name).toBeCloseTo(100, 1);
      expect(atRest(end, 100), name).toBe(true);
    }
  });

  it('follows the sampled curve the CSS is generated from', () => {
    const { points } = sampleSpring(SPRINGS.lift, 1000 / 60, 1);
    let state = { value: 0, velocity: 0 };
    const spring = physics(SPRINGS.lift, 1);
    for (let frame = 1; frame < 20; frame++) {
      state = stepSpring(state, 1, spring, 1 / 60);
      expect(Math.abs(state.value - points[frame])).toBeLessThan(0.02);
    }
  });

  it('does not depend on the frame rate', () => {
    const spring = physics(SPRINGS.glide, 1);
    let fast = { value: 0, velocity: 0 };
    let slow = { value: 0, velocity: 0 };
    for (let i = 0; i < 24; i++) fast = stepSpring(fast, 1, spring, 1 / 120);
    for (let i = 0; i < 6; i++) slow = stepSpring(slow, 1, spring, 1 / 30);
    expect(fast.value).toBeCloseTo(slow.value, 2);
  });

  it('retargets from where it is and keeps its speed', () => {
    const spring = physics(SPRINGS.glide, 1);
    const mid = run(0, 0, 100, SPRINGS.glide, 60);
    expect(mid.value).toBeGreaterThan(5);
    expect(mid.value).toBeLessThan(95);
    expect(mid.velocity).toBeGreaterThan(0);
    const next = stepSpring(mid, 0, spring, 1 / 240);
    expect(Math.abs(next.value - mid.value)).toBeLessThan(3);
    expect(next.velocity).toBeGreaterThan(0);
    expect(next.velocity).toBeLessThan(mid.velocity);
    expect(run(mid.value, mid.velocity, 0, SPRINGS.glide, 1500).value).toBeCloseTo(0, 1);
  });

  it('is not at rest while it still moves through the target', () => {
    expect(atRest({ value: 100, velocity: 40 }, 100)).toBe(false);
    expect(atRest({ value: 100.001, velocity: 0.01 }, 100)).toBe(true);
  });
});

describe('lift', () => {
  it('uses the scale, rise and press of each kind', () => {
    expect(LIFT.card).toMatchObject({ scale: 1.02, rise: 2, press: 0.99 });
    expect(LIFT.tile).toMatchObject({ scale: 1.02, rise: 2, press: 0.99 });
    expect(LIFT.control).toMatchObject({ scale: 1, rise: 1, press: 0.96 });
    expect(LIFT.row).toMatchObject({ scale: 1, rise: 1, press: 0.98 });
  });

  it('never grows more than 4px on a side', () => {
    expect(liftScale('card', 240, 160)).toBe(1.02);
    expect(liftScale('card', 400, 200)).toBe(1.02);
    expect(liftScale('card', 800, 300)).toBe(1.01);
    expect(liftScale('tile', 200, 1600)).toBe(1.005);
    expect(liftScale('control', 800, 40)).toBe(1);
    expect(liftScale('card', 0, 0)).toBe(1.02);
    for (const side of [120, 400, 640, 1280]) {
      expect((liftScale('card', side, 80) - 1) * side).toBeLessThanOrEqual(8 + 1e-9);
    }
  });

  it('tilts at most 2 degrees and shifts the picture at most 4px', () => {
    expect(tiltPose(1, -1, 'full')).toEqual({ rotateX: 2, rotateY: 2, shiftX: -4, shiftY: 4 });
    expect(tiltPose(9, 9, 'full')).toEqual(tiltPose(1, 1, 'full'));
    expect(tiltTransform(tiltPose(0.5, 0, 'full'))).toBe(
      'perspective(1000px) rotateX(0.000deg) rotateY(1.000deg)'
    );
  });
});

describe('group', () => {
  it('dims groups of 2 to 12 only', () => {
    expect([1, 2, 12, 13].map(dims)).toEqual([false, true, true, false]);
    expect(NEIGHBOR).toMatchObject({ dim: 0.92, dimMedia: 0.85, scale: 0.99, grace: 80 });
  });

  it('glides the plate from where it is, and places it when it was hidden', () => {
    const a = { left: 0, top: 0, width: 200, height: 36 };
    const b = { left: 0, top: 40, width: 180, height: 36 };
    expect(plateMove(null, b, 'full')).toEqual({ glide: false, from: b, to: b });
    expect(plateMove(a, b, 'full')).toEqual({ glide: true, from: a, to: b });
    expect(plateTransform(a, b)).toBe('translate(0.00px, 0.00px) scale(1.1111, 1.0000)');
    expect(plateTransform(b, b)).toBe('translate(0.00px, 40.00px) scale(1.0000, 1.0000)');
  });
});

describe('grow', () => {
  const panel = { left: 400, top: 300, width: 320, height: 200 };

  it('starts a popover and a dialog at the centre of the trigger', () => {
    const trigger = { left: 100, top: 100, width: 80, height: 32 };
    for (const kind of ['popover', 'dialog', 'sheet'] as const)
      expect(growOrigin(panel, trigger, kind, SCREEN)).toEqual({ x: -260, y: -184 });
  });

  it('starts a menu and a tooltip at the nearest edge or corner', () => {
    const above = { left: 420, top: 260, width: 80, height: 32 };
    expect(growOrigin(panel, above, 'menu', SCREEN)).toEqual({ x: 60, y: 0 });
    const corner = { left: 300, top: 260, width: 80, height: 32 };
    expect(growOrigin(panel, corner, 'tooltip', SCREEN)).toEqual({ x: 0, y: 0 });
    const right = { left: 730, top: 380, width: 40, height: 40 };
    expect(growOrigin(panel, right, 'menu', SCREEN)).toEqual({ x: 320, y: 100 });
  });

  it('falls back to its own centre without a trigger on screen', () => {
    const own = { x: 160, y: 100 };
    expect(growOrigin(panel, null, 'dialog', SCREEN)).toEqual(own);
    expect(growOrigin(panel, undefined, 'menu', SCREEN)).toEqual(own);
    expect(growOrigin(panel, { left: 0, top: 0, width: 0, height: 0 }, 'popover', SCREEN)).toEqual(
      own
    );
    expect(
      growOrigin(panel, { left: 100, top: -400, width: 80, height: 32 }, 'popover', SCREEN)
    ).toEqual(own);
    expect(
      growOrigin(panel, { left: 2000, top: 100, width: 80, height: 32 }, 'dialog', SCREEN)
    ).toEqual(own);
  });

  it('keeps the trigger still: the first frame is the panel scaled about it', () => {
    const trigger = { left: 100, top: 100, width: 80, height: 32 };
    const origin = growOrigin(panel, trigger, 'popover', SCREEN);
    const first = {
      left: panel.left + origin.x * (1 - GROW.start),
      top: panel.top + origin.y * (1 - GROW.start),
      width: panel.width * GROW.start,
      height: panel.height * GROW.start
    };
    const back = unscale(first, GROW.start, origin);
    expect(back.left).toBeCloseTo(panel.left, 6);
    expect(back.top).toBeCloseTo(panel.top, 6);
    expect(back.width).toBeCloseTo(panel.width, 6);
    expect(back.height).toBeCloseTo(panel.height, 6);
    expect(first.left - 140).toBeCloseTo((panel.left - 140) * GROW.start, 6);
  });

  it('opens overlays on snap and dialogs and sheets on sheet', () => {
    expect(GROW_SPRING).toEqual({
      menu: 'snap',
      popover: 'snap',
      tooltip: 'snap',
      dialog: 'sheet',
      sheet: 'sheet'
    });
    expect(GROW.start).toBe(0.9);
  });
});

describe('lists', () => {
  it('caps the stagger at 5 steps of 30ms', () => {
    expect([0, 1, 2, 5, 6, 7, 40].map(staggerDelay)).toEqual([0, 30, 60, 150, 150, 150, 150]);
    expect(staggerDelay(-3)).toBe(0);
    expect(STAGGER).toEqual({ step: 30, cap: 5, rise: 4 });
    expect(staggerFrames(3, 'full')).toEqual({
      delay: 90,
      opacity: [0, 1],
      translate: ['0px 4px', '0px 0px']
    });
  });

  it('arrives from 0.96 and never from nothing', () => {
    expect(presencePose(0, 'full')).toEqual({ opacity: 0, scale: ARRIVE.start });
    expect(presencePose(1, 'full')).toEqual({ opacity: 1, scale: 1 });
    expect(presencePose(1.02, 'full').opacity).toBe(1);
    expect(presenceCss(0.5, 'full')).toBe('opacity: 0.5000; scale: 0.9800');
  });

  it('turns a row around from the opacity and scale it has', () => {
    const half = { opacity: 0.4, scale: 0.976 };
    expect(presencePose(0, 'full', half)).toEqual(half);
    expect(presencePose(1, 'full', half)).toEqual({ opacity: 1, scale: 1 });
    expect(presencePose(1, 'full', undefined, half)).toEqual(half);
    expect(presencePose(0, 'full', undefined, half)).toEqual({ opacity: 0, scale: ARRIVE.start });
    expect(presenceCss(1, 'reduced', undefined, half)).toBe('opacity: 0.4000');
  });

  it("measures a row in its group's own pixels while the group is scaled", () => {
    const outer = { left: 100, top: 50, width: 180, height: 90 };
    const inner = { left: 109, top: 68, width: 162, height: 36 };
    expect(localBox(outer, inner, { width: 200, height: 100 }, { x: 1, y: 1 })).toEqual({
      left: 9,
      top: 19,
      width: 180,
      height: 40
    });
    const still = { left: 100, top: 50, width: 200, height: 100 };
    expect(localBox(still, inner, { width: 200, height: 100 }, { x: 0, y: 0 })).toEqual({
      left: 9,
      top: 18,
      width: 162,
      height: 36
    });
  });

  it('finds where a page shows from under a bar that covers its edge', () => {
    const under = (y: number) => y >= 56;
    expect(inset(1, 400, under)).toBe(56);
    expect(inset(60, 400, under)).toBe(60);
    expect(inset(799, 400, (y: number) => y <= 740)).toBe(740);
    expect(inset(1, 400, () => false)).toBe(400);
  });

  it('opens an edge panel on sheet whatever its kind', () => {
    expect(growSpring('popover')).toBe('snap');
    expect(growSpring('menu')).toBe('snap');
    expect(growSpring('popover', 'bottom')).toBe('sheet');
    expect(growSpring('sheet')).toBe('sheet');
    const css = readFileSync(
      join(import.meta.dirname, '..', 'src', 'motion', 'interaction.css'),
      'utf8'
    );
    const rule = (selector: string) => css.slice(css.indexOf(selector)).split('}')[0];
    expect(rule(':where([data-grow][data-grow-edge]) {')).toContain('--spring-sheet-exit)');
    expect(css).toMatch(
      /\[data-grow\]\[data-grow-edge\]\[data-open\]\s*\)\s*\{[^}]*--spring-sheet\)/
    );
  });

  it('moves a sibling from where it is drawn, not from where it was laid out', () => {
    const was = { x: 0, y: 120 };
    const now = { x: 0, y: 80 };
    expect(flipOffset(was, now, { x: 0, y: 0 }, 'full')).toEqual({ x: 0, y: 40 });
    expect(flipOffset(was, now, { x: 0, y: 12 }, 'full')).toEqual({ x: 0, y: 52 });
    expect(flipOffset(now, now, { x: 0, y: 0 }, 'full')).toBeNull();
  });

  it('closes a gap on settle 50ms after the row leaves, and opens one on glide', () => {
    expect(reflowPlan({ added: false, removed: false, leaving: true })).toEqual({
      spring: 'settle',
      delay: 50
    });
    expect(reflowPlan({ added: false, removed: true, leaving: false })).toEqual({
      spring: 'settle',
      delay: 0
    });
    expect(reflowPlan({ added: true, removed: false, leaving: false })).toEqual({
      spring: 'glide',
      delay: 0
    });
    expect(reflowPlan({ added: true, removed: true, leaving: true })).toEqual({
      spring: 'glide',
      delay: 0
    });
  });
});

describe('resize', () => {
  it('animates only the side that changed, on the axis asked for', () => {
    const from = { width: 320, height: 120 };
    const to = { width: 320, height: 200 };
    expect(resizeFrames(from, to, 'height', 'full')).toEqual({
      keyframes: [{ height: '120px' }, { height: '200px' }],
      distance: 80
    });
    expect(resizeFrames(from, to, 'width', 'full')).toBeNull();
    expect(resizeFrames(from, { width: 400, height: 200 }, 'both', 'full')?.keyframes).toEqual([
      { width: '320px', height: '120px' },
      { width: '400px', height: '200px' }
    ]);
    expect(resizeFrames(from, from, 'both', 'full')).toBeNull();
  });
});

describe('shared', () => {
  const card = { left: 40, top: 200, width: 32, height: 32 };
  const page = { left: 320, top: 96, width: 64, height: 64 };

  it('starts the part where it was, at the size it was', () => {
    expect(sharedStart(card, page, SCREEN, 'full')).toEqual({ x: -280, y: 104, sx: 0.5, sy: 0.5 });
    expect(sharedStart(page, card, SCREEN, 'full')).toEqual({ x: 280, y: -104, sx: 2, sy: 2 });
  });

  it('only fades when one end is missing, off screen or already in place', () => {
    expect(sharedStart(null, page, SCREEN, 'full')).toBeNull();
    expect(sharedStart({ ...card, top: 1400 }, page, SCREEN, 'full')).toBeNull();
    expect(sharedStart(card, { ...page, left: -400 }, SCREEN, 'full')).toBeNull();
    expect(sharedStart(page, page, SCREEN, 'full')).toBeNull();
    expect(onScreen({ left: 1439, top: 0, width: 10, height: 10 }, SCREEN)).toBe(true);
    expect(onScreen({ left: 1440, top: 0, width: 10, height: 10 }, SCREEN)).toBe(false);
  });
});

describe('reduced motion', () => {
  it.each(CALM)('%s: no piece emits a transform', (level) => {
    expect(tiltPose(1, 1, level)).toEqual({ rotateX: 0, rotateY: 0, shiftX: 0, shiftY: 0 });
    expect(tiltTransform(tiltPose(1, 1, level))).toBe('');
    expect(presencePose(0, level).scale).toBe(1);
    expect(presenceCss(0.4, level)).toBe('opacity: 0.4000');
    expect(presenceCss(0.4, level)).not.toMatch(MOVES);
    expect(flipOffset({ x: 0, y: 120 }, { x: 0, y: 80 }, { x: 0, y: 0 }, level)).toBeNull();
    expect(
      plateMove(
        { left: 0, top: 0, width: 10, height: 10 },
        { left: 0, top: 40, width: 10, height: 10 },
        level
      ).glide
    ).toBe(false);
    expect(
      resizeFrames({ width: 10, height: 10 }, { width: 10, height: 90 }, 'both', level)
    ).toBeNull();
    expect(
      sharedStart(
        { left: 40, top: 200, width: 32, height: 32 },
        { left: 320, top: 96, width: 64, height: 64 },
        SCREEN,
        level
      )
    ).toBeNull();
    expect(staggerFrames(4, level)?.translate ?? null).toBeNull();
    expect(staggerFrames(4, level)?.delay ?? 0).toBe(0);
    expect(springTiming('lift', { level }).easing ?? '').not.toMatch(/linear\(/);
  });

  it('turns movement off in every tier of the tokens', () => {
    const css = readToken('springs.css');
    const rules = parseRules(css.split('@media')[0]);
    expect(scopeVars(rules, ':root')['--motion-move']).toBe('1');
    const tiers = {
      'html.motion-reduce': scopeVars(rules, 'html.motion-reduce'),
      'html.motion-off': scopeVars(rules, 'html.motion-off'),
      'prefers-reduced-motion': scopeVars(
        mediaRules(css, 'prefers-reduced-motion: reduce'),
        ':root:where(:not(.motion-full))'
      )
    };
    for (const [tier, vars] of Object.entries(tiers)) {
      expect(vars['--motion-move'], tier).toBe('0');
      expect(vars['--stagger-step'], tier).toBe('0ms');
    }
  });

  it('multiplies every move in interaction.css by that switch', () => {
    const css = readFileSync(
      join(import.meta.dirname, '..', 'src', 'motion', 'interaction.css'),
      'utf8'
    );
    const moves = [...css.matchAll(/^\s*(transform|scale|translate|rotate):\s*([^;]+);/gm)].map(
      ([, property, value]) => ({ property, value: value.replace(/\s+/g, ' ') })
    );
    expect(moves.length).toBeGreaterThan(15);
    const still = new Set(['1', '0 0', 'none']);
    expect(
      moves.filter(({ value }) => !still.has(value) && !value.includes('var(--motion-move)'))
    ).toEqual([]);
    expect(css).not.toMatch(/@keyframes|transition:\s*all|animation-name/);
  });

  it('keeps interaction tokens in step with the generated CSS', () => {
    const vars = scopeVars(parseRules(readToken('springs.css').split('@media')[0]), ':root');
    for (const [kind, spec] of Object.entries(LIFT)) {
      expect(vars[`--lift-scale-${kind}`]).toBe(String(spec.scale));
      expect(vars[`--lift-rise-${kind}`]).toBe(`${spec.rise}px`);
      expect(vars[`--lift-shadow-${kind}`]).toBe(spec.shadow);
      expect(vars[`--press-scale-${kind}`]).toBe(String(spec.press));
    }
    expect(vars['--neighbor-dim']).toBe('0.92');
    expect(vars['--neighbor-scale']).toBe('0.99');
    expect(vars['--neighbor-shift']).toBe('4px');
    expect(vars['--neighbor-grace']).toBe('80ms');
    expect(vars['--stagger-step']).toBe('calc(30ms * var(--tempo))');
    expect(vars['--stagger-cap']).toBe('5');
    expect(vars['--grow-start']).toBe('0.9');
  });
});
