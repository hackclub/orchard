import type { SpringName } from '../tokens/springs';
import { motionLevel } from '../motion';
import { flight, type FlightOptions, type Leg } from './flight';

export type Moved = 'translate' | 'scale' | 'transform' | 'width' | 'height';

export type Momentum = { numbers: number[]; velocity: number[]; animation?: Animation };

const PEEK = 8;
const STILL = 0.001;
const NUMBER = /(-?[\d.]+(?:e-?\d+)?)([a-z%]*)/g;

export type Parsed = { numbers: number[]; units: string[] };

export function parseMove(property: Moved, value: string): Parsed | null {
  if (property === 'transform') {
    try {
      const matrix = new DOMMatrix(value === 'none' ? '' : value);
      const { a, b, c, d, e, f } = matrix;
      const { m13, m14, m23, m24, m31, m32, m33, m34, m43, m44 } = matrix;
      const deep = [m13, m14, m23, m24, m31, m32, m34, m43].some((part) => part !== 0);
      return !deep && m33 === 1 && m44 === 1
        ? { numbers: [a, b, c, d, e, f], units: Array(6).fill('') }
        : null;
    } catch {
      return null;
    }
  }
  if (!value || value === 'none')
    return property === 'scale'
      ? { numbers: [1, 1], units: ['', ''] }
      : property === 'translate'
        ? { numbers: [0, 0], units: ['px', 'px'] }
        : null;
  if (/[()]/.test(value)) return null;
  const found = [...value.matchAll(NUMBER)];
  if (!found.length) return null;
  const numbers = found.map(([, number]) => Number(number));
  const units = found.map(([, , unit]) => unit);
  if (numbers.length === 1 && property === 'scale')
    return { numbers: [numbers[0], numbers[0]], units: ['', ''] };
  if (numbers.length === 1 && property === 'translate')
    return { numbers: [numbers[0], 0], units: [units[0], 'px'] };
  return { numbers, units };
}

function moverOf(el: Element, property: Moved) {
  return el.getAnimations().findLast(({ effect, playState }) => {
    if (!(effect instanceof KeyframeEffect) || effect.target !== el || effect.pseudoElement)
      return false;
    if (playState !== 'running' && playState !== 'paused') return false;
    return effect.getKeyframes().some((frame) => property in frame);
  });
}

export function momentum(el: Element, property: Moved): Momentum | null {
  const animation = moverOf(el, property);
  const now = Number(animation?.currentTime);
  if (!animation || !Number.isFinite(now)) return null;
  const style = getComputedStyle(el);
  const here = parseMove(property, style[property]);
  if (!here) return null;
  const back = Math.min(PEEK, now - Number(animation.effect?.getTiming().delay ?? 0));
  if (back < 1) return { numbers: here.numbers, velocity: here.numbers.map(() => 0), animation };
  animation.currentTime = now - back;
  const before = parseMove(property, style[property]);
  animation.currentTime = now;
  return {
    animation,
    numbers: here.numbers,
    velocity: here.numbers.map((number, i) =>
      before && before.units[i] === here.units[i] ? ((number - before.numbers[i]) / back) * 1000 : 0
    )
  };
}

export type Carried = Map<Moved, Momentum>;

export function peek(el: Element, properties: readonly Moved[] = ['translate', 'scale']): Carried {
  const taken: Carried = new Map();
  if (motionLevel() !== 'full') return taken;
  for (const property of properties) {
    const found = momentum(el, property);
    if (found?.velocity.some((speed) => Math.abs(speed) > STILL)) taken.set(property, found);
  }
  return taken;
}

const grainOf = (property: Moved, index: number) =>
  property === 'scale' || (property === 'transform' && index < 4) ? 0.0005 : 0.1;

export function carryOn(
  el: Element,
  taken: Carried,
  name: SpringName,
  options: FlightOptions = {}
) {
  if (!taken.size) return;
  for (const animation of el.getAnimations()) {
    if (!(animation instanceof CSSTransition)) continue;
    const property = animation.transitionProperty as Moved;
    const had = taken.get(property);
    const effect = animation.effect;
    if (!had || had.animation === animation || !(effect instanceof KeyframeEffect)) continue;
    const [first, last] = [effect.getKeyframes()[0], effect.getKeyframes().at(-1)];
    const from = parseMove(property, String(first?.[property]));
    const to = parseMove(property, String(last?.[property]));
    if (!from || !to || from.numbers.length !== to.numbers.length) continue;
    const units = to.units.map((unit, i) => (to.numbers[i] === 0 ? from.units[i] : unit));
    if (units.some((unit, i) => from.numbers[i] !== 0 && from.units[i] !== unit)) continue;
    const legs: Record<string, Leg> = {};
    from.numbers.forEach((number, i) => {
      legs[i] = {
        from: number,
        to: to.numbers[i],
        velocity: had.velocity[i] ?? 0,
        grain: grainOf(property, i)
      };
    });
    const { frames, duration } = flight(legs, name, options);
    const count = frames[0].length;
    effect.setKeyframes({
      [property]: Array.from({ length: count }, (_, at) => {
        const parts = units.map((unit, i) => `${Number(frames[i][at].toFixed(4))}${unit}`);
        return property === 'transform' ? `matrix(${parts.join(', ')})` : parts.join(' ');
      })
    });
    effect.updateTiming({ duration, delay: 0, easing: 'linear' });
  }
}

const DECAY = 0.99;

export function project(velocity: number, decay = DECAY) {
  return ((velocity / 1000) * decay) / (1 - decay);
}

const GIVE = 0.55;

export function rubberBand(over: number, room: number, give = GIVE) {
  if (room <= 0) return 0;
  const pull = Math.abs(over);
  return (Math.sign(over) * (pull * room * give)) / (room + give * pull);
}
