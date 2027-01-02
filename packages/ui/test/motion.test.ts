import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { pace, springTiming, type MotionLevel } from '../src/motion';
import { fitTransform, inset, localBox, onScreen, unscale } from '../src/motion/geometry';
import { dims } from '../src/motion/group';
import { GROW_SPRING, growOrigin, growSpring } from '../src/motion/grow.svelte';
import { liftScale } from '../src/motion/lift';
import {
  flipOffset,
  presenceCss,
  presencePose,
  reflowPlan,
  rippleDelay,
  seamOf,
  staggerDelay,
  staggerFrames
} from '../src/motion/list';
import { flight } from '../src/motion/flight';
import { parseMove, project, rubberBand } from '../src/motion/momentum';
import { swipe, swipeOffset, swipeSide } from '../src/motion/swipe';
import {
  facesLoaded,
  fontLanded,
  followFaces,
  onFaceLanded,
  resizeFrames
} from '../src/motion/resize';
import { carryShared, shared, sharedStart } from '../src/motion/shared';
import { atRest, stepSpring } from '../src/motion/spring';
import {
  ARRIVE,
  CURVES,
  GROW,
  HOVER,
  LIFT,
  NEIGHBOR,
  SPRINGS,
  STAGGER,
  TEMPO,
  exitSpec,
  fromBounce,
  physics,
  sampleSpring,
  setTempo,
  tempo,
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
      ['press', 0.08, 1, 61, 0],
      ['settle', 0.18, 1, 137, 0],
      ['track', 0.16, 1, 122, 0],
      ['snap', 0.2, 0.88, 124, 0.002],
      ['pop', 0.22, 0.82, 123, 0.011],
      ['glide', 0.24, 0.84, 139, 0.008],
      ['lift', 0.22, 0.86, 132, 0.004],
      ['morph', 0.24, 1, 182, 0],
      ['bounce', 0.2, 0.86, 120, 0.005],
      ['sheet', 0.32, 0.92, 212, 0],
      ['bouncy', 0.24, 0.8, 130, 0.015],
      ['cinematic', 0.34, 0.88, 210, 0]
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
      expect(exit.response, name).toBeCloseTo(spec.response * 0.6, 5);
      expect(exit.damping, name).toBeGreaterThanOrEqual(1);
      expect(overshoot(exit), name).toBeLessThan(0.001);
      for (const suffix of ['', '-duration', '-exit', '-exit-duration'])
        expect(css[`--spring-${name}${suffix}`], `--spring-${name}${suffix}`).toBeTruthy();
    }
    expect(exitSpec(SPRINGS.snap).response).toBeCloseTo(0.12, 3);
    expect(exitSpec(SPRINGS.sheet).response).toBeCloseTo(0.192, 3);
  });

  it('pace a long move a little slower, never more than 1.25', () => {
    expect(pace()).toBe(1);
    expect(pace(120)).toBe(1);
    expect(pace(240)).toBe(1);
    expect(pace(480)).toBeCloseTo(1.125, 5);
    expect(pace(720)).toBe(1.25);
    expect(pace(4000)).toBe(1.25);
    expect(SPRINGS.glide.response * pace(4000)).toBeCloseTo(0.3, 5);
  });

  it('time a spring for each tier', () => {
    const full = springTiming('glide', { level: 'full' });
    expect(full.easing).toMatch(/^linear\(/);
    expect(full.duration).toBeGreaterThan(168);
    expect(springTiming('glide', { level: 'full', exit: true }).duration).toBeLessThan(
      full.duration
    );
    expect(springTiming('glide', { level: 'full', distance: 720 }).duration).toBeGreaterThan(
      full.duration
    );
    expect(springTiming('glide', { level: 'reduced' }).duration).toBe(120);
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
      expect(Math.abs(state.value - (points[frame] ?? 1))).toBeLessThan(0.02);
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
    expect(next.value - mid.value).toBeGreaterThan(0);
    expect(next.value - mid.value).toBeLessThan(mid.velocity / 240);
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
  it('uses the scale, shadow and press of each kind', () => {
    expect(LIFT.card).toMatchObject({ scale: 1.015, press: 0.98 });
    expect(LIFT.tile).toMatchObject({ scale: 1.015, press: 0.98 });
    expect(LIFT.control).toMatchObject({ scale: 1, shadow: 'none', press: 0.96 });
    expect(LIFT.text).toMatchObject({ scale: 1, shadow: 'none', press: 0.96 });
    expect(LIFT.row).toMatchObject({ scale: 1, shadow: 'none', press: 0.98 });
  });

  it('never grows more than 4px on a side', () => {
    expect(liftScale('card', 240, 160)).toBe(1.015);
    expect(liftScale('card', 400, 200)).toBe(1.015);
    expect(liftScale('card', 800, 300)).toBe(1.01);
    expect(liftScale('tile', 200, 1600)).toBe(1.005);
    expect(liftScale('control', 800, 40)).toBe(1);
    expect(liftScale('card', 0, 0)).toBe(1.015);
    for (const side of [120, 400, 640, 1280]) {
      expect((liftScale('card', side, 80) - 1) * side).toBeLessThanOrEqual(8 + 1e-9);
    }
  });

  it('ends a hover at least as fast as it starts, within 150ms and without a spring', () => {
    expect(HOVER.out).toBeLessThanOrEqual(HOVER.in);
    expect(HOVER.in).toBeLessThanOrEqual(150);
    const css = readFileSync(join(import.meta.dirname, '../src/motion/interaction.css'), 'utf8');
    const [base] = parseRules(css).filter(
      ({ selector }) => selector === ':where([data-lift], [data-press])'
    );
    expect(base.decls).toMatchObject({
      '--_time': 'var(--hover-out)',
      '--_curve': 'var(--curve-out)'
    });
  });
});

describe('group', () => {
  it('dims groups of 2 to 12 only', () => {
    expect([1, 2, 12, 13].map(dims)).toEqual([false, true, true, false]);
    expect(NEIGHBOR).toMatchObject({ dim: 0.92, dimMedia: 0.85, scale: 0.99, grace: 40 });
  });

  it('maps one box onto another', () => {
    const a = { left: 0, top: 0, width: 200, height: 36 };
    const b = { left: 0, top: 40, width: 180, height: 36 };
    expect(fitTransform(a, b)).toBe('translate(0.00px, 0.00px) scale(1.1111, 1.0000)');
    expect(fitTransform(b, b)).toBe('translate(0.00px, 40.00px) scale(1.0000, 1.0000)');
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

  it('opens menus on snap, popovers on bounce and dialogs on expand', () => {
    expect(GROW_SPRING).toEqual({
      menu: 'snap',
      popover: 'bounce',
      palette: 'snap',
      tooltip: 'snap',
      dialog: 'expand',
      sheet: 'expand'
    });
    expect(GROW).toEqual({ start: 0.92, popover: 0.92, dialog: 0.94, drop: 7.5 });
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

  it('arrives from 0.94 and never from nothing', () => {
    expect(presencePose(0, 'full')).toEqual({ opacity: 0, scale: ARRIVE.start });
    expect(presencePose(1, 'full')).toEqual({ opacity: 1, scale: 1 });
    expect(presencePose(1.02, 'full').opacity).toBe(1);
    expect(presenceCss(0.5, 'full')).toBe('opacity: 0.5000; scale: 0.9700');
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
    expect(growSpring('popover')).toBe('bounce');
    expect(growSpring('menu')).toBe('snap');
    expect(growSpring('popover', 'bottom')).toBe('sheet');
    expect(growSpring('sheet')).toBe('expand');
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

describe('physics', () => {
  it('names four springs by response and bounce, the way SwiftUI does', () => {
    expect(SPRINGS.smooth).toEqual(fromBounce(0.24, 0));
    expect(SPRINGS.snappy).toEqual(fromBounce(0.2, 0.12));
    expect(SPRINGS.bouncy).toEqual(fromBounce(0.24, 0.2));
    expect(SPRINGS.expand).toEqual(fromBounce(0.32, 0.12));
    expect(fromBounce(0.4, 0.25)).toEqual({ response: 0.4, damping: 0.75 });
    expect(fromBounce(0.4, -0.2).damping).toBe(1.25);
  });

  it('lets a flight finish what it was doing before it turns', () => {
    const first = flight({ y: { from: 0, to: 100 } }, 'expand');
    const since = 100;
    const ahead = { ms: 80, at: (ms: number) => first.at(since + ms) };
    const next = flight({ y: { from: 0, to: 20 } }, 'glide', { lead: ahead });
    for (const ms of [0, 40, 80])
      expect(next.at(ms).y.value).toBeCloseTo(first.at(since + ms).y.value, 0);
    expect(next.frames.y.at(-1)).toBe(20);
    expect(next.duration).toBeCloseTo((next.frames.y.length - 1) * next.step, 6);
  });

  it('starts a flight at the speed it is given and lands on its target', () => {
    const still = flight({ y: { from: 0, to: 100 } }, 'bouncy');
    expect(still.at(0).y).toEqual({ value: 0, velocity: 0 });
    expect(still.frames.y.at(-1)).toBe(100);
    expect(Math.max(...still.frames.y)).toBeGreaterThan(101);
    expect(Math.max(...still.frames.y)).toBeLessThan(104);
    const turned = still.at(80).y;
    const back = flight({ y: { from: turned.value, to: 0, velocity: turned.velocity } }, 'glide');
    expect(back.at(0).y.velocity).toBe(turned.velocity);
    expect(back.frames.y[1]).toBeGreaterThan(turned.value);
    expect(back.frames.y.at(-1)).toBe(0);
    const cold = flight({ y: { from: turned.value, to: 0 } }, 'glide');
    expect(cold.frames.y[1]).toBeLessThan(turned.value);
  });

  it('leaves without bounce when nothing pushed it', () => {
    const { frames } = flight({ x: { from: 0, to: 200 } }, 'bouncy', { exit: true });
    expect(Math.max(...frames.x)).toBeLessThanOrEqual(200);
  });

  it('reads a move with its units', () => {
    expect(parseMove('translate', '0px 40%')).toEqual({ numbers: [0, 40], units: ['px', '%'] });
    expect(parseMove('translate', '12px')).toEqual({ numbers: [12, 0], units: ['px', 'px'] });
    expect(parseMove('scale', 'none')).toEqual({ numbers: [1, 1], units: ['', ''] });
    expect(parseMove('scale', '0.9')).toEqual({ numbers: [0.9, 0.9], units: ['', ''] });
    expect(parseMove('translate', 'calc(50% - 4px)')).toBeNull();
  });

  it('dismisses by where a swipe would land, not by where it was let go', () => {
    const size = { width: 300, height: 40 };
    const sides = ['right', 'down'] as const;
    expect(project(1000)).toBeCloseTo(99, 5);
    expect(swipeSide({ x: 30, y: 0 }, { x: 900, y: 0 }, size, sides)).toBe('right');
    expect(swipeSide({ x: 30, y: 0 }, { x: 0, y: 0 }, size, sides)).toBeNull();
    expect(swipeSide({ x: 120, y: 0 }, { x: 0, y: 0 }, size, sides)).toBe('right');
    expect(swipeSide({ x: 120, y: 0 }, { x: -400, y: 0 }, size, sides)).toBeNull();
    expect(swipeSide({ x: -200, y: 0 }, { x: -900, y: 0 }, size, sides)).toBeNull();
  });

  it('follows the finger on a free side and pulls back on the others', () => {
    expect(swipeOffset(80, 'x', ['right'])).toBe(80);
    expect(swipeOffset(-80, 'x', ['right'])).toBeGreaterThan(-48);
    expect(swipeOffset(-80, 'x', ['right'])).toBeLessThan(-10);
    expect(rubberBand(1e6, 48)).toBeLessThan(48);
  });

  it('slips a leaving row into the gap its neighbours close', () => {
    expect(seamOf({ width: 300, height: 40 }, 'y')).toEqual({ x: 0, y: -20 });
    expect(seamOf({ width: 300, height: 400 }, 'y')).toEqual({ x: 0, y: -48 });
    expect(seamOf({ width: 40, height: 40 }, 'x')).toEqual({ x: -20, y: 0 });
    expect(seamOf({ width: 300, height: 100 }, 'y', true).y).toBeCloseTo(-7, 5);
    expect([0, 1, 4, 9].map(rippleDelay)).toEqual([0, 8, 32, 32]);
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

  it('takes a size a font changed without animating, even as the value changes', () => {
    const faces = [{ status: 'loaded' }, { status: 'loading' }, { status: 'unloaded' }];
    expect(facesLoaded(faces)).toBe(1);
    faces[1].status = 'loaded';
    expect(facesLoaded(faces)).toBe(2);
    expect(fontLanded(1, 2, false)).toBe(true);
    expect(fontLanded(2, 1, false)).toBe(true);
    expect(fontLanded(1, 2, true)).toBe(false);
    expect(fontLanded(2, 2, false)).toBe(false);
  });

  it('tells each element the moment a font lands, once per face', async () => {
    const face = (status: string) => {
      let land = () => {};
      let fail = () => {};
      const loaded = new Promise<void>((done, stop) => ((land = done), (fail = stop)));
      return { status, loaded, land, fail };
    };
    const [early, late, broken, ready] = [
      face('loading'),
      face('unloaded'),
      face('loading'),
      face('loaded')
    ];
    let told = 0;
    const forget = onFaceLanded(() => told++);
    followFaces([early, late, broken, ready]);
    followFaces([early, late, broken, ready]);
    ready.land();
    await ready.loaded;
    expect(told).toBe(0);
    early.land();
    await early.loaded;
    expect(told).toBe(1);
    broken.fail();
    await broken.loaded.catch(() => {});
    expect(told).toBe(1);
    late.land();
    await late.loaded;
    expect(told).toBe(2);
    const after = face('loading');
    followFaces([after]);
    forget();
    after.land();
    await after.loaded;
    expect(told).toBe(2);
    let other = 0;
    const drop = onFaceLanded(() => other++);
    const last = face('unloaded');
    followFaces([last]);
    last.land();
    await last.loaded;
    expect(other).toBe(1);
    drop();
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
    expect(presencePose(0, level).scale).toBe(1);
    expect(presenceCss(0.4, level)).toBe('opacity: 0.4000');
    expect(presenceCss(0.4, level)).not.toMatch(MOVES);
    expect(flipOffset({ x: 0, y: 120 }, { x: 0, y: 80 }, { x: 0, y: 0 }, level)).toBeNull();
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
      expect(vars[`--lift-rise-${kind}`]).toBeUndefined();
      expect(vars[`--lift-shadow-${kind}`]).toBe(spec.shadow);
      expect(vars[`--press-scale-${kind}`]).toBe(String(spec.press));
    }
    expect(vars['--neighbor-dim']).toBe('0.92');
    expect(vars['--neighbor-scale']).toBe('0.99');
    expect(vars['--neighbor-shift']).toBe('4px');
    expect(vars['--neighbor-grace']).toBe('40ms');
    expect(vars['--stagger-step']).toBe('calc(30ms * var(--tempo))');
    expect(vars['--stagger-cap']).toBe('5');
    expect(vars['--grow-start']).toBe('0.92');
  });
});

describe('any tempo', () => {
  afterEach(() => setTempo(TEMPO));

  it('comes to rest however fast or slow', () => {
    for (const value of [0.001, 0.01, 0.15, 1, 8, 1e9]) {
      setTempo(value);
      for (const spec of Object.values(SPRINGS)) {
        let state = { value: 0, velocity: 400 };
        const spring = physics(spec);
        for (let i = 0; i < 60 * 60 && !atRest(state, 100); i++) {
          state = stepSpring(state, 100, spring, 1 / 30);
          expect(Math.abs(state.value)).toBeLessThan(5000);
        }
        expect(atRest(state, 100)).toBe(true);
      }
    }
  });

  it('keeps to a pace that can be drawn', () => {
    for (const value of [Number.NaN, 0, -1]) {
      setTempo(value);
      expect(tempo()).toBe(TEMPO);
    }
    setTempo(Infinity);
    expect(tempo()).toBe(20);
    setTempo(0.0001);
    expect(tempo()).toBe(0.05);
  });

  it('gives a flight the time it needs', () => {
    setTempo(8);
    const { frames } = flight({ x: { from: 0, to: 100 } }, 'expand');
    expect(Math.abs(frames.x.at(-2)! - 100)).toBeLessThan(0.1);
  });
});

describe('moves in a page', () => {
  let frames: ((now: number) => void)[] = [];
  let now = 0;

  function tick(times: number) {
    for (let i = 0; i < times; i++) {
      now += 1000 / 60;
      for (const frame of frames.splice(0)) frame(now);
    }
  }

  function stage() {
    frames = [];
    now = 0;
    const page = {
      documentElement: { classList: { contains: (name: string) => name === 'motion-full' } },
      querySelector: () => null,
      body: null
    };
    vi.stubGlobal('document', page);
    vi.stubGlobal('window', { innerWidth: 1440, innerHeight: 900, getSelection: () => null });
    vi.stubGlobal('innerWidth', 1440);
    vi.stubGlobal('innerHeight', 900);
    vi.stubGlobal('getComputedStyle', () => ({ display: 'block' }));
    vi.stubGlobal('requestAnimationFrame', (frame: (now: number) => void) => frames.push(frame));
    vi.stubGlobal('cancelAnimationFrame', () => (frames = []));
  }

  function block(place: { left: number; top: number; width: number; height: number }) {
    const heard: Record<string, (event: unknown) => void> = {};
    const style: Record<string, string> = { translate: '', scale: '' };
    const el = {
      place,
      style,
      heard,
      dataset: {} as Record<string, string>,
      isConnected: true,
      closest: () => null,
      hasPointerCapture: () => true,
      addEventListener: (name: string, run: (event: unknown) => void) => (heard[name] = run),
      removeEventListener: () => {},
      get offsetWidth() {
        return el.place.width;
      },
      get offsetHeight() {
        return el.place.height;
      },
      getBoundingClientRect() {
        const [x = 0, y = 0] = style.translate.split(' ').map((part) => parseFloat(part) || 0);
        const [sx, sy] = style.scale ? style.scale.split(' ').map(Number) : [1, 1];
        return {
          left: el.place.left + x,
          top: el.place.top + y,
          width: el.place.width * sx,
          height: el.place.height * sy
        };
      }
    };
    return el;
  }

  afterEach(() => vi.unstubAllGlobals());

  it('carries a shared part on from where it is when the page changes mid-move', async () => {
    stage();
    const el = block({ left: 0, top: 0, width: 50, height: 50 });
    const leave = shared('app')(el as unknown as HTMLElement);
    const go = async (place: typeof el.place) => {
      const before = el.getBoundingClientRect();
      const change = Promise.resolve().then(() => (el.place = place));
      carryShared({ complete: change });
      await change;
      await Promise.resolve();
      return before;
    };
    const near = (a: typeof el.place, b: typeof el.place) => {
      for (const side of ['left', 'top', 'width', 'height'] as const)
        expect(Math.abs(a[side] - b[side])).toBeLessThan(1);
    };
    near(await go({ left: 400, top: 200, width: 200, height: 100 }), el.getBoundingClientRect());
    tick(6);
    const last = el.getBoundingClientRect();
    tick(1);
    const speed = el.getBoundingClientRect().width - last.width;
    expect(speed).toBeGreaterThan(1);
    const before = await go({ left: 700, top: 300, width: 400, height: 300 });
    near(before, el.getBoundingClientRect());
    tick(1);
    const step = el.getBoundingClientRect().width - before.width;
    expect(step).toBeGreaterThan(speed * 0.7);
    expect(step).toBeLessThan(speed * 2.5);
    tick(400);
    expect(el.getBoundingClientRect()).toEqual(el.place);
    leave();
  });

  it('lets go of a row when the button came up somewhere else', () => {
    stage();
    const el = block({ left: 0, top: 0, width: 300, height: 40 });
    const gone: string[] = [];
    swipe({
      sides: () => ['left'],
      ondismiss: (side) => gone.push(side),
      moves: () => el as never
    })(el as unknown as HTMLElement);
    const send = (name: string, clientX: number, buttons: number) =>
      el.heard[name]({
        type: name,
        pointerId: 1,
        button: 0,
        buttons,
        clientX,
        clientY: 0,
        timeStamp: (now += 16),
        target: { closest: () => null }
      });
    send('pointerdown', 100, 1);
    send('pointermove', 97, 1);
    send('pointermove', 20, 0);
    expect(el.dataset.swiping).toBeUndefined();
    send('pointerup', 0, 0);
    expect(gone).toEqual([]);
    send('pointerdown', 100, 1);
    send('pointerdown', 100, 1);
    send('pointermove', 40, 1);
    expect(el.dataset.swiping).toBe('');
    send('pointermove', -200, 1);
    send('pointerup', -200, 0);
    expect(gone).toEqual(['left']);
  });
});
